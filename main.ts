// Cat Night Shift — a 1024x1024 PNG drawn entirely in code.
// No image assets, no dependencies: pixels -> zlib -> PNG chunks.
// Revision: working register digits, name tag, tip jar, scanner beam,
// rain on the window, shelf price tags, donut case and paw-print floor.
import fs from "node:fs";
import zlib from "node:zlib";

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 3);

type RGB = [number, number, number];
const hex = (s: string): RGB => [
  parseInt(s.slice(1, 3), 16),
  parseInt(s.slice(3, 5), 16),
  parseInt(s.slice(5, 7), 16),
];

function blend(x: number, y: number, c: RGB, a = 1) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
  const i = (y * W + x) * 3;
  px[i] = px[i] * (1 - a) + c[0] * a;
  px[i + 1] = px[i + 1] * (1 - a) + c[1] * a;
  px[i + 2] = px[i + 2] * (1 - a) + c[2] * a;
}

function rect(x: number, y: number, w: number, h: number, col: string, a = 1) {
  const c = hex(col);
  for (let j = Math.max(0, y); j < Math.min(H, y + h); j++)
    for (let i = Math.max(0, x); i < Math.min(W, x + w); i++) blend(i, j, c, a);
}

function ellipse(cx: number, cy: number, rx: number, ry: number, col: string, a = 1) {
  const c = hex(col);
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (d <= 1) blend(x, y, c, a * Math.min(1, (1 - d) * 14 + 0.35));
    }
}
const circle = (cx: number, cy: number, r: number, col: string, a = 1) =>
  ellipse(cx, cy, r, r, col, a);

function rrect(x: number, y: number, w: number, h: number, r: number, col: string, a = 1) {
  const c = hex(col);
  for (let j = y; j < y + h; j++)
    for (let i = x; i < x + w; i++) {
      const qx = Math.max(x + r - i, 0, i - (x + w - r - 1));
      const qy = Math.max(y + r - j, 0, j - (y + h - r - 1));
      if (qx * qx + qy * qy <= r * r) blend(i, j, c, a);
    }
}

function line(x1: number, y1: number, x2: number, y2: number, wdt: number, col: string, a = 1) {
  const steps = Math.max(2, Math.hypot(x2 - x1, y2 - y1) * 2);
  for (let s = 0; s <= steps; s++)
    circle(x1 + ((x2 - x1) * s) / steps, y1 + ((y2 - y1) * s) / steps, wdt / 2, col, a);
}

function poly(pts: [number, number][], col: string, a = 1) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const c = hex(col);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++)
    for (let x = Math.min(...xs); x <= Math.max(...xs); x++) {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
          inside = !inside;
      }
      if (inside) blend(x, y, c, a);
    }
}

// Tiny 5x7 bitmap font for the shop signage.
const FONT: Record<string, string[]> = {
  A: ["01110","10001","10001","11111","10001","10001","10001"],
  C: ["01110","10001","10000","10000","10000","10001","01110"],
  E: ["11111","10000","10000","11110","10000","10000","11111"],
  F: ["11111","10000","10000","11110","10000","10000","10000"],
  G: ["01110","10001","10000","10111","10001","10001","01111"],
  H: ["10001","10001","10001","11111","10001","10001","10001"],
  I: ["01110","00100","00100","00100","00100","00100","01110"],
  L: ["10000","10000","10000","10000","10000","10000","11111"],
  M: ["10001","11011","10101","10101","10001","10001","10001"],
  N: ["10001","11001","10101","10011","10001","10001","10001"],
  O: ["01110","10001","10001","10001","10001","10001","01110"],
  P: ["11110","10001","10001","11110","10000","10000","10000"],
  R: ["11110","10001","10001","11110","10100","10010","10001"],
  S: ["01111","10000","10000","01110","00001","00001","11110"],
  T: ["11111","00100","00100","00100","00100","00100","00100"],
  W: ["10001","10001","10001","10101","10101","11011","10001"],
  "1": ["00100","01100","00100","00100","00100","00100","01110"],
  "2": ["01110","10001","00001","00010","00100","01000","11111"],
  "3": ["11110","00001","00001","01110","00001","00001","11110"],
  "4": ["00010","00110","01010","10010","11111","00010","00010"],
  $: ["00100","01111","10100","01110","00101","11110","00100"],
  ".": ["00000","00000","00000","00000","00000","01100","01100"],
  ":": ["00000","01100","01100","00000","01100","01100","00000"],
  " ": ["00000","00000","00000","00000","00000","00000","00000"],
};
function text(str: string, x: number, y: number, scale: number, col: string, a = 1) {
  let cx = x;
  for (const ch of str.toUpperCase()) {
    const glyph = FONT[ch] || FONT[" "];
    glyph.forEach((row, ry) => {
      [...row].forEach((bit, rx) => {
        if (bit === "1") rect(cx + rx * scale, y + ry * scale, scale, scale, col, a);
      });
    });
    cx += 6 * scale;
  }
  return cx - x - scale;
}
const textW = (str: string, scale: number) => str.length * 6 * scale - scale;

