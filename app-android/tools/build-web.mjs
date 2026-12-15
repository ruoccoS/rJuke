// Prepares the www folder for Capacitor: copies the UI and bundles the native bridge.
// Scripts and styles are rewritten for older System WebViews too (Android 8 without updates,
// WebView 60+, the minimum Capacitor accepts): same behaviour, only older syntax.
import { build, transform } from 'esbuild';
import { cpSync, mkdirSync, rmSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const TARGET = ['chrome60'];

// min(), max() and clamp() only arrived in WebView 79: an older one drops the whole declaration.
// Before each such declaration goes a plain one (min/max → the value relative to the screen, as on
// a phone that is usually the one chosen; clamp → the middle one):
// old WebViews keep that, newer ones override it with the real one.
function splitArgs(s) {
  const out = []; let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) { out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}
function plain(v) {
  for (let guard = 0; guard < 50; guard++) {
    const m = /(?<![\w-])(min|max|clamp)\(/.exec(v);
    if (!m) return v;
    let i = m.index + m[0].length, depth = 1;
    while (i < v.length && depth) { if (v[i] === '(') depth++; else if (v[i] === ')') depth--; i++; }
    const args = splitArgs(v.slice(m.index + m[0].length, i - 1));
    const rel = args.find((a) => /%|vw|vh|vmin|vmax/.test(a));
    const pick = m[1] === 'clamp' ? (args[1] || args[0]) : (rel || args[0]);
    v = v.slice(0, m.index) + pick + v.slice(i);
  }
  return v;
}
function mathFallbacks(css) {
  // "gap" for grids only arrived in WebView 66: before it the name was grid-gap (newer ones read both alike)
  css = css.replace(/^(\s*)(row-gap|column-gap|gap)(\s*:[^;{}]*;)$/gm, '$1grid-$2$3\n$1$2$3');
  return css.replace(/^(\s*)([a-z][a-z-]*)(\s*:\s*)([^;{}]*(?<![\w-])(?:min|max|clamp)\([^;{}]*?)(\s*!important)?;$/gm, (all, sp, prop, colon, value, imp) => {
    const fb = plain(value);
    if (fb === value || /env\(/.test(fb)) return all;
    return `${sp}${prop}${colon}${fb}${imp || ''};\n${all}`;
  });
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const out = join(root, 'www');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of readdirSync(src)) {
  if (f === 'platform.js') continue;
  const from = join(src, f), to = join(out, f), ext = extname(f);
  if (statSync(from).isFile() && (ext === '.js' || ext === '.css')) {
    const r = await transform(readFileSync(from, 'utf8'), { loader: ext.slice(1), target: TARGET, sourcefile: f, legalComments: 'inline' });
    writeFileSync(to, ext === '.css' ? mathFallbacks(r.code) : r.code);
  } else {
    cpSync(from, to, { recursive: true });
  }
}
await build({
  entryPoints: [join(src, 'platform.js')],
  bundle: true, minify: true, format: 'iife', platform: 'browser', target: TARGET,
  outfile: join(out, 'platform.js'), legalComments: 'none',
});
console.log('www ready');
