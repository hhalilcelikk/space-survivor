// Bootstrap: renderer, camera, loop, screens.
import './boot.js';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Particles } from './engine/particles.js';
import { Ribbons } from './engine/ribbons.js';
import theme from './theme/foundry.js';
import { Env } from './theme/env.js';
import { Game } from './game.js';
import { Input } from './input.js';
import { UI, fmt, ART } from './ui.js';
import { renderIcons } from './icons3d.js';
import { ITEMS, runMods } from './data.js';
import { Sfx } from './sfx.js';
import { profile } from './profile.js';
import { Hangar, showCleared, openSettings, showPicker } from './hangar.js';
import { VARIANT } from './theme/palette.js';

const Q = new URLSearchParams(location.search);
const coarse = matchMedia('(pointer: coarse)').matches;
const FOV = 40, TILT = THREE.MathUtils.degToRad(33);

const SET = profile.get().settings;
const INK = VARIANT === 'ink';

// ---------------------------------------------------------------- renderer
const canvas = document.getElementById('gl');
const ov = document.getElementById('ov');
const octx = ov.getContext('2d');
let W = innerWidth, H = innerHeight;
// graphics setting: auto adapts to the frame rate; high and low hold a fixed resolution
let qMode = Q.has('q') ? 'fixed' : SET.quality || 'auto';
const qFor = (m) => (m === 'low' ? 0.55 : m === 'high' ? 1 : coarse ? 0.85 : 1);
let quality = Q.has('q') ? +Q.get('q') : qFor(qMode);
const maxDpr = () => Math.min(window.devicePixelRatio || 1, 2);
let dpr = maxDpr() * quality;

const CINE = Q.has('cine'); // trailer capture: no game loop, the capture script steps the game and frames each shot itself
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, preserveDrawingBuffer: Q.has('shots') || CINE });
renderer.setPixelRatio(dpr);
renderer.setSize(W, H, false);
renderer.toneMapping = theme.toneMapping;
renderer.toneMappingExposure = theme.exposure;
renderer.setClearColor(theme.clear, 1);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, W / H, 1, 1400);
const time = { value: 0 };
const fx = new Particles(coarse ? 5000 : 9000, { ink: INK, inkColor: 0x0d0b14, inkW: 0.2 });
const rb = new Ribbons(coarse ? 20000 : 32000, { ink: INK, inkColor: 0x0d0b14 });
scene.add(fx.mesh); scene.add(rb.mesh);

const env = new Env(scene, time, { lite: coarse, ink: INK });