// ---------- the shop at 2 a.m. ----------
// Wall: deep teal falling into plum.
for (let y = 0; y < H; y++) {
  const t = y / H;
  const c: RGB = [18 + 26 * t, 38 + 6 * t, 66 + 34 * t];
  for (let x = 0; x < W; x++) blend(x, y, c);
}
// Wallpaper dots.
for (let y = 40; y < 700; y += 56)
  for (let x = 28 + ((y / 56) % 2) * 28; x < W; x += 56)
    circle(x, y, 3, "#ffffff", 0.05);

// Window with moon, stars and rooftops.
rrect(52, 96, 316, 352, 26, "#0a1633");
rrect(52, 96, 316, 352, 26, "#7dd3fc", 0.08);
let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
for (let i = 0; i < 90; i++)
  circle(66 + rnd() * 288, 110 + rnd() * 300, rnd() * 2 + 0.8, "#fef9c3", 0.5 + rnd() * 0.5);
circle(292, 168, 64, "#fde68a", 0.14);           // moon glow
circle(292, 168, 42, "#fde68a");
circle(272, 154, 38, "#0a1633");
for (const [sx, sy] of [[120, 150], [196, 214], [96, 300], [330, 286]] as [number, number][]) {
  line(sx - 11, sy, sx + 11, sy, 3, "#fef9c3", 0.9);   // sparkle stars
  line(sx, sy - 11, sx, sy + 11, 3, "#fef9c3", 0.9);
  circle(sx, sy, 3, "#ffffff");
}
poly([[52,448],[52,372],[120,372],[120,338],[196,338],[196,388],[268,388],[268,352],[368,352],[368,448]], "#111c3d");
for (let i = 0; i < 26; i++)
  rect(66 + rnd() * 282, 356 + rnd() * 76, 9, 12, "#fbbf24", 0.25 + rnd() * 0.7);
// A neighbour cat silhouetted on a rooftop, also awake.
ellipse(316, 338, 20, 15, "#020617");
circle(334, 324, 12, "#020617");
poly([[326, 316], [324, 302], [334, 312]], "#020617");
poly([[342, 316], [344, 302], [334, 312]], "#020617");
for (let s = 0; s <= 14; s++)
  circle(298 - s * 1.6, 342 - Math.sin(s / 4) * 12, 5, "#020617");
circle(330, 323, 2, "#fde68a"); circle(339, 323, 2, "#fde68a");
rect(202, 96, 12, 352, "#334155");
rect(52, 262, 316, 12, "#334155");
line(52, 96, 368, 96, 10, "#475569"); line(52, 448, 368, 448, 10, "#475569");
line(52, 96, 52, 448, 10, "#475569"); line(368, 96, 368, 448, 10, "#475569");
// Rain streaks sliding down the glass.
for (let i = 0; i < 34; i++) {
  const rx = 66 + rnd() * 288, ry = 112 + rnd() * 290, len = 18 + rnd() * 42;
  line(rx, ry, rx - 5, ry + len, 3, "#bae6fd", 0.20 + rnd() * 0.25);
  circle(rx - 5, ry + len, 3, "#e0f2fe", 0.5);
}

// Neon sign.
rrect(628, 78, 348, 118, 22, "#1e1b3a", 0.92);
for (let g = 10; g > 0; g -= 2) {
  line(644, 92, 960, 92, g, "#ec4899", 0.10);
  line(644, 182, 960, 182, g, "#ec4899", 0.10);
  line(644, 92, 644, 182, g, "#ec4899", 0.10);
  line(960, 92, 960, 182, g, "#ec4899", 0.10);
}
text("OPEN", 802 - textW("OPEN", 9) / 2, 104, 9, "#f9a8d4");
text("MEOW MART 24H", 802 - textW("MEOW MART 24H", 3) / 2, 160, 3, "#67e8f9");

