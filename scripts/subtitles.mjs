import fs from 'node:fs';

function parseVttTime(str) {
  const [h, m, s] = str.split(':');
  return Number(h) * 3600 + Number(m) * 60 + parseFloat(s);
}

export function loadVtt(vttPath) {
  if (!fs.existsSync(vttPath)) return [];
  const raw = fs.readFileSync(vttPath, 'utf8');
  const blocks = raw.split(/\r?\n\r?\n/);
  const cues = [];
  let prevText = '';
  for (const b of blocks) {
    const lines = b.split(/\r?\n/).filter(Boolean);
    const timeLine = lines.find((l) => l.includes('-->'));
    if (!timeLine) continue;
    const [startStr, endPart] = timeLine.split('-->');
    const start = parseVttTime(startStr.trim());
    const end = parseVttTime(endPart.trim().split(/\s+/)[0]);
    const textLines = lines.slice(lines.indexOf(timeLine) + 1);
    const clean = textLines
      .map((l) => l.replace(/<[^>]+>/g, '').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim())
      .filter(Boolean);
    // YouTube VTT repeats previous line on line 1; take the last line to avoid duplication
    const text = clean[clean.length - 1] ?? '';
    if (text && text !== prevText) {
      cues.push({ start, end, text });
      prevText = text;
    }
  }
  return cues;
}

export function getSubtitleWindow(cues, fromSec, toSec) {
  return cues
    .filter((c) => c.end >= fromSec && c.start <= toSec)
    .map((c) => c.text)
    .join(' ');
}
