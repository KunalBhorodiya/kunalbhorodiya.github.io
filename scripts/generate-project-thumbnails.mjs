import { mkdir, writeFile } from 'node:fs/promises';

const projects = [
  ['defence-vr-simulation', 'Defence VR', 'Simulation', 'VR / SIMULATION', '#a87955', 'shield'],
  ['tower-defense', 'Procedural', 'Tower Defense', 'GAMEPLAY / ALGORITHMS', '#a28c61', 'grid'],
  ['multiplayer-drawing-system', 'Multiplayer', 'Drawing System', 'MULTIPLAYER / TOOLS', '#6e9186', 'drawing'],
  ['ai-soldier-framework', 'AI Soldier', 'Framework', 'GAMEPLAY / AI', '#8d8271', 'nodes'],
  ['lepasa-metaverse-digital-twin', 'Lepasa Metaverse', 'Digital Twin', 'MULTIPLAYER / DIGITAL TWIN', '#8879a1', 'city'],
  ['tps-shooter-prototype', 'TPS Shooter', 'Prototype', 'GAMEPLAY / PROTOTYPE', '#9c785f', 'crosshair'],
  ['enemy-ai-detection-system', 'Enemy AI', 'Detection System', 'GAMEPLAY / AI', '#789176', 'radar'],
  ['shikaku-puzzle-prototype', 'Shikaku Puzzle', 'Prototype', 'GAMEPLAY / PUZZLE', '#8e83a4', 'puzzle'],
];

const motifs = {
  shield: '<path d="M800 177 992 232v156c0 128-75 217-192 267-117-50-192-139-192-267V232Z"/><path d="M800 247v322M684 398h232"/>',
  target: '<circle cx="800" cy="375" r="205"/><circle cx="800" cy="375" r="135"/><circle cx="800" cy="375" r="61"/><path d="M800 115v520M540 375h520"/>',
  crosshair: '<circle cx="800" cy="375" r="185"/><circle cx="800" cy="375" r="92"/><path d="M800 106v168m0 202v168M531 375h168m202 0h168"/>',
  grid: '<path d="M576 171h448v448H576zM688 171v448m112-448v448m112-448v448M576 283h448M576 395h448M576 507h448"/><path d="m632 563 112-112 112 0 112-112" stroke-width="9"/>',
  drawing: '<rect x="574" y="178" width="452" height="394" rx="18"/><path d="M635 481c66-174 104-208 153-137 41 59 86 76 176-88M674 518l100-99" stroke-width="13"/><circle cx="963" cy="256" r="17"/>',
  nodes: '<circle cx="800" cy="224" r="55"/><circle cx="650" cy="416" r="55"/><circle cx="950" cy="416" r="55"/><circle cx="800" cy="584" r="55"/><path d="m766 268-81 105m149-105 81 105m-225 81 77 89m143-89-77 89"/>',
  city: '<path d="M565 556V365l105-59v250m0-167 125-72v239m0-152 94-52v204m0-114 145-81v195M565 556h469"/><path d="m566 365 230-134 239 130M670 306V190l126-74 126 73v103"/>',
  radar: '<circle cx="800" cy="375" r="206"/><circle cx="800" cy="375" r="132"/><circle cx="800" cy="375" r="56"/><path d="M800 375 956 240M595 375h410M800 170v410"/><circle cx="952" cy="247" r="18" fill="currentColor"/>',
  puzzle: '<rect x="590" y="170" width="420" height="420" rx="7"/><path d="M730 170v420M870 170v420M590 310h420M590 450h420"/><rect x="598" y="178" width="264" height="124" fill="currentColor" opacity=".12"/><rect x="738" y="318" width="264" height="124" fill="currentColor" opacity=".18"/>',
};

const escape = (value) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char]);
const output = new URL('../public/images/projects/', import.meta.url);
await mkdir(output, { recursive: true });

for (const [slug, line1, line2, category, color, motif] of projects) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675" role="img" aria-labelledby="title desc">
  <title id="title">Illustrative thumbnail for ${escape(line1 + ' ' + line2)}</title>
  <desc id="desc">Abstract editorial artwork; not a screenshot of the project.</desc>
  <defs><radialGradient id="glow"><stop stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0v40" fill="none" stroke="#ffffff" stroke-opacity=".065"/></pattern></defs>
  <rect width="1200" height="675" fill="#171715"/><rect width="1200" height="675" fill="url(#grid)"/><ellipse cx="795" cy="358" rx="445" ry="370" fill="url(#glow)"/>
  <path d="M45 42h1110M45 633h1110" stroke="#6d665b" stroke-opacity=".65"/>
  <g fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity=".85">${motifs[motif]}</g>
  <rect x="47" y="69" width="10" height="10" fill="#ffae64"/><text x="69" y="80" fill="#ffae64" font-family="Ubuntu,Arial,sans-serif" font-size="17" font-weight="700" letter-spacing="3">${escape(category)}</text>
  <text x="46" y="442" fill="#f3f1ec" font-family="Ubuntu,Arial,sans-serif" font-size="51" font-weight="700" letter-spacing="-2">${escape(line1)}</text>
  <text x="46" y="503" fill="#f3f1ec" font-family="Ubuntu,Arial,sans-serif" font-size="51" font-weight="700" letter-spacing="-2">${escape(line2)}</text>
  <text x="47" y="599" fill="#b9b6ad" font-family="Ubuntu,Arial,sans-serif" font-size="17" letter-spacing="2">ILLUSTRATIVE THUMBNAIL</text>
</svg>`;
  await writeFile(new URL(`${slug}.svg`, output), svg);
}
