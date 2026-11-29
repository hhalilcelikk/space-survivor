// Music check over http (the tracks don't load from file://): node test/music.mjs
// For each look: PLAY starts the track, it decodes, loops on the right points, the seam lines up, and the
// Settings switch stops and restarts it
// (the last 40 ms before loopEnd match the 40 ms before loopStart, below ~2 kHz).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const root = path.resolve('dist');
const types = { '.html': 'text/html', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const port = server.address().port;

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--autoplay-policy=no-user-gesture-required', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
let failed = false;
for (const theme of ['foundry', 'ink']) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) errors.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().endsWith('/favicon.ico')) errors.push(r.status() + ' ' + r.url()); });
  await page.addInitScript(() => {
    window.__music = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (...a) { if (this.buffer && this.buffer.duration > 30) window.__music.push(this); return start.apply(this, a); };
    const stop = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.stop = function (...a) { this.__stopped = true; return stop.apply(this, a); };
  });
  await page.goto(`http://127.0.0.1:${port}/index.html?theme=${theme}&q=1`);
  await page.waitForFunction(() => window.__ss, null, { timeout: 60000 });
  await page.evaluate(() => document.querySelector('#title .start').click());
  await page.waitForFunction(() => window.__music.length > 0, null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const s = window.__music[0], b = s.buffer, sr = b.sampleRate, d = b.getChannelData(0);
    // compare below ~2 kHz (an 8-sample box filter): the loop points fall between samples at the context's rate,
    // so a sub-sample offset would make bright, noisy material look mismatched when it isn't
    const win = (t) => { const e = Math.round(t * sr), n = Math.round(0.04 * sr), o = new Float32Array(n); for (let i = 0; i < n; i++) { let a = 0; for (let k = 0; k < 8; k++) a += d[e - n + i - k]; o[i] = a / 8; } return o; };
    const x = win(s.loopEnd), y = win(s.loopStart);
    let xy = 0, xx = 0, yy = 0; for (let i = 0; i < x.length; i++) { xy += x[i] * y[i]; xx += x[i] * x[i]; yy += y[i] * y[i]; }
    return { dur: b.duration, sr, loop: s.loop, ls: s.loopStart, le: s.loopEnd, seam: xy / Math.sqrt(xx * yy), ctx: s.context.state, t: s.context.currentTime, plays: window.__music.length, state: window.__ss.state };
  });
  // Settings > Music off stops the track; on again starts it from the top
  await page.evaluate(() => document.querySelector('#hangar .hg-set').click());
  await page.evaluate(() => document.querySelector('#settings .tog[data-k="music"]').click());
  await page.waitForTimeout(2000);
  r.stopped = await page.evaluate(() => window.__music[0].__stopped === true);
  await page.evaluate(() => document.querySelector('#settings .tog[data-k="music"]').click());
  await page.waitForTimeout(800);
  r.restarted = await page.evaluate(() => window.__music.length === 2);
  const ok = r.loop && r.seam > 0.9 && r.ctx === 'running' && r.plays === 1 && r.stopped && r.restarted && !errors.length;
  if (!ok) failed = true;
  console.log(theme, ok ? 'ok' : 'FAIL', JSON.stringify({ ...r, seam: +r.seam.toFixed(4), dur: +r.dur.toFixed(3) }), errors.length ? errors : '');
  await page.close();
}
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
