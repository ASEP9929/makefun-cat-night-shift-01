import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

const W = 1024;
const H = 1024;
const px = new Uint8Array(W * H * 4);

type RGBA = readonly [number, number, number, number];
const C = {
  ink: [25, 27, 48, 255] as RGBA,
  navy: [18, 29, 67, 255] as RGBA,
  navy2: [31, 52, 96, 255] as RGBA,
  teal: [25, 128, 133, 255] as RGBA,
  tealDark: [17, 83, 94, 255] as RGBA,
  mint: [139, 226, 205, 255] as RGBA,
  cream: [255, 239, 199, 255] as RGBA,
  paper: [255, 250, 232, 255] as RGBA,
  yellow: [255, 197, 74, 255] as RGBA,
  orange: [244, 139, 55, 255] as RGBA,
  orangeDark: [190, 87, 35, 255] as RGBA,
  orangeLight: [255, 190, 112, 255] as RGBA,
  pink: [244, 130, 154, 255] as RGBA,
  red: [224, 76, 82, 255] as RGBA,
  purple: [105, 83, 170, 255] as RGBA,
  blue: [74, 139, 224, 255] as RGBA,
  green: [82, 183, 106, 255] as RGBA,
  brown: [112, 70, 45, 255] as RGBA,
  wood: [154, 96, 55, 255] as RGBA,
  woodLight: [205, 141, 80, 255] as RGBA,
  gray: [105, 116, 139, 255] as RGBA,
  lightGray: [203, 213, 225, 255] as RGBA,
  white: [255, 255, 255, 255] as RGBA,
  black: [12, 14, 28, 255] as RGBA,
};

function blend(dst: number, src: RGBA): void {
  const a = src[3] / 255;
  px[dst] = Math.round(src[0] * a + px[dst] * (1 - a));
  px[dst + 1] = Math.round(src[1] * a + px[dst + 1] * (1 - a));
  px[dst + 2] = Math.round(src[2] * a + px[dst + 2] * (1 - a));
  px[dst + 3] = 255;
}

function set(x: number, y: number, color: RGBA): void {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  blend((y * W + x) * 4, color);
}

function rect(x: number, y: number, w: number, h: number, color: RGBA): void {
  for (let yy = Math.floor(y); yy < y + h; yy++) {
    for (let xx = Math.floor(x); xx < x + w; xx++) set(xx, yy, color);
  }
}

function roundedRect(x: number, y: number, w: number, h: number, r: number, color: RGBA): void {
  for (let yy = Math.floor(y); yy < y + h; yy++) {
    for (let xx = Math.floor(x); xx < x + w; xx++) {
      const cx = Math.max(x + r, Math.min(xx, x + w - r - 1));
      const cy = Math.max(y + r, Math.min(yy, y + h - r - 1));
      if ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r) set(xx, yy, color);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, color: RGBA): void {
  for (let y = Math.floor(cy - ry); y <= cy + ry; y++) {
    for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const v = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
      if (v <= 1) set(x, y, color);
    }
  }
}

function ring(cx: number, cy: number, rx: number, ry: number, width: number, color: RGBA): void {
  for (let y = Math.floor(cy - ry - width); y <= cy + ry + width; y++) {
    for (let x = Math.floor(cx - rx - width); x <= cx + rx + width; x++) {
      const outer = ((x - cx) / (rx + width / 2)) ** 2 + ((y - cy) / (ry + width / 2)) ** 2;
      const inner = ((x - cx) / Math.max(1, rx - width / 2)) ** 2 + ((y - cy) / Math.max(1, ry - width / 2)) ** 2;
      if (outer <= 1 && inner >= 1) set(x, y, color);
    }
  }
}

function line(x1: number, y1: number, x2: number, y2: number, width: number, color: RGBA): void {
  const minX = Math.floor(Math.min(x1, x2) - width);
  const maxX = Math.ceil(Math.max(x1, x2) + width);
  const minY = Math.floor(Math.min(y1, y2) - width);
  const maxY = Math.ceil(Math.max(y1, y2) + width);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / len2));
      const qx = x1 + t * dx;
      const qy = y1 + t * dy;
      if ((x - qx) ** 2 + (y - qy) ** 2 <= (width / 2) ** 2) set(x, y, color);
    }
  }
}

