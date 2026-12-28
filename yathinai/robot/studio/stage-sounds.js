/* Robot Studio Stage: a sound library made right here with Web Audio (no recordings from anywhere else), turned into WAV files,
   plus recording from the microphone. YSnd.make(name) -> Promise<{name, data: data URL, dur}> */
(function () {
  "use strict";
  const SR = 22050;
  function wav(buf) {
    const d = buf.getChannelData(0), n = d.length, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)) };
    w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, buf.sampleRate, true); v.setUint32(28, buf.sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
    for (let i = 0; i < n; i++) { const s = Math.max(-1, Math.min(1, d[i])); v.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true) }
    let bin = ""; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 0x8000) bin += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return "data:audio/wav;base64," + btoa(bin);
  }
  function noise(ac, dur) { const b = ac.createBuffer(1, Math.ceil(SR * dur), SR), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(); s.buffer = b; return s }
  function env(ac, g, t0, a, peak, dec) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + dec) }
  function tone(ac, type, f0, f1, t0, dur, peak, dest) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur); env(ac, g, t0, .005, peak || .5, dur); o.connect(g); g.connect(dest || ac.destination); o.start(t0); o.stop(t0 + dur + .05); return o }
  const LIB = {
    Pop: [.15, ac => tone(ac, "sine", 380, 950, 0, .12, .7)],
    Coin: [.45, ac => { tone(ac, "square", 988, 0, 0, .09, .25); tone(ac, "square", 1319, 0, .08, .35, .25) }],
    Jump: [.3, ac => tone(ac, "square", 260, 820, 0, .25, .3)],
    Boing: [.6, ac => { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = "sine"; o.frequency.setValueAtTime(330, 0); o.frequency.exponentialRampToValueAtTime(110, .55); l.frequency.value = 22; lg.gain.value = 50; l.connect(lg); lg.connect(o.frequency); env(ac, g, 0, .01, .7, .55); o.connect(g); g.connect(ac.destination); o.start(); l.start(); o.stop(.6); l.stop(.6) }],
    Laser: [.35, ac => tone(ac, "sawtooth", 1600, 180, 0, .3, .3)],
    Beep: [.25, ac => tone(ac, "sine", 880, 0, 0, .2, .5)],
    Drum: [.45, ac => { tone(ac, "sine", 160, 40, 0, .4, .9); const n = noise(ac, .05), g = ac.createGain(); env(ac, g, 0, .002, .3, .04); n.connect(g); g.connect(ac.destination); n.start() }],
    Snare: [.25, ac => { const n = noise(ac, .25), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = "bandpass"; f.frequency.value = 1800; env(ac, g, 0, .002, .8, .2); n.connect(f); f.connect(g); g.connect(ac.destination); n.start(); tone(ac, "triangle", 200, 120, 0, .1, .3) }],
    Clap: [.2, ac => [0, .012, .024].forEach(t => { const n = noise(ac, .12), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = "highpass"; f.frequency.value = 900; env(ac, g, t, .002, .7, .1); n.connect(f); f.connect(g); g.connect(ac.destination); n.start(t) })],
    Crash: [1.3, ac => { const n = noise(ac, 1.3), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = "highpass"; f.frequency.value = 3000; env(ac, g, 0, .003, .6, 1.2); n.connect(f); f.connect(g); g.connect(ac.destination); n.start() }],
    Whoosh: [.7, ac => { const n = noise(ac, .7), f = ac.createBiquadFilter(), g = ac.createGain(); f.type = "bandpass"; f.Q.value = 2; f.frequency.setValueAtTime(300, 0); f.frequency.exponentialRampToValueAtTime(3000, .6); g.gain.setValueAtTime(.0001, 0); g.gain.exponentialRampToValueAtTime(.8, .3); g.gain.exponentialRampToValueAtTime(.0001, .68); n.connect(f); f.connect(g); g.connect(ac.destination); n.start() }],
    Engine: [1.4, ac => { const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(), l = ac.createOscillator(), lg = ac.createGain(); o.type = "sawtooth"; o.frequency.setValueAtTime(55, 0); o.frequency.linearRampToValueAtTime(120, 1); o.frequency.linearRampToValueAtTime(95, 1.35); l.frequency.value = 28; lg.gain.value = 8; l.connect(lg); lg.connect(o.frequency); f.type = "lowpass"; f.frequency.value = 700; g.gain.setValueAtTime(.0001, 0); g.gain.exponentialRampToValueAtTime(.5, .1); g.gain.setValueAtTime(.5, 1.2); g.gain.exponentialRampToValueAtTime(.0001, 1.38); o.connect(f); f.connect(g); g.connect(ac.destination); o.start(); l.start(); o.stop(1.4); l.stop(1.4) }],
    Siren: [1.6, ac => { const o = ac.createOscillator(), g = ac.createGain(); o.type = "triangle"; [0, .4, .8, 1.2].forEach(t => { o.frequency.setValueAtTime(650, t); o.frequency.linearRampToValueAtTime(1000, t + .2); o.frequency.linearRampToValueAtTime(650, t + .4) }); g.gain.value = .35; o.connect(g); g.connect(ac.destination); o.start(); o.stop(1.6) }],
    Win: [1, ac => [523, 659, 784, 1047].forEach((f, i) => tone(ac, "square", f, 0, i * .12, i === 3 ? .5 : .12, .22))],
    Lose: [1, ac => [392, 330, 262, 196].forEach((f, i) => tone(ac, "triangle", f, 0, i * .2, .25, .4))],
    Magic: [1, ac => [1047, 1319, 1568, 2093, 2637].forEach((f, i) => tone(ac, "sine", f, 0, i * .07, .5, .18))],
    Click: [.06, ac => { const n = noise(ac, .03), g = ac.createGain(); env(ac, g, 0, .001, .6, .025); n.connect(g); g.connect(ac.destination); n.start() }]
  };
  async function make(name) {
    const L = LIB[name]; if (!L) throw new Error("no sound " + name);
    const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, ac = new OAC(1, Math.ceil(SR * L[0]), SR);
    L[1](ac); const buf = await ac.startRendering();
    return { name, data: wav(buf), dur: L[0] };
  }
  // record from the microphone (up to `max` seconds); resolves {data, dur} or null
  function record(max, onTick) {
    let rec = null, stream = null, chunks = [], t0 = 0, timer = null;
    const p = new Promise(async (res, rej) => {
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) } catch (e) { return rej(new Error("The microphone isn't allowed. Allow it in the browser's site settings.")) }
      try { rec = new MediaRecorder(stream) } catch (e) { stream.getTracks().forEach(t => t.stop()); return rej(new Error("This browser can't record.")) }
      rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data) };
      rec.onstop = () => {
        clearInterval(timer); stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" }), dur = (performance.now() - t0) / 1000;
        if (!blob.size) return res(null);
        const fr = new FileReader(); fr.onload = () => res({ data: fr.result, dur }); fr.onerror = () => res(null); fr.readAsDataURL(blob);
      };
      t0 = performance.now(); rec.start(); timer = setInterval(() => { const s = (performance.now() - t0) / 1000; if (onTick) onTick(s); if (s >= max) ctl.stop() }, 100);
    });
    const ctl = { done: p, stop() { try { if (rec && rec.state !== "inactive") rec.stop() } catch (e) { } } };
    return ctl;
  }
  window.YSnd = { names: Object.keys(LIB), make, record, wav };
})();