const rt = new THREE.WebGLRenderTarget(Math.round(W * dpr), Math.round(H * dpr), { type: THREE.HalfFloatType, samples: coarse ? 2 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(dpr); composer.setSize(W, H);
composer.addPass(new RenderPass(scene, camera));
// Ink Nova has no bloom: hard edges and outlines do the work
const bloom = theme.bloom ? new UnrealBloomPass(new THREE.Vector2(W, H), theme.bloom.strength, theme.bloom.radius, theme.bloom.threshold) : null;
if (bloom) composer.addPass(bloom);
composer.addPass(new OutputPass());

const caps = coarse || qMode === 'low'
  ? { enemies: 250, shots: 300, gems: 300, nums: 30, chunks: 360 }
  : { enemies: 500, shots: 600, gems: 600, nums: 60, chunks: 420 };

// ---------------------------------------------------------------- game
const parseItems = (s) => (s ? s.split(',').map((x) => { const [id, lv] = x.split(':'); return [id, +(lv || 1)]; }).filter(([id]) => ITEMS[id]) : null);
const runOpts = (g) => ({
  seed: Q.has('seed') ? +Q.get('seed') : undefined,
  god: Q.get('god') === '1',
  items: parseItems(Q.get('items')),
  t: Q.has('t') ? +Q.get('t') : 0,
  galaxy: Q.has('g') ? +Q.get('g') : g,
  mods: runMods(profile.get()),
});
const sfx = new Sfx(SET.sound, INK ? 'ink' : 'foundry');
// fetch this look's music track in the background so it is ready by the time PLAY starts the audio
if (SET.music) setTimeout(() => sfx.loadMusic(), 1500);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const game = new Game({ scene, time, fx, rb, theme, caps, sfx, opts: { items: [] } });
const ui = new UI();
const input = new Input(document.getElementById('touch'), document.getElementById('stick'), document.getElementById('knob'));

// ---------------------------------------------------------------- camera fit
let camH = 60, camD = 16;
const tmpV = new THREE.Vector3();
function fit() {
  W = innerWidth; H = innerHeight;
  const aspect = W / H, tanH = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  let vis = aspect < 1 ? 22 / aspect : 29;
  if (vis * aspect > 54) vis = 54 / aspect;
  const R = vis / (2 * tanH) * 0.98;
  camH = R * Math.cos(TILT); camD = R * Math.sin(TILT);
  camera.aspect = aspect; camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  composer.setPixelRatio(dpr); composer.setSize(W, H);
  if (bloom) bloom.resolution.set(W, H);
  ov.width = Math.round(W * Math.min(2, window.devicePixelRatio || 1)); ov.height = Math.round(H * Math.min(2, window.devicePixelRatio || 1));
  // visible ground extents around the player
  camera.position.set(0, camH, camD); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
  let hw = 0, hz0 = 0, hz1 = 0;
  for (const [nx, ny] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    tmpV.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
    const t = -camera.position.y / tmpV.y;
    const x = camera.position.x + tmpV.x * t, z = camera.position.z + tmpV.z * t;
    hw = Math.max(hw, Math.abs(x)); if (z < 0) hz0 = Math.max(hz0, -z); else hz1 = Math.max(hz1, z);
  }
  game.view = { hw: Math.min(hw, 34), hz0: Math.min(hz0, 30), hz1: Math.min(hz1, 30) };
}
fit();
addEventListener('resize', () => { fit(); });

// ---------------------------------------------------------------- states
// title → hangar → run → (hull lost | galaxy cleared) → hangar
let state = 'title';
let warpFx = 0;
let dyingT = 0, clearT = 0;
const chestQ = [];
const hangar = new Hangar(ui, sfx, {
  back: () => toTitle(),
  settings: () => settings(() => {}),
  launch: (g) => start(g),
  preview: () => preview(),
});

function titleMeta() {
  const P = profile.get();
  document.querySelector('#title .t-scrap b').textContent = P.scrap.toLocaleString('en-US');
  const b = P.best[1] || 0;
  document.getElementById('best').textContent = P.cleared ? 'GALAXIES CLEARED ' + P.cleared : b > 0 ? 'BEST RUN ' + fmt(b) : '';
}
// the background behind the title and the Hangar: your ship idling in the chosen galaxy
let shownG = 0, shownShip = '';
function preview() {
  const P = profile.get();
  if (shownG === P.galaxy && shownShip === P.ship) return;
  shownG = P.galaxy; shownShip = P.ship;
  game.reset({ items: [], galaxy: P.galaxy, mods: runMods(P) });
  env.apply(P.galaxy);
}

function start(g = profile.get().galaxy) {
  sfx.init(); sfx.music(SET.music);
  game.reset(runOpts(g));
  shownG = 0;
  fx.n = 0; chestQ.length = 0;
  state = 'play'; dyingT = 0; clearT = 0;
  input.enabled = true; input.release();
  ui.last = {};
  env.apply(game.galaxy);
  ui.show(null);
  ui.showBanner(game.galaxy);
}
function toTitle() { state = 'title'; ui.clearToast(); input.enabled = false; input.release(); preview(); titleMeta(); ui.show('title'); }
function openHangar(tab) { state = 'hangar'; ui.clearToast(); input.enabled = false; input.release(); sfx.music(SET.music); hangar.open(tab); preview(); }
// scrap earned in the run goes to the profile (the ship's scrap bonus applies here)
function bankRun(cleared) {
  const P = profile.get(), best = P.best[game.galaxy] || 0;
  const scrap = Math.round(game.scrap * (1 + (game.mods ? game.mods.scrap : 0)));
  profile.bank(scrap, game.galaxy, game.gt, cleared);
  return { scrap, best };
}
function pause() {
  if (state !== 'play') return;
  state = 'pause'; input.release();
  const onPause = (a) => {
    if (a === 'resume') { state = 'play'; ui.show(null); }
    else if (a === 'restart') { bankRun(false); start(game.galaxy); }
    else if (a === 'settings') settings(() => ui.pause(game, onPause));
    else { bankRun(false); openHangar(); }
  };
  ui.pause(game, onPause);
}
function settings(onClose) {
  openSettings(ui, {
    change: (k, v) => {
      sfx.init();
      if (k === 'sound') sfx.setOn(v);
      else if (k === 'music') sfx.music(v);
      else if (k === 'quality') { qMode = v; setQuality(qFor(v)); }
      else if (k === 'theme') setTimeout(() => location.reload(), 280);
    },
    close: onClose,
  });
}
input.onPause = () => { if (state === 'play') pause(); else if (state === 'pause') { state = 'play'; ui.show(null); } };
document.querySelector('#hud .pause').addEventListener('click', pause);
document.querySelector('#title .start').addEventListener('click', () => { sfx.init(); sfx.music(SET.music); openHangar(); });
document.querySelector('#title .tset').addEventListener('click', () => settings(() => {}));
function toggleSound() { sfx.init(); profile.set('sound', !SET.sound); sfx.setOn(SET.sound); sfx.play('ui'); }
addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'm') toggleSound(); });
document.addEventListener('click', (e) => { if (e.target.closest('button')) { sfx.init(); sfx.play('ui'); } }, true);
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

