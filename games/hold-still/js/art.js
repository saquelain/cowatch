/*
 * Canvas-drawn art for the museum: the paintings on the walls, the masterpieces you steal,
 * and the little plaques in front of each pedestal. Everything is drawn in the same
 * flat cartoon style with dark ink outlines.
 */
const INK = '#231a33';

function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function blob(x, cx, cy, rx, ry, fill, lw = 6) {
  x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  x.fillStyle = fill; x.fill(); x.lineWidth = lw; x.strokeStyle = INK; x.stroke();
}
function poly(x, pts, fill, lw = 6) {
  x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath();
  x.fillStyle = fill; x.fill(); x.lineWidth = lw; x.strokeStyle = INK; x.lineJoin = 'round'; x.stroke();
}
function eyes(x, cx, cy, gap, r = 9) {
  for (const s of [-1, 1]) { blob(x, cx + s * gap, cy, r, r * 1.15, '#fff', 4); x.beginPath(); x.arc(cx + s * gap + 2, cy + 2, r * 0.45, 0, 7); x.fillStyle = INK; x.fill(); }
}
function bg(x, w, h, top, bottom) {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, top); g.addColorStop(1, bottom);
  x.fillStyle = g; x.fillRect(0, 0, w, h);
}
// brush texture so it reads as paint, not vector art
function strokes(x, w, h, r, n = 60, alpha = 0.06) {
  x.save(); x.globalAlpha = alpha; x.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    x.strokeStyle = r() < 0.5 ? '#fff' : '#000'; x.lineWidth = 3 + r() * 8;
    const px = r() * w, py = r() * h; x.beginPath(); x.moveTo(px, py); x.lineTo(px + (r() - 0.5) * 60, py + (r() - 0.5) * 20); x.stroke();
  }
  x.restore();
}

// ---- masterpieces (the paintings you steal) --------------------------------
export const MASTERPIECES = [
  { id: 'duck', name: 'Duck with a Pearl Earring' },
  { id: 'cat', name: 'His Majesty the Cat' },
  { id: 'banana', name: 'Banana Lisa' },
  { id: 'pizza', name: 'The Last Slice' },
  { id: 'potato', name: 'Portrait of a Potato' },
  { id: 'goose', name: 'The Scream of the Goose' },
  { id: 'fries', name: 'Starry Fry-day' },
  { id: 'toast', name: 'The Birth of Toast' },
];