// Hanging sign over the counter.
line(408, 0, 408, 66, 5, "#94a3b8"); line(616, 0, 616, 66, 5, "#94a3b8");
rrect(382, 62, 260, 64, 14, "#78350f");
rrect(390, 70, 244, 48, 10, "#92400e");
text("NIGHT", 512 - textW("NIGHT", 5) / 2, 78, 5, "#fde68a");
text("SHIFT", 512 - textW("SHIFT", 3) / 2, 112, 3, "#fed7aa");

// Pendant lamps and their pools of light.
for (const lx of [180, 512, 844]) {
  line(lx, 0, lx, 150, 5, "#1f2937");
  poly([[lx - 54, 196], [lx + 54, 196], [lx + 24, 148], [lx - 24, 148]], "#0f766e");
  circle(lx, 202, 17, "#fef08a");
  ellipse(lx, 300, 150, 130, "#fde68a", 0.07);
}
// Hanging plant in the corner, leaves trailing toward the window.
line(96, 0, 96, 44, 4, "#94a3b8");
poly([[64, 44], [128, 44], [116, 92], [76, 92]], "#b45309");
for (let v = 0; v < 6; v++) {
  const vx = 70 + v * 11;
  for (let s = 0; s <= 12; s++)
    circle(vx + Math.sin(s / 3 + v) * 8, 52 + s * 9, 7 - s * 0.3,
      s % 2 ? "#16a34a" : "#22c55e", 0.95);
}

// Shelves of late-night groceries (right wall).
rrect(646, 232, 150, 38, 10, "#14532d");
text("FRESH", 721 - textW("FRESH", 3) / 2, 242, 3, "#bbf7d0");
rrect(826, 232, 150, 38, 10, "#7f1d1d");
text("SALE", 901 - textW("SALE", 3) / 2, 242, 3, "#fecaca");
const shelfCols = ["#f87171", "#fbbf24", "#34d399", "#60a5fa", "#f472b6", "#a78bfa"];
for (let s = 0; s < 3; s++) {
  const sy = 286 + s * 104;
  rect(646, sy + 66, 330, 12, "#7c4a21");
  rect(646, sy + 78, 330, 6, "#5b3413");
  for (let i = 0; i < 7; i++) {
    const ix = 660 + i * 46, col = shelfCols[(i + s * 2) % shelfCols.length];
    if ((i + s) % 3 === 0) {           // bottle
      rrect(ix + 6, sy + 18, 24, 48, 7, col);
      rect(ix + 13, sy + 6, 10, 14, col);
      rect(ix + 10, sy + 34, 16, 18, "#fff7ed", 0.9);
    } else if ((i + s) % 3 === 1) {    // can
      rrect(ix + 4, sy + 26, 28, 40, 5, col);
      rect(ix + 4, sy + 38, 28, 12, "#fff7ed", 0.9);
      ellipse(ix + 18, sy + 26, 14, 5, "#e5e7eb");
    } else {                            // box
      rect(ix + 2, sy + 14, 32, 52, col);
      circle(ix + 18, sy + 36, 10, "#fff7ed", 0.92);
      rect(ix + 8, sy + 52, 20, 5, "#fff7ed", 0.8);
    }
    rrect(ix + 4, sy + 80, 28, 13, 3, "#fef08a");   // price tag
    rect(ix + 9, sy + 85, 18, 3, "#a16207");
  }
}

// Wall clock: nearly 2 a.m.
circle(512, 196, 44, "#f8fafc");
circle(512, 196, 44, "#0f172a", 0.08);
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2;
  circle(512 + Math.sin(a) * 34, 196 - Math.cos(a) * 34, i % 3 === 0 ? 4 : 2, "#334155");
}
line(512, 196, 512 + 20, 196 - 24, 6, "#0f172a");
line(512, 196, 512 - 6, 196 - 32, 4, "#0f172a");
circle(512, 196, 5, "#dc2626");

