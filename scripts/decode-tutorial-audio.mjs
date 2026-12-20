// Decode tutorial narration MP3s from base64 sources into
// public/audio/tutorial/*.mp3 before the Vite build copies public/ to dist/.
//
// Why base64 in git: the GitHub connector push path used for this repo is
// UTF-8 text only, so binary MP3s cannot be pushed through it. The .mp3.b64
// files are the exact Talia MP3 bytes, base64-wrapped; decoding is verified
// by count and non-trivial size. Generated .mp3 files are gitignored.
import { readdirSync, readFileSync, writeFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../public/audio/tutorial/', import.meta.url));
const sources = readdirSync(dir).filter(f => f.endsWith('.mp3.b64')).sort();
if (sources.length !== 24) {
  console.error(`decode-tutorial-audio: expected 24 .mp3.b64 sources, found ${sources.length}`);
  process.exit(1);
}
let decoded = 0;
for (const name of sources) {
  const out = join(dir, name.slice(0, -4));
  const bytes = Buffer.from(readFileSync(join(dir, name), 'utf8'), 'base64');
  if (bytes.length < 500_000 || bytes.subarray(0, 3).toString('latin1') !== 'ID3' && bytes[0] !== 0xff) {
    console.error(`decode-tutorial-audio: ${name} decoded to implausible MP3 (${bytes.length} bytes)`);
    process.exit(1);
  }
  if (!existsSync(out) || statSync(out).size !== bytes.length) writeFileSync(out, bytes);
  decoded++;
}
console.log(`decode-tutorial-audio: ${decoded} tutorial MP3s ready in public/audio/tutorial/`);