function polygon(points: readonly (readonly [number, number])[], color: RGBA): void {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  const minX = Math.floor(Math.min(...xs));
  const maxX = Math.ceil(Math.max(...xs));
  const minY = Math.floor(Math.min(...ys));
  const maxY = Math.ceil(Math.max(...ys));
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      let inside = false;
      for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
        const [xi, yi] = points[i];
        const [xj, yj] = points[j];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
      }
      if (inside) set(x, y, color);
    }
  }
}

function outlineRect(x: number, y: number, w: number, h: number, width: number, color: RGBA): void {
  rect(x, y, w, width, color);
  rect(x, y + h - width, w, width, color);
  rect(x, y, width, h, color);
  rect(x + w - width, y, width, h, color);
}

const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "10101", "01010"],
  X: ["10001", "01010", "00100", "00100", "00100", "01010", "10001"],
  Y: ["10001", "01010", "00100", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00000", "00100"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function textWidth(text: string, scale: number): number {
  return text.length * 6 * scale - scale;
}

function drawText(text: string, x: number, y: number, scale: number, color: RGBA): void {
  let cursor = x;
  for (const ch of text.toUpperCase()) {
    const glyph = FONT[ch] ?? FONT[" "];
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (glyph[row][col] === "1") rect(cursor + col * scale, y + row * scale, scale, scale, color);
      }
    }
    cursor += 6 * scale;
  }
}

function centeredText(text: string, cx: number, y: number, scale: number, color: RGBA): void {
  drawText(text, cx - textWidth(text, scale) / 2, y, scale, color);
}

function star(x: number, y: number, r: number, color: RGBA): void {
  line(x - r, y, x + r, y, 3, color);
  line(x, y - r, x, y + r, 3, color);
  ellipse(x, y, 3, 3, color);
}

function product(x: number, y: number, w: number, h: number, color: RGBA, label: RGBA): void {
  roundedRect(x, y, w, h, 5, color);
  outlineRect(x, y, w, h, 3, C.ink);
  rect(x + 7, y + h * 0.38, w - 14, h * 0.28, label);
  ellipse(x + w / 2, y + h * 0.52, Math.min(10, w * 0.22), Math.min(8, h * 0.13), C.ink);
}

function shelf(x: number, y: number, w: number): void {
  const colors = [C.red, C.yellow, C.blue, C.green, C.purple, C.pink, C.orange, C.mint];
  for (let row = 0; row < 3; row++) {
    const sy = y + row * 112;
    rect(x - 8, sy + 82, w + 16, 14, C.wood);
    rect(x - 8, sy + 92, w + 16, 6, C.brown);
    for (let i = 0; i < 4; i++) {
      const pw = 38 + ((i + row) % 3) * 5;
      const ph = 58 + ((i * 2 + row) % 3) * 8;
      product(x + 8 + i * ((w - 16) / 4), sy + 82 - ph, pw, ph, colors[(i + row * 3) % colors.length], C.paper);
    }
  }
  rect(x - 14, y - 18, 12, 350, C.tealDark);
  rect(x + w + 2, y - 18, 12, 350, C.tealDark);
}

// Night-store interior: deep blue wall, warm practical light, comic ink edges.
for (let y = 0; y < H; y++) {
  const t = y / H;
  const color: RGBA = [
    Math.round(17 + 28 * t),
    Math.round(31 + 43 * t),
    Math.round(72 + 42 * t),
    255,
  ];
  rect(0, y, W, 1, color);
}
for (let i = 0; i < 90; i++) {
  const x = (i * 173 + 41) % W;
  const y = (i * 97 + 23) % 360;
  if (i % 9 === 0) star(x, y, 7, [255, 239, 190, 190]);
  else ellipse(x, y, i % 3 + 1, i % 3 + 1, [255, 255, 255, 150]);
}

