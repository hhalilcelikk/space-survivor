// Bundles src/ into one self-contained HTML file (three.js, fonts, CSS and game code inlined).
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(new URL(import.meta.url).pathname);
const nm = path.join(root, 'node_modules');
const dev = process.argv.includes('--dev');

const res = await esbuild.build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true, format: 'iife', minify: !dev, write: false, target: ['es2020'],
  legalComments: 'none', logLevel: 'warning',
  define: { 'process.env.NODE_ENV': '"production"' },
});
let js = res.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');

const font = (family, file, weight) => {
  const b64 = fs.readFileSync(path.join(nm, '@fontsource', file)).toString('base64');
  return `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:block;src:url(data:font/woff2;base64,${b64}) format('woff2');}`;
};
const fonts = [
  font('Saira Stencil One', 'saira-stencil-one/files/saira-stencil-one-latin-400-normal.woff2', 400),
  font('Barlow Condensed', 'barlow-condensed/files/barlow-condensed-latin-500-normal.woff2', 500),
  font('Barlow Condensed', 'barlow-condensed/files/barlow-condensed-latin-600-normal.woff2', 600),
  font('Barlow Condensed', 'barlow-condensed/files/barlow-condensed-latin-700-normal.woff2', 700),
  font('Bangers', 'bangers/files/bangers-latin-400-normal.woff2', 400),
].join('\n');

const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8').replace(/\n\s+/g, '\n');
const credit = `<!-- Space Survivor, build 7. MIT License, (c) 2026 Space Survivor contributors: https://github.com/hhalilcelikk/space-survivor. Uses three.js (MIT, three.js authors), Saira Stencil One, Barlow Condensed and Bangers (SIL Open Font License), simplex noise by Ashima Arts / Stefan Gustavson (MIT). Techniques adapted from Cinderwatch by kevintngo (MIT). -->\n`;
const html = fs.readFileSync(path.join(root, 'src/index.template.html'), 'utf8')
  .replace('/*FONTS*/', () => fonts)
  .replace('/*CSS*/', () => css)
  .replace('/*JS*/', () => js)
  .replace('<!doctype html>', '<!doctype html>\n' + credit);
// dist/index.html is what the tests load; index.html at the root is the copy GitHub Pages serves.
// `node build.mjs --dev` skips minifying and leaves the published copy alone.
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), html);
if (!dev) fs.writeFileSync(path.join(root, 'index.html'), html);
// the music tracks live next to the page in music/; the test copy gets them too
const mdir = path.join(root, 'music');
if (fs.existsSync(mdir)) {
  fs.mkdirSync(path.join(root, 'dist/music'), { recursive: true });
  for (const f of fs.readdirSync(mdir)) if (f.endsWith('.mp3')) fs.copyFileSync(path.join(mdir, f), path.join(root, 'dist/music', f));
}
console.log(dev ? 'dist/index.html' : 'index.html + dist/index.html', (html.length / 1024).toFixed(0) + ' KB', '(js ' + (js.length / 1024).toFixed(0) + ' KB)');
