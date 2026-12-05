// Builds the static playground: minifies playground/src/app.js into playground/public
// and stamps ?v=<hash> on its URL (so _headers can cache it for a year); minifies
// playground/src/styles.css and inlines it into every public HTML page (no
// render-blocking stylesheet request). Run before `wrangler pages deploy`.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'playground');
const pub = join(root, 'public');
const esbuild = (src, out, extra = []) =>
  execFileSync('npx', ['-y', 'esbuild@0.25.10', join(root, 'src', src), '--minify', '--legal-comments=none', `--outfile=${join(pub, out)}`, ...extra], { stdio: 'inherit' });

esbuild('app.js', 'app.js', ['--format=esm', '--target=es2020']);
esbuild('styles.css', 'styles.css');
const css = readFileSync(join(pub, 'styles.css'), 'utf8').trim();
rmSync(join(pub, 'styles.css'));

const hash = (f) => createHash('sha256').update(readFileSync(join(pub, f))).digest('hex').slice(0, 10);
const v = { 'app.js': hash('app.js') };

const htmlFiles = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? htmlFiles(p) : n.endsWith('.html') ? [p] : [];
});
for (const f of htmlFiles(pub)) {
  const before = readFileSync(f, 'utf8');
  const after = before
    .replace(/\/app\.js(\?v=[\w]+)?"/g, `/app.js?v=${v['app.js']}"`)
    .replace(/<link rel="stylesheet" href="\/styles\.css[^"]*">|<style data-inline="styles\.css">[\s\S]*?<\/style>/g, () => `<style data-inline="styles.css">${css}</style>`);
  if (after !== before) writeFileSync(f, after);
}
console.log('versions', v);
