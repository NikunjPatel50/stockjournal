const PRICE = [
  [90, 242, 253, 231, 259],
  [150, 246, 220, 212, 253],
  [210, 219, 228, 211, 236],
  [270, 230, 194, 186, 233],
  [330, 195, 204, 190, 215],
  [390, 205, 180, 174, 210],
  [450, 181, 188, 177, 199],
  [510, 190, 159, 151, 194],
  [570, 160, 171, 154, 177],
  [630, 173, 136, 129, 178],
  [690, 137, 148, 132, 157],
  [750, 149, 116, 108, 153],
  [810, 116, 125, 111, 135],
  [870, 127, 91, 83, 132],
  [930, 92, 102, 89, 109],
  [990, 104, 68, 62, 107],
] as const;

const TREND = [267, 264, 260, 256, 252, 247, 243, 239, 234, 230, 225, 220, 215, 210, 204, 198];

function candle([x, open, close, high, low]: (typeof PRICE)[number]) {
  const up = close < open;
  const color = up ? "#20a878" : "#d56066";
  const bodyTop = Math.min(open, close);
  const bodyHeight = Math.max(Math.abs(open - close), 3);

  return `<g stroke="${color}" stroke-width="2"><path d="M${x} ${high}V${low}"/><rect x="${x - 12}" y="${bodyTop}" width="24" height="${bodyHeight}" rx="2" fill="${color}" fill-opacity=".82"/></g>`;
}

function polyline(values: number[]) {
  return values.map((value, index) => `${index ? "L" : "M"}${PRICE[index][0]} ${value}`).join(" ");
}

const RSI = [179, 171, 160, 150, 145, 139, 146, 133, 127, 117, 124, 108, 104, 94, 101, 83];

export const RSI_SUPERTREND_CHART = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 500" role="img" aria-hidden="true">
  <rect width="1080" height="500" fill="#11161c"/>
  <text x="32" y="36" fill="#e5e7eb" font-family="system-ui,sans-serif" font-size="16" font-weight="600">RSI + SUPERTREND · PULLBACK ENTRY</text>
  <text x="990" y="36" text-anchor="end" fill="#8d98a5" font-family="system-ui,sans-serif" font-size="12">Illustrative · 1D</text>
  <g stroke="#252d36" stroke-width="1">
    <path d="M65 80H1020M65 140H1020M65 200H1020M65 260H1020M65 320H1020"/>
    <path d="M65 365H1020M65 425H1020"/>
    <path d="M65 365H1020" stroke-dasharray="4 6"/>
  </g>
  <g fill="#788491" font-family="system-ui,sans-serif" font-size="11">
    <text x="24" y="84">₹560</text><text x="24" y="144">₹540</text><text x="24" y="204">₹520</text><text x="24" y="264">₹500</text><text x="24" y="324">₹480</text>
    <text x="24" y="390">RSI</text><text x="37" y="369">70</text><text x="37" y="429">50</text><text x="37" y="451">30</text>
  </g>
  <path d="M65 445H1020" stroke="#252d36"/>
  <path d="M65 425H1020" stroke="#546171" stroke-dasharray="4 6"/>
  <path d="M65 447H1020" stroke="#38424e" stroke-dasharray="4 6"/>
  <path d="${polyline(TREND)}" fill="none" stroke="#22b77b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  ${PRICE.map(candle).join("")}
  <path d="${polyline(RSI)}" transform="translate(0 252)" fill="none" stroke="#a78bfa" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="390" cy="431" r="5" fill="#c4b5fd" stroke="#11161c" stroke-width="2"/>
  <circle cx="410" cy="182" r="6" fill="#e8b95f" stroke="#11161c" stroke-width="3"/>
  <path d="M410 176V112H548" fill="none" stroke="#e8b95f" stroke-width="1.5"/>
  <rect x="548" y="85" width="223" height="58" rx="8" fill="#1a2028" stroke="#59616d"/>
  <text x="564" y="109" fill="#f0c674" font-family="system-ui,sans-serif" font-size="12" font-weight="600">WAIT FOR PRICE CONFIRMATION</text>
  <text x="564" y="128" fill="#aab4bf" font-family="system-ui,sans-serif" font-size="12">Close back above pullback high</text>
  <path d="M335 258L335 280L428 280" fill="none" stroke="#22b77b" stroke-width="1.5"/>
  <text x="438" y="284" fill="#63d4a6" font-family="system-ui,sans-serif" font-size="12">Rising Supertrend · trend context</text>
  <text x="404" y="355" fill="#f0c674" font-family="system-ui,sans-serif" font-size="11">ENTRY AFTER TRIGGER</text>
  <text x="586" y="462" fill="#a78bfa" font-family="system-ui,sans-serif" font-size="12">RSI recovers above 50</text>
  <path d="M65 72H1020" stroke="#303945"/>
  <text x="65" y="484" fill="#7c8794" font-family="system-ui,sans-serif" font-size="11">Trend + pullback + momentum + price confirmation · example for education, not a signal</text>
</svg>`;
