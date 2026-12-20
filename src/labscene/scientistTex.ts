// Procedural surface detail for Dr. Wire: skin (pores, colour variation, flush on the cheeks), stubble on the jaw, hair strands,
// and woven-cloth bump maps for the lab coat and trousers. Drawn in code, so nothing is downloaded.
// A seeded generator keeps his freckles, stubble and hair identical on every load (a person, not a new random face per visit).
import * as THREE from 'three';

const make = (w: number, h: number, srgb: boolean, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, repeat?: [number, number]) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); if (c) draw(c, w, h);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (repeat) t.repeat.set(repeat[0], repeat[1]); return t;
};
let seed = 0x2f6e2b1;
const rand = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let z = Math.imul(seed ^ (seed >>> 15), 1 | seed); z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z; return ((z ^ (z >>> 14)) >>> 0) / 4294967296; };
const rnd = (a: number, b: number) => a + rand() * (b - a);
const blob = (c: CanvasRenderingContext2D, x: number, y: number, r: number, inner: string) => {
  const g = c.createRadialGradient(x, y, 1, x, y, r); g.addColorStop(0, inner); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
};

/** Skin colour map for the head sphere (front of the face is at u = 0.25). 1024×512 so pores/age detail survive a close camera. */
export function skinTexture(): THREE.CanvasTexture {
  return make(1024, 512, true, (c, w, h) => {
    c.fillStyle = '#e0ab86'; c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,214,180,0.25)'); g.addColorStop(0.55, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(120,70,50,0.18)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    // large, very soft tonal unevenness so the head is not one flat colour
    for (let i = 0; i < 90; i++) blob(c, rnd(0, w), rnd(0, h), rnd(40, 130), rand() < 0.5 ? 'rgba(190,120,85,0.07)' : 'rgba(255,225,195,0.07)');
    for (const sx of [-1, 1]) {
      blob(c, w * (0.25 + sx * 0.055), h * 0.6, 68, 'rgba(226,120,110,0.34)');        // cheek flush
      blob(c, w * (0.25 + sx * 0.042), h * 0.47, 34, 'rgba(150,95,75,0.16)');          // eye-socket shading
      blob(c, w * (0.25 + sx * 0.075), h * 0.52, 30, 'rgba(255,228,200,0.13)');        // cheekbone highlight
      // nasolabial fold: a faint curved crease from nose wing toward the mouth corner
      c.strokeStyle = 'rgba(140,85,62,0.20)'; c.lineWidth = 3; c.beginPath();
      c.moveTo(w * (0.25 + sx * 0.018), h * 0.615); c.quadraticCurveTo(w * (0.25 + sx * 0.038), h * 0.68, w * (0.25 + sx * 0.03), h * 0.72); c.stroke();
    }
    blob(c, w * 0.25, h * 0.56, 32, 'rgba(214,120,100,0.3)');                          // nose warmth
    blob(c, w * 0.25, h * 0.38, 90, 'rgba(255,232,205,0.12)');                         // forehead sheen zone
    // faint horizontal forehead lines (forties, not a teenager)
    c.strokeStyle = 'rgba(150,95,70,0.13)'; c.lineWidth = 2;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(w * 0.19, h * (0.33 + i * 0.028)); c.quadraticCurveTo(w * 0.25, h * (0.322 + i * 0.028), w * 0.31, h * (0.33 + i * 0.028)); c.stroke(); }
    for (let i = 0; i < 16000; i++) { const a = rand() * 0.1; c.fillStyle = rand() < 0.6 ? `rgba(140,85,60,${a})` : `rgba(255,235,215,${a})`; c.fillRect(rnd(0, w), rnd(0, h), rnd(0.6, 1.8), rnd(0.6, 1.8)); }
    // sparse freckles/moles across nose and cheeks, a couple elsewhere
    for (let i = 0; i < 260; i++) { const x = w * 0.25 + (rand() + rand() - 1) * w * 0.075, y = h * rnd(0.52, 0.66); c.fillStyle = `rgba(120,72,48,${rnd(0.12, 0.4)})`; c.beginPath(); c.arc(x, y, rnd(0.7, 1.9), 0, Math.PI * 2); c.fill(); }
    for (let i = 0; i < 14; i++) { c.fillStyle = `rgba(105,62,42,${rnd(0.25, 0.5)})`; c.beginPath(); c.arc(rnd(0, w), rnd(h * 0.3, h * 0.85), rnd(1.2, 2.6), 0, Math.PI * 2); c.fill(); }
  });
}
/** Roughness variation for skin: darker = smoother/shinier (T-zone, nose, lips area), paler = matte cheeks/jaw. */
export function skinRoughnessTexture(): THREE.CanvasTexture {
  return make(512, 256, false, (c, w, h) => {
    c.fillStyle = '#9a9a9a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) blob(c, rnd(0, w), rnd(0, h), rnd(24, 80), rand() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)');
    blob(c, w * 0.25, h * 0.4, 70, 'rgba(40,40,40,0.35)');                             // forehead
    blob(c, w * 0.25, h * 0.56, 26, 'rgba(30,30,30,0.45)');                            // nose bridge/tip
    for (const sx of [-1, 1]) blob(c, w * (0.25 + sx * 0.06), h * 0.62, 44, 'rgba(235,235,235,0.22)');  // matte cheeks
    for (let i = 0; i < 6000; i++) { const v = Math.floor(rnd(110, 200)); c.fillStyle = `rgba(${v},${v},${v},0.35)`; c.fillRect(rnd(0, w), rnd(0, h), 1.4, 1.4); }
  });
}
/** Jaw colour map: skin with a five o'clock shadow, denser low on the chin, fading up the cheek. */
export function jawTexture(): THREE.CanvasTexture {
  return make(512, 256, true, (c, w, h) => {
    c.fillStyle = '#dca580'; c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,220,190,0.15)'); g.addColorStop(1, 'rgba(110,70,52,0.22)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 17000; i++) {
      const y = h * (0.3 + 0.7 * Math.pow(rand(), 0.7));                                // bias toward the chin
      const fade = (y / h - 0.3) / 0.7;
      c.fillStyle = `rgba(60,44,36,${rnd(0.02, 0.05 + fade * 0.13)})`; c.fillRect(rnd(0, w), y, 1, rnd(1.2, 3));
    }
    for (let i = 0; i < 2600; i++) { c.fillStyle = `rgba(150,90,64,${rnd(0.02, 0.08)})`; c.fillRect(rnd(0, w), rnd(0, h), 1.6, 1.6); }
    blob(c, w * 0.25, h * 0.52, 30, 'rgba(190,105,92,0.20)');                          // warmth under the lower lip
  });
}
/** Dark brown hair with fine strands, darker roots and a few grey flecks. */
export function hairTexture(): THREE.CanvasTexture {
  return make(512, 512, true, (c, w, h) => {
    c.fillStyle = '#3a2a20'; c.fillRect(0, 0, w, h);
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(10,6,4,0.45)'); g.addColorStop(0.45, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(120,88,62,0.18)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      const x = rnd(0, w), y = rnd(-20, h), l = rnd(50, 220), grey = rand() < 0.035;
      c.strokeStyle = grey ? `rgba(185,180,172,${rnd(0.25, 0.55)})` : rand() < 0.5 ? `rgba(98,70,50,${rnd(0.15, 0.5)})` : `rgba(18,12,9,${rnd(0.2, 0.6)})`;
      c.lineWidth = rnd(0.6, 1.7); c.beginPath(); c.moveTo(x, y);
      c.quadraticCurveTo(x + rnd(-7, 7), y + l * 0.5, x + rnd(-11, 11), y + l); c.stroke();
    }
  });
}
/** Alpha strand card for the fringe/sideburns: tapered strands hanging from the top edge, transparent between them. */
export function hairAlphaTexture(): THREE.CanvasTexture {
  return make(128, 128, true, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) {
      const x = rnd(2, w - 2), len = h * rnd(0.55, 1), sway = rnd(-7, 7);
      c.strokeStyle = rand() < 0.06 ? `rgba(175,170,162,${rnd(0.6, 0.95)})` : `rgba(${Math.floor(rnd(38, 74))},${Math.floor(rnd(26, 50))},${Math.floor(rnd(18, 36))},${rnd(0.75, 1)})`;
      c.lineWidth = rnd(1.1, 2.6); c.beginPath(); c.moveTo(x, -2);
      c.quadraticCurveTo(x + sway * 0.4, len * 0.55, x + sway, len); c.stroke();
    }
    // solid root band so the card edge never shows against the hair shell
    const g = c.createLinearGradient(0, 0, 0, h * 0.3); g.addColorStop(0, 'rgba(44,31,23,1)'); g.addColorStop(1, 'rgba(44,31,23,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h * 0.3);
  });
}
/** Iris colour map for a circle geometry: radial fibres, darker limbal edge, warm collarette. */
export function irisTexture(): THREE.CanvasTexture {
  return make(128, 128, true, (c, w, h) => {
    const cx = w / 2, cy = h / 2;
    const g = c.createRadialGradient(cx, cy, 4, cx, cy, 62);
    g.addColorStop(0, '#7a5230'); g.addColorStop(0.45, '#5f3d22'); g.addColorStop(0.85, '#46301e'); g.addColorStop(1, '#241812');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) {
      const a = rnd(0, Math.PI * 2), r0 = rnd(10, 26), r1 = rnd(38, 61);
      c.strokeStyle = rand() < 0.5 ? `rgba(168,118,70,${rnd(0.15, 0.5)})` : `rgba(28,18,10,${rnd(0.2, 0.55)})`;
      c.lineWidth = rnd(0.6, 1.5); c.beginPath();
      c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a + rnd(-0.05, 0.05)) * r1, cy + Math.sin(a + rnd(-0.05, 0.05)) * r1); c.stroke();
    }
    c.strokeStyle = 'rgba(196,144,88,0.55)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, 24, 0, Math.PI * 2); c.stroke();
  });
}
/** Lab-coat bump: plain weave under long vertical drape folds and soft horizontal creases. Periodic in x so the cylinder seam matches. */
export function coatFoldBump(): THREE.CanvasTexture {
  return make(512, 512, false, (c, w, h) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, w, h);
    // drape folds: sum of integer-frequency sines (seamless), stronger toward the hem (canvas bottom = coat bottom)
    const img = c.getImageData(0, 0, w, h), d = img.data;
    for (let y = 0; y < h; y++) {
      const v = y / h, amp = 16 + v * 46, crease = Math.exp(-Math.pow((v - 0.52) / 0.05, 2)) * -18 + Math.exp(-Math.pow((v - 0.86) / 0.035, 2)) * -12;
      for (let x = 0; x < w; x++) {
        const u = (x / w) * Math.PI * 2;
        const fold = Math.sin(u * 7 + Math.sin(v * 3.1) * 0.7) * 0.55 + Math.sin(u * 13 + 1.7 + v * 2.2) * 0.3 + Math.sin(u * 23 + 4.1) * 0.15;
        const weave = ((x + y) >> 1) % 2 ? 7 : -7;
        const val = Math.max(0, Math.min(255, 128 + fold * amp + crease + weave));
        const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = val; d[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
    // stitched hem line near the bottom, dashed
    c.strokeStyle = 'rgba(52,52,52,0.8)'; c.lineWidth = 2; c.setLineDash([7, 5]);
    c.beginPath(); c.moveTo(0, h * 0.955); c.lineTo(w, h * 0.955); c.stroke(); c.setLineDash([]);
  }, [2, 1]);
}
/** Plain-weave bump for cotton and trousers. */
export function weaveBump(repeat: [number, number], folds = 0): THREE.CanvasTexture {
  return make(256, 256, false, (c, w, h) => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { const a = ((x + y) / 3) % 2 ? 148 : 110; c.fillStyle = `rgb(${a},${a},${a})`; c.fillRect(x, y, 3, 3); }
    for (let i = 0; i < folds; i++) { const x = rnd(0, w); const g = c.createLinearGradient(x - 14, 0, x + 14, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, `rgba(${rand() < 0.5 ? '255,255,255' : '0,0,0'},0.26)`); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - 14, 0, 28, h); }
    // a pressed crease line down the middle (trouser front / shirt placket edge)
    const g2 = c.createLinearGradient(w / 2 - 5, 0, w / 2 + 5, 0);
    g2.addColorStop(0, 'rgba(0,0,0,0)'); g2.addColorStop(0.5, 'rgba(255,255,255,0.30)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g2; c.fillRect(w / 2 - 5, 0, 10, h);
  }, repeat);
}