// Big shop window behind the counter.
roundedRect(238, 92, 548, 438, 34, C.navy);
roundedRect(258, 112, 508, 398, 26, [22, 43, 91, 255]);
for (let i = 0; i < 46; i++) {
  const x = 285 + ((i * 137) % 455);
  const y = 135 + ((i * 71) % 330);
  ellipse(x, y, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2, [255, 248, 205, 210]);
}
ellipse(682, 205, 58, 58, C.cream);
ellipse(704, 190, 52, 52, [22, 43, 91, 255]);
ellipse(668, 220, 8, 6, [232, 205, 151, 255]);
ellipse(650, 188, 6, 5, [232, 205, 151, 255]);
polygon([[258, 470], [360, 390], [455, 470]], [16, 35, 70, 255]);
polygon([[410, 470], [548, 352], [700, 470]], [13, 30, 62, 255]);
polygon([[620, 470], [724, 392], [766, 470]], [16, 35, 70, 255]);
for (let i = 0; i < 18; i++) rect(300 + i * 25, 438 - (i % 4) * 13, 9, 13, [255, 205, 91, 220]);
rect(502, 112, 18, 398, C.tealDark);
rect(258, 296, 508, 16, C.tealDark);
outlineRect(238, 92, 548, 438, 10, C.ink);

// Hanging sign and clock make the hour unmistakable.
line(382, 0, 410, 58, 6, C.ink);
line(642, 0, 614, 58, 6, C.ink);
roundedRect(342, 52, 340, 78, 24, C.yellow);
outlineRect(342, 52, 340, 78, 7, C.ink);
centeredText("NIGHT SHIFT", 512, 72, 5, C.ink);
ellipse(140, 132, 64, 64, C.paper);
ring(140, 132, 64, 64, 10, C.ink);
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2;
  ellipse(140 + Math.sin(a) * 48, 132 - Math.cos(a) * 48, i % 3 === 0 ? 5 : 3, i % 3 === 0 ? 5 : 3, C.ink);
}
line(140, 132, 178, 132, 9, C.red);
line(140, 132, 140, 91, 8, C.ink);
ellipse(140, 132, 8, 8, C.ink);
centeredText("3 AM", 140, 214, 4, C.cream);

roundedRect(806, 92, 154, 76, 20, [35, 18, 58, 255]);
outlineRect(806, 92, 154, 76, 6, C.pink);
centeredText("OPEN", 883, 112, 6, [255, 157, 190, 255]);
centeredText("24 HRS", 883, 188, 3, C.mint);

// Shelves frame the cashier.
shelf(42, 292, 188);
shelf(794, 292, 188);

// Warm hanging lamps.
for (const x of [260, 512, 764]) {
  line(x, 0, x, 82, 5, C.ink);
  polygon([[x - 54, 126], [x + 54, 126], [x + 28, 80], [x - 28, 80]], C.teal);
  ellipse(x, 130, 48, 14, C.yellow);
  ellipse(x, 137, 24, 10, C.cream);
  ellipse(x, 176, 92, 42, [255, 205, 92, 42]);
}

// Cat body first, then head and uniform details.
ellipse(512, 650, 190, 178, C.orange);
ellipse(512, 690, 132, 132, C.orangeLight);
polygon([[408, 650], [616, 650], [660, 826], [364, 826]], C.teal);
polygon([[452, 650], [572, 650], [612, 826], [412, 826]], C.paper);
line(452, 650, 512, 724, 10, C.tealDark);
line(572, 650, 512, 724, 10, C.tealDark);
roundedRect(560, 706, 76, 42, 9, C.yellow);
outlineRect(560, 706, 76, 42, 4, C.ink);
centeredText("MISO", 598, 718, 3, C.ink);
ellipse(512, 764, 42, 30, C.pink);
ellipse(512, 764, 24, 17, C.paper);

// Tail curls out from behind the apron.
for (let i = 0; i <= 42; i++) {
  const t = i / 42;
  const x = 662 + Math.sin(t * Math.PI * 1.25) * 74 + t * 38;
  const y = 790 - t * 176;
  ellipse(x, y, 28, 28, i % 9 < 4 ? C.orangeDark : C.orange);
}
ellipse(748, 604, 34, 42, C.orangeLight);

