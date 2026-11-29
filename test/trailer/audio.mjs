// Render a trailer soundtrack in headless Chrome (OfflineAudioContext) and save it as a WAV.
// node test/trailer/audio.mjs [entry.js] [globalFn] [out.wav]
import { build } from 'esbuild';
import { chromium } from 'playwright';
import { writeFileSync } from 'fs';
const [entry = 'test/trailer/score.js', fn = 'renderScore', outFile = 'test/trailer/out/score.wav'] = process.argv.slice(2);
const r = await build({ entryPoints: [entry], bundle: true, format: 'iife', write: false });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGEERROR', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.text()); });
await page.setContent('<html><body></body></html>');
await page.addScriptTag({ content: r.outputFiles[0].text });
const t0 = Date.now();
const { b64, peak } = await page.evaluate((fn) => window[fn](), fn);
writeFileSync(outFile, Buffer.from(b64, 'base64'));
console.log(outFile, 'peak', peak.toFixed(3), ((Date.now() - t0) / 1000).toFixed(1) + 's');
await browser.close();
