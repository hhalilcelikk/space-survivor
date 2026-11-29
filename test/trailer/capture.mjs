// node test/trailer/capture.mjs <mode keys|full> <shot>[:theme] ...
// keys: renders a few frames per shot to look at; full: every frame, encoded to clips/<shot>.mp4
import { open } from './lib.mjs';
import { mkdirSync, rmSync, renameSync, existsSync } from 'fs';
import { execFileSync } from 'child_process';
const [mode, ...list] = process.argv.slice(2);
mkdirSync('test/trailer/frames', { recursive: true }); mkdirSync('test/trailer/clips', { recursive: true });
for (const item of list) {
  const [shot, theme = 'foundry'] = item.split(':');
  const tag = theme === 'foundry' ? shot : `${shot}-${theme}`;
  const dir = `test/trailer/frames/${tag}`;
  rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
  const t0 = Date.now();
  const { browser, page } = await open(theme, '&seed=1');
  await page.evaluate(() => document.fonts.ready);
  const n = await page.evaluate((s) => { window.__shots[s].setup(); return window.__shots[s].n; }, shot);
  const keys = mode === 'keys' ? new Set(process.env.KEYS ? process.env.KEYS.split(',').map(Number) : [0, Math.round(n * 0.25), Math.round(n * 0.5), Math.round(n * 0.75), n - 1]) : null;
  for (let f = 0; f < n; f++) {
    await page.evaluate(([s, f]) => window.__shots[s].frame(f), [shot, f]);
    if (!keys || keys.has(f)) await page.screenshot({ path: `${dir}/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  await browser.close();
  console.log(tag, n, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's');
  if (mode === 'full' && !tag.endsWith('-ink') && shot !== 's5') {
    const tmp = `test/trailer/clips/${tag}.tmp.mp4`;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', `${dir}/%05d.jpg`, '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', '30', tmp]);
    renameSync(tmp, `test/trailer/clips/${tag}.mp4`);
    rmSync(dir, { recursive: true, force: true });
    console.log('encoded', tag);
  }
}
