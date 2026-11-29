// Trailer capture helpers: open the game in capture mode, drive it, frame shots, screenshot.
import { chromium } from 'playwright';
export const W = 1920, H = 1080;
export async function open(theme, extra = '') {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })).newPage();
  page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
  await page.goto(`file://${process.cwd()}/dist/index.html?cine=1&q=1&theme=${theme}${extra}`);
  await page.waitForFunction(() => window.__ss && window.__ss.cine, null, { timeout: 60000 });
  await page.addStyleTag({ content: '#hud,#touch,#stick,.screen,#toast,#banner,#bossbar,#ov,#settings{display:none!important} body{cursor:none}' });
  await page.addScriptTag({ path: 'test/trailer/director.js' });
  return { browser, page };
}