function evolvedToast(c) { if (c && c.type === 'evolve') ui.toast('Evolved: ' + ITEMS[c.id].name, 'evo'); }

function openLevelUp() {
  state = 'levelup'; input.release();
  const cards = game.offers(3);
  window.__ss && (window.__ss.cards = cards);
  if (Q.get('autopick') === '1') { const c = cards[0]; game.apply(c); evolvedToast(c); game.pending--; state = 'play'; return; }
  ui.levelUp(game, cards, (c) => {
    if (c) { game.apply(c); evolvedToast(c); }
    game.pending--;
    state = 'play'; ui.show(null);
  });
}
function openChest(n = 1) {
  state = 'chest'; input.release();
  const rewards = [];
  for (let i = 0; i < n; i++) rewards.push(game.chestReward());
  if (Q.get('autopick') === '1') { rewards.forEach(evolvedToast); state = 'play'; return; }
  ui.chest(game, rewards, () => { rewards.forEach(evolvedToast); state = 'play'; ui.show(null); });
}
function gameOver() {
  state = 'over'; ui.clearToast(); input.enabled = false; input.release();
  const info = bankRun(false);
  ui.over(game, info, (a) => (a === 'again' ? start(game.galaxy) : openHangar()));
}
function galaxyCleared() {
  state = 'cleared'; ui.clearToast(); input.enabled = false; input.release();
  const g = game.galaxy, info = bankRun(true);
  ui.flash(); sfx.play('level');
  showCleared(ui, game, g, { t: game.gt, level: game.level, kills: game.kills, scrap: info.scrap }, () => openHangar('galaxy'));
}

function handleEvents() {
  for (const ev of game.events) {
    if (ev.type === 'toast') ui.toast(ev.text, ev.kind);
    else if (ev.type === 'hurt') { ui.hurt(); if (input.usedTouch && navigator.vibrate) try { navigator.vibrate(22); } catch (_) {} }
    else if (ev.type === 'chest') chestQ.push(ev.n || 1);
    else if (ev.type === 'warp') { warpFx = 0; }
    else if (ev.type === 'cleared') { state = 'clearing'; clearT = 0; input.enabled = false; input.release(); }
    else if (ev.type === 'dead') { state = 'dying'; input.enabled = false; input.release(); }
  }
  game.events.length = 0;
}

