// Headless play test: node test/play.mjs <phone|desktop> <scenario> [query]
import { chromium } from 'playwright';
import fs from 'node:fs';
const [,, dev = 'phone', scen = 'basic', extra = ''] = process.argv;
const V = dev === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : dev === 'land' ? { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1280, height: 720, deviceScaleFactor: 1 };
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const ctx = await browser.newContext({ viewport: { width: V.width, height: V.height }, deviceScaleFactor: V.deviceScaleFactor, isMobile: !!V.isMobile, hasTouch: !!V.hasTouch });
const page = await ctx.newPage();
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
fs.mkdirSync('test/out', { recursive: true });
const url = `file://${process.cwd()}/dist/index.html?shots=1&q=1&seed=7${extra ? '&' + extra : ''}`;
await page.goto(url);
await page.waitForFunction(() => window.__ss, null, { timeout: 60000 });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (name) => { await frame(); await page.screenshot({ path: `test/out/${dev}-${name}.png` }); console.log('shot', name); };
const st = () => page.evaluate(() => window.__ss.state);
const info = () => page.evaluate(() => { const g = window.__ss.game; return { t: g.t.toFixed(1), lv: g.level, hp: Math.round(g.p.hp), kills: g.kills, en: g.enemies.length, gems: g.gems.length, fx: g.fx.n, inv: [...g.inv.gun, ...g.inv.core, ...g.inv.base].map((e) => e.id + e.lv).join(' ') }; });

async function run(sec, pick = 0, shotLevel = null) {
  const steps = Math.round(sec / 0.5);
  for (let i = 0; i < steps; i++) {
    const a = i * 0.37;
    await page.evaluate(([x, z]) => window.__ss.setInput(x, z), [Math.sin(a) * 0.8, Math.cos(a * 0.7) * 0.8]);
    await page.evaluate(() => window.__ss.advance(0.5));
    const s = await st();
    if (s === 'levelup') {
      if (shotLevel) { await shot(shotLevel); shotLevel = null; }
      await page.evaluate((k) => window.__ss.pick(k), pick);
    } else if (s === 'chest') {
      await page.evaluate(() => document.querySelector('#chest .chest-go').click());
    } else if (s !== 'play' && s !== 'dying') break;
  }
}

async function bot(sec, logEvery = 30) {
  let nextLog = logEvery;
  for (let t = 0; t < sec; t += 0.25) {
    await page.evaluate(() => {
      const S = window.__ss, g = S.game, p = g.p;
      let tx = 0, tz = 0;
      for (const e of g.enemies) { if (!e.alive) continue; const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || 1; const R = e.elite ? 9 : 6.5; if (d < R) { const w = (R - d) / R * (e.elite ? 3 : 1) * (e.hazard ? 1.6 : 1); tx += dx / d * w; tz += dz / d * w; } }
      let best = null, bd = 1e9;
      for (const c of g.chests) { const d = Math.hypot(c.x - p.x, c.z - p.z) * 0.5; if (d < bd) { bd = d; best = c; } }
      for (const m of g.gems) { const d = Math.hypot(m.x - p.x, m.z - p.z); if (d < bd) { bd = d; best = m; } }
      let gx = 0, gz = 0;
      if (best && bd < 20) { const d = Math.hypot(best.x - p.x, best.z - p.z) || 1; gx = (best.x - p.x) / d; gz = (best.z - p.z) / d; }
      let ix = tx * 1.4 + gx * 0.9, iz = tz * 1.4 + gz * 0.9;
      if (!best && Math.hypot(tx, tz) < 0.1) { ix = Math.sin(g.t * 0.3); iz = Math.cos(g.t * 0.23); }
      const l = Math.hypot(ix, iz) || 1; S.setInput(ix / l, iz / l);
      S.advance(0.25);
    });
    const s = await st();
    if (s === 'levelup') await page.evaluate(() => {
      const S = window.__ss, cs = S.cards || [], g = S.game;
      const score = (c) => c.type === 'evolve' ? 100 : c.type === 'repair' ? 1 : !c.id ? 0 : (() => { const it = window.__ss.items[c.id]; if (it.kind === 'gun') return c.type === 'new' ? 40 : 50; if (it.kind === 'core') return c.type === 'new' ? 45 : 48; const pairs = g.inv.gun.some((x) => window.__ss.items[x.id].base === c.id) || g.inv.core.some((x) => (window.__ss.items[x.id].bases || []).includes(c.id)); return pairs ? 44 : 20; })();
      let bi = 0; cs.forEach((c, i) => { if (score(c) > score(cs[bi])) bi = i; });
      S.pick(bi);
    });
    else if (s === 'chest') await page.evaluate(() => document.querySelector('#chest .chest-go').click());
    else if (s !== 'play' && s !== 'dying') { console.log('ended', s, await info()); break; }
    if (t >= nextLog) { nextLog += logEvery; console.log(JSON.stringify(await info())); }
  }
}

if (scen === 'bot') {
  await page.evaluate(() => window.__ss.start());
  await bot(+(process.env.SEC || 300));
  await shot('bot-end');
} else if (scen === 'basic') {
  await shot('title');
  await page.evaluate(() => document.querySelector('#title .start').click());
  // PLAY opens the Hangar; LAUNCH starts the run
  await frame();
  if ((await st()) === 'hangar') { await shot('hangar'); await page.evaluate(() => document.querySelector('#hangar .hg-launch').click()); }
  await run(24, 0, 'levelup');
  console.log(await info());
  await shot('play-24s');
  await run(40, 0);
  console.log(await info());
  await shot('play-64s');
} else if (scen === 'late') {
  await page.evaluate(() => window.__ss.start());
  await run(14, 0, 'levelup-late');
  console.log(await info());
  await shot('late');
} else if (scen === 'evolve') {
  await page.evaluate(() => window.__ss.start());
  await page.evaluate(() => { const g = window.__ss.game; g.gainXp(200); });
  await page.evaluate(() => window.__ss.advance(0.1));
  await shot('evolve-card');
  await page.evaluate(() => window.__ss.pick(0));
  await page.evaluate(() => window.__ss.advance(0.6));
  await shot('evolved');
  console.log(await info());
} else if (scen === 'chest') {
  await page.evaluate(() => window.__ss.start());
  await page.evaluate(() => window.__ss.advance(2));
  await page.evaluate(() => { const g = window.__ss.game; g.chests.push({ x: g.p.x, z: g.p.z, t: 0, ry: 0 }); });
  await page.evaluate(() => window.__ss.advance(0.2));
  await shot('chest');
} else if (scen === 'over') {
  await page.evaluate(() => window.__ss.start());
  await run(30, 0);
  await page.evaluate(() => { const g = window.__ss.game; g.hurtPlayer(9999); });
  await page.evaluate(() => window.__ss.advance(0.2));
  for (let i = 0; i < 40 && (await st()) === 'dying'; i++) await page.waitForTimeout(100);
  await shot('over');
} else if (scen === 'pause') {
  await page.evaluate(() => window.__ss.start());
  await run(6, 0);
  await page.evaluate(() => document.querySelector('#hud .pause').click());
  await shot('pause');
}
const errs = logs.filter((l) => !/GPU stall|swiftshader|WebGL: INVALID|Automatic fallback/i.test(l));
if (errs.length) console.log('LOGS\n' + errs.slice(0, 20).join('\n'));
else console.log('no errors');
await browser.close();