const SUBJECT = {
  duck(x, w, h) {
    bg(x, w, h, '#2b4a5e', '#10202a');
    blob(x, w * 0.5, h * 0.92, w * 0.42, h * 0.3, '#3a5f8a');                      // shoulders / scarf
    blob(x, w * 0.5, h * 0.5, w * 0.3, h * 0.3, '#ffd23c');                          // head
    poly(x, [[w * 0.66, h * 0.52], [w * 0.9, h * 0.56], [w * 0.66, h * 0.62]], '#ff8a1f'); // beak
    blob(x, w * 0.36, h * 0.24, w * 0.22, h * 0.12, '#3f7fd0');                      // turban
    blob(x, w * 0.24, h * 0.2, w * 0.08, h * 0.12, '#ffd96b');
    eyes(x, w * 0.53, h * 0.44, 0, 12);
    blob(x, w * 0.4, h * 0.68, 11, 13, '#f8f4ec', 4);                                 // the pearl
  },
  cat(x, w, h) {
    bg(x, w, h, '#7a2f45', '#3c1424');
    blob(x, w * 0.5, h * 0.95, w * 0.45, h * 0.3, '#c8343f');
    poly(x, [[w * 0.25, h * 0.36], [w * 0.3, h * 0.12], [w * 0.42, h * 0.3]], '#f2a24a');
    poly(x, [[w * 0.75, h * 0.36], [w * 0.7, h * 0.12], [w * 0.58, h * 0.3]], '#f2a24a');
    blob(x, w * 0.5, h * 0.5, w * 0.28, h * 0.25, '#f2a24a');
    poly(x, [[w * 0.36, h * 0.24], [w * 0.4, h * 0.08], [w * 0.5, h * 0.2], [w * 0.6, h * 0.08], [w * 0.64, h * 0.24]], '#ffc93c');
    eyes(x, w * 0.5, h * 0.47, w * 0.09, 10);
    poly(x, [[w * 0.47, h * 0.57], [w * 0.53, h * 0.57], [w * 0.5, h * 0.61]], '#ff8aa0', 4);
    x.strokeStyle = INK; x.lineWidth = 3;
    for (const s of [-1, 1]) for (const dy of [0, 10]) { x.beginPath(); x.moveTo(w * 0.5 + s * 22, h * 0.6 + dy); x.lineTo(w * 0.5 + s * 70, h * 0.56 + dy * 1.6); x.stroke(); }
  },
  banana(x, w, h) {
    bg(x, w, h, '#6a7a4a', '#2a3020');
    blob(x, w * 0.5, h * 0.98, w * 0.42, h * 0.32, '#3a2a24');
    x.save(); x.translate(w * 0.5, h * 0.48); x.rotate(-0.25);
    blob(x, 0, 0, w * 0.17, h * 0.34, '#ffd93c'); x.restore();
    poly(x, [[w * 0.53, h * 0.12], [w * 0.58, h * 0.06], [w * 0.6, h * 0.14]], '#6a4a2a', 4);
    eyes(x, w * 0.5, h * 0.42, w * 0.06, 8);
    x.strokeStyle = INK; x.lineWidth = 4; x.beginPath(); x.arc(w * 0.5, h * 0.52, 14, 0.2, Math.PI - 0.2); x.stroke(); // the famous smile
  },
  pizza(x, w, h) {
    bg(x, w, h, '#f2d6a0', '#d9a861');
    blob(x, w * 0.5, h * 0.84, w * 0.36, h * 0.07, '#f4efe6');
    poly(x, [[w * 0.22, h * 0.3], [w * 0.78, h * 0.3], [w * 0.5, h * 0.82]], '#ffcf5a');
    blob(x, w * 0.5, h * 0.3, w * 0.29, h * 0.05, '#c98a3a');
    [[0.4, 0.42], [0.58, 0.45], [0.5, 0.6], [0.45, 0.52]].forEach(([a, b]) => blob(x, w * a, h * b, 13, 13, '#d9433f', 4));
    x.font = `bold ${Math.round(h * 0.07)}px serif`; x.fillStyle = INK; x.textAlign = 'center'; x.fillText('1 / 8', w * 0.5, h * 0.95);
  },
  potato(x, w, h) {
    bg(x, w, h, '#4a6a8a', '#22324a');
    blob(x, w * 0.5, h * 0.95, w * 0.4, h * 0.28, '#2f2a3a');
    blob(x, w * 0.5, h * 0.52, w * 0.27, h * 0.3, '#c8955a');
    [[0.4, 0.4], [0.6, 0.62], [0.45, 0.7]].forEach(([a, b]) => blob(x, w * a, h * b, 5, 4, '#9a6a3a', 2));
    eyes(x, w * 0.5, h * 0.45, w * 0.08, 9);
    blob(x, w * 0.5, h * 0.17, w * 0.2, h * 0.05, '#2f2a3a'); blob(x, w * 0.5, h * 0.1, w * 0.12, h * 0.08, '#2f2a3a');
  },
  goose(x, w, h) {
    const g = x.createLinearGradient(0, 0, 0, h); ['#ff7a3d', '#ffb347', '#3f7fd0', '#22324a'].forEach((c, i) => g.addColorStop(i / 3, c));
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.strokeStyle = 'rgba(35,26,51,0.5)'; x.lineWidth = 6;
    for (let i = 0; i < 6; i++) { x.beginPath(); x.moveTo(0, h * (0.15 + i * 0.12)); x.bezierCurveTo(w * 0.3, h * (0.05 + i * 0.12), w * 0.7, h * (0.3 + i * 0.12), w, h * (0.15 + i * 0.12)); x.stroke(); }
    poly(x, [[0, h * 0.8], [w, h * 0.55], [w, h * 0.65], [0, h * 0.9]], '#8a5a34');
    blob(x, w * 0.45, h * 0.75, w * 0.12, h * 0.16, '#f4efe6');
    blob(x, w * 0.45, h * 0.42, w * 0.11, h * 0.15, '#f4efe6');
    blob(x, w * 0.45, h * 0.47, 9, 14, INK, 2);                                         // screaming mouth
    eyes(x, w * 0.45, h * 0.36, 14, 7);
    for (const s of [-1, 1]) blob(x, w * 0.45 + s * w * 0.13, h * 0.4, 9, 20, '#f4efe6', 4);
  },
  fries(x, w, h) {
    bg(x, w, h, '#1c2f6a', '#0c1534');
    x.strokeStyle = '#7fb0ff'; x.lineWidth = 7;
    for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(w * (0.15 + i * 0.13), h * 0.3, 18 + (i % 3) * 8, i, i + 4.5); x.stroke(); }
    [[0.2, 0.14], [0.8, 0.12], [0.62, 0.22]].forEach(([a, b]) => blob(x, w * a, h * b, 13, 13, '#ffe36b', 4));
    poly(x, [[w * 0.32, h * 0.95], [w * 0.68, h * 0.95], [w * 0.74, h * 0.62], [w * 0.26, h * 0.62]], '#e0344a');
    for (let i = 0; i < 7; i++) poly(x, [[w * (0.3 + i * 0.065), h * 0.64], [w * (0.33 + i * 0.065), h * 0.64], [w * (0.33 + i * 0.065 + (i % 2) * 0.02), h * 0.42], [w * (0.3 + i * 0.065), h * 0.44]], '#ffd23c', 4);
  },
  toast(x, w, h) {
    bg(x, w, h, '#8fd0e8', '#3f9fc8');
    poly(x, [[0, h * 0.85], [w, h * 0.85], [w, h], [0, h]], '#3a78d8');
    blob(x, w * 0.5, h * 0.86, w * 0.3, h * 0.06, '#ffc8d8');                      // the shell
    poly(x, [[w * 0.36, h * 0.82], [w * 0.36, h * 0.38], [w * 0.4, h * 0.3], [w * 0.6, h * 0.3], [w * 0.64, h * 0.38], [w * 0.64, h * 0.82]], '#e0a85a');
    poly(x, [[w * 0.39, h * 0.78], [w * 0.39, h * 0.4], [w * 0.61, h * 0.4], [w * 0.61, h * 0.78]], '#ffe7b0', 3);
    eyes(x, w * 0.5, h * 0.52, w * 0.05, 8);
    blob(x, w * 0.75, h * 0.25, 22, 10, '#fff', 3); blob(x, w * 0.25, h * 0.2, 26, 11, '#fff', 3);
  },
};

