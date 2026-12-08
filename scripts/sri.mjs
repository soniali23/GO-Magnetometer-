// Prints file sizes and Subresource Integrity hashes for the embed bundle and
// writes them to <dir>/integrity.json so the host site can pin the exact file.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join } from 'node:path';

const dir = process.argv[2] ?? 'dist-embed';
const out = {};
for (const name of readdirSync(dir)) {
  if (!/\.(js|css)$/.test(name)) continue;
  const buf = readFileSync(join(dir, name));
  const integrity = 'sha384-' + createHash('sha384').update(buf).digest('base64');
  out[name] = { bytes: buf.length, gzipBytes: gzipSync(buf).length, integrity };
  console.log(
    `${name.padEnd(36)} ${(buf.length / 1024).toFixed(1).padStart(7)} kB  (gzip ${(gzipSync(buf).length / 1024).toFixed(1)} kB)  ${integrity}`,
  );
}
writeFileSync(join(dir, 'integrity.json'), JSON.stringify(out, null, 2) + '\n');
