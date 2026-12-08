// Auto-synced from site/data/gallery.json so index.html works both over HTTP and directly via file://
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const jsonPath = path.join(root, 'site', 'data', 'gallery.json');
const jsPath = path.join(root, 'site', 'data', 'gallery-data.js');

const data = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
fs.writeFileSync(jsPath, `window.GALLERY_DATA = ${JSON.stringify(data, null, 2)};\n`, 'utf8');
console.log(`Synced ${data.videos.length} videos (${data.videos.reduce((s, v) => s + v.drawings.length, 0)} drawings) -> gallery-data.js`);