export function drawMasterpiece(id, w = 320, h = 400) {
  const c = cnv(w, h), x = c.getContext('2d');
  (SUBJECT[id] || SUBJECT.duck)(x, w, h);
  strokes(x, w, h, rng(id.length * 77), 90, 0.07);
  return c;
}

// ---- filler paintings for the walls ----------------------------------------
const PALETTES = {
  classic: [['#3a5f8a', '#f2c46b', '#8a2f3a', '#3c6a3a', '#f4efe6'], ['#2b4a5e', '#d9a861', '#c8343f', '#5a7a4a', '#f2e6cc']],
  egypt: [['#2f6f8f', '#d9a861', '#c8343f', '#1f3a4a', '#f2e0b0'], ['#3a5f8a', '#ffc93c', '#8a5a34', '#2a2433', '#f4e2b8']],
  modern: [['#ff6fae', '#ffd23c', '#3fb7ff', '#231a33', '#ffffff'], ['#e0344a', '#3a78d8', '#ffd93c', '#231a33', '#f4f4f0']],
  night: [['#3a5f8a', '#f2c46b', '#8a2f3a', '#3c6a3a', '#f4efe6'], ['#2b4a5e', '#d9a861', '#c8343f', '#5a7a4a', '#f2e6cc']],
};
export function drawFiller(theme, seed, w = 256, h = 192) {
  const c = cnv(w, h), x = c.getContext('2d');
  const r = rng(seed * 9301 + 17);
  const pal = PALETTES[theme][seed % 2];
  const kind = theme === 'modern' ? ['mondrian', 'blobs', 'stripes'][seed % 3]
    : theme === 'egypt' ? ['pyramid', 'portrait', 'landscape'][seed % 3]
      : ['landscape', 'portrait', 'still', 'sea'][seed % 4];
  if (kind === 'landscape' || kind === 'pyramid') {
    bg(x, w, h, pal[4], pal[1]);
    blob(x, w * (0.2 + r() * 0.6), h * 0.25, 18, 18, '#ffe36b', 4);
    if (kind === 'pyramid') {
      poly(x, [[w * 0.15, h * 0.85], [w * 0.4, h * 0.3], [w * 0.65, h * 0.85]], '#e0b060');
      poly(x, [[w * 0.5, h * 0.85], [w * 0.7, h * 0.45], [w * 0.9, h * 0.85]], '#c8955a');
      poly(x, [[0, h * 0.85], [w, h * 0.85], [w, h], [0, h]], '#e8cf9a');
    } else {
      poly(x, [[0, h], [0, h * 0.6], [w * 0.35, h * 0.45], [w * 0.7, h * 0.62], [w, h * 0.5], [w, h]], pal[3]);
      poly(x, [[0, h], [0, h * 0.8], [w * 0.5, h * 0.7], [w, h * 0.85], [w, h]], pal[0]);
    }
  } else if (kind === 'portrait') {
    bg(x, w, h, pal[0], pal[3]);
    blob(x, w * 0.5, h * 1.0, w * 0.32, h * 0.32, pal[2]);
    blob(x, w * 0.5, h * 0.5, w * 0.16, h * 0.26, kind === 'portrait' && theme === 'egypt' ? '#c8955a' : '#f2c8a0');
    if (theme === 'egypt') poly(x, [[w * 0.32, h * 0.3], [w * 0.68, h * 0.3], [w * 0.72, h * 0.8], [w * 0.28, h * 0.8]], '#2f6f8f');
    blob(x, w * 0.5, h * 0.5, w * 0.14, h * 0.22, '#f2c8a0');
    eyes(x, w * 0.5, h * 0.45, w * 0.05, 6);
    x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.arc(w * 0.5, h * 0.58, 10, 0.3, Math.PI - 0.3); x.stroke();
  } else if (kind === 'still') {
    bg(x, w, h, pal[4], '#d9c8a8');
    blob(x, w * 0.5, h * 0.82, w * 0.34, h * 0.08, '#8a5a34');
    blob(x, w * 0.38, h * 0.62, 26, 24, '#e0344a'); blob(x, w * 0.6, h * 0.6, 24, 26, '#9acd3c'); blob(x, w * 0.5, h * 0.5, 22, 20, '#ffa83c');
  } else if (kind === 'sea') {
    bg(x, w, h, '#9fd8f0', '#3a78d8');
    for (let i = 0; i < 3; i++) { x.strokeStyle = '#fff'; x.lineWidth = 5; x.beginPath(); x.arc(w * (0.2 + i * 0.3), h * 0.75, 26, Math.PI, Math.PI * 1.9); x.stroke(); }
    poly(x, [[w * 0.42, h * 0.7], [w * 0.62, h * 0.7], [w * 0.58, h * 0.78], [w * 0.46, h * 0.78]], '#8a5a34');
    poly(x, [[w * 0.52, h * 0.68], [w * 0.52, h * 0.32], [w * 0.68, h * 0.62]], '#fff');
  } else if (kind === 'mondrian') {
    x.fillStyle = '#f4f4f0'; x.fillRect(0, 0, w, h);
    const cols = [pal[0], pal[1], pal[2]];
    for (let i = 0; i < 5; i++) { x.fillStyle = cols[i % 3]; x.fillRect(r() * w * 0.8, r() * h * 0.8, w * (0.15 + r() * 0.3), h * (0.15 + r() * 0.3)); }
    x.fillStyle = INK; for (let i = 0; i < 4; i++) { x.fillRect(r() * w, 0, 8, h); x.fillRect(0, r() * h, w, 8); }
  } else if (kind === 'blobs') {
    x.fillStyle = pal[4]; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) blob(x, r() * w, r() * h, 20 + r() * 40, 20 + r() * 40, pal[i % 4], 5);
  } else {
    x.fillStyle = pal[4]; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) { x.fillStyle = pal[i % 4]; x.fillRect(0, i * h / 6, w, h / 12); }
    blob(x, w * 0.5, h * 0.5, 30, 30, pal[1], 5);
  }
  strokes(x, w, h, r, 40, 0.05);
  return c;
}

