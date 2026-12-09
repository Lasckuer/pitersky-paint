import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const resultsPath = path.join(root, 'work', 'sb-results.json');
const results = JSON.parse(fs.readFileSync(resultsPath, 'utf8'));

function fmt(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

const all = Object.values(results);
const errors = all.filter((r) => r.error);

// Strong Paint candidates: at least one contiguous interval of >= 3 storyboard frames (~25+ sec)
// with bright MS Paint top bar (>= 0.85) and white canvas (>= 0.60)
const strong = all
  .map((r) => {
    const strongIvs = (r.intervals || []).filter(
      (iv) => iv.count >= 3 && iv.maxTop >= 0.82 && iv.maxCanvas >= 0.58
    );
    const maxIv = strongIvs.reduce((m, iv) => Math.max(m, iv.count), 0);
    const totalStrongTiles = strongIvs.reduce((s, iv) => s + iv.count, 0);
    return { ...r, strongIvs, maxIv, totalStrongTiles };
  })
  .filter((r) => r.strongIvs.length > 0)
  .sort((a, b) => (b.uploadDate || '').localeCompare(a.uploadDate || ''));

console.log(`Total scanned: ${all.length} | Errors: ${errors.length}`);
console.log(`Strong Paint candidates (>= 3 contiguous tiles): ${strong.length}\n`);

for (const key of ['vlasov', 'yulik']) {
  const list = strong.filter((r) => r.channelKey === key);
  console.log(`=== ${key.toUpperCase()} (${list.length} videos) ===`);
  for (const h of list) {
    const times = h.strongIvs.map((iv) => `${fmt(iv.start)}-${fmt(iv.end)}(${iv.count})`).join(', ');
    console.log(`  ${h.uploadDate || '--------'} | ${h.id} | tiles=${String(h.totalStrongTiles).padStart(2)} | ${times} | ${h.title}`);
  }
  console.log('');
}

fs.writeFileSync(
  path.join(root, 'work', 'paint-candidates.json'),
  JSON.stringify(strong, null, 2),
  'utf8'
);
