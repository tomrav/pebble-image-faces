// Downloads the settings pages' third-party CSS and fonts into docs/shared/vendor/.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const out = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'docs', 'shared', 'vendor');
mkdirSync(path.join(out, 'fonts'), { recursive: true });
// Generic browser UA so Google Fonts serves woff2 with unicode-range subsets.
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
const get = async (url, bin) => {
  const r = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return bin ? Buffer.from(await r.arrayBuffer()) : r.text();
};

// 1. Pico CSS, pinned (the pages asked for @2, which resolves to 2.1.1).
writeFileSync(path.join(out, 'pico-2.1.1.min.css'),
  await get('https://cdn.jsdelivr.net/npm/@picocss/pico@2.1.1/css/pico.min.css'));

// 2. Google Fonts: both families lists the pages use. Keep latin + latin-ext.
const KEEP = new Set(['latin', 'latin-ext']);
const sheets = [
  'https://fonts.googleapis.com/css2?family=VT323&family=Permanent+Marker&family=Special+Elite&family=Monoton&family=Abril+Fatface&family=Black+Ops+One&display=swap',
  'https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;600;700;800&family=Nunito+Sans:opsz,wght@6..12,400;6..12,600;6..12,700&display=swap',
];
const files = new Map();
const blocks = [];
for (const url of sheets) {
  const css = await get(url);
  // Each block is preceded by a /* subset */ comment.
  const re = /\/\*\s*([a-z-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g;
  let m;
  while ((m = re.exec(css))) {
    if (!KEEP.has(m[1])) continue;
    let block = m[2];
    const fam = /font-family:\s*'([^']+)'/.exec(block)[1];
    const src = /url\((https:[^)]+)\)/.exec(block)[1];
    if (!files.has(src)) {
      const name = `${fam.replace(/\s+/g, '')}-${m[1]}-${files.size}.woff2`;
      files.set(src, name);
      writeFileSync(path.join(out, 'fonts', name), await get(src, true));
    }
    block = block.replace(src, `fonts/${files.get(src)}`);
    blocks.push(`/* ${fam} (${m[1]}) */\n${block}`);
  }
}

// 3. DSEG7 Classic regular only (the pages use weight 400 only).
const dsegBase = 'https://cdn.jsdelivr.net/npm/dseg@0.46.0/fonts/DSEG7-Classic/DSEG7Classic-Regular';
writeFileSync(path.join(out, 'fonts', 'DSEG7Classic-Regular.woff2'), await get(`${dsegBase}.woff2`, true));
writeFileSync(path.join(out, 'fonts', 'DSEG7Classic-Regular.woff'), await get(`${dsegBase}.woff`, true));
blocks.push(`/* DSEG7 Classic 0.46 (regular) */\n@font-face {\n  font-family: 'DSEG7-Classic';\n  src: url(fonts/DSEG7Classic-Regular.woff2) format('woff2'),\n    url(fonts/DSEG7Classic-Regular.woff) format('woff');\n  font-weight: normal;\n  font-style: normal;\n  font-display: swap;\n}`);

writeFileSync(path.join(out, 'fonts.css'),
  '/* Self-hosted webfonts for the settings pages. The Pebble app only lets a settings page load\n' +
  '   from the domains a face declares, so nothing here may come from another host.\n' +
  '   Regenerate with: node scripts/vendor-web-fonts.mjs */\n\n' +
  blocks.join('\n\n') + '\n');
console.log(`${files.size} Google font files, ${blocks.length} @font-face blocks`);
