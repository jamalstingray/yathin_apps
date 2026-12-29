#!/bin/bash
# Yathin OS boot-time measurement (CI only; nothing here ships in the image).
#
#   bootperf.sh live      ISO OUT BOOTS [vga]   boot the ISO through its own boot menu (BIOS, like the VirtualBox
#                                               machine) BOOTS times; each boot is fresh (live system)
#   bootperf.sh probeiso  ISO OUT               only write OUT/probe.iso (for the VirtualBox runs)
#   bootperf.sh record    ISO OUT SECONDS [vga] boot once, record the settled desktop for SECONDS (OUT/record.mp4)
#   bootperf.sh installed ISO OUT BOOTS [vga]   unpack the ISO onto a disk the way the installer does, then boot
#                                               that same disk BOOTS times in a row (state carries over)
#
# The VM looks like the VirtualBox one: i440fx/PIIX + BIOS, AHCI (SATA) disk and DVD, e1000 NAT, 2 CPUs, 4 GB.
# A probe (systemd service, added as a tiny extra squashfs on the ISO / a file on the disk) writes "YB ..." lines
# to the serial port: when GDM's greeter / the user's desktop is up (seconds since kernel start), what is still
# starting, top CPU users, then systemd-analyze time/blame/critical-chain, failed units, journal size.
# Results: OUT/<name>-serial.log, OUT/<name>-yb.txt, OUT/<name>-*.png, OUT/summary.txt
set -uo pipefail
MODE=$1; ISO=$2; OUT=$3; BOOTS=${4:-3}; VGA=${5:-std}
mkdir -p "$OUT"; OUT=$(cd "$OUT" && pwd)
W=$(mktemp -d /tmp/bootperf.XXXX)
SUM=$OUT/summary.txt
say() { echo "$*" | tee -a "$SUM"; }

ACCEL="-accel tcg"
if [ -e /dev/kvm ]; then sudo chmod 666 /dev/kvm 2>/dev/null || true; ACCEL="-enable-kvm -cpu host"; fi
[ "${BOOTPERF_TCG:-}" = 1 ] && ACCEL="-accel tcg,thread=multi -cpu max"
say "== bootperf $MODE $(basename "$ISO") boots=$BOOTS vga=$VGA accel=[$ACCEL] $(date -u +%FT%TZ)"

# ------------------------------------------------------------------------------------------------ the probe
cat > "$W/yb-probe" <<'P'
#!/bin/sh
# Yathin OS boot-time probe (CI only)
set -f
o() { echo "YB $*" > /dev/ttyS0; }
up() { cut -d' ' -f1 /proc/uptime; }
o start $(up) kernel $(uname -r) live=$([ -d /run/live/medium ] && echo yes || echo no) boot=$(cat /var/lib/yb-bootno 2>/dev/null || echo 0)
o cmdline $(cut -c1-300 /proc/cmdline)
# fix=anim (test a fix on an older ISO): the probe layer added a dconf keyfile; compile it before the session starts
[ -f /etc/dconf/db/local.d/zz-yb-anim ] && dconf update && o fix anim dconf updated
G=; D=; i=0
while [ $i -lt 450 ]; do
  if [ -z "$G" ] && pgrep -u Debian-gdm -x gnome-shell >/dev/null 2>&1; then G=$(up); o greeter $G; fi
  if [ -z "$D" ]; then
    for p in $(pgrep -x gnome-shell); do
      u=$(ps -o user= -p $p 2>/dev/null | tr -d ' ')
      [ -n "$u" ] && [ "$u" != Debian-gdm ] && { D=$(up); o desktop $D user $u; break; }
    done
  fi
  [ -n "$D" ] && break
  if [ $((i % 15)) = 0 ]; then
    o t $(up) load $(cut -d' ' -f1-3 /proc/loadavg) jobs $(systemctl list-jobs --no-legend 2>/dev/null | wc -l) \
      running: $(systemctl list-jobs --no-legend 2>/dev/null | awk '$4=="running"{print $2}' | head -8 | tr '\n' ' ')
    o top $(ps -eo pcpu=,comm= --sort=-pcpu | head -5 | tr -s ' ' | tr '\n' ';')
  fi
  i=$((i + 1)); sleep 2
