// Chrome injects a content-script file only once per frame, even when two content_scripts
// entries (MAIN world and isolated world) both list it. So the MAIN world gets its own copy
// of src/common.js: src/common.main.js. Run after editing common.js (pack and tests check it).
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../extension/src');
const HEADER = '// GENERATED from common.js by tools/sync-common.mjs: do not edit. (MAIN-world copy)\n';
export const expected = () => HEADER + readFileSync(path.join(dir, 'common.js'), 'utf8');
export const target = path.join(dir, 'common.main.js');
export function inSync() { try { return readFileSync(target, 'utf8') === expected(); } catch { return false; } }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) {
    if (!inSync()) { console.error('extension/src/common.main.js is out of date: run npm run sync'); process.exit(1); }
  } else { writeFileSync(target, expected()); console.log('wrote', path.relative(process.cwd(), target)); }
}
