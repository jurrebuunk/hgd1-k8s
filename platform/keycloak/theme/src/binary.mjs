// "buunk.org" bits field from the Keycloak Login design canvas (seed 1729).
// The wordmark is Geist SemiBold rasterised onto the cell grid and set in bold
// accent bits; '+' edge cells are soft accent bits. Background bits fade out with
// distance from the bottom-left corner (RX/RY in em; cell = 1em × 1.25em) and
// thicken softly around the strokes.
//   desktop field: buildBinary(120, 100, 123, 110)
//   mobile band:   buildBinary(118, 48, 138, 62)
const WM = [
  '..###................................................##+.............................................',
  '..###................................................##+.............................................',
  '..###................................................##+.............................................',
  '..###+#####....###....###..+##....###...###+#####....##+...####.........######+....##+###...#####+###',
  '..##########...###....###..+##....###...#########+...##+..####.........#########...######..####+#####',
  '..###....###+..###....###..+##....###...###....###...##+.###+.........###....###...###....###....+###',
  '..###.....###..###....###..+##....###...###....###...######...........###.....###..###....###.....###',
  '..###.....###..###....###..+##....###...###....###...#######.........+##+.....###..###....###.....###',
  '..###.....###..###....###..+##....###...###....###...####+##+.........###.....###..###....###.....###',
  '..###+...###+..###...####..+##+...###...###....###...###..###+...+++..###....###...###....+###..+####',
  '..##########...##########...#########...###....###...##+...###...###...#########...###.....##########',
  '..#########.....#####.###....#####+##...###....###...##+....###..###....######+....###.......+##..###',
  '..........................................................................................+##+...###+',
  '...........................................................................................#########.',
  '.............................................................................................#####...'
];

export function buildBinary(COLS, ROWS, RX, RY) {
  let seed = 1729;
  const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const LEFT = 8, BOTTOM = 3, top = ROWS - BOTTOM - WM.length;
  const on = new Uint8Array(COLS * ROWS), edge = new Uint8Array(COLS * ROWS);
  WM.forEach((line, y) => line.split('').forEach((p, x) => {
    const r = top + y, c = LEFT + x;
    if (r < 0 || r >= ROWS || c >= COLS) return;
    if (p === '#') on[r * COLS + c] = 1;
    else if (p === '+') edge[r * COLS + c] = 1;
  }));
  // distance (in cells) to the nearest letter cell, up to N
  const N = 4, near = new Float32Array(COLS * ROWS).fill(N + 1);
  for (let r = Math.max(0, top - N); r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (!on[r * COLS + c]) continue;
    for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
      const rr = r + i, cc = c + j;
      if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) continue;
      const k = rr * COLS + cc, dd = Math.hypot(i * 1.25, j);
      if (dd < near[k]) near[k] = dd;
    }
  }
  const rows = [];
  for (let r = 0; r < ROWS; r++) {
    const segs = [];
    let cur = null;
    for (let c = 0; c < COLS; c++) {
      const k = r * COLS + c;
      const d = Math.hypot(c / RX, ((ROWS - 1 - r) * 1.25) / RY);
      const glow = Math.max(0, 1 - near[k] / N);
      const p = Math.min(0.92, (d < 1 ? Math.pow(1 - d, 1.25) * 0.8 : 0) + glow * 0.55);
      const v = rand();
      let ch = rand() < 0.5 ? '0' : '1';
      let cls;
      if (on[k]) cls = v < 0.07 ? 'bin-h' : 'bin-a';
      else if (edge[k]) cls = 'bin-e';
      else if (v > p) { ch = ' '; cls = 'bin-f'; }
      else if (glow > 0.5 ? v < p * 0.35 : (d < 0.4 && v < p * 0.15)) cls = 'bin-m';
      else cls = 'bin-f';
      if (cur && cur.cls === cls) cur.text += ch;
      else { cur = { cls, text: ch }; segs.push(cur); }
    }
    rows.push({ segs });
  }
  return rows;
}

export const desktopBinary = () => buildBinary(120, 100, 123, 110);
export const mobileBinary = () => buildBinary(118, 48, 138, 62);