done
[ -z "$D" ] && o desktop NOT-UP $(up)
# animations: what GNOME Shell, GSettings and GTK (XSETTINGS -> also Chromium/Electron's prefers-reduced-motion) say,
# then "YB burst" (the harness grabs frames 0.3-0.5 s apart: the animated wallpaper) and "YB super" (the harness
# presses Super and grabs frames: the Activities overview animation)
anim() {
  uid=$(id -u "$u"); B=unix:path=/run/user/$uid/bus
  r() { timeout 10 runuser -u "$u" -- env DBUS_SESSION_BUS_ADDRESS=$B "$@" 2>&1 | tr '\n' ' ' | cut -c1-160; }
  o anim$1 shell=[$(r gdbus call --session --dest org.gnome.Shell --object-path /org/gnome/Shell/Introspect --method org.freedesktop.DBus.Properties.Get org.gnome.Shell.Introspect AnimationsEnabled)] \
    gsettings=[$(r gsettings get org.gnome.desktop.interface enable-animations)] \
    gtk=[$(r gdbus call --session --dest org.gtk.Settings --object-path /org/gtk/Settings --method org.freedesktop.DBus.Properties.Get org.gtk.Settings EnableAnimations)]
  o ext$1 $(r gnome-extensions list --enabled)
  # CPU in a 10 s window (not the lifetime average ps shows): Xorg, gnome-shell, the live wallpaper, all
  cpu() { for p in $(pgrep -x Xorg) $(pgrep -x gnome-shell) $(pgrep -f live_wallpaper.py); do echo "$p $(awk '{print $14+$15}' /proc/$p/stat 2>/dev/null)"; done; }
  a=$(cpu); t1=$(awk '{print $1+$2+$3+$4+$5+$6+$7}' /proc/stat | head -1); sleep 10; b=$(cpu)
  o cpu10s$1 $(echo "$a" | while read p v; do n=$(echo "$b" | awk -v p=$p '$1==p{print $2}'); [ -n "$n" ] && echo "$(ps -o comm= -p $p 2>/dev/null | cut -c1-12)($(ps -o user= -p $p | cut -c1-6))=$(( (n - v) / 10 ))%"; done | tr '\n' ' ') load $(cut -d' ' -f1 /proc/loadavg)
  o wallpaper$1 running=$(pgrep -fc 'live_wallpaper.py') off=$(cat /run/user/$uid/yathin-live-wallpaper.off 2>/dev/null | tr ' ' _) \
    load $(cut -d' ' -f1-3 /proc/loadavg) shell-cpu $(ps -o pcpu= -C gnome-shell | tr '\n' ' ')
}
if [ -n "$D" ]; then
  sleep 25
  anim ""
  # record mode (bootperf.sh record): close the Welcome / first-login pop-ups so the wallpaper is uncovered, 1280x720 screen
  if [ -f /etc/yb-record ]; then
    sp=$(pgrep -u "$u" -x gnome-shell | head -1)
    XD=$(tr '\0' '\n' < /proc/$sp/environ | sed -n 's/^DISPLAY=//p'); XA=$(tr '\0' '\n' < /proc/$sp/environ | sed -n 's/^XAUTHORITY=//p')
    pkill -u "$u" -f 'yathin.welcome|usage.count|kids-first-login|t2-notice' 2>/dev/null; sleep 2
    xr() { timeout 15 runuser -u "$u" -- env DISPLAY=$XD XAUTHORITY=$XA DBUS_SESSION_BUS_ADDRESS=$B "$@" 2>&1 | tr '\n' ' ' | cut -c1-200; }
    o rec-prep display=$XD popups-left=$(pgrep -u "$u" -fc 'yathin.welcome|usage.count|kids-first-login|t2-notice') \
      xrandr=[$(xr sh -c 'xrandr -s 1280x720 || xrandr -s 1280x800 || xrandr -s 1024x768')] now=[$(xr sh -c "xrandr | grep '[*]' | head -1")]
    sleep 12
    pkill -u "$u" -f 'yathin.welcome|usage.count|kids-first-login|t2-notice' 2>/dev/null && sleep 2
    anim rec          # CPU while the wallpaper animates uncovered (the first sample can be paused under Welcome)
  fi
  o burst $(up)
  sleep 12
  o super $(up)
  sleep 15
  anim 2
  # 0.2.8 Pointer & Easy Access: purple pointer at 64 px + click highlight, then "YB click" (QEMU clicks; frames)
  if [ -f /usr/share/glib-2.0/schemas/org.yathinos.pointer.gschema.xml ]; then
    r gsettings set org.gnome.desktop.interface cursor-theme Yathin-Purple; r gsettings set org.gnome.desktop.interface cursor-size 64
    r gsettings set org.yathinos.pointer click-highlight true
    o pointer theme=$(r gsettings get org.gnome.desktop.interface cursor-theme) size=$(r gsettings get org.gnome.desktop.interface cursor-size) \
      click=$(r gsettings get org.yathinos.pointer click-highlight) themes=$(ls -d /usr/share/icons/Yathin-* 2>/dev/null | wc -l) \
      ext=$(r gnome-extensions info yathinos-pointer@yathinlooops | grep -i state | tr -d ' ')
    sleep 3
    o click $(up)
    sleep 6
  fi
  o launchers $(cd /usr/share/applications && ls chromium.desktop firefox-esr.desktop yathin-edizor.desktop yathin-get-chrome.desktop yathin-easy-settings.desktop cue-prism.desktop 2>&1 | tr '\n' ' ') \
    default=$(r xdg-settings get default-web-browser) x-www-browser=$(readlink -f /etc/alternatives/x-www-browser) \
    dock=$(r gsettings get org.gnome.shell favorite-apps | tr -d " '[]" | cut -c1-300)
