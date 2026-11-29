// Render the 3D item icons into a contact sheet: node test/icons.mjs
import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
const page = await (await browser.newContext({ viewport: { width: 1240, height: 1420 } })).newPage();
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.text()); });
page.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
const theme = process.argv[2] || 'foundry';
await page.goto(`file://${process.cwd()}/dist/index.html?q=1&theme=${theme}`);
await page.waitForFunction(() => window.__ss && Object.keys(window.__ss.art).length > 50, null, { timeout: 90000 });
await page.evaluate(() => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;inset:0;z-index:999;background:#111;display:flex;flex-wrap:wrap;gap:6px;padding:10px;align-content:flex-start';
  for (const [id, url] of Object.entries(window.__ss.art)) d.insertAdjacentHTML('beforeend', `<div style="color:#ccc;font:11px sans-serif;text-align:center;width:112px"><img src="${url}" width="112" height="112"><br>${id}</div>`);
  document.body.appendChild(d);
});
await page.waitForTimeout(300);
await page.screenshot({ path: `test/out/icons-${theme}.png` });
console.log(logs.join('\n') || 'no errors');
await browser.close();
