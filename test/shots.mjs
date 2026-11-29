// Screenshot tour: node test/shots.mjs <phone|desktop|land> <scene...>
// scenes: title hud levelup chest boss5 boss10 boss15 warp g2 g3 g4 over
import { chromium } from 'playwright';
const dev = process.argv[2] || 'phone';
const scenes = process.argv.slice(3);
const V = dev === 'phone' ? { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : dev === 'land' ? { width: 844, height: 390, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { width: 1280, height: 720, deviceScaleFactor: 1 };
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const BUILD = 'pulse:5,rail:4,seeker:3,arc:3,scatter:2,halo:4,gravity:3,over:3,velocity:2,uplink:2,hull:2';
const MAXED = 'pulse:6,rail:6,seeker:6,arc:6,scatter:6,halo:6,gravity:6,over:5,velocity:5,uplink:5,field:5,hull:5';
const SC = {
  title: { q: '' },
  pick: { q: '', notheme: true },
  hangar: { q: '', hangar: 'ship', scrap: 2600 },
  pilot: { q: '', hangar: 'pilot', scrap: 2600 },
  galaxy: { q: '', hangar: 'galaxy', cleared: 2 },
  settings: { q: '', settings: true },
  combo: { q: `items=gravity:6,field:3,pulse:4,halo:2&t=3&god=1`, play: 1, cards: [{ type: 'new', id: 'tractor', lv: 1 }, { type: 'new', id: 'over', lv: 1 }, { type: 'up', id: 'pulse', lv: 5 }] },
  cleared: { q: `items=${MAXED}&t=15.05&god=1`, play: 1, killBoss: true, warp: 3.5, wait: 1800 },
  elite: { q: `items=${BUILD}&t=3.97&god=1`, play: 3 },
  gravity: { q: `items=gravity:4,field:2,pulse:3&t=3&god=1`, play: 1, cards: [{ type: 'up', id: 'gravity', lv: 5 }, { type: 'up', id: 'field', lv: 3 }, { type: 'new', id: 'tractor', lv: 1 }] },
  hud: { q: `items=${BUILD}&t=3&god=1`, play: 6 },
  levelup: { q: `items=${BUILD}&t=3&god=1`, play: 2, levelup: true },
  levelevo: { q: `items=pulse:6,over:2,rail:5,halo:3&t=3&god=1`, play: 1, levelup: true },
  chest: { q: `items=${BUILD}&t=3&god=1`, play: 1, chest: 3 },
  boss5: { q: `items=${BUILD}&t=5.05&god=1`, play: 7 },
  boss10: { q: `items=${MAXED}&t=10.05&god=1`, play: 8 },
  boss15: { q: `items=${MAXED}&t=15.05&god=1`, play: 9 },
  gate: { q: `items=${MAXED}&t=15.05&god=1`, play: 1, killBoss: true },
  warp: { q: `items=${MAXED}&t=15.05&god=1`, play: 1, killBoss: true, warp: 0.9 },
  banner: { q: `items=${MAXED}&t=15.05&god=1`, play: 1, killBoss: true, warp: 2.0 },
  g2: { q: `items=${MAXED}&g=2&t=4&god=1`, play: 8 },
  g3: { q: `items=${MAXED}&g=3&t=4&god=1`, play: 8 },
  g4: { q: `items=${MAXED}&g=4&t=4&god=1`, play: 8 },
  pause: { q: `items=${BUILD}&t=3&god=1`, play: 2, pause: true },
  long: { q: `god=1&autopick=1`, long: 19 },
  over: { q: `items=${BUILD}&t=3`, play: 1, die: true, wait: 2600 },
};
for (const name of scenes) {
  const S = SC[name];
  const ctx = await browser.newContext({ viewport: { width: V.width, height: V.height }, deviceScaleFactor: V.deviceScaleFactor, isMobile: !!V.isMobile, hasTouch: !!V.hasTouch });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
  page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  const theme = process.env.THEME || 'foundry';
  if (S.notheme) await page.addInitScript(() => { try { localStorage.clear(); } catch (_) {} });
  await page.goto(`file://${process.cwd()}/dist/index.html?seed=11&q=1&${S.notheme ? '' : 'theme=' + theme + '&'}${S.q}`);
  await page.waitForFunction(() => window.__ss && Object.keys(window.__ss.art).length > 50, null, { timeout: 120000 });
  if (S.hangar || S.settings) {
    await page.evaluate((S) => {
      const P = window.__ss.profile.get();
      if (S.scrap) { P.scrap = S.scrap; P.ships.harvester = { owned: true, refit: 2 }; P.pilot = { damage: 2, hp: 1, magnet: 2 }; }
      if (S.cleared) { P.cleared = S.cleared; P.galaxy = S.cleared + 1; P.best = { 1: 900, 2: 900, 3: 412 }; }
      if (S.hangar) { window.__ss.openHangar(); document.querySelector(`.hg-tabs button[data-tab=${S.hangar}]`).click(); }
      if (S.settings) document.querySelector('#title .tset').click();
    }, S);
    await page.waitForTimeout(500);
  } else if (name !== 'title' && name !== 'pick') {
    await page.evaluate(() => window.__ss.start());
    await page.evaluate(async (S) => {
      const ss = window.__ss;
      const g = ss.game;
      for (let i = 0; i < (S.play || 0) * 2; i++) { ss.setInput(Math.sin(i * 0.4), Math.cos(i * 0.3)); ss.advance(0.5); if (ss.state === 'levelup' && !S.levelup) ss.pick(0); if (ss.state === 'chest') document.querySelector('#chest .chest-go').click(); }
      ss.setInput(0, 0);
      if (S.long) {
        for (let i = 0; i < S.long * 60; i++) {
          ss.setInput(Math.sin(i * 0.05), Math.cos(i * 0.037));
          if (g.gate) { const dx = g.gate.x - g.p.x, dz = g.gate.z - g.p.z, l = Math.hypot(dx, dz) || 1; ss.setInput(dx / l, dz / l); }
          ss.advance(1);
          if (ss.state === 'chest') document.querySelector('#chest .chest-go').click();
          if (ss.state === 'levelup') ss.pick(0);
        }
        window.__longLog = { galaxy: g.galaxy, gt: g.gt, level: g.level, kills: g.kills };
      }
      if (S.killBoss) { const b = g.enemies.find((e) => e.boss); if (b) g.damage(b, 1e9, 'pulse', b.x, b.z, { raw: true }); ss.advance(1.2); if (ss.state === 'chest') document.querySelector('#chest .chest-go').click(); }
      if (S.warp) { const gt = g.gate; if (gt) { g.p.x = gt.x; g.p.z = gt.z + 0.5; } ss.advance(S.warp); }
      if (S.chest) { g.events.push({ type: 'chest', n: S.chest }); ss.advance(1 / 60); }
      if (S.levelup) { g.pending = Math.max(1, g.pending); ss.advance(1 / 60); }
      if (S.pause) document.querySelector('#hud .pause').click();
      if (S.die) { g.god = false; g.hurtPlayer(1e6); ss.advance(0.5); }
      if (S.cards) ss.ui.levelUp(g, S.cards, () => {});
    }, S);
    if (S.warp && S.wait) await page.waitForFunction(() => window.__ss.state === 'cleared', null, { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(S.wait || (S.levelup || S.chest ? 700 : 400));
    if (S.die) { await page.waitForFunction(() => window.__ss.state === 'over', null, { timeout: 20000 }); await page.waitForTimeout(700); }
  } else await page.waitForTimeout(800);
  await page.screenshot({ path: `test/out/${dev}-${name}.png` });
  if (S.long) console.log('long run', JSON.stringify(await page.evaluate(() => window.__longLog)));
  const st = await page.evaluate(() => ({ state: window.__ss.state, g: window.__ss.game.galaxy, t: (window.__ss.game.gt / 60).toFixed(2), en: window.__ss.game.enemies.length, b: window.__ss.game.bullets.length, q: window.__ss.quality() }));
  console.log(name, JSON.stringify(st), logs.slice(0, 3).join(' | '));
  await ctx.close();
}
await browser.close();