fi
# let the first minute of the session happen (autostart apps, timers), as a person would see it
sleep 60
o after60 $(up) load $(cut -d' ' -f1-3 /proc/loadavg) jobs $(systemctl list-jobs --no-legend | wc -l)
o top60 $(ps -eo pcpu=,etime=,comm= --sort=-pcpu | head -8 | tr -s ' ' | tr '\n' ';')
o time $(systemd-analyze time 2>&1 | tr '\n' ' ')
systemd-analyze blame 2>/dev/null | head -30 | while read -r l; do o blame $l; done
systemd-analyze critical-chain graphical.target 2>/dev/null | tail -n +3 | head -30 | while read -r l; do o chain $l; done
o failed $(systemctl --failed --no-legend --plain 2>/dev/null | awk '{print $1}' | tr '\n' ' ')
o pending $(systemctl list-jobs --no-legend 2>/dev/null | awk '{print $2"("$4")"}' | tr '\n' ' ')
o journal $(journalctl --disk-usage 2>&1 | tr '\n' ' ')
o varlog $(du -sh /var/log 2>/dev/null | cut -f1) aptcache $(du -sh /var/cache/apt 2>/dev/null | cut -f1) \
  lib-apt $(du -sh /var/lib/apt 2>/dev/null | cut -f1) flatpak $(du -sh /var/lib/flatpak 2>/dev/null | cut -f1) \
  root-used $(df -h / | awk 'NR==2{print $3}') mem $(free -m | awk '/Mem/{print $3"/"$2"MB"}') swap $(swapon --show=NAME,SIZE,USED --noheadings | tr '\n' ' ')
