import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ffmpeg = path.join(root, 'node_modules', 'ffmpeg-static', 'ffmpeg.exe');

export function parseMhtml(mhtmlPath) {
  const buf = fs.readFileSync(mhtmlPath);
  const headStr = buf.subarray(0, Math.min(buf.length, 4096)).toString('latin1');
  const bMatch = headStr.match(/boundary="([^"]+)"/i);
  if (!bMatch) throw new Error(`No MIME boundary in ${mhtmlPath}`);
  const delim = Buffer.from('--' + bMatch[1], 'latin1');

  const sheets = [];
  let html = '';
  let pos = buf.indexOf(delim);
  while (pos !== -1) {
    const start = pos + delim.length;
    const next = buf.indexOf(delim, start);
    if (next === -1) break;
    const chunk = buf.subarray(start, next);
    const sepCRLF = chunk.indexOf(Buffer.from('\r\n\r\n'));
    const sepLF = chunk.indexOf(Buffer.from('\n\n'));
    const sep = sepCRLF !== -1 ? sepCRLF : sepLF;
    const sepLen = sepCRLF !== -1 ? 4 : 2;
    if (sep !== -1) {
      const headers = chunk.subarray(0, sep).toString('latin1');
      let body = chunk.subarray(sep + sepLen);
      while (body.length > 0 && (body[body.length - 1] === 10 || body[body.length - 1] === 13)) {
        body = body.subarray(0, body.length - 1);
      }
      if (/Content-Type:\s*text\/html/i.test(headers)) {
        html = body.toString('utf8');
      } else if (/Content-Type:\s*image\/(jpeg|jpg|webp|png)/i.test(headers)) {
        const isB64 = /Content-Transfer-Encoding:\s*base64/i.test(headers);
        const data = isB64 ? Buffer.from(body.toString('ascii'), 'base64') : body;
        const durMatch = headers.match(/X\.yt-dlp\.Duration:\s*([0-9.]+)/i);
        const mimeMatch = headers.match(/Content-Type:\s*(image\/[a-z]+)/i);
        sheets.push({
          data,
          mime: mimeMatch ? mimeMatch[1].toLowerCase() : 'image/webp',
          duration: durMatch ? parseFloat(durMatch[1]) : 0,
        });
      }
    }
    pos = next;
  }

  // Extract tile width/height from HTML if present (yt-dlp puts width/height or grid in CSS/img)
  const gridMatch = html.match(/--cols:\s*(\d+);\s*--rows:\s*(\d+)/i);
  const colsHint = gridMatch ? Number(gridMatch[1]) : null;
  const rowsHint = gridMatch ? Number(gridMatch[2]) : null;

  return { html, sheets, colsHint, rowsHint };
}

function imageDimensions(buf) {
  // WebP RIFF
  if (buf.length > 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8 ' && buf.length >= 30) {
      return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
    }
    if (chunk === 'VP8L' && buf.length >= 25) {
      const bits = buf.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === 'VP8X' && buf.length >= 30) {
      const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      return { width: w, height: h };
    }
  }
  // JPEG SOF
  if (buf.length > 10 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i < buf.length - 8) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
      }
      const len = buf.readUInt16BE(i + 2);
      if (len < 2) break;
      i += 2 + len;
    }
  }
  return null;
}

function decodeImageRgb(imgBuf, mime) {
  const codecArgs = mime.includes('webp') ? ['-f', 'webp_pipe'] : ['-f', 'image2pipe'];
  return execFileSync(ffmpeg, [
    '-v', 'error',
    ...codecArgs,
    '-i', 'pipe:0',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgb24',
    'pipe:1',
  ], { input: imgBuf, maxBuffer: 25 * 1024 * 1024 });
}

