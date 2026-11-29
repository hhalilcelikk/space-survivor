// In-page trailer director: camera rigs, staging and title cards for each shot (injected by capture.mjs).
(() => {
  const C = window.__ss.cine, g = C.game, ui = C.ui, env = C.env, cam = C.camera;
  const INK = C.INK;
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
  const easeOut = (u) => 1 - Math.pow(1 - clamp(u), 3);
  const lerp = (a, b, u) => a + (b - a) * u;
  const items = (s) => s.split(',').map((x) => { const [id, lv] = x.split(':'); return [id, +(lv || 1)]; });
  // a seeded generator so both theme renders stage the same scene
  let seed = 1;
  const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const range = (a, b) => a + (b - a) * rnd();

  // ---------------------------------------------------------------- overlay: title text, labels, fades
  const st = document.createElement('style');
  st.textContent = `
  #cine { position: fixed; inset: 0; z-index: 1000; pointer-events: none; }
  #cine .vig { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 50%, transparent 50%, rgba(0,0,0,.62) 100%); }
  #cine .bars::before, #cine .bars::after { content: ''; position: absolute; left: 0; right: 0; height: 0; background: #000; }
  #cine .txt { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; }
  #cine .txt b { font: 400 112px/1 'Saira Stencil One', sans-serif; color: #fff; letter-spacing: .14em; white-space: nowrap;
    text-shadow: 0 0 34px rgba(255,110,30,.6), 0 0 10px rgba(255,170,90,.35), 0 7px 0 rgba(28,10,4,.7); }
  #cine.ink .txt b { font: 400 150px/1 'Bangers', sans-serif; color: #FFD23A; letter-spacing: .05em; -webkit-text-stroke: 7px #0d0b14; paint-order: stroke fill; text-shadow: 9px 11px 0 #0d0b14; }
  #cine .lbl { position: absolute; left: 96px; bottom: 86px; display: flex; flex-direction: column; gap: 10px; }
  #cine .lbl small { font: 700 22px/1 'Barlow Condensed', sans-serif; letter-spacing: .42em; color: #FFB020; text-shadow: 0 2px 4px #000; }
  #cine .lbl b { font: 400 54px/1 'Saira Stencil One', sans-serif; letter-spacing: .08em; color: #fff; text-shadow: 0 0 20px rgba(255,110,30,.45), 0 4px 0 rgba(0,0,0,.6); }
  #cine.ink .lbl small { font: 400 26px/1 'Bangers', sans-serif; letter-spacing: .3em; color: #FF5A3C; text-shadow: 3px 3px 0 #0d0b14; }
  #cine.ink .lbl b { font: 400 72px/1 'Bangers', sans-serif; color: #FFF6E0; -webkit-text-stroke: 4px #0d0b14; paint-order: stroke fill; text-shadow: 6px 7px 0 #0d0b14; letter-spacing: .06em; }
  #cine .end { position: absolute; inset: 0 0 18% 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 22px; }
  #cine .end .cn-k { font: 700 24px/1 'Barlow Condensed', sans-serif; letter-spacing: .6em; color: #FFB020; text-shadow: 0 2px 6px #000; }
  #cine .end h1 { display: flex; flex-direction: column; align-items: center; gap: 0; margin: 0; }
  #cine .end h1 span { font: 400 190px/0.92 'Saira Stencil One', sans-serif; letter-spacing: .04em;
    background: linear-gradient(180deg, #fff 18%, #ffd9b0 52%, #ff8a3a 82%, #c2410c); -webkit-background-clip: text; background-clip: text; color: transparent;
    filter: drop-shadow(0 6px 0 #3a1406) drop-shadow(0 0 34px rgba(255,110,30,.55)); }
  #cine .end h1 span:first-child { font-size: 120px; letter-spacing: .34em; margin-right: -.34em; }
  #cine .end .cn-tag { font: 700 30px/1 'Barlow Condensed', sans-serif; letter-spacing: .32em; color: #ffe3c4; text-shadow: 0 2px 6px #000; }
  #cine .end .cn-cta { margin-top: 18px; padding: 16px 40px 14px; font: 400 34px/1 'Saira Stencil One', sans-serif; letter-spacing: .14em; color: #1a0b03;
    background: linear-gradient(180deg, #FFB25A, #E85A0C); clip-path: polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px); }
  #cine .fade { position: absolute; inset: 0; background: #000; opacity: 0; }
  body.ui-shot #levelup { display: flex !important; }
  body.ui-shot #levelup .lu-foot, body.ui-shot #levelup .lu-slots { visibility: hidden; }
  `;
  document.head.appendChild(st);
  const root = document.createElement('div');
  root.id = 'cine'; if (INK) root.classList.add('ink');
  root.innerHTML = `<div class="vig"></div><div class="txt"><b></b></div><div class="lbl"><small></small><b></b></div>
    <div class="end" style="opacity:0"><p class="cn-k">A FOUNDRY SURVIVOR</p><h1><span>SPACE</span><span>SURVIVOR</span></h1><p class="cn-tag">SURVIVE 15 MINUTES · FORGE ULTIMATES · WARP ON</p><p class="cn-cta">PLAY FREE IN YOUR BROWSER</p></div>
    <div class="fade"></div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const T = $('.txt b'), L = $('.lbl'), Ls = $('.lbl small'), Lb = $('.lbl b'), F = $('.fade'), E = $('.end');

  const O = {
    // a title line that fades in, tightens its spacing, and fades out
    text(s, f, f0, f1, y = 50) {
      if (f < f0 - 1 || f > f1 + 1 || !s) { T.style.opacity = 0; return; }
      T.parentNode.style.top = (y - 50) + '%';
      const a = Math.min(clamp((f - f0) / 7), clamp((f1 - f) / 6)), u = clamp((f - f0) / Math.max(1, f1 - f0));
      T.textContent = s; T.style.opacity = a;
      T.style.letterSpacing = (INK ? lerp(0.12, 0.05, easeOut(u)) : lerp(0.34, 0.14, easeOut(u))) + 'em';
      T.style.transform = `scale(${lerp(1.06, 1.0, easeOut(u))})`;
    },
    label(k, s, f, f0, f1) {
      if (f < f0 || f > f1 || !s) { L.style.opacity = 0; return; }
      const a = Math.min(clamp((f - f0) / 5), clamp((f1 - f) / 4));
      Ls.textContent = k; Lb.textContent = s; L.style.opacity = a; L.style.transform = `translateX(${lerp(-24, 0, easeOut((f - f0) / 10))}px)`;
    },
    fade(color, a) { F.style.background = color; F.style.opacity = clamp(a); },
    clear() { T.style.opacity = 0; L.style.opacity = 0; F.style.opacity = 0; E.style.opacity = 0; },
  };

  // ---------------------------------------------------------------- camera and stepping
  const DEF_HERO = {};
  for (const gx of [1, 2, 3, 4]) { env.apply(gx); DEF_HERO[gx] = { ...env.g.hero, ndc: [...env.g.hero.ndc] }; }
  const follow = { x: 0, z: 0 };
  const D = {
    O,
    orbit(tx, ty, tz, R, el, az, roll = 0, fov = 40) {
      const ce = Math.cos(el);
      cam.position.set(tx + R * ce * Math.sin(az), ty + R * Math.sin(el), tz + R * ce * Math.cos(az));
      cam.up.set(0, 1, 0);
      if (el > 1.55) cam.up.set(-Math.sin(az), 0, -Math.cos(az));
      cam.lookAt(tx, ty, tz);
      if (roll) cam.rotateZ(roll);
      if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
      cam.updateMatrixWorld();
    },
    step(sec, drive, k = 1) {
      const n = Math.max(1, Math.round(sec * 60));
      for (let i = 0; i < n; i++) {
        g.input = drive ? drive(g.t) : { x: 0, z: 0 };
        g.step((1 / 60) * k);
        g.events.length = 0; g.pending = 0;
        if (g.p.hp < g.p.maxHp * 0.6) g.p.hp = g.p.maxHp;
      }
    },
    follow(k = 0.18) { const p = g.p; follow.x += (p.x - follow.x) * k; follow.z += (p.z - follow.z) * k; return follow; },
    snap() { follow.x = g.p.x; follow.z = g.p.z; },
    render(look, warp = 0) { env.warp.value = warp; const p = g.p; C.frame(1 / 30, look || follow, p.vx, p.vz); },
    begin(o, hero) {
      O.clear(); document.body.classList.remove('ui-shot'); ui.show(null);
      C.begin({ god: true, ...o });
      Object.assign(env.g.hero, DEF_HERO[((o.galaxy || 1) - 1) % 4 + 1], hero || {});
      C.view({ hw: 46, hz0: 40, hz1: 40 });
      seed = o.seed || 1; D.snap();
    },
    // enemies in a ring around the ship
    ring(kind, n, r0, r1, o = {}) { const p = g.p; for (let i = 0; i < n; i++) { const a = range(0, TAU), r = range(r0, r1); g.addEnemy(kind, p.x + Math.sin(a) * r, p.z + Math.cos(a) * r, { force: true, ...o }); } },
    // a pack at a point
    pack(kind, n, x, z, s, o = {}) { for (let i = 0; i < n; i++) g.addEnemy(kind, x + range(-s, s), z + range(-s, s), { force: true, ...o }); },
    gun(id) { return g.inv.gun.find((e) => e.id === id); },
  };
  const curve = (w, a = 0.75, ph = 0) => (t) => ({ x: Math.cos(t * w + ph) * a, z: Math.sin(t * w + ph) * a });
  const dir = (x, z, a = 0.7) => () => { const l = Math.hypot(x, z) || 1; return { x: (x / l) * a, z: (z / l) * a }; };

  // ---------------------------------------------------------------- shots (30 fps; f = frame in shot)
  const S = {};
  // 1 · ONE SHIP. FIFTEEN MINUTES. — a low hero pass with the red giant behind
  S.s1 = {
    n: 102,
    setup() {
      D.begin({ seed: 5, items: items('pulse:3'), t: 0.4, galaxy: 1 }, { ndc: [0.42, 0.36], size: 2.3 });
      D.step(2.5, dir(-0.35, -1, 0.55));
      D.ring('mite', 10, 14, 22);
      D.snap();
    },
    frame(f) {
      D.step(1 / 30, dir(-0.35, -1, 0.55));
      const u = f / 101, F0 = D.follow(0.3);
      D.orbit(F0.x, 0.5, F0.z, lerp(9.5, 7.2, ease(u)), lerp(0.36, 0.3, u), lerp(-0.75, -0.25, ease(u)), 0, 36);
      O.fade('#000', 1 - f / 18);
      O.text('ONE SHIP.', f, 14, 48, 26);
      if (f > 50) O.text('FIFTEEN MINUTES.', f, 56, 99, 26);
      D.render(F0);
    },
  };
  // 2 · NO WAY OUT. — crane up from the ship to show the swarm closing in
  S.s2 = {
    n: 78,
    setup() {
      D.begin({ seed: 9, items: items('pulse:5,scatter:4,arc:3,seeker:3,halo:3'), t: 4, galaxy: 1 }, { ndc: [-0.9, -0.7], size: 0.9 });
      D.step(1.5, curve(0.5, 0.4));
      D.ring('mite', 200, 15, 30); D.ring('raider', 16, 16, 26); D.ring('darter', 6, 18, 24);
      D.step(0.4, curve(0.5, 0.4));
      D.snap();
    },
    frame(f) {
      D.step(1 / 30, curve(0.5, 0.35));
      const u = ease(f / 77), F0 = D.follow(0.2);
      D.orbit(F0.x, 0, F0.z, lerp(11, 64, u), lerp(0.95, 1.5, u), lerp(0.6, 0.15, u), 0, 40);
      O.text('NO WAY OUT.', f, 12, 74, 32);
      D.render(F0);
    },
  };
  // 3 · FORGE YOUR ARSENAL — four quick cuts, four guns, four angles
  const CUTS3 = [
    { id: 'tachyon', name: 'TACHYON RAIL', build: 'tachyon,halo:2', seed: 31,
      stage() { const p = g.p; D.pack('raider', 14, p.x + 9, p.z - 2, 3); D.pack('mite', 30, p.x + 12, p.z + 2, 4); D.pack('gunship', 3, p.x + 14, p.z - 4, 2); },
      drive: dir(0.05, -1, 0.35), cam: (u, F0) => D.orbit(F0.x + 3, 0.3, F0.z, 14, 0.55, lerp(2.0, 2.25, u), 0, 38), fire: 2 },
    { id: 'arc', name: 'ARC LANCE', build: 'arc:6,scatter:3', seed: 32,
      stage() { const p = g.p; D.pack('raider', 22, p.x - 2, p.z - 9, 5); D.pack('mite', 40, p.x + 3, p.z - 12, 6); },
      drive: dir(0.2, -1, 0.4), cam: (u, F0) => D.orbit(F0.x, 0.4, F0.z - 3, lerp(13, 11.5, u), 0.62, lerp(0.35, 0.55, u), 0.2, 40), fire: 1 },
    { id: 'skylance', name: 'SKY LANCE', build: 'skylance,pulse:4', seed: 33,
      stage() { D.ring('mite', 90, 6, 16); D.ring('raider', 14, 7, 14); },
      drive: curve(0.8, 0.5), cam: (u, F0) => D.orbit(F0.x, 0, F0.z, lerp(26, 22, u), 1.12, lerp(-0.6, -0.25, u), 0, 40), fire: 1 },
    { id: 'carrier', name: 'CARRIER WING', build: 'carrier,pulse:4', seed: 34,
      stage() { const p = g.p; D.pack('mite', 60, p.x, p.z - 10, 7); D.pack('raider', 14, p.x + 3, p.z - 11, 4); D.pack('gunship', 2, p.x - 4, p.z - 13, 2); },
      drive: dir(0, -1, 0.3), cam: (u, F0) => D.orbit(F0.x, 0.6, F0.z - 3, lerp(13, 11, u), 0.62, lerp(3.4, 3.15, u), -0.12, 42), fire: 1 },
  ];
  S.s3 = {
    n: 96,
    setup() { this.cut = -1; },
    frame(f) {
      const ci = Math.floor(f / 24), c = CUTS3[ci], lf = f - ci * 24;
      if (ci !== this.cut) {
        this.cut = ci;
        D.begin({ seed: c.seed, items: items(c.build), t: 6, galaxy: 1 }, { ndc: [-0.95, -0.85], size: 0.7 });
        D.step(1.2, c.drive);
        c.stage();
        D.step(0.25, c.drive);
        const gun = D.gun(c.id); if (gun) gun.cd = 0.05;
        D.snap();
      }
      if (lf === 12 && c.fire > 1) { const gun = D.gun(c.id); if (gun) gun.cd = 0.02; }
      D.step(1 / 30, c.drive);
      const F0 = D.follow(0.3);
      c.cam(lf / 23, F0);
      O.text('FORGE YOUR ARSENAL', f, 3, 45);
      O.label('WEAPON ' + (ci + 1) + ' / 12', c.name, lf, 2, 22);
      D.render(F0);
    },
  };
  // 4 · FUSE ULTIMATES — the formula card, then Event Horizon forms
  const UI_CARDS = [{ type: 'new', id: 'tractor', lv: 1 }, { type: 'up', id: 'pulse', lv: 5 }, { type: 'new', id: 'over', lv: 1 }];
  S.s4 = {
    n: 96,
    setup() {
      D.begin({ seed: 41, items: items('gravity:6,field:3,pulse:4,halo:2'), t: 7, galaxy: 1 }, { ndc: [-0.92, -0.7], size: 1.0 });
      D.step(2, curve(0.6, 0.4));
      D.ring('mite', 110, 7, 20); D.ring('raider', 14, 9, 18);
      D.step(0.3, curve(0.6, 0.4));
      D.snap();
      this.ui = false;
    },
    frame(f) {
      if (f < 30) {
        if (!this.ui) { this.ui = true; document.body.classList.add('ui-shot'); ui.levelUp(g, UI_CARDS, () => {}); }
        const card = document.querySelector('#levelup .card');
        const lu = document.querySelector('#levelup');
        const u = ease(f / 29);
        if (card) { const r = card.getBoundingClientRect(); lu.style.transformOrigin = `${r.left + r.width / 2}px ${r.top + r.height * 0.62}px`; }
        lu.style.transform = `scale(${lerp(1.05, 1.55, u)})`;
        if (card) card.style.filter = `drop-shadow(0 0 ${lerp(0, 34, u)}px rgba(124,242,182,${lerp(0, 0.8, u)}))`;
        const F0 = D.follow(0.3);
        D.orbit(F0.x, 0, F0.z, 30, 1.0, 0.3, 0, 40);
        D.render(F0);
        return;
      }
      if (f === 30) {
        document.body.classList.remove('ui-shot'); ui.show(null);
        const lu = document.querySelector('#levelup'); lu.style.transform = ''; lu.style.transformOrigin = '';
        g.grant('tractor', 1);
        g.apply({ type: 'evolve', id: 'horizon', from: 'gravity' });
      }
      const lf = f - 30, u = lf / 65;
      D.step(1 / 30, curve(0.6, 0.35), lf < 30 ? 0.45 : 0.85);
      const F0 = D.follow(0.3);
      D.orbit(F0.x, 0.3, F0.z, lerp(10, 15, ease(u)), lerp(0.7, 0.85, u), lerp(1.2, 2.3, ease(u)), 0, 40);
      O.fade('#fff', lf < 6 ? 0.85 * (1 - lf / 6) : 0);
      O.text('FUSE ULTIMATES', lf, 6, 62, 27);
      D.render(F0);
    },
  };
  // 5 · FORGED IN FIRE… OR DRAWN IN INK — the same fight in both looks (rendered twice, wiped together)
  S.s5 = {
    n: 144,
    setup() {
      D.begin({ seed: 57, items: items('nova,hail,hunter,storm,tachyon,aegis,horizon,over:5,splitter:5,uplink:5,chrono:5,velocity:5'), t: 9, galaxy: 1 }, { ndc: [-0.95, -0.75], size: 1.0 });
      D.step(4, curve(0.45, 0.6));
      D.ring('mite', 120, 10, 26); D.ring('raider', 24, 12, 24); D.ring('gunship', 5, 14, 20); D.ring('lancer', 3, 13, 18);
      D.step(1.0, curve(0.45, 0.6));
      D.snap();
    },
    frame(f) {
      D.step(1 / 30, curve(0.45, 0.6));
      const u = f / 143, F0 = D.follow(0.25);
      D.orbit(F0.x, 0, F0.z, lerp(19, 23, u), lerp(0.98, 0.9, u), lerp(-0.2, 0.75, ease(u)), 0, 40);
      if (!INK) { O.text('FORGED IN FIRE', f, 8, 56, 26); O.label('LOOK 1', 'FOUNDRY', f, 6, 60); }
      else { O.text('OR DRAWN IN INK', f, 80, 138, 26); O.label('LOOK 2', 'INK NOVA', f, 76, 143); }
      D.render(F0);
    },
  };
  // 6 · FOUR GALAXIES — Storm Reach, Shard Field, The Maw
  const CUTS6 = [
    { g: 2, name: 'STORM REACH', k: 'GALAXY 2', seed: 61, build: 'arc:6,nova,halo:4', t: 7,
      stage() { D.ring('raider', 14, 8, 18); D.ring('mite', 60, 8, 20); D.ring('gunship', 4, 12, 18); g.twist.t = 0.15; },
      drive: curve(0.6, 0.5), cam: (u, F0) => D.orbit(F0.x, 0, F0.z, lerp(26, 23, u), 1.05, lerp(0.9, 1.15, u), 0.12, 40) },
    { g: 3, name: 'SHARD FIELD', k: 'GALAXY 3', seed: 62, build: 'hail,comet,cryo:4', t: 6,
      stage() { D.ring('mite', 90, 6, 18); for (let i = 0; i < 6; i++) g.spawnRockCrossing && g.spawnRockCrossing(); },
      drive: curve(0.7, 0.55, 1), cam: (u, F0) => D.orbit(F0.x, 0.4, F0.z, lerp(15, 13, u), 0.6, lerp(4.3, 4.6, u), 0, 40) },
    { g: 4, name: 'THE MAW', k: 'GALAXY 4', seed: 63, build: 'tachyon,hunter,aegis', t: 6,
      stage() { const M = g.twist.maw; if (M) { M.x = g.p.x + 7; M.z = g.p.z - 9; } D.ring('mite', 120, 8, 24); D.ring('raider', 16, 10, 22); },
      drive: dir(-0.6, 0.5, 0.45), cam: (u, F0) => D.orbit(F0.x + 3, 0, F0.z - 4, lerp(30, 26, u), 1.15, lerp(-0.4, -0.15, u), -0.08, 40) },
  ];
  S.s6 = {
    n: 90,
    setup() { this.cut = -1; },
    frame(f) {
      const ci = Math.floor(f / 30), c = CUTS6[ci], lf = f - ci * 30;
      if (ci !== this.cut) {
        this.cut = ci;
        D.begin({ seed: c.seed, items: items(c.build), t: c.t, galaxy: c.g }, { size: 1.0 });
        D.step(2.0, c.drive); c.stage(); D.step(0.6, c.drive); D.snap();
      }
      D.step(1 / 30, c.drive);
      const F0 = D.follow(0.3);
      c.cam(lf / 29, F0);
      O.text('FOUR GALAXIES', f, 2, 40, 27);
      O.label(c.k, c.name, lf, 2, 28);
      D.render(F0);
    },
  };
  // 7 · BEAT THE GATEKEEPER — a low angle under the boss in its last phase
  S.s7 = {
    n: 102,
    setup() {
      D.begin({ seed: 71, items: items('nova,hunter,tachyon,hail,aegis'), t: 14.5, galaxy: 1 }, { ndc: [-0.95, -0.8], size: 0.9 });
      g.done.add('boss15');
      D.step(1.0, curve(0.5, 0.4));
      g.spawnBoss('gate');
      const b = g.boss; b.x = g.p.x + 1; b.z = g.p.z - 13; b.hp = b.maxHp * 0.3;
      D.ring('mite', 60, 10, 22);
      D.step(2.0, dir(0.2, 0.2, 0.25));
      D.snap();
    },
    frame(f) {
      const b = g.boss;
      D.step(1 / 30, (t) => ({ x: Math.sin(t * 1.4) * 0.55, z: 0.1 }));
      if (b && b.alive && b.hp < b.maxHp * 0.2) b.hp = b.maxHp * 0.3;
      const u = f / 101, F0 = D.follow(0.2);
      const mx = b ? lerp(F0.x, b.x, 0.45) : F0.x, mz = b ? lerp(F0.z, b.z, 0.45) : F0.z;
      D.orbit(mx, 0.5, mz, lerp(24, 19, ease(u)), lerp(0.55, 0.5, u), lerp(-0.12, 0.1, u), 0, 42);
      O.text('BEAT THE GATEKEEPER', f, 12, 88, 78);
      D.render({ x: mx, z: mz });
    },
  };
  // 8 · warp — fly into the gate, the jump stretches, white out
  S.s8 = {
    n: 48,
    setup() {
      D.begin({ seed: 81, items: items('nova,tachyon,aegis'), t: 14.5, galaxy: 1 }, { ndc: [-0.95, -0.8], size: 0.9 });
      g.done.add('boss15');
      D.step(0.5);
      g.spawnBoss('gate');
      const b = g.boss; b.x = g.p.x; b.z = g.p.z - 9;
      b.alive = false; g.killBoss(b);
      g.bullets = [];
      D.step(1.0, dir(0, -1, 0.25));
      D.snap();
    },
    frame(f) {
      const G0 = g.gate;
      D.step(1 / 30, () => (G0 ? (() => { const dx = G0.x - g.p.x, dz = G0.z - g.p.z, l = Math.hypot(dx, dz) || 1; return { x: dx / l, z: dz / l }; })() : { x: 0, z: 0 }));
      const w = g.warp ? Math.pow(Math.min(1, g.warp.t / 1.25), 2) : 0;
      const F0 = D.follow(0.3), u = f / 47;
      D.orbit(F0.x, 0.3, F0.z, lerp(11, 8, u), lerp(0.62, 0.8, u), lerp(0.25, 0, u), 0, 40 + 34 * w);
      O.fade('#fff', clamp((f - 36) / 11));
      D.render(F0, w);
    },
  };
  // 9 · title card over a calm drift
  S.s9 = {
    n: 144,
    setup() {
      D.begin({ seed: 91, items: [], t: 0, galaxy: 1 }, {});
      D.step(0.2);
    },
    frame(f) {
      g.p.ang = Math.PI + 0.25 * Math.sin(f / 30 * 0.5); g.p.bank = 0.1 * Math.sin(f / 30 * 0.8);
      C.time.value += 1 / 30;
      const u = f / 143;
      D.orbit(g.p.x, 0, g.p.z - 6.5, lerp(30, 27, u), lerp(1.02, 0.98, u), lerp(0.08, -0.04, u), 0, 40);
      O.fade('#fff', 1 - f / 16);
      if (f > 126) O.fade('#000', (f - 126) / 17);
      E.style.opacity = clamp((f - 8) / 14);
      E.querySelector('h1').style.transform = `scale(${lerp(1.08, 1.0, easeOut((f - 8) / 40))})`;
      E.querySelector('.cn-tag').style.opacity = clamp((f - 34) / 12);
      E.querySelector('.cn-cta').style.opacity = clamp((f - 52) / 12);
      E.querySelector('.cn-k').style.opacity = clamp((f - 20) / 12);
      D.render({ x: g.p.x, z: g.p.z });
    },
  };
  window.__dir = D; window.__shots = S;
})();