o timers $(systemctl list-timers --all --no-legend 2>/dev/null | awk '{print $(NF-1)}' | tr '\n' ' ')
o user-procs $(ps -eo user=,comm= | awk '$1!="root" && $1!="Debian-gdm"{print $2}' | sort | uniq -c | sort -rn | head -25 | awk '{print $2"x"$1}' | tr '\n' ' ')
journalctl -b -p warning --no-pager -o cat 2>/dev/null | grep -v '^$' | tail -25 | while read -r l; do o warn $(echo "$l" | cut -c1-200); done
journalctl -b --no-pager -o short-monotonic 2>/dev/null | grep -iE 'timed out|timeout|waiting|A start job|dependency failed|retry' | tail -20 | while read -r l; do o wait $(echo "$l" | cut -c1-220); done
o sessions $(loginctl list-sessions --no-legend 2>/dev/null | wc -l) logins-this-boot $(journalctl -b -o cat 2>/dev/null | grep -c 'New session') xorg-aborts $(journalctl -b -o cat 2>/dev/null | grep -c 'Caught signal 6') gdm-type $(grep -h '^WaylandEnable' /etc/gdm3/daemon.conf 2>/dev/null)
journalctl -b -o short-monotonic --no-pager 2>/dev/null | grep -m1 -B25 'Assertion' | while read -r l; do o pre "$(echo "$l" | cut -c1-200)"; done
journalctl -b -o cat --no-pager 2>/dev/null | grep -m1 -B4 -A22 'Backtrace:' | while read -r l; do o xbt "$(echo "$l" | cut -c1-200)"; done
set +f; XL=$(ls /var/lib/gdm3/.local/share/xorg/Xorg.0.log /home/*/.local/share/xorg/Xorg.0.log 2>/dev/null); set -f
for f in $XL; do
  [ -f "$f" ] && grep -E '\(EE\)|\(WW\)|glamor|DRI|Loading.*drv|modeset\(0\): (Driver|Using)' "$f" | head -40 | while read -r l; do o xlog "$(echo "$l" | cut -c1-200)"; done && break
done
o gpu $(lspci -nn 2>/dev/null | grep -iE 'vga|display' | cut -c1-120) drm $(ls /sys/class/drm 2>/dev/null | tr '\n' ' ') renderer $(grep -h -m1 -i 'renderer' /var/lib/gdm3/.local/share/xorg/Xorg.0.log 2>/dev/null | cut -c1-120)
n=$(cat /var/lib/yb-bootno 2>/dev/null || echo 0); echo $((n + 1)) > /var/lib/yb-bootno 2>/dev/null
sync
o done
P
chmod 755 "$W/yb-probe"
cat > "$W/yb-probe.service" <<'U'
[Unit]
Description=Yathin OS boot-time probe (CI)
DefaultDependencies=no
After=local-fs.target
[Service]
Type=simple
ExecStart=/usr/local/sbin/yb-probe
[Install]
WantedBy=multi-user.target
U

# ------------------------------------------------------------------------------------------------ qemu
QPID=""
qstart() {   # name, then extra args
  local name=$1; shift
  : > "$OUT/$name-serial.log"; rm -f "$W/mon"
  qemu-system-x86_64 $ACCEL -machine pc -m 4096 -smp 2 -vga "$VGA" -display none \
    -device ahci,id=sata -netdev user,id=n0 -device e1000,netdev=n0 -rtc base=utc \
    -monitor unix:$W/mon,server,nowait -serial file:$OUT/$name-serial.log "$@" &
  QPID=$!; sleep 1
}
mon() { echo "$1" | python3 -c "
import socket,sys,time; s=socket.socket(socket.AF_UNIX); s.connect('$W/mon'); time.sleep(.3); s.recv(4096)
s.sendall(sys.stdin.read().encode()+b'\n'); time.sleep(1); s.close()" 2>/dev/null; }
shot() { rm -f "$W/q.ppm"; mon "screendump $W/q.ppm"; sleep 1
  python3 -c "from PIL import Image; Image.open('$W/q.ppm').save('$OUT/$1.png')" 2>/dev/null; }
frames() {   # prefix, count: screendumps as fast as the monitor allows, then how much each frame differs from the last
  python3 - "$W/mon" "$OUT/$1" "$2" "${3:-}" <<'PY' | tee -a "$SUM"
import socket, sys, time
from PIL import Image, ImageChops, ImageStat
mon, pre, n, act = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]
s = socket.socket(socket.AF_UNIX); s.connect(mon); time.sleep(.2); s.recv(65536)
t0 = time.time(); names = []
for i in range(n):
    p = "/tmp/yb-frame-%d.ppm" % i
    s.sendall(("screendump %s\n" % p).encode()); time.sleep(.1)
    try: s.recv(65536)
    except Exception: pass
    names.append((p, time.time() - t0))
    if i == 0 and act:                      # e.g. "sendkey meta_l": frame 0 is before it, the rest show it happen
        for c in act.split(";"):
            s.sendall((c.strip() + "\n").encode()); time.sleep(.05)
        try: s.recv(65536)
        except Exception: pass
s.close(); time.sleep(.5)
prev = None; out = []
for i, (p, t) in enumerate(names):
    try:
        im = Image.open(p).convert("RGB"); im.save("%s-%d.png" % (pre, i))
    except Exception as e:
        out.append("f%d:err" % i); continue
    if prev is not None:
        d = ImageStat.Stat(ImageChops.difference(im, prev)).mean
        out.append("f%d@%.1fs diff=%.2f" % (i, t, sum(d) / 3))
    prev = im
print("   frames %s: %s" % (pre.rsplit("/", 1)[-1], " ".join(out)))
PY
}
qstop() {   # clean ACPI shutdown first (journal flush, like closing the VM window with "Power off"), then force
  [ -n "$QPID" ] || return
  mon "system_powerdown"
  for _ in $(seq 1 60); do kill -0 $QPID 2>/dev/null || break; sleep 2; done
  kill $QPID 2>/dev/null; sleep 2; kill -9 $QPID 2>/dev/null; wait $QPID 2>/dev/null; QPID=""
}
run_boot() {   # name, max seconds, qemu args...
  local name=$1 max=$2; shift 2
  local t0 el; t0=$(date +%s)
  qstart "$name" "$@"
  local next=10 bs="" sp="" ck=""
  while :; do
    el=$(( $(date +%s) - t0 ))
    kill -0 $QPID 2>/dev/null || { say "$name: qemu exited after ${el}s"; break; }
    [ $el -ge $next ] && { shot "$name-$(printf %04d $el)s"; next=$((next + (el < 120 ? 20 : 60))); }
    if [ -z "$bs" ] && grep -aq 'YB burst' "$OUT/$name-serial.log"; then bs=1; frames "$name-burst" 6; fi
    if [ -z "$sp" ] && grep -aq 'YB super' "$OUT/$name-serial.log"; then sp=1; frames "$name-super" 8 "sendkey meta_l"; mon "sendkey meta_l"; fi
    if [ -z "$ck" ] && grep -aq 'YB click' "$OUT/$name-serial.log"; then ck=1; mon "mouse_move 40 30"; frames "$name-click" 5 "mouse_button 1;mouse_button 0"; fi
    grep -aq 'YB done' "$OUT/$name-serial.log" && break
    [ $el -ge $max ] && { say "$name: no 'YB done' after ${max}s"; break; }
    sleep 3
  done
  shot "$name-end"
  qstop
  tr -d '\r' < "$OUT/$name-serial.log" | grep -ao 'YB .*' > "$OUT/$name-yb.txt"
  local g d k
  g=$(grep -m1 '^YB greeter' "$OUT/$name-yb.txt" | awk '{print $3}')
  d=$(grep -m1 '^YB desktop' "$OUT/$name-yb.txt" | cut -d' ' -f3-)
  k=$(grep -m1 '^YB time' "$OUT/$name-yb.txt" | cut -c9-)
  say "$name: greeter ${g:-none}s | desktop ${d:-none} | wall $(( $(date +%s) - t0 ))s incl. menu+shutdown | $k"
  say "   $(grep -m1 '^YB journal' "$OUT/$name-yb.txt" | cut -c4-)"
  say "   $(grep -m1 '^YB varlog' "$OUT/$name-yb.txt" | cut -c4-)"
  grep -E '^YB (anim|ext|wallpaper|fix|pointer|launchers)' "$OUT/$name-yb.txt" | cut -c1-400 | sed 's/^YB /   /' | tee -a "$SUM"
  grep '^YB blame' "$OUT/$name-yb.txt" | head -8 | sed 's/^YB blame/   blame/' | tee -a "$SUM"
}

# ------------------------------------------------------------------------------------------------ live
add_anim_fix() {   # root dir: the 0.2.8 animation extension on an older ISO / disk (needs the repo checkout)
  local X=yathinos/config/includes.chroot/usr/share/gnome-shell/extensions/yathinos-motion@yathinlooops
  [ -d "$X" ] || X=$(dirname "$0")/anim-fix/yathinos-motion@yathinlooops    # copy for testing before the OS has it
  [ -d "$X" ] || { say "FAIL fix=anim: no yathinos-motion extension in the checkout"; exit 1; }
  sudo mkdir -p "$1/usr/share/gnome-shell/extensions" "$1/etc/dconf/db/local.d"
  sudo cp -r "$X" "$1/usr/share/gnome-shell/extensions/"
  printf "[org/gnome/shell]\nenabled-extensions=['dash-to-dock@micxgx.gmail.com', 'ubuntu-appindicators@ubuntu.com', 'ding@rastersoft.com', 'yathinos-quick@yathinlooops', 'yathinos-lock@yathinlooops', 'yathinos-motion@yathinlooops']\n" \
    | sudo tee "$1/etc/dconf/db/local.d/zz-yb-anim" >/dev/null
}
mkprobe_iso() {   # ISO -> $1 (the ISO + /live/zz-yb.squashfs with the probe)
  R=$W/yqa-root; mkdir -p $R/usr/local/sbin $R/etc/systemd/system/multi-user.target.wants
  cp "$W/yb-probe" $R/usr/local/sbin/; cp "$W/yb-probe.service" $R/etc/systemd/system/
  ln -s ../yb-probe.service $R/etc/systemd/system/multi-user.target.wants/yb-probe.service
  [ "$MODE" = record ] && { touch $R/etc/yb-record; printf 'YATHIN_USAGE_NO_DIALOG=1\n' > $R/etc/environment; }   # no usage-count question over the clip
  case "${BOOTPERF_FIX:-}" in   # try a fix on an older ISO (live: dri2 / sw only)
    1|dri2) mkdir -p $R/etc/X11/xorg.conf.d
            printf 'Section "Extensions"\n    Option "DRI2" "Disable"\nEndSection\n' > $R/etc/X11/xorg.conf.d/10-yathin-vm-graphics.conf ;;
    sw*)    mkdir -p $R/etc; printf 'LIBGL_ALWAYS_SOFTWARE=1\n' > $R/etc/environment ;;
    anim)   add_anim_fix $R ;;
  esac
  [ -n "${BOOTPERF_FIX:-}" ] && say "probe ISO: with fix '${BOOTPERF_FIX}'"
  mksquashfs $R "$W/zz-yb.squashfs" -noappend -quiet -all-root
  MOD=$(xorriso -indev "$ISO" -ls /live/ 2>/dev/null | tr -d "'" | tr ' ' '\n' | grep -c 'filesystem.module' || true)
  EXTRA=()
  if [ "$MOD" != 0 ]; then
    xorriso -osirrox on -indev "$ISO" -extract /live/filesystem.module "$W/filesystem.module" >/dev/null 2>&1
    chmod u+w "$W/filesystem.module"; echo zz-yb.squashfs >> "$W/filesystem.module"
    EXTRA=(-map "$W/filesystem.module" /live/filesystem.module)
  fi
  xorriso -indev "$ISO" -outdev "$1" -map "$W/zz-yb.squashfs" /live/zz-yb.squashfs "${EXTRA[@]}" \
    -boot_image any replay >/dev/null 2>&1 || { say "FAIL could not add the probe to the ISO"; exit 1; }
}
if [ "$MODE" = probeiso ]; then mkprobe_iso "$OUT/probe.iso"; ls -la "$OUT"; rm -rf "$W"; exit 0; fi
# ------------------------------------------------------------------------------------------------ record
# bootperf.sh record ISO OUT SECONDS [vga]: boot the live ISO once, wait until the desktop has settled
# ("YB burst"), then capture the screen continuously (QEMU screendumps back to back, each with its timestamp) for
# SECONDS and turn them into OUT/record.mp4 at 25 fps in real time (the animated wallpaper, for promo clips).
if [ "$MODE" = record ]; then
  SECS=$BOOTS
  mkprobe_iso "$W/probe.iso"
  t0=$(date +%s)
  qstart rec -drive id=cd,file="$W/probe.iso",if=none,media=cdrom,readonly=on -device ide-cd,bus=sata.1,drive=cd -boot d
  next=10
  while :; do
    el=$(( $(date +%s) - t0 ))
    kill -0 $QPID 2>/dev/null || { say "rec: qemu exited after ${el}s"; break; }
    [ $el -ge $next ] && { shot "rec-$(printf %04d $el)s"; next=$((next + 30)); }
    grep -aq 'YB burst' "$OUT/rec-serial.log" && break
    [ $el -ge 1500 ] && { say "rec: no desktop after 1500s"; break; }
    sleep 3
  done
  say "rec: desktop settled after $(( $(date +%s) - t0 ))s: $(tr -d '\r' < "$OUT/rec-serial.log" | grep -ao 'YB desktop.*' | head -1)"
  mon "mouse_move 5000 -5000"; mon "mouse_move 5000 -5000"; sleep 2; shot rec-start   # pointer to the top-right corner
  mkdir -p /dev/shm/rec
  python3 - "$W/mon" /dev/shm/rec "$SECS" <<'PY' | tee -a "$SUM"
import socket, sys, time
mon, d, secs = sys.argv[1], sys.argv[2], float(sys.argv[3])
s = socket.socket(socket.AF_UNIX); s.connect(mon); s.settimeout(5)
def until_prompt():
    b = b""
    while not b.rstrip().endswith(b"(qemu)"):
        c = s.recv(65536)
        if not c: break
        b += c
    return b
until_prompt()
import os
FPS = float(os.environ.get("REC_FPS", "40")); full = None   # 0.2.11: 40 so a 30 fps wallpaper can be measured
def wait_file(p):              # HMP screendump can answer before the file is written: wait for the whole PPM
    global full
    end = time.time() + 2
    while time.time() < end:
        try:
            n = os.path.getsize(p)
            if full is None and n > 20:
                h = open(p, "rb").read(20).split()
                w_, h_ = int(h[1]), int(h[2]); full = len(b"P6\n%d %d\n255\n" % (w_, h_)) + w_ * h_ * 3
            if full is not None and n >= full: return True
        except Exception: pass
        time.sleep(0.003)
    return False
t0 = time.time(); ts = []; i = 0; bad = 0
while time.time() - t0 < secs:
    slot = t0 + i / FPS
    if time.time() < slot: time.sleep(slot - time.time())
    t = time.time() - t0
    p = "%s/f%05d.ppm" % (d, len(ts))
    s.sendall(("screendump %s\n" % p).encode()); until_prompt()
    if wait_file(p): ts.append(t)
    else: bad += 1
    i += 1
s.close()
print("rec: %d incomplete screendumps skipped" % bad)
open(d + "/times.txt", "w").write("\n".join("%.4f" % t for t in ts))
lst = open(d + "/list.txt", "w")
for k, t in enumerate(ts):
    dur = (ts[k + 1] - t) if k + 1 < len(ts) else (secs - t)
    lst.write("file 'f%05d.ppm'\nduration %.4f\n" % (k, max(dur, 0.001)))
lst.write("file 'f%05d.ppm'\n" % (len(ts) - 1)); lst.close()
print("rec: %d screendumps in %.1fs = %.1f fps captured" % (len(ts), secs, len(ts) / secs))
# wallpaper frame rate = frames that differ from the one before in the desktop area (no top bar, dock or icons),
# motion = mean pixel change per second, left = mean/spread of the left-edge strip (a solid band shows as a dark mean)
from PIL import Image, ImageChops, ImageStat
box = (140, 40, 1270, 640); prev = None; uniq = 0; mot = 0.0
for k in range(len(ts)):
    im = Image.open("%s/f%05d.ppm" % (d, k)).convert("RGB")
    cur = im.crop(box)
    if prev is not None:
        df = ImageChops.difference(cur, prev)
        if df.getbbox(): uniq += 1
        mot += sum(ImageStat.Stat(df).mean) / 3
    prev = cur
left = ImageStat.Stat(im.crop((0, 300, 12, 520)).convert("L"))   # left of the desktop icons' labels
print("rec: wallpaper %.1f unique fps (%d changed of %d), motion %.2f levels/s, left strip mean %.0f sd %.0f" %
      (uniq / secs, uniq, len(ts) - 1, mot / secs, left.mean[0], left.stddev[0]))
PY
  ffmpeg -hide_banner -v error -y -f concat -safe 0 -i /dev/shm/rec/list.txt -vf "fps=30,format=yuv420p" \
    -c:v libx264 -preset veryfast -crf 16 -movflags +faststart "$OUT/record.mp4" 2> "$OUT/ffmpeg.log"
  cp /dev/shm/rec/times.txt "$OUT/record-times.txt"
  ffprobe -v error -show_entries stream=width,height,nb_frames -show_entries format=duration -of compact "$OUT/record.mp4" | tee -a "$SUM"
  shot rec-end; qstop
  tr -d '\r' < "$OUT/rec-serial.log" | grep -ao 'YB .*' > "$OUT/rec-yb.txt"
  grep -E '^YB (anim|wallpaper|cpu10s|rec-prep)' "$OUT/rec-yb.txt" | cut -c1-300 | tee -a "$SUM"
  rm -rf "$W" /dev/shm/rec; exit 0
fi
if [ "$MODE" = live ]; then
  mkprobe_iso "$W/probe.iso"
  for b in $(seq 1 "$BOOTS"); do
    run_boot "live-$b" 1500 -drive id=cd,file="$W/probe.iso",if=none,media=cdrom,readonly=on \
      -device ide-cd,bus=sata.1,drive=cd -boot d
  done
  rm -rf "$W"; exit 0
fi

# ------------------------------------------------------------------------------------------------ installed
xorriso -osirrox on -indev "$ISO" -extract /live/filesystem.squashfs "$W/fs.squashfs" >/dev/null 2>&1
D=$W/disk.img; truncate -s 25G "$D"
sudo parted -s "$D" mklabel msdos mkpart primary ext4 1MiB 100% set 1 boot on
LOOP=$(sudo losetup -fP --show "$D"); sleep 1
sudo mkfs.ext4 -q -F -L yathinos "${LOOP}p1"
R=/tmp/calamares-root-bp; sudo mkdir -p $R && sudo mount "${LOOP}p1" $R
sudo unsquashfs -f -no-progress -d $R "$W/fs.squashfs" >/dev/null
rm -f "$W/fs.squashfs"
RU=$(sudo blkid -s UUID -o value "${LOOP}p1")
printf 'UUID=%s / ext4 errors=remount-ro 0 1\n' "$RU" | sudo tee $R/etc/fstab >/dev/null
for m in dev dev/pts sys run; do sudo mount --bind /$m $R/$m; done
sudo mount -t proc proc $R/proc
# the installer's own bootloader step, on "BIOS firmware" (VirtualBox's default): efivars hidden
BLC=$R/usr/sbin/bootloader-config; [ -f $BLC ] || BLC=$R/usr/lib/yathinos/bootloader-config
sudo unshare -m bash -c "mount -t tmpfs tmpfs /sys/firmware && bash $BLC" > "$OUT/bootloader-config.log" 2>&1
tail -5 "$OUT/bootloader-config.log"
sudo chroot $R grub-install --target=i386-pc "$LOOP" --force > "$OUT/grub-install.log" 2>&1
sudo chroot $R update-initramfs -k all -c > "$OUT/initramfs.log" 2>&1
sudo chroot $R grub-mkconfig -o /boot/grub/grub.cfg > "$OUT/grub-mkconfig.log" 2>&1
sudo sed -i 's|root=/dev/loop[0-9p]*|root=UUID='"$RU"'|g' $R/boot/grub/grub.cfg
grep -m3 'linux\s*/boot/vmlinuz' $R/boot/grub/grub.cfg | tee -a "$SUM"
# the person the installer makes, signed in automatically so the desktop (autostart apps) is measured too
sudo chroot $R useradd -m -s /bin/bash -G sudo -c "Yathin" yathin 2>/dev/null || true
echo 'yathin:boot-test-1' | sudo chroot $R chpasswd
sudo mkdir -p $R/var/lib/yathinos && sudo touch $R/var/lib/yathinos/login-policy.done
sudo sed -i -e 's/^#*\s*AutomaticLoginEnable\s*=.*/AutomaticLoginEnable = true/' \
            -e 's/^#*\s*AutomaticLogin\s*=.*/AutomaticLogin = yathin/' $R/etc/gdm3/daemon.conf
grep -q '^AutomaticLogin = yathin' $R/etc/gdm3/daemon.conf || sudo sed -i 's/^\[daemon\]/[daemon]\nAutomaticLoginEnable = true\nAutomaticLogin = yathin/' $R/etc/gdm3/daemon.conf
case "${BOOTPERF_FIX:-}" in
  1|dri2) sudo mkdir -p $R/etc/X11/xorg.conf.d
          printf 'Section "Extensions"\n    Option "DRI2" "Disable"\nEndSection\n' | sudo tee $R/etc/X11/xorg.conf.d/10-yathin-vm-graphics.conf >/dev/null ;;