// ---- plaque in front of each pedestal --------------------------------------
/** silhouette: canvas with the pose drawn in ink on transparent */
export function drawPlaque(label, silhouette, theme) {
  const w = 256, h = 160, c = cnv(w, h), x = c.getContext('2d');
  const brass = theme === 'modern' ? '#f4f4f0' : '#e8c26a';
  x.fillStyle = brass; x.fillRect(0, 0, w, h);
  x.strokeStyle = INK; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, h - 10);
  x.strokeStyle = 'rgba(35,26,51,0.35)'; x.lineWidth = 3; x.strokeRect(16, 16, w - 32, h - 32);
  if (silhouette) x.drawImage(silhouette, 22, 18, 100, 125);
  x.fillStyle = INK; x.textAlign = 'center'; x.textBaseline = 'middle';
  const words = label.toUpperCase().split(' ');
  const lines = words.length > 1 && words[0] === 'THE' ? ['THE', words.slice(1).join(' ')] : [words.join(' ')];
  x.font = `30px "Lilita One", sans-serif`;
  lines.forEach((ln, i) => {
    let size = 30; x.font = `${size}px "Lilita One", sans-serif`;
    while (x.measureText(ln).width > 118 && size > 14) { size -= 2; x.font = `${size}px "Lilita One", sans-serif`; }
    x.fillText(ln, 186, h / 2 + (i - (lines.length - 1) / 2) * 34);
  });
  return c;
}

