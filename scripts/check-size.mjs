import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const pkgDist = resolve(process.cwd(), 'dist');

const budgets = [
  { file: 'core/index.mjs', maxGzipBytes: 8 * 1024, label: 'json-pulse/core' },
  { file: 'index.mjs', maxGzipBytes: 12 * 1024, label: 'json-pulse' },
  { file: 'styles.css', maxGzipBytes: 3 * 1024, label: 'json-pulse/styles.css' },
];

let failed = false;

for (const item of budgets) {
  const raw = readFileSync(resolve(pkgDist, item.file));
  const gzip = gzipSync(raw, { level: 9 });
  const rawKb = (raw.length / 1024).toFixed(2);
  const gzipKb = (gzip.length / 1024).toFixed(2);
  const limitKb = (item.maxGzipBytes / 1024).toFixed(2);
  const ok = gzip.length <= item.maxGzipBytes;
  const mark = ok ? 'PASS' : 'FAIL';
  console.log(
    `[${mark}] ${item.label.padEnd(22)} raw: ${rawKb.padStart(6)} KB | gzip: ${gzipKb.padStart(6)} KB (limit ${limitKb} KB)`,
  );
  if (!ok) failed = true;
}

if (failed) {
  process.exit(1);
}
