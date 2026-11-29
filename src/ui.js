// DOM screens: HUD, level-up cards, chest, pause, game over, title, banners.
import { ITEMS, levelText, xpNeed, chips } from './data.js';
import { icon, ICONS } from './icons.js';
import { galaxyOf, galaxyTitle } from './theme/env.js';

const $ = (s, r = document) => r.querySelector(s);
export const fmt = (s) => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const KN = { gun: 'GUN', core: 'CORE', base: 'BASE' };

export const ART = {};
export function art(id, cls = '') {
  if (ART[id]) return `<img class="art ${cls}" src="${ART[id]}" alt="" draggable="false">`;
  return `<span class="art svg ${cls}">${icon(ITEMS[id] ? (ICONS[id] ? id : ITEMS[id].from || id) : 'plus', 22, 1.8)}</span>`;
}
const short = (id) => (ITEMS[id] ? ITEMS[id].short || ITEMS[id].name : id);

export class UI {
  constructor() {
    this.hud = $('#hud'); this.toastEl = $('#toast'); this.hurtEl = $('#hurt');
    this.screens = {};
    for (const n of ['title', 'hangar', 'levelup', 'chest', 'pause', 'over', 'cleared', 'pick']) this.screens[n] = $('#' + n);
    this.xpFill = $('#hud .xpbar i'); this.lvEl = $('#hud .lvbadge b'); this.timeEl = $('#hud .clock b'); this.galEl = $('#hud .clock small');
    this.killsEl = $('#hud .kills b'); this.scrapEl = $('#hud .scrap b');
    this.slotsEl = $('#hud .slots');
    this.boss = $('#bossbar'); this.bossFill = $('#bossbar .bb-bar i'); this.bossName = $('#bossbar .bb-name');
    this.banner = $('#banner'); this.flashEl = $('#flash');
    this.last = {};
    this.toastT = 0; this.bannerT = 0;
    for (const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon, +(el.dataset.size || 16), +(el.dataset.sw || 2)));
  }

  show(name) {
    for (const [k, el] of Object.entries(this.screens)) el.classList.toggle('on', k === name);
    this.hud.classList.toggle('on', name === null || name === 'levelup' || name === 'chest' || name === 'pause');
    document.body.dataset.screen = name || 'play';
  }

  // ---------------------------------------------------------------- HUD
  update(g) {
    const need = xpNeed(g.level), f = Math.min(1, g.xp / need);
    const L = this.last;
    if (L.xp !== f) { this.xpFill.style.width = (f * 100).toFixed(1) + '%'; L.xp = f; }
    if (L.lv !== g.level) { this.lvEl.textContent = g.level; L.lv = g.level; }
    const ts = fmt(g.gt);
    if (L.ts !== ts) { this.timeEl.textContent = ts; L.ts = ts; }
    if (L.gal !== g.galaxy) { this.galEl.textContent = 'G' + g.galaxy + ' · ' + galaxyTitle(g.galaxy).toUpperCase(); L.gal = g.galaxy; }
    if (L.k !== g.kills) { this.killsEl.textContent = g.kills.toLocaleString('en-US'); L.k = g.kills; }
    if (L.s !== g.scrap) { this.scrapEl.textContent = g.scrap.toLocaleString('en-US'); L.s = g.scrap; }
    const sig = [...g.inv.gun, ...g.inv.core, ...g.inv.base].map((e) => e.id + e.lv).join(',') + Object.keys(ART).length;
    if (L.sig !== sig) { this.slotsEl.innerHTML = this.slotRows(g, 'hud'); L.sig = sig; }
    const b = g.boss && g.boss.alive ? g.boss : null;
    this.boss.classList.toggle('on', !!b);
    if (b) {
      if (L.bk !== b) {
        L.bk = b;
        const ticks = b.kind === 'gate' ? [33.33, 66.67] : [50];
        const bar = this.boss.querySelector('.bb-bar');
        bar.innerHTML = '<i></i>' + ticks.map((t) => `<u style="left:${t}%"></u>`).join('');
        this.bossFill = bar.querySelector('i'); L.bf = -1;
      }
      const bf = Math.max(0, b.hp / b.maxHp);
      if (L.bf !== bf) { this.bossFill.style.width = (bf * 100).toFixed(2) + '%'; L.bf = bf; }
      const guarded = b.guards && b.guards.some((w) => w.alive);
      const nm = b.name.toUpperCase() + (guarded ? ' · SHIELDED' : b.enraged ? ' · ENRAGED' : '');
      if (L.bn !== nm) { this.bossName.textContent = nm; L.bn = nm; }
    }
  }
  tick(dt) {
    if (this.toastT > 0) { this.toastT -= dt; if (this.toastT <= 0) this.toastEl.classList.remove('on'); }
    if (this.bannerT > 0) { this.bannerT -= dt; if (this.bannerT <= 0) this.banner.classList.remove('on'); }
  }
  clearToast() { this.toastT = 0; this.toastEl.classList.remove('on'); this.bannerT = 0; this.banner.classList.remove('on'); this.boss.classList.remove('on'); }

  slot(kind, e) {
    if (!e) return `<span class="slot k-${kind} empty"></span>`;
    return `<span class="slot k-${kind} ${e.evo ? 'evo' : ''}" title="${esc(ITEMS[e.id].name)}">${art(e.id)}<em>${e.evo ? '★' : e.lv}</em></span>`;
  }
  slotRows(g, where) {
    const S = g.slots || { gun: 5, base: 5, core: 2 };
    const row = (kind) => Array.from({ length: S[kind] }, (_, i) => this.slot(kind, g.inv[kind][i])).join('');
    if (where === 'hud') return `<div class="srow">${row('gun')}<span class="sdiv"></span>${row('core')}</div><div class="srow small">${row('base')}</div>`;
    return `<div class="strip">${row('gun')}<span class="sdiv"></span>${row('core')}<span class="sdiv"></span>${row('base')}</div>`;
  }

  toast(text, kind = 'info') {
    this.toastEl.className = 'on t-' + kind;
    this.toastEl.innerHTML = `<i></i><span>${esc(text)}</span>`;
    this.toastT = kind === 'evo' ? 3 : 2.2;
  }
  showBanner(gi) {
    const G = galaxyOf(gi);
    this.banner.innerHTML = `<small>GALAXY ${gi}</small><b>${esc(galaxyTitle(gi).toUpperCase())}</b><p>${esc(gi > 4 ? 'Harder lap · ' + G.note : G.note)}</p>`;
    this.banner.classList.remove('on'); void this.banner.offsetWidth; this.banner.classList.add('on');
    this.bannerT = 4.2;
  }
  flash() { this.flashEl.classList.remove('go'); void this.flashEl.offsetWidth; this.flashEl.classList.add('go'); }
  hurt() { this.hurtEl.classList.remove('go'); void this.hurtEl.offsetWidth; this.hurtEl.classList.add('go'); }

  // ---------------------------------------------------------------- cards
  fItem(id, note, cls = '') {
    const tick = cls.includes('own') || cls.includes('ok') ? `<i class="fchk">${icon('check', 10, 3.4)}</i>` : '';
    return `<span class="fi ${cls}"><span class="fart">${art(id)}${tick}</span><b>${esc(short(id))}</b><small>${esc(note)}</small></span>`;
  }
  // every formula an item takes part in: gun + base, or core + two bases
  recipes(id) {
    const it = ITEMS[id], out = [];
    if (!it) return out;
    if (it.kind === 'gun' && it.evo && ITEMS[it.evo]) out.push({ a: id, parts: [it.base], evo: it.evo });
    else if (it.kind === 'core' && it.evo && ITEMS[it.evo]) out.push({ a: id, parts: it.bases, evo: it.evo });
    else if (it.kind === 'base') {
      const gun = it.gun && ITEMS[it.gun], core = it.core && ITEMS[it.core];
      if (gun && gun.ready) out.push({ a: it.gun, parts: [id], evo: gun.evo });
      if (core && core.ready) out.push({ a: it.core, parts: core.bases, evo: core.evo });
    }
    return out;
  }
  formulaRow(R, c, g) {
    const op = (t) => `<span class="fop">${t}</span>`;
    const inv = (id) => g.inv.gun.find((x) => x.id === id) || g.inv.core.find((x) => x.id === id) || g.inv.base.find((x) => x.id === id);
    const A = ITEMS[R.a], done = g.inv[A.kind].some((x) => x.id === R.evo);
    let owned = 0, need = 0, maxed = false;
    const cell = (id, anchor) => {
      if (id === c.id) {
        const max = anchor && c.lv >= A.max;
        if (anchor) maxed = max;
        return this.fItem(id, anchor ? (max ? 'MAX' : 'NEEDS MAX') : 'THIS', 'me' + (max ? ' ok' : ''));
      }
      need++;
      const e = inv(id);
      if (!e) return this.fItem(id, anchor ? 'GET IT' : 'NEEDED', '');
      owned++;
      if (anchor) { maxed = e.lv >= A.max; return this.fItem(id, e.lv >= A.max ? 'MAX' : 'LV ' + e.lv, e.lv >= A.max ? 'own ok' : 'own'); }
      return this.fItem(id, 'OWNED', 'own');
    };
    const cells = [cell(R.a, true), ...R.parts.map((b) => cell(b, false))];
    const html = cells.join(op('+')) + op('=') + this.fItem(R.evo, done ? 'DONE' : 'ULTIMATE', 'evo');
    return { html, owned, need, n: cells.length + 1, full: !done && owned === need && maxed };
  }
  formula(c, g) {
    if (c.type === 'evolve') {
      const from = ITEMS[c.from], parts = from.kind === 'core' ? from.bases : [from.base];
      const op = (t) => `<span class="fop">${t}</span>`;
      const row = this.fItem(c.from, 'MAX', 'own ok') + parts.map((b) => op('+') + this.fItem(b, 'OWNED', 'own')).join('') + op('=') + this.fItem(c.id, 'READY', 'evo');
      return { html: `<span class="c-frow n${parts.length + 2}">${row}</span>`, combo: true };
    }
    let rows = this.recipes(c.id).map((R) => this.formulaRow(R, c, g));
    if (!rows.length) return null;
    // a base in two formulas: show the ones you are building toward, or just its gun formula
    if (rows.length > 1) { const lit = rows.filter((r) => r.owned); rows = lit.length ? lit : rows.slice(0, 1); }
    const combo = rows.some((r) => r.owned);
    return { html: rows.map((r) => `<span class="c-frow n${r.n}">${r.html}</span>`).join(''), combo, full: rows.some((r) => r.full) };
  }

  statChips(c) {
    const now = chips(c.id, c.type === 'evolve' ? 1 : c.lv);
    const prev = c.type === 'up' ? chips(c.id, c.lv - 1) : null;
    const list = now.map(([k, v], i) => ({ k, v, p: prev && prev[i] ? prev[i][1] : null })).filter((x) => !(x.k === 'PIERCE' && !x.v));
    for (const x of list) x.up = x.p != null && String(x.p) !== String(x.v);
    list.sort((a, b) => (b.up ? 1 : 0) - (a.up ? 1 : 0));
    return list.slice(0, 3).map((x) => `<span class="st ${x.up ? 'up' : ''}"><small>${x.k}</small><b>${x.up ? `<s>${esc(x.p)}</s>` : ''}${esc(x.v)}</b></span>`).join('');
  }

  card(c, g, i) {
    if (c.type === 'repair' || c.type === 'scrap') {
      const rep = c.type === 'repair';
      return `<button class="card k-base" data-i="${i}"><span class="c-in"><span class="c-top"><span class="c-art svg">${icon(rep ? 'heal' : 'scrap', 34, 1.8)}</span><span class="c-main"><span class="c-head"><span class="c-name">${rep ? 'FIELD REPAIR' : 'SALVAGE'}</span><span class="c-tag">BUILD COMPLETE</span></span><span class="c-line">${rep ? 'Restore 30% of your hull' : '+20 scrap for the Hangar'}</span></span></span></span></button>`;
    }
    const it = ITEMS[c.id], evo = c.type === 'evolve', kind = it.kind;
    const tag = evo ? 'ULTIMATE' : c.type === 'new' ? 'NEW' : `LV ${c.lv}`;
    const pips = evo ? '' : `<span class="pips">${Array.from({ length: it.max }, (_, k) => `<i class="${k < c.lv - 1 ? 'on' : k === c.lv - 1 ? 'nx' : ''}"></i>`).join('')}</span>`;
    const line = evo ? it.sum : c.type === 'new' ? (it.sum || levelText(c.id, 1)) : levelText(c.id, c.lv);
    const f = this.formula(c, g);
    return `<button class="card k-${kind} ${evo ? 'evo' : ''} ${f && f.combo && !evo ? 'combo' : ''}" data-i="${i}"><span class="c-in">
      <span class="c-top">
        <span class="c-art">${art(c.id)}</span>
        <span class="c-main">
          <span class="c-head"><span class="c-name">${esc(it.name.toUpperCase())}</span><span class="c-tag">${tag}</span></span>
          ${pips}
          <span class="c-line">${esc(line)}</span>
          <span class="c-stats">${this.statChips(c)}</span>
        </span>
      </span>
      ${f ? `<span class="c-form ${f.combo ? 'lit' : ''}">${f.combo && !evo ? `<span class="c-combo">${f.full ? 'COMPLETES A FORMULA' : 'COMBO'}</span>` : ''}${f.html}</span>` : ''}
    </span></button>`;
  }

  levelUp(g, cards, cb) {
    const el = this.screens.levelup;
    const evo = cards.some((c) => c.type === 'evolve');
    $('.lu-head h1', el).textContent = evo ? 'FORMULA READY' : 'FORGE UPGRADE';
    $('.lu-head p', el).textContent = `LEVEL ${g.level - g.pending + 1} · CHOOSE ONE`;
    const wrap = $('.cards', el);
    let banishing = false;
    const draw = () => {
      wrap.innerHTML = cards.map((c, i) => this.card(c, g, i)).join('');
      wrap.classList.toggle('banishing', banishing);
      $('.lu-slots', el).innerHTML = this.slotRows(g, 'lu');
      const rr = $('.reroll', el), bn = $('.banish', el);
      rr.querySelector('span').textContent = 'REROLL ' + g.rerolls; rr.disabled = g.rerolls <= 0;
      bn.querySelector('span').textContent = banishing ? 'CANCEL' : 'BANISH ' + g.banishes; bn.disabled = g.banishes <= 0 && !banishing;
      for (const b of wrap.querySelectorAll('.card')) b.onclick = () => {
        const c = cards[+b.dataset.i];
        if (banishing) {
          if (c.type !== 'new' && c.type !== 'up') return;
          g.banished.add(c.id); g.banishes--; banishing = false;
          const shown = new Set(cards.map((x) => x.id));
          const repl = g.offers(6).find((x) => !shown.has(x.id) && x.type !== 'evolve');
          if (repl) cards[+b.dataset.i] = repl; else cards.splice(+b.dataset.i, 1);
          if (!cards.length) cards = g.offers(3);
          draw();
          return;
        }
        cb(c);
      };
      rr.onclick = () => { if (g.rerolls <= 0) return; g.rerolls--; cards = g.offers(3); banishing = false; draw(); };
      bn.onclick = () => { if (g.banishes <= 0 && !banishing) return; banishing = !banishing; draw(); };
      $('.skip', el).onclick = () => cb(null);
    };
    draw();
    this.show('levelup');
    el.scrollTop = 0;
  }

  chest(g, rewards, cb) {
    const el = this.screens.chest;
    const list = Array.isArray(rewards) ? rewards : [rewards];
    const evo = list.some((r) => r.type === 'evolve');
    $('h1', el).textContent = evo ? 'ULTIMATE UNLOCKED' : list.length > 1 ? 'BOSS CACHE' : 'SALVAGE CRATE';
    $('.reward', el).innerHTML = list.map((r, i) => this.card(r, g, i)).join('');
    for (const b of el.querySelectorAll('.reward .card')) b.disabled = true;
    $('.chest-go', el).onclick = cb;
    this.show('chest');
    el.scrollTop = 0;
  }

  pause(g, cb) {
    const el = this.screens.pause;
    $('.p-time', el).textContent = fmt(g.t);
    $('.p-gal', el).textContent = 'GALAXY ' + g.galaxy + ' · ' + galaxyTitle(g.galaxy).toUpperCase();
    $('.p-slots', el).innerHTML = this.slotRows(g, 'lu');
    $('.p-resume', el).onclick = () => cb('resume');
    $('.p-restart', el).onclick = () => cb('restart');
    $('.p-quit', el).onclick = () => cb('quit');
    $('.p-set', el).onclick = () => cb('settings');
    this.show('pause');
  }

  over(g, info, cb) {
    const el = this.screens.over;
    $('.o-time', el).textContent = fmt(g.gt);
    $('.o-best', el).textContent = info.best > g.gt + 0.5 ? 'BEST IN THIS GALAXY ' + fmt(info.best) : 'NEW BEST IN THIS GALAXY';
    $('.o-gal', el).textContent = g.galaxy;
    $('.o-lv', el).textContent = g.level;
    $('.o-kills', el).textContent = g.kills.toLocaleString('en-US');
    $('.o-scrap', el).textContent = '+' + info.scrap.toLocaleString('en-US');
    this.dmgTable($('.o-dmg', el), g);
    $('.o-again', el).onclick = () => cb('again');
    $('.o-hangar', el).onclick = () => cb('hangar');
    this.show('over');
  }
  dmgTable(el, g) {
    const rows = Object.entries(g.dmgBy).filter(([id]) => ITEMS[id]).sort((a, b) => b[1] - a[1]).slice(0, 7);
    const top = rows.length ? rows[0][1] : 1;
    el.innerHTML = rows.map(([id, v]) => `<div class="drow">${art(id)}<span class="dname">${esc(ITEMS[id].name)}</span><span class="dbar"><i style="width:${(v / top * 100).toFixed(1)}%"></i></span><span class="dval">${Math.round(v).toLocaleString('en-US')}</span></div>`).join('') || '<p class="dnone">No damage dealt</p>';
  }
}