// ---------- Miso, the cashier cat ----------
// Tail curling out from behind the counter, striped.
for (let s = 0; s <= 40; s++) {
  const t = s / 40;
  const tx = 352 - Math.sin(t * 2.4) * 86;
  const ty = 742 - t * 196;
  circle(tx, ty, 27 - t * 7, s % 8 < 4 ? "#f59e0b" : "#d97706");
}
// Body in a teal shop shirt.
ellipse(512, 726, 168, 150, "#0d9488");
ellipse(512, 726, 168, 150, "#000000", 0.06);
poly([[452, 606], [572, 606], [540, 690], [484, 690]], "#f0fdfa"); // shirt V
// Apron with pocket.
poly([[420, 668], [604, 668], [632, 812], [392, 812]], "#fef3c7");
rect(420, 668, 184, 16, "#f59e0b");
rrect(468, 726, 88, 62, 10, "#fde68a");
line(468, 744, 556, 744, 5, "#d97706");
circle(512, 768, 13, "#f59e0b"); // paw print on the pocket
for (const [ox, oy] of [[-20, -14], [-7, -20], [7, -20], [20, -14]])
  circle(512 + ox, 768 + oy, 6, "#f59e0b");
// Name tag pinned to the apron strap.
rrect(532, 690, 70, 30, 7, "#ffffff");
rrect(532, 690, 70, 30, 7, "#0f766e", 0.12);
text("MISO", 567 - textW("MISO", 2) / 2, 698, 2, "#115e59");
circle(540, 697, 3, "#f59e0b");

// Ears.
poly([[398, 392], [372, 262], [486, 330]], "#f59e0b");
poly([[626, 392], [652, 262], [538, 330]], "#f59e0b");
poly([[404, 362], [392, 292], [456, 332]], "#fda4af");
poly([[620, 362], [632, 292], [568, 332]], "#fda4af");
// Head.
ellipse(512, 470, 158, 140, "#fbbf24");
ellipse(512, 512, 104, 84, "#fff7ed");           // muzzle patch
ellipse(512, 470, 158, 140, "#b45309", 0.05);
// Tabby stripes.
for (const [sx, len] of [[452, 44], [512, 56], [572, 44]] as [number, number][])
  line(sx, 338, sx, 338 + len, 13, "#d97706", 0.85);
line(366, 452, 414, 466, 11, "#d97706", 0.8);
line(658, 452, 610, 466, 11, "#d97706", 0.8);
// Sleepy half-closed eyes.
ellipse(446, 468, 27, 30, "#ffffff");
ellipse(578, 468, 27, 30, "#ffffff");
circle(446, 474, 15, "#14532d"); circle(578, 474, 15, "#14532d");
circle(446, 474, 7, "#052e16"); circle(578, 474, 7, "#052e16");
circle(451, 466, 4, "#ffffff"); circle(583, 466, 4, "#ffffff");
rect(416, 430, 60, 26, "#fbbf24");               // heavy eyelids
rect(548, 430, 60, 26, "#fbbf24");
line(418, 458, 474, 458, 7, "#92400e");
line(550, 458, 606, 458, 7, "#92400e");
// A tiny yawn bubble at the corner of the mouth.
circle(566, 578, 10, "#e0f2fe", 0.55);
circle(584, 560, 7, "#e0f2fe", 0.45);
circle(598, 546, 5, "#e0f2fe", 0.35);
// Nose, mouth, whiskers, blush.
poly([[496, 522], [528, 522], [512, 540]], "#f472b6");
line(512, 540, 512, 552, 5, "#9a3412");
line(512, 552, 492, 564, 5, "#9a3412");
line(512, 552, 532, 564, 5, "#9a3412");
for (const sgn of [-1, 1])
  for (let i = 0; i < 3; i++)
    line(512 + sgn * 52, 524 + i * 14, 512 + sgn * 168, 506 + i * 26, 4, "#ffffff", 0.85);