export function analyzeStoryboard(mhtmlPath, totalDurationSec = 0) {
  const { sheets, colsHint, rowsHint } = parseMhtml(mhtmlPath);
  if (sheets.length === 0) return { sheets: 0, totalTiles: 0, paintTiles: 0, intervals: [] };

  const firstDim = imageDimensions(sheets[0].data);
  if (!firstDim) return { sheets: sheets.length, totalTiles: 0, paintTiles: 0, intervals: [] };

  // Infer standard YouTube storyboard grid:
  // L2 (sb0/sb1 on HD videos): 5x5 of 160x90 = 800x450 (duration ~250s per sheet)
  // L1 (10x10 of 80x45 = 800x450, duration ~1000s per sheet)
  // L0 (10x10 of 48x27 = 480x270)
  // L3 (3x3 of 320x180 = 960x540)
  let cols = colsHint ?? 5;
  let rows = rowsHint ?? 5;
  if (!colsHint) {
    const firstDur = sheets[0].duration || 0;
    if (firstDim.width === 960 && firstDim.height === 540) {
      cols = 3; rows = 3;
    } else if (firstDim.width === 480 && firstDim.height === 270) {
      cols = 10; rows = 10;
    } else if (firstDim.width === 800 && firstDim.height === 450) {
      // Distinguish 5x5 (160x90, ~250s/sheet) vs 10x10 (80x45, ~1000s/sheet)
      if (firstDur > 450 || (sheets.length <= 4 && totalDurationSec > 1200)) {
        cols = 10; rows = 10;
      } else {
        cols = 5; rows = 5;
      }
    }
  }

  const tileW = Math.floor(firstDim.width / cols);
  const tileH = Math.floor(firstDim.height / rows);

  const tiles = [];
  let tCursor = 0;

  for (let s = 0; s < sheets.length; s++) {
    const sh = sheets[s];
    const dim = imageDimensions(sh.data);
    if (!dim) continue;
    const rgb = decodeImageRgb(sh.data, sh.mime);
    const sheetCols = Math.max(1, Math.round(dim.width / tileW));
    const sheetRows = Math.max(1, Math.round(dim.height / tileH));
    const sheetDur = sh.duration || (totalDurationSec ? totalDurationSec / sheets.length : 250);
    const sheetStart = tCursor;
    tCursor += sheetDur;

    // First pass: count non-black active tiles in this sheet (last sheet may be partially filled)
    const activeCoords = [];
    for (let r = 0; r < sheetRows; r++) {
      for (let c = 0; c < sheetCols; c++) {
        let nonBlack = 0;
        const y0 = r * tileH;
        const x0 = c * tileW;
        // Quick sample every 2nd pixel
        let sampled = 0;
        for (let dy = 0; dy < tileH; dy += 2) {
          const rowOff = ((y0 + dy) * dim.width + x0) * 3;
          for (let dx = 0; dx < tileW; dx += 2) {
            const o = rowOff + dx * 3;
            sampled++;
            if (rgb[o] > 14 || rgb[o + 1] > 14 || rgb[o + 2] > 14) nonBlack++;
          }
        }
        if (nonBlack / sampled >= 0.05) activeCoords.push([r, c]);
      }
    }

    const activeCount = Math.max(1, activeCoords.length);
    for (let idx = 0; idx < activeCoords.length; idx++) {
      const [r, c] = activeCoords[idx];
      const y0 = r * tileH;
      const x0 = c * tileW;
      const totalPx = tileW * tileH;
      const topLimit = Math.max(1, Math.floor(tileH * 0.14));
      const canvasYStart = Math.floor(tileH * 0.15);
      const canvasYEnd = Math.floor(tileH * 0.85);
      const canvasXStart = Math.floor(tileW * 0.25);

      let pureWhite = 0;
      let topLight = 0;
      let topPx = 0;
      let canvasWhite = 0;
      let canvasPx = 0;

      for (let dy = 0; dy < tileH; dy++) {
        const rowOff = ((y0 + dy) * dim.width + x0) * 3;
        for (let dx = 0; dx < tileW; dx++) {
          const o = rowOff + dx * 3;
          const R = rgb[o], G = rgb[o + 1], B = rgb[o + 2];
          const spread = Math.max(R, G, B) - Math.min(R, G, B);
          const isWhite = R >= 230 && G >= 230 && B >= 230 && spread <= 22;
          if (isWhite) pureWhite++;
          if (dy < topLimit) {
            topPx++;
            if (R >= 208 && G >= 208 && B >= 208 && spread <= 26) topLight++;
          }
          if (dy >= canvasYStart && dy < canvasYEnd && dx >= canvasXStart) {
            canvasPx++;
            if (isWhite) canvasWhite++;
          }
        }
      }

      const wRatio = pureWhite / totalPx;
      const tRatio = topLight / topPx;
      const cRatio = canvasWhite / canvasPx;
      const tSec = Math.round(sheetStart + ((idx + 0.5) / activeCount) * sheetDur);

      // MS Paint signature: light-gray Paint ribbon on top + large white canvas
      const isPaint = tRatio >= 0.60 && cRatio >= 0.42 && wRatio >= 0.30;
      tiles.push({
        t: tSec,
        white: +wRatio.toFixed(3),
        top: +tRatio.toFixed(3),
        canvas: +cRatio.toFixed(3),
        isPaint,
      });
    }
  }

  // Group consecutive Paint tiles into intervals
  const intervals = [];
  let cur = null;
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    if (tile.isPaint) {
      if (!cur) cur = { start: tile.t, end: tile.t, count: 1, maxCanvas: tile.canvas, maxTop: tile.top, lastIdx: i };
      else if (i - cur.lastIdx <= 2) {
        cur.end = tile.t;
        cur.count++;
        cur.maxCanvas = Math.max(cur.maxCanvas, tile.canvas);
        cur.maxTop = Math.max(cur.maxTop, tile.top);
        cur.lastIdx = i;
      } else {
        intervals.push(cur);
        cur = { start: tile.t, end: tile.t, count: 1, maxCanvas: tile.canvas, maxTop: tile.top, lastIdx: i };
      }
    }
  }
  if (cur) intervals.push(cur);

  return {
    sheets: sheets.length,
    tileSize: `${tileW}x${tileH}`,
    totalTiles: tiles.length,
    paintTiles: tiles.filter((t) => t.isPaint).length,
    intervals: intervals.map(({ lastIdx, ...rest }) => rest),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const arg of process.argv.slice(2)) {
    const res = analyzeStoryboard(arg);
    console.log(path.basename(arg), JSON.stringify(res, null, 2));
  }
}