// ---------------------------------------------------------------- overlay (numbers, bars)
const proj = new THREE.Vector3();
function toScreen(x, y, z) { proj.set(x, y, z).project(camera); return [(proj.x + 1) * 0.5 * W, (1 - proj.y) * 0.5 * H]; }
function drawOverlay() {
  const k = ov.width / W;
  octx.setTransform(k, 0, 0, k, 0, 0);
  octx.clearRect(0, 0, W, H);
  if (state !== 'play' && state !== 'dying' && state !== 'pause' && state !== 'levelup' && state !== 'chest') return;
  const p = game.p;
  // player hull bar
  if (!p.dead) {
    const [x, y] = toScreen(p.x, 0, p.z + 1.6);
    const f = p.hp / p.maxHp, n = 10, w = 4.6, gap = 1;
    octx.fillStyle = 'rgba(12,9,8,0.85)';
    octx.beginPath(); octx.moveTo(x - 29, y - 2); octx.lineTo(x + 27, y - 2); octx.lineTo(x + 29, y); octx.lineTo(x + 29, y + 6); octx.lineTo(x - 27, y + 6); octx.lineTo(x - 29, y + 4); octx.closePath(); octx.fill();
    for (let i = 0; i < n; i++) { octx.fillStyle = (i + 0.5) / n <= f ? (f < 0.3 ? '#FF5A3C' : '#5BE3FF') : 'rgba(90,70,60,0.5)'; octx.fillRect(x - 27 + i * (w + gap), y, w, 4); }
  }
  // elite bars
  for (const e of game.enemies) {
    if (!e.elite || !e.alive || !game.onScreen(e)) continue;
    const [x, y] = toScreen(e.x, 0, e.z - e.r - 1.2);
    const f = Math.max(0, e.hp / e.maxHp);
    octx.fillStyle = 'rgba(12,9,8,0.9)'; octx.fillRect(x - 31, y - 3, 62, 8);
    octx.fillStyle = '#FF7A1A'; octx.fillRect(x - 29, y - 1, 58 * f, 4);
    octx.fillStyle = 'rgba(255,176,32,0.9)'; octx.fillRect(x - 31, y - 3, 3, 8); octx.fillRect(x + 28, y - 3, 3, 8);
    if (e.sh > 0) { octx.fillStyle = '#C9A8FF'; octx.fillRect(x - 29, y - 1, 58 * Math.min(1, e.sh / e.shMax), 2); }
    octx.textAlign = 'center';
    if (e.aff) { octx.font = '700 10px "Barlow Condensed", sans-serif'; octx.fillStyle = 'rgba(0,0,0,0.7)'; const t = e.aff.map((a) => a.toUpperCase()).join(' · '); octx.fillText(t, x + 1, y - 6); octx.fillStyle = '#FFB020'; octx.fillText(t, x, y - 7); }
    if (e.name) { octx.font = INK ? '400 13px "Bangers", sans-serif' : '400 12px "Saira Stencil One", sans-serif'; octx.fillStyle = 'rgba(0,0,0,0.8)'; octx.fillText(e.name.toUpperCase(), x + 1, y - 18); octx.fillStyle = INK ? '#FFF6E0' : '#FFD9B0'; octx.fillText(e.name.toUpperCase(), x, y - 19); }
  }
  // off-screen markers for chests (cyan) and elites (orange)
  const [px, py] = toScreen(p.x, 0, p.z), m = 30;
  const mark = (x, z, color) => {
    let [sx, sy] = toScreen(x, 0, z);
    if (sx > m && sx < W - m && sy > m + 90 && sy < H - m) return;
    let dx = sx - px, dy = sy - py; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const tx = dx > 0 ? (W - m - px) / dx : dx < 0 ? (m - px) / dx : 1e9, ty = dy > 0 ? (H - m - py) / dy : dy < 0 ? (m + 90 - py) / dy : 1e9;
    const k = Math.min(tx, ty); const ex = px + dx * k, ey = py + dy * k;
    octx.save(); octx.translate(ex, ey); octx.rotate(Math.atan2(dy, dx));
    octx.globalAlpha = 0.75 + 0.25 * Math.sin(time.value * 8);
    octx.fillStyle = color; octx.beginPath(); octx.moveTo(12, 0); octx.lineTo(-7, -9); octx.lineTo(-3, 0); octx.lineTo(-7, 9); octx.closePath(); octx.fill();
    octx.restore();
  };
  if (!p.dead) { for (const c of game.chests) mark(c.x, c.z, '#5BE3FF'); for (const m of game.magnets) mark(m.x, m.z, '#9FE8FF'); for (const e of game.enemies) if ((e.elite || e.boss) && e.alive) mark(e.x, e.z, e.boss ? '#FF5A3C' : '#FF7A1A'); if (game.gate) mark(game.gate.x, game.gate.z, '#9FE8FF'); }
  // damage numbers
  octx.textAlign = 'center'; octx.textBaseline = 'middle'; octx.lineJoin = 'round';
  for (const n of game.nums) {
    if (!SET.nums && !n.heal && !n.scrap) continue;
    const [x, y] = toScreen(n.x, 1, n.z);
    const a = 1 - Math.max(0, (n.t - 0.5) / 0.3), sc = 1 + 0.45 * Math.max(0, 0.12 - n.t) / 0.12;
    octx.save(); octx.globalAlpha = a; octx.translate(x + n.dx * 14, y - 10 - n.t * 34); octx.scale(sc, sc);
    octx.font = INK ? `400 ${n.crit ? 22 : n.scrap || n.heal ? 17 : 15}px "Bangers", "Barlow Condensed", sans-serif` : `700 ${n.crit ? 20 : n.scrap || n.heal ? 16 : 14}px "Barlow Condensed", sans-serif`;
    octx.lineWidth = INK ? 4.5 : 3.5; octx.strokeStyle = INK ? '#0d0b14' : 'rgba(16,8,4,0.92)';
    const txt = n.crit ? n.v + '!' : String(n.v);
    octx.strokeText(txt, 0, 0);
    octx.fillStyle = n.heal ? '#7CF2B6' : n.crit ? (INK ? '#FF4B3A' : '#5BE3FF') : n.scrap ? '#FFB020' : INK ? '#FFF6E0' : '#FFE3C4';
    octx.fillText(txt, 0, 0);
    octx.restore();
  }
}