ellipse(404, 528, 30, 16, "#fda4af", 0.55);
ellipse(620, 528, 30, 16, "#fda4af", 0.55);
// Collar with a brass bell, just above the apron.
for (let s = 0; s <= 24; s++) {
  const a = Math.PI * (0.15 + 0.7 * (s / 24));
  circle(512 + Math.cos(a) * 86, 566 + Math.sin(a) * 52, 9, "#dc2626");
}
circle(512, 626, 15, "#facc15");
line(500, 632, 524, 632, 4, "#a16207");
circle(512, 638, 4, "#713f12");
// Shop cap.
ellipse(512, 356, 150, 66, "#0f766e");
rect(362, 340, 300, 34, "#0f766e");
ellipse(512, 382, 196, 26, "#115e59");           // brim
circle(512, 296, 15, "#fbbf24");
circle(512, 338, 17, "#fef3c7");                 // paw badge
for (const [ox, oy] of [[-24, -12], [-8, -19], [8, -19], [24, -12]])
  circle(512 + ox, 338 + oy, 7, "#fef3c7");

// ---------- counter, register, groceries ----------
// Counter body and top.
rect(64, 742, 896, 196, "#92400e");
for (let i = 0; i < 6; i++) {
  rrect(92 + i * 148, 776, 116, 128, 12, "#7c3a10");
  rrect(104 + i * 148, 788, 92, 104, 10, "#8a4515");
}
// Glass donut case set into the counter front.
rrect(96, 786, 196, 108, 14, "#bae6fd", 0.30);
line(96, 786, 292, 786, 6, "#e0f2fe", 0.8);
line(96, 894, 292, 894, 6, "#e0f2fe", 0.8);
line(96, 786, 96, 894, 6, "#e0f2fe", 0.8);
line(292, 786, 292, 894, 6, "#e0f2fe", 0.8);
const frost = ["#f472b6", "#facc15", "#a78bfa", "#34d399", "#f87171", "#60a5fa"];
for (let r = 0; r < 2; r++)
  for (let cIdx = 0; cIdx < 3; cIdx++) {
    const dx = 138 + cIdx * 56, dy = 818 + r * 48;
    circle(dx, dy, 21, "#d97706");
    circle(dx, dy - 3, 18, frost[r * 3 + cIdx]);
    circle(dx, dy - 3, 7, "#7c3a10");
    for (let sp = 0; sp < 7; sp++)
      circle(dx - 12 + rnd() * 24, dy - 15 + rnd() * 22, 2, "#ffffff", 0.9);
  }
rrect(40, 712, 944, 44, 16, "#b45309");
rect(40, 712, 944, 12, "#d97706");
// Paws resting on the counter.
ellipse(398, 724, 52, 26, "#fbbf24");
ellipse(640, 724, 52, 26, "#fbbf24");
for (const px0 of [398, 640])
  for (const off of [-22, 0, 22]) line(px0 + off, 706, px0 + off, 726, 5, "#d97706", 0.8);

// Barcode scanner beam sweeping the tuna can.
poly([[724, 668], [268, 664], [268, 692], [724, 700]], "#ef4444", 0.13);
line(724, 684, 268, 678, 4, "#f87171", 0.75);
rrect(700, 656, 34, 52, 10, "#1f2937");
rect(700, 668, 10, 28, "#ef4444");
circle(717, 664, 5, "#fca5a5");

// Cash register (right).
rrect(724, 618, 216, 104, 14, "#334155");
rrect(724, 618, 216, 104, 14, "#000000", 0.08);
rrect(748, 552, 168, 76, 12, "#1e293b");
rrect(762, 564, 140, 52, 8, "#a7f3d0");
text("TOTAL", 832 - textW("TOTAL", 2) / 2, 568, 2, "#047857");
text("$3.14", 832 - textW("$3.14", 5) / 2, 584, 5, "#065f46");
for (let r = 0; r < 3; r++)
  for (let cIdx = 0; cIdx < 5; cIdx++)
    rrect(744 + cIdx * 38, 636 + r * 26, 30, 18, 5,
      (r * 5 + cIdx) % 4 === 0 ? "#f59e0b" : "#e2e8f0");
rect(724, 700, 216, 10, "#0f172a");              // drawer seam
circle(832, 714, 7, "#94a3b8");
// Receipt curling out of the top, paw-stamped.
poly([[782, 556], [822, 556], [828, 492], [776, 492]], "#ffffff");
for (let i = 0; i < 5; i++) rect(784, 504 + i * 10, 34 - (i % 2) * 10, 4, "#cbd5e1");
circle(802, 544, 6, "#f59e0b", 0.9);
for (const [ox, oy] of [[-9, -7], [-3, -10], [3, -10], [9, -7]])
  circle(802 + ox, 544 + oy, 3, "#f59e0b", 0.9);