// Ears, cap, face.
polygon([[358, 430], [386, 270], [482, 372]], C.orange);
polygon([[666, 430], [638, 270], [542, 372]], C.orange);
polygon([[386, 397], [402, 316], [452, 374]], C.pink);
polygon([[638, 397], [622, 316], [572, 374]], C.pink);
ellipse(512, 468, 178, 158, C.orange);
ellipse(512, 526, 128, 96, C.orangeLight);
for (const x of [438, 512, 586]) {
  line(x - 18, 330, x - 8, 386, 17, C.orangeDark);
  line(x + 18, 330, x + 8, 386, 17, C.orangeDark);
}
for (const y of [470, 518, 566]) {
  line(344, y, 410, y + 12, 13, C.orangeDark);
  line(680, y, 614, y + 12, 13, C.orangeDark);
}

// Employee cap.
polygon([[374, 386], [650, 386], [606, 292], [418, 292]], C.teal);
ellipse(512, 292, 98, 28, C.tealDark);
roundedRect(348, 374, 328, 42, 20, C.tealDark);
outlineRect(348, 374, 328, 42, 6, C.ink);
ellipse(512, 334, 46, 34, C.yellow);
centeredText("24", 512, 320, 4, C.ink);

// Sleepy but determined eyes, nose, mouth, whiskers, blush.
ellipse(442, 482, 34, 24, C.paper);
ellipse(582, 482, 34, 24, C.paper);
ellipse(446, 488, 13, 17, C.ink);
ellipse(578, 488, 13, 17, C.ink);
ellipse(441, 481, 4, 5, C.white);
ellipse(573, 481, 4, 5, C.white);
line(406, 462, 478, 472, 12, C.ink);
line(546, 472, 618, 462, 12, C.ink);
line(414, 526, 470, 518, 7, [124, 67, 48, 255]);
line(554, 518, 610, 526, 7, [124, 67, 48, 255]);
polygon([[492, 536], [532, 536], [512, 558]], C.pink);
line(512, 558, 512, 574, 6, C.ink);
line(512, 574, 486, 590, 7, C.ink);
line(512, 574, 538, 590, 7, C.ink);
ellipse(398, 552, 34, 17, [244, 130, 154, 150]);
ellipse(626, 552, 34, 17, [244, 130, 154, 150]);
for (const [x1, y1, x2, y2] of [
  [390, 538, 292, 516], [392, 562, 296, 568], [398, 586, 318, 622],
  [634, 538, 732, 516], [632, 562, 728, 568], [626, 586, 706, 622],
] as const) line(x1, y1, x2, y2, 5, C.paper);

// One comic detail: a sleepy speech bubble with floating Z's.
polygon([[704, 330], [788, 272], [760, 366]], C.paper);
roundedRect(700, 178, 276, 116, 42, C.paper);
outlineRect(700, 178, 276, 116, 7, C.ink);
centeredText("STILL", 838, 198, 5, C.ink);
centeredText("AWAKE?", 838, 242, 5, C.ink);
centeredText("Z", 716, 150, 5, C.mint);
centeredText("Z", 758, 112, 7, C.mint);
centeredText("Z", 812, 64, 9, C.mint);

// Counter.
polygon([[58, 1024], [118, 792], [906, 792], [966, 1024]], C.wood);
rect(82, 770, 860, 54, C.woodLight);
outlineRect(82, 770, 860, 54, 8, C.ink);
for (let x = 150; x < 920; x += 96) line(x, 834, x - 28, 1018, 7, [126, 76, 43, 255]);
rect(118, 880, 788, 18, [126, 76, 43, 255]);
roundedRect(372, 906, 280, 72, 18, C.tealDark);
outlineRect(372, 906, 280, 72, 6, C.ink);
centeredText("CASHIER", 512, 926, 5, C.cream);

// Paws rest on the counter; one reaches toward the register.
ellipse(350, 782, 86, 42, C.orange);
ellipse(674, 782, 86, 42, C.orange);
for (const x of [318, 350, 382, 642, 674, 706]) line(x, 756, x, 790, 6, C.orangeDark);
ellipse(350, 792, 58, 25, C.orangeLight);
ellipse(674, 792, 58, 25, C.orangeLight);