// ---------------------------------------------------------------- loop
const cam = { x: 0, z: 0 };
let last = performance.now(), acc = 0, ftAvg = 16, slowT = 0, fastT = 0, hold = 0, back = 4;
function setQuality(q) {
  quality = q; dpr = maxDpr() * quality;
  renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
  composer.setPixelRatio(dpr); composer.setSize(W, H);
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.min(0.1, (now - last) / 1000); last = now;
  if (document.hidden) return;
  if (state === 'play' || state === 'dying') {
    game.input = input.vector();
    acc += Math.min(raw, 1 / 20);
    let n = 0;
    while (acc >= 1 / 60 && n < 3) {
      game.step(game.slow > 0 ? (1 / 60) * 0.35 : 1 / 60);
      if (game.slow > 0) game.slow -= 1 / 60;
      acc -= 1 / 60; n++;
      handleEvents();
      if (state === 'play' && !game.warp && chestQ.length) { openChest(chestQ.shift()); break; }
      if (state === 'play' && !game.warp && game.pending > 0) { openLevelUp(); break; }
    }
    if (n === 3) acc = 0;
    if (state === 'dying') { dyingT += raw; if (dyingT > 1.6) gameOver(); }
  } else if (state === 'clearing') {
    // hold the jump at full stretch, then show the summary
    clearT += raw; time.value += raw;
    if (clearT > 0.85) galaxyCleared();
  } else if (state === 'title' || state === 'hangar' || state === 'pick') {
    time.value += raw;
    game.p.ang = Math.PI + 0.25 * Math.sin(time.value * 0.4); game.p.bank = 0.12 * Math.sin(time.value * 0.7);
  }
  // camera
  const p = game.p, sh = SET.shake ? game.shake * (reduced ? 0.35 : 1) : 0;
  const sx = sh ? (Math.random() - 0.5) * sh : 0, sz = sh ? (Math.random() - 0.5) * sh : 0;
  const fk = Math.min(1, raw * 5);
  cam.x += (p.x + p.vx * 0.3 - cam.x) * fk; cam.z += (p.z + p.vz * 0.3 - cam.z) * fk;
  if (state === 'title' || state === 'hangar' || state === 'pick') { cam.x = p.x; cam.z = p.z; }
  camera.position.set(cam.x + sx, camH, cam.z + camD + sz);
  camera.lookAt(cam.x + sx * 0.5, 0, cam.z + sz * 0.5);
  // warp: the view stretches out, then snaps back in the new galaxy
  const wk = state === 'clearing' || state === 'cleared' ? 1 : game.warp ? Math.pow(Math.min(1, game.warp.t / 1.25), 2) : 0;
  warpFx += (wk - warpFx) * Math.min(1, raw * 10);
  const fov = FOV + 26 * warpFx;
  if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
  env.warp.value = warpFx;
  env.update(raw, cam.x, cam.z, p.vx, p.vz, camera, W, H, dpr, camera.fov);
  game.render();
  composer.render();
  drawOverlay();
  if (state === 'play') ui.update(game);
  if (state === 'play' || state === 'dying') ui.tick(raw);
  // adaptive resolution (borrowed from Cinderwatch's loop)
  if (qMode === 'auto') {
    ftAvg += (raw * 1000 - ftAvg) * 0.05;
    hold -= raw;
    if (ftAvg > 22.5) { slowT += raw; fastT = 0; } else if (ftAvg < 17.5) { fastT += raw; slowT = 0; } else { slowT = 0; fastT = 0; }
    if (slowT > 1.2 && quality > 0.55) { setQuality(Math.max(0.55, quality - 0.15)); slowT = 0; ftAvg = 16; hold = back; back = Math.min(60, back * 2); }
    else if (fastT > 3 && quality < 1 && hold <= 0) { setQuality(Math.min(1, quality + 0.15)); fastT = 0; }
  }
}
if (INK) {
  document.querySelector('#title .t-kicker').textContent = 'AN INK NOVA SURVIVOR';
  document.querySelector('#title .t-rule b').textContent = 'INK NOVA';
}
// first launch: pick a look (Foundry or Ink Nova); the choice is saved on this device
if (SET.theme == null && !Q.has('theme')) {
  state = 'pick'; preview();
  showPicker(ui, (v) => { profile.set('theme', v); if (v !== VARIANT) { setTimeout(() => location.reload(), 120); return; } toTitle(); });
} else toTitle();
if (!CINE) requestAnimationFrame(frame);
// item and ship art: rendered once, shortly after the first frame so the title shows at once
setTimeout(() => { Object.assign(ART, renderIcons(ITEMS, coarse ? 112 : 128, game.A.shipGeos, INK)); ui.last = {}; if (state === 'hangar') hangar.render(); }, 60);