/** checker / tile textures for floors and walls */
export function drawTiles(a, b, kind = 'checker', size = 256) {
  const c = cnv(size, size), x = c.getContext('2d');
  x.fillStyle = a; x.fillRect(0, 0, size, size);
  if (kind === 'checker') {
    x.fillStyle = b; x.fillRect(0, 0, size / 2, size / 2); x.fillRect(size / 2, size / 2, size / 2, size / 2);
    x.strokeStyle = 'rgba(35,26,51,0.25)'; x.lineWidth = 3; x.strokeRect(0, 0, size, size); x.beginPath(); x.moveTo(size / 2, 0); x.lineTo(size / 2, size); x.moveTo(0, size / 2); x.lineTo(size, size / 2); x.stroke();
  } else if (kind === 'planks') {
    x.strokeStyle = b; x.lineWidth = 4;
    for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(0, i * size / 4); x.lineTo(size, i * size / 4); x.stroke(); }
    for (let i = 0; i < 4; i++) { x.beginPath(); const px = ((i * 97) % size); x.moveTo(px, i * size / 4); x.lineTo(px, (i + 1) * size / 4); x.stroke(); }
  } else if (kind === 'concrete') {
    const r = rng(7);
    for (let i = 0; i < 300; i++) { x.fillStyle = r() < 0.5 ? b : 'rgba(255,255,255,0.25)'; x.globalAlpha = 0.25; x.fillRect(r() * size, r() * size, 3, 3); }
    x.globalAlpha = 1; x.strokeStyle = 'rgba(35,26,51,0.18)'; x.lineWidth = 3; x.strokeRect(0, 0, size, size);
  } else if (kind === 'hiero') {
    x.fillStyle = b;
    const r = rng(11);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) {
      const px = 14 + col * 40, py = 18 + row * 62, t = Math.floor(r() * 5);
      x.globalAlpha = 0.55;
      if (t === 0) { x.beginPath(); x.arc(px + 10, py + 10, 9, 0, 7); x.fill(); }
      else if (t === 1) x.fillRect(px + 4, py, 8, 26);
      else if (t === 2) { x.beginPath(); x.moveTo(px, py + 26); x.lineTo(px + 10, py); x.lineTo(px + 20, py + 26); x.fill(); }
      else if (t === 3) { x.beginPath(); x.ellipse(px + 10, py + 12, 12, 6, 0, 0, 7); x.fill(); x.fillRect(px + 8, py + 12, 4, 14); }
      else { x.fillRect(px, py + 8, 22, 6); x.fillRect(px + 8, py, 6, 24); }
    }
    x.globalAlpha = 1;
  } else if (kind === 'damask') {
    x.fillStyle = b; x.globalAlpha = 0.35;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const px = i * 64 + (j % 2) * 32 + 16, py = j * 64 + 16;
      x.beginPath(); x.moveTo(px + 16, py); x.quadraticCurveTo(px + 32, py + 16, px + 16, py + 32); x.quadraticCurveTo(px, py + 16, px + 16, py); x.fill();
    }
    x.globalAlpha = 1;
  }
  return c;
}
