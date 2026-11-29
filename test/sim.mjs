// Fast balance sim in Node (no rendering): node test/sim.mjs [minutes] [seed]
import * as esbuild from 'esbuild';
const out = await esbuild.build({ entryPoints: ['test/simentry.js'], bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error' });
const mod = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
mod.run(+(process.argv[2] || 15), +(process.argv[3] || 7), process.argv[4] || 'smart');