// ---------------------------------------------------------------- test hooks
window.__ss = {
  game, ui, items: ITEMS, art: ART,
  get state() { return state; },
  start, profile, openHangar, toTitle,
  setInput(x, z) { input.keys.clear(); input.sx = x; input.sy = z; },
  advance(sec) { const n = Math.round(sec * 60); for (let i = 0; i < n && (state === 'play' || state === 'dying'); i++) { game.input = input.vector(); game.step(1 / 60); handleEvents(); if (state === 'play' && !game.warp && chestQ.length) openChest(chestQ.shift()); if (state === 'play' && !game.warp && game.pending > 0) openLevelUp(); } },
  pick(i) { const b = document.querySelectorAll('#levelup .card')[i]; if (b) b.click(); },
  quality: () => quality,
};
if (CINE) {
  window.__ss.cine = {
    scene, camera, renderer, composer, env, game, time, fx, rb, ui, bloom, theme, INK,
    size: () => ({ W, H, dpr }),
    // a run in progress with no screens and no input: the capture script drives the ship
    begin(o) { state = 'play'; input.enabled = false; game.reset(o); env.apply(game.galaxy); ui.show(null); ui.clearToast(); },
    view(v) { game.view = v; },
    defaultView() { fit(); return game.view; },
    frame(dt, look, vx = 0, vz = 0) { env.update(dt, look.x, look.z, vx, vz, camera, W, H, dpr, camera.fov); game.render(); composer.render(); },
  };
}