// Cash register with receipt, display, keys, and a tiny bell.
roundedRect(724, 612, 196, 168, 22, C.gray);
outlineRect(724, 612, 196, 168, 8, C.ink);
roundedRect(746, 560, 152, 76, 14, C.ink);
roundedRect(758, 572, 128, 52, 8, C.mint);
centeredText("$3.33", 822, 586, 4, C.ink);
polygon([[770, 560], [812, 500], [850, 500], [842, 560]], C.paper);
for (let i = 0; i < 4; i++) line(792, 524 + i * 10, 832, 524 + i * 10, 4, C.gray);
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 4; col++) {
    roundedRect(748 + col * 40, 650 + row * 34, 30, 24, 6, row === 2 && col === 3 ? C.yellow : C.paper);
    outlineRect(748 + col * 40, 650 + row * 34, 30, 24, 3, C.ink);
  }
}
ellipse(822, 778, 58, 20, C.yellow);
ellipse(822, 764, 34, 22, C.yellow);
ellipse(822, 742, 10, 10, C.ink);

// Coffee, snack, scanner glow, and coins on the counter.
roundedRect(142, 650, 92, 126, 14, C.paper);
outlineRect(142, 650, 92, 126, 7, C.ink);
polygon([[142, 650], [234, 650], [222, 622], [154, 622]], C.red);
rect(142, 700, 92, 38, C.teal);
centeredText("COFFEE", 188, 711, 2, C.paper);
for (const x of [166, 196, 222]) {
  line(x, 606, x - 10, 574, 6, [255, 255, 255, 190]);
  line(x - 10, 574, x + 8, 544, 6, [255, 255, 255, 160]);
}
roundedRect(252, 706, 104, 62, 14, C.purple);
outlineRect(252, 706, 104, 62, 6, C.ink);
centeredText("TUNA", 304, 724, 4, C.paper);
ellipse(304, 754, 24, 8, C.yellow);
line(610, 736, 706, 700, 8, [255, 92, 92, 220]);
ellipse(606, 738, 12, 12, C.red);
for (const [x, y] of [[612, 812], [650, 826], [588, 834]] as const) {
  ellipse(x, y, 24, 10, C.yellow);
  ring(x, y, 24, 10, 4, C.orangeDark);
  centeredText("$", x, y - 8, 2, C.orangeDark);
}

// Foreground floor strip and soft vignette.
rect(0, 986, W, 38, [13, 20, 45, 255]);
for (let i = 0; i < 24; i++) rect(i * 46 + 8, 1000, 24, 6, [65, 92, 139, 255]);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const dx = (x - 512) / 720;
    const dy = (y - 500) / 720;
    const d = Math.max(0, dx * dx + dy * dy - 0.72);
    if (d > 0) set(x, y, [5, 8, 24, Math.min(105, Math.round(d * 150))]);
  }
}

// Minimal PNG encoder: IHDR + zlib-deflated IDAT + IEND, filter 0 per scanline.
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}

function crc32(buf: Uint8Array): number {
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

const ihdr = new Uint8Array(13);
const ihdrView = new DataView(ihdr.buffer);
ihdrView.setUint32(0, W);
ihdrView.setUint32(4, H);
ihdr[8] = 8; // bit depth
ihdr[9] = 6; // RGBA
ihdr[10] = 0;
ihdr[11] = 0;
ihdr[12] = 0;

const raw = new Uint8Array(H * (1 + W * 4));
for (let y = 0; y < H; y++) {
  raw[y * (1 + W * 4)] = 0;
  raw.set(px.subarray(y * W * 4, (y + 1) * W * 4), y * (1 + W * 4) + 1);
}

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  Buffer.from(chunk("IHDR", ihdr)),
  Buffer.from(chunk("IDAT", deflateSync(raw, { level: 9 }))),
  Buffer.from(chunk("IEND", new Uint8Array(0))),
]);

const outputPath = "output/entry.png";
mkdirSync(dirname(outputPath), { recursive: true });
writeFileSync(outputPath, png);
console.log(`Wrote ${outputPath}: ${W}x${H}, ${png.length} bytes`);