esac
case "${BOOTPERF_FIX:-}" in sw*) echo 'LIBGL_ALWAYS_SOFTWARE=1' | sudo tee -a $R/etc/environment >/dev/null ;; esac
[ "${BOOTPERF_FIX:-}" = anim ] && add_anim_fix $R
case "${BOOTPERF_FIX:-}" in *novaapi*)
  for f in $R/usr/lib/x86_64-linux-gnu/gstreamer-1.0/libgstvaapi.so; do [ -e "$f" ] && sudo mv "$f" "$f.off"; done ;; esac
[ -n "${BOOTPERF_FIX:-}" ] && say "installed disk: with fix '${BOOTPERF_FIX}'"
sudo install -m755 "$W/yb-probe" $R/usr/local/sbin/yb-probe
sudo install -m644 "$W/yb-probe.service" $R/etc/systemd/system/yb-probe.service
sudo ln -sf ../yb-probe.service $R/etc/systemd/system/multi-user.target.wants/yb-probe.service
sync
for m in proc run sys dev/pts dev; do sudo umount -l $R/$m 2>/dev/null; done
sudo umount $R; sudo losetup -d "$LOOP"
sudo chown "$(id -u):$(id -g)" "$D"
for b in $(seq 1 "$BOOTS"); do
  run_boot "installed-$b" 1200 -drive id=hd,file="$D",if=none,format=raw -device ide-hd,bus=sata.0,drive=hd -boot c
done
rm -rf "$W"
exit 0