// Groceries waiting to be scanned (left).
rrect(120, 612, 76, 104, 8, "#f8fafc");          // milk carton
poly([[120, 612], [196, 612], [178, 578], [138, 578]], "#38bdf8");
rect(120, 648, 76, 30, "#38bdf8");
circle(158, 663, 13, "#ffffff");
text("CAT", 158 - textW("CAT", 3) / 2, 622, 3, "#0369a1");
rrect(214, 646, 52, 70, 8, "#ef4444");           // tuna can
ellipse(240, 646, 26, 9, "#e5e7eb");
rect(214, 668, 52, 22, "#fff7ed");
circle(240, 679, 9, "#f59e0b");
rrect(282, 630, 44, 86, 12, "#22c55e");          // bottle
rect(296, 606, 16, 28, "#16a34a");
rect(282, 660, 44, 30, "#f0fdf4");
// Tip jar with a few coins from the last customer.
rrect(58, 640, 48, 76, 10, "#bae6fd", 0.35);
line(58, 640, 106, 640, 6, "#e0f2fe", 0.9);
line(58, 640, 58, 716, 5, "#e0f2fe", 0.7);
line(106, 640, 106, 716, 5, "#e0f2fe", 0.7);
for (const [cx2, cy2] of [[74, 702], [92, 706], [82, 692], [70, 688], [94, 690]] as [number, number][]) {
  circle(cx2, cy2, 9, "#facc15");
  circle(cx2, cy2, 5, "#eab308");
}
rrect(62, 652, 40, 20, 5, "#ffffff", 0.92);
text("TIP", 82 - textW("TIP", 2) / 2, 657, 2, "#b45309");
// Coffee cup keeping the cashier awake.
poly([[648, 648], [700, 648], [692, 716], [656, 716]], "#ffffff");
rect(652, 672, 44, 22, "#b45309");
text("COFFEE", 674 - textW("COFFEE", 1) / 2, 680, 1, "#fff7ed");
ellipse(674, 648, 26, 8, "#78350f");
for (const sx of [664, 684])                    // steam curls
  for (let s = 0; s <= 16; s++)
    circle(sx + Math.sin(s / 3) * 7, 636 - s * 4, 4, "#ffffff", 0.35);

// Speech bubble.
ellipse(252, 512, 104, 52, "#ffffff");
poly([[318, 540], [372, 576], [300, 566]], "#ffffff");
text("MEOW", 252 - textW("MEOW", 6) / 2, 492, 6, "#7c2d12");

// Floor tiles with a warm reflection and a trail of paw prints.
rect(0, 938, W, 86, "#1e293b");
for (let i = 0; i <= 8; i++) line(i * 128, 938, i * 128 - 40, 1024, 4, "#0f172a");
line(0, 980, W, 980, 4, "#0f172a");
ellipse(512, 972, 330, 30, "#f59e0b", 0.10);
ellipse(832, 958, 150, 18, "#ec4899", 0.10);
for (let i = 0; i < 6; i++) {
  const fx = 150 + i * 128, fy = 962 + (i % 2) * 34;
  ellipse(fx, fy, 13, 10, "#f8fafc", 0.16);
  for (const [ox, oy] of [[-15, -11], [-5, -15], [5, -15], [15, -11]])
    circle(fx + ox, fy + oy, 5, "#f8fafc", 0.16);
}

// Soft vignette so the night closes in at the edges.
for (let y = 0; y < H; y += 2)
  for (let x = 0; x < W; x += 2) {
    const d = Math.hypot(x - 512, y - 500) / 760;
    if (d > 0.72) {
      const a = Math.min(0.42, (d - 0.72) * 0.9);
      rect(x, y, 2, 2, "#020617", a);
    }
  }

// ---------- PNG encoder (CRC32 + zlib, nothing else) ----------
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; ihdr[9] = 2; // 8-bit truecolor RGB
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 3)] = 0; // filter: none
  raw.set(px.subarray(y * W * 3, (y + 1) * W * 3), y * (1 + W * 3) + 1);
}
const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);
const out = new URL("./cat-night-shift.png", import.meta.url);
fs.writeFileSync(out, png);
console.log(`cat-night-shift.png ${W}x${H} ${png.length} bytes`);
