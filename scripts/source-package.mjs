// SPDX-License-Identifier: Apache-2.0
// Packs the reviewable source tree for AMO. Reviewers rebuild with npm ci && npm run package.

import archiver from 'archiver';
import { createWriteStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outZip = path.join(root, 'summarize-on-select-source.zip');

const skip = new Set([
  'node_modules',
  'dist',
  'build',
  '.git',
  'summarize-on-select-chrome.zip',
  'summarize-on-select-firefox.zip',
  'summarize-on-select-source.zip',
]);

async function addDir(archive, dir, prefix = '') {
  for (const name of await readdir(dir)) {
    if (skip.has(name) || name.endsWith('.zip') || name.endsWith('.xpi')) continue;
    const full = path.join(dir, name);
    const rel = prefix ? `${prefix}/${name}` : name;
    const info = await stat(full);
    if (info.isDirectory()) await addDir(archive, full, rel);
    else archive.file(full, { name: rel });
  }
}

const output = createWriteStream(outZip);
const archive = archiver('zip', { zlib: { level: 9 } });
output.on('close', () => {
  console.log(`[source] summarize-on-select-source.zip (${(archive.pointer() / 1024).toFixed(1)} KB)`);
});
archive.on('error', (err) => {
  console.error(err);
  process.exit(1);
});
archive.pipe(output);
await addDir(archive, root);
await archive.finalize();
