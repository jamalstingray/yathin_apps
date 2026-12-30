/* Edizor "Simple mode" compositor: a Canvas 2D stand-in for the WebGL2 renderer, used on devices without
   WebGL 2 (no GPU, many school Chromebooks, virtual machines) or when the page is opened with ?lite=1.
   Same interface as Renderer in render.js (size, upload, has, drop, dropExcept, render), so the preview and
   the export draw through it unchanged. Videos, pictures and text keep their fit, zoom, position, rotation and
   opacity; moves, zooms, flashes, dips, fades, blur, colour, wipes, letterbox and vignette work; effects that
   need shaders are skipped (onSkip is called once so the app can say so). */
const mk = (w, h) => typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h });
// passes Simple mode can draw (by kind number, see K in effects.js); the rest are skipped
const OK = new Set([0, 1, 2, 3, 4, 9, 10, 12, 21, 22]);
// shader-only passes that are only a finishing touch of a move/transition (zoom blur, RGB split): skipped quietly
const QUIET = new Set([5, 25, 36]);

export class Renderer2D {
  constructor(canvas) {
    this.c = canvas; this.lite = true;
    const x = canvas.getContext('2d', { alpha: false });
    if (!x) throw new Error('This canvas can’t draw (2D not available).');
    this.x = x; this.tex = new Map(); this.w = 0; this.h = 0; this.gl = null; this.skipped = new Set(); this.onSkip = null;
    this.A = mk(2, 2); this.B = mk(2, 2); this.ax = this.A.getContext('2d'); this.bx = this.B.getContext('2d');
  }
  size(w, h) {
    w = Math.max(2, Math.round(w)); h = Math.max(2, Math.round(h)); if (w === this.w && h === this.h) return;
    this.w = w; this.h = h; if (this.c.width !== w) this.c.width = w; if (this.c.height !== h) this.c.height = h;
    for (const k of ['A', 'B']) { this[k].width = w; this[k].height = h }
  }
  // keep a drawable copy of the source. Live sources (a <video> or a text canvas, ver == null) are drawn straight from the element;
  // frames that get closed after this call (WebCodecs VideoFrames in the export) or still pictures are copied once per version.
  upload(key, src, ver) {
    let r = this.tex.get(key); if (!r) { r = { img: null, copy: null, ver: null, ok: false }; this.tex.set(key, r) }
    if (src && (ver == null || r.ver !== ver)) {
      try {
        const live = ver == null && !(typeof VideoFrame !== 'undefined' && src instanceof VideoFrame);
        if (live) { r.img = src } else {
          const w = src.displayWidth || src.videoWidth || src.naturalWidth || src.width, h = src.displayHeight || src.videoHeight || src.naturalHeight || src.height;
          if (!w || !h) throw new Error('empty source');
          if (!r.copy || r.copy.width !== w || r.copy.height !== h) r.copy = mk(w, h);
          const cx = r.copy.getContext('2d'); cx.clearRect(0, 0, w, h); cx.drawImage(src, 0, 0, w, h); r.img = r.copy;
        }
        r.ver = ver; r.ok = true;
      } catch (e) { if (!r.ok) return null }
    }
    return r.ok ? r : null;
  }
  has(key) { const r = this.tex.get(key); return !!(r && r.ok) }
  drop(key) { this.tex.delete(key) }
  dropExcept(keep) { for (const k of [...this.tex.keys()]) if (!keep.has(k)) this.drop(k) }
  skip(k) { if (this.skipped.has(k)) return; this.skipped.add(k); if (this.onSkip) try { this.onSkip(k) } catch (e) { } }
  // draw r.img fitted like the FIT shader into ctx (cleared, W×H)
  fit(ctx, img, L) {
    const W = this.w, H = this.h, x = L.xf || {}, rot = ((Math.round((L.rot || 0) / 90) % 4) + 4) % 4;
    const iw = img.displayWidth || img.videoWidth || img.width, ih = img.displayHeight || img.videoHeight || img.height; if (!iw || !ih) return;
    const w0 = L.sw || iw, h0 = L.sh || ih, sw = rot % 2 ? h0 : w0, sh = rot % 2 ? w0 : h0; // L.sw/L.sh are the source's own size (like render.js); sw/sh = size after rotation
    let RW = W, RH = H, bx = W / 2, by = H / 2; const cl = x.cell;
    ctx.save();
    if (cl && cl[2] > 0) { const g = 1.5, ox = cl[0] * W, oy = cl[1] * H; RW = cl[2] * W; RH = cl[3] * H; bx = ox + RW / 2; by = oy + RH / 2; ctx.beginPath(); ctx.rect(ox + g, oy + g, RW - 2 * g, RH - 2 * g); ctx.clip() }
    const s = x.s == null ? 1 : x.s; let dw, dh;
    if (L.fit === 'fill') { dw = RW * s; dh = RH * s } else { const k = L.fit === 'cover' ? Math.max(RW / sw, RH / sh) : Math.min(RW / sw, RH / sh); dw = sw * k * s; dh = sh * k * s }
    ctx.globalAlpha = x.op == null ? 1 : Math.max(0, Math.min(1, x.op));
    ctx.translate(bx + (x.x || 0) * RW, by + (x.y || 0) * RH); ctx.rotate(-(x.r || 0) * Math.PI / 180);
    if (rot) { ctx.rotate(rot * Math.PI / 2); if (rot % 2) [dw, dh] = [dh, dw] }
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.restore();
  }
  // one pass on the layer held in A (with its context ax). Returns false when the pass can't be drawn here.
  pass(ps) {
    const W = this.w, H = this.h, a = ps.a || [0, 0, 0, 0], b = ps.b || [0, 0, 0, 0], k = ps.k, ax = this.ax, bx = this.bx;
    const toB = (fn) => { bx.setTransform(1, 0, 0, 1, 0, 0); bx.globalAlpha = 1; bx.filter = 'none'; bx.globalCompositeOperation = 'source-over'; bx.clearRect(0, 0, W, H); fn(bx); bx.filter = 'none';
      [this.A, this.B] = [this.B, this.A]; [this.ax, this.bx] = [this.bx, this.ax] };
    if (k === 0) return true;
    if (k === 1) { // zoom / move / rotate the layer (the XF pass)
      const s = Math.max(.001, a[0] == null ? 1 : a[0]), AR = W / H; const src = this.A;
      toB(c => { c.translate(W / 2 + s * (a[1] || 0) * W, H / 2 + s * (a[2] || 0) * H); c.rotate(-(a[3] || 0)); c.scale(s, s); c.drawImage(src, -W / 2, -H / 2, W, H) }); return true;
    }
    if (k === 12) { const m = Math.round(a[0] || 0), src = this.A; if (m > 1) return false; toB(c => { if (m === 0) { c.translate(W, 0); c.scale(-1, 1) } else { c.translate(0, H); c.scale(1, -1) } c.drawImage(src, 0, 0) }); return true }
    if (k === 2) { // colour: brightness, contrast, saturation, hue, invert, sepia
      const f = []; if (a[0]) f.push(`brightness(${Math.max(0, 1 + a[0] * 1.6)})`); if (a[1] != null && a[1] !== 1) f.push(`contrast(${Math.max(0, a[1])})`); if (a[2] != null && a[2] !== 1) f.push(`saturate(${Math.max(0, a[2])})`);
      if (a[3]) f.push(`hue-rotate(${a[3]}rad)`); if (b[1]) f.push(`invert(${Math.min(1, b[1])})`); if (b[2]) f.push(`sepia(${Math.min(1, b[2])})`);
      if (!f.length) return true; const src = this.A; toB(c => { c.filter = f.join(' '); c.drawImage(src, 0, 0) }); return true;
    }
    if (k === 4) { // blur (soft or directional, drawn as a soft blur)
      const px = (a[0] || 0) * Math.max(W, H) / 1280 * .5; if (px < .5) return true; const src = this.A; toB(c => { c.filter = `blur(${px.toFixed(1)}px)`; c.drawImage(src, 0, 0) }); return true;
    }
    if (k === 3) { // flash / dip to a colour, over the layer's own pixels only
      const amt = Math.max(0, a[0] || 0); if (amt <= 0) return true; const c3 = ps.c || [1, 1, 1];
      ax.save(); ax.globalCompositeOperation = b[0] > .5 ? 'lighter' : 'source-atop'; ax.globalAlpha = Math.min(1, amt); ax.fillStyle = `rgb(${c3.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255)).join(',')})`; ax.fillRect(0, 0, W, H); ax.restore(); return true;
    }
    if (k === 21) { this.op *= Math.max(0, Math.min(1, a[0])); return true }
    if (k === 9) { const bh = (a[0] || 0) * H; ax.save(); ax.fillStyle = '#000'; ax.fillRect(0, 0, W, bh); ax.fillRect(0, H - bh, W, bh); ax.restore(); return true }
    if (k === 10) { const AR = W / H, r0 = (a[1] || 0) * H, r1 = ((a[1] || 0) + .55) * H; ax.save(); ax.globalCompositeOperation = 'source-atop'; const g = ax.createRadialGradient(W / 2, H / 2, r0, W / 2, H / 2, Math.max(r0 + 1, r1));
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${Math.min(1, a[0] || 0)})`); ax.fillStyle = g; ax.fillRect(0, 0, W, H); ax.restore(); return true }
    if (k === 22) { // wipes: left/right/up/down and circle
      const m = Math.round(a[1] || 0), s = a[2] || 0, pr = (a[0] || 0) * (1 + s) - s / 2; if (m > 4) return false;
      ax.save(); ax.globalCompositeOperation = 'destination-in'; ax.beginPath(); const p = Math.max(0, Math.min(1, pr));
      if (m === 0) ax.rect(0, 0, W * p, H); else if (m === 1) ax.rect(W * (1 - p), 0, W * p, H); else if (m === 2) ax.rect(0, 0, W, H * p); else if (m === 3) ax.rect(0, H * (1 - p), W, H * p);
      else { const R = Math.hypot(W, H) / 2 * p; ax.arc(W / 2, H / 2, Math.max(0, R), 0, Math.PI * 2) }
      ax.fillStyle = '#000'; ax.fill(); ax.restore(); return true;
    }
    return false;
  }
  // layers: [{key, src, ver, sw, sh, rot, fit, xf:{x,y,s,r,op,cell}, passes}], t = time (s)
  render(layers, t = 0, bg = [0, 0, 0]) {
    const W = this.w, H = this.h, x = this.x;
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
    x.fillStyle = `rgb(${bg.map(v => Math.round(v * 255)).join(',')})`; x.fillRect(0, 0, W, H);
    for (const L of layers) {
      const tr = this.upload(L.key, L.src, L.ver); if (!tr || !tr.img) continue;
      const ax = this.ax; ax.setTransform(1, 0, 0, 1, 0, 0); ax.globalAlpha = 1; ax.globalCompositeOperation = 'source-over'; ax.filter = 'none'; ax.clearRect(0, 0, W, H);
      this.fit(ax, tr.img, L); this.op = 1;
      for (const ps of L.passes || []) { if (!ps || ps.k == null) continue; let done = false; try { done = OK.has(ps.k) && this.pass(ps) } catch (e) { done = false } if (!done && !QUIET.has(ps.k)) this.skip(ps.k) }
      if (this.op <= 0) continue;
      x.globalAlpha = Math.min(1, this.op); x.drawImage(this.A, 0, 0); x.globalAlpha = 1;
    }
  }
}
