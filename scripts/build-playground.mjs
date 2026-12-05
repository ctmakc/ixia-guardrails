// Builds the static playground: minifies playground/src/{app.js,styles.css} into
// playground/public and stamps ?v=<hash> on their URLs in every public HTML page,
// so _headers can cache them for a year. Run before `wrangler pages deploy`.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'playground');
const pub = join(root, 'public');
const esbuild = (src, out, extra = []) =>
  execFileSync('npx', ['-y', 'esbuild@0.25.10', join(root, 'src', src), '--minify', '--legal-comments=none', `--outfile=${join(pub, out)}`, ...extra], { stdio: 'inherit' });

esbuild('app.js', 'app.js', ['--format=esm', '--target=es2020']);
esbuild('styles.css', 'styles.css');

const hash = (f) => createHash('sha256').update(readFileSync(join(pub, f))).digest('hex').slice(0, 10);
const v = { 'app.js': hash('app.js'), 'styles.css': hash('styles.css') };

const htmlFiles = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? htmlFiles(p) : n.endsWith('.html') ? [p] : [];
});
for (const f of htmlFiles(pub)) {
  const before = readFileSync(f, 'utf8');
  const after = before
    .replace(/\/app\.js(\?v=[\w]+)?"/g, `/app.js?v=${v['app.js']}"`)
    .replace(/\/styles\.css(\?v=[\w]+)?"/g, `/styles.css?v=${v['styles.css']}"`);
  if (after !== before) writeFileSync(f, after);
}
console.log('versions', v);
