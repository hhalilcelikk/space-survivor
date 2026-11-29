// Between runs: the Hangar (ships, refits, pilot upgrades, galaxy select), the galaxy-cleared summary,
// Settings and the first-launch theme picker.
import { SHIPS, SHIP_ORDER, REFITS, PILOT, pilotCost, ITEMS, runMods } from './data.js';
import { profile } from './profile.js';
import { icon } from './icons.js';
import { galaxyOf, galaxyTitle } from './theme/env.js';
import { art, ART, fmt } from './ui.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n) => Math.round(n).toLocaleString('en-US');
const pct = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.round(Math.abs(x) * 100) + '%';
const shipArt = (id, cls = '') => (ART['ship-' + id] ? `<img class="art ${cls}" src="${ART['ship-' + id]}" alt="" draggable="false">` : `<span class="art svg ${cls}">${icon('play', 26)}</span>`);

export class Hangar {
  constructor(ui, sfx, cb) {
    this.ui = ui; this.sfx = sfx; this.cb = cb;
    this.el = $('#hangar'); this.tab = 'ship'; this.focus = profile.get().ship;
    for (const b of this.el.querySelectorAll('.hg-tabs button')) b.onclick = () => { this.tab = b.dataset.tab; this.render(); };
    $('.hg-back', this.el).onclick = () => cb.back();
    $('.hg-set', this.el).onclick = () => cb.settings();
    $('.hg-launch', this.el).onclick = () => cb.launch(profile.get().galaxy);
  }
  open(tab) {
    if (tab) this.tab = tab;
    this.focus = profile.get().ship;
    this.render();
    this.ui.show('hangar');
  }
  buzz(ok) { this.sfx.play(ok ? 'buy' : 'deny'); }
  render() {
    const P = profile.get(), el = this.el;
    $('.hg-scrap b', el).textContent = num(P.scrap);
    for (const b of el.querySelectorAll('.hg-tabs button')) b.classList.toggle('on', b.dataset.tab === this.tab);
    const body = $('.hg-body', el);
    body.innerHTML = this.tab === 'ship' ? this.ships() : this.tab === 'pilot' ? this.pilot() : this.galaxies();
    body.dataset.tab = this.tab;
    const sh = SHIPS[P.ship];
    $('.hg-sel', el).innerHTML = `${shipArt(P.ship)}<span><b>${esc(sh.name.toUpperCase())}</b><small>GALAXY ${P.galaxy} · ${esc(galaxyTitle(P.galaxy).toUpperCase())}</small></span>`;
    this.wire(body);
    if (this.cb.preview) this.cb.preview();
  }

  // ---------------- ships
  ships() {
    const P = profile.get(), f = this.focus, S = SHIPS[f], owned = profile.owns(f), refit = profile.refit(f);
    const list = SHIP_ORDER.map((id) => {
      const s = SHIPS[id], own = profile.owns(id);
      return `<button class="sh-card ${id === f ? 'focus' : ''} ${P.ship === id ? 'sel' : ''} ${own ? '' : 'locked'}" data-ship="${id}">
        ${shipArt(id)}<b>${esc(s.name.toUpperCase())}</b>${own ? (P.ship === id ? '<em>FLYING</em>' : '<em class="o">OWNED</em>') : `<em class="c">${icon('scrap', 11)}${num(s.cost)}</em>`}</button>`;
    }).join('');
    const M = runMods({ ship: f, pilot: {}, ships: { [f]: { refit } } });
    const stat = (k, v, cls = '') => `<span class="st ${cls}"><small>${k}</small><b>${v}</b></span>`;
    const stats = [stat('HP', Math.round(M.hp)), stat('DAMAGE', pct(M.dmg), M.dmg > 0 ? 'up' : M.dmg < 0 ? 'dn' : ''), stat('COOLDOWN', pct(M.cd), M.cd < 0 ? 'up' : M.cd > 0 ? 'dn' : ''),
      stat('SPEED', pct(S.speed || 0), (S.speed || 0) > 0 ? 'up' : (S.speed || 0) < 0 ? 'dn' : ''), stat('SIZE', '×' + S.size, S.size < 1 ? 'up' : S.size > 1 ? 'dn' : ''), stat('SLOTS', `${M.slots.gun}/${M.slots.base}/${M.slots.core}`)].join('');
    const pips = REFITS.map((R, i) => `<i class="${i < refit ? 'on' : ''}" title="${esc(R.text)}"></i>`).join('');
    let action;
    if (!owned) action = `<button class="btn primary sh-buy" ${P.scrap < S.cost ? 'disabled' : ''}>${icon('lock', 16)}<span>UNLOCK · ${num(S.cost)}</span></button>`;
    else if (P.ship !== f) action = `<button class="btn primary sh-pick">${icon('check', 16)}<span>FLY THE ${esc(S.name.toUpperCase())}</span></button>`;
    else action = '';
    const next = REFITS[refit];
    const refitBtn = owned ? (next ? `<button class="btn sh-refit" ${P.scrap < next.cost ? 'disabled' : ''}><span>REFIT ${refit + 1}: ${esc(next.text.toUpperCase())}</span><em>${icon('scrap', 12)}${num(next.cost)}</em></button>` : '<p class="sh-max">FULLY REFITTED</p>') : '';
    return `<div class="sh-list">${list}</div>
      <div class="sh-detail">
        <div class="sh-hero">${shipArt(f, 'big')}<div><h2>${esc(S.name.toUpperCase())}</h2><p>${esc(S.desc)}</p></div></div>
        <div class="sh-stats">${stats}</div>
        <div class="sh-start"><span>STARTS WITH</span>${art(S.start)}<b>${esc(ITEMS[S.start].name)}</b></div>
        <p class="sh-trait">${icon('check', 14)}<span>${esc(S.trait)}</span></p>
        ${owned ? `<div class="sh-refits"><span>REFITS</span><div class="pips">${pips}</div></div>${refitBtn}` : ''}
        ${action}
      </div>`;
  }

  // ---------------- pilot upgrades
  pilot() {
    const P = profile.get();
    const tiles = PILOT.map((u) => {
      const r = profile.rank(u.id), max = r >= u.ranks, c = max ? 0 : pilotCost(u, r + 1);
      const pips = Array.from({ length: u.ranks }, (_, i) => `<i class="${i < r ? 'on' : ''}"></i>`).join('');
      return `<div class="pu ${max ? 'max' : ''}"><span class="pu-ic">${icon('p-' + u.id, 22, 1.8)}</span><div class="pu-tx"><b>${esc(u.name.toUpperCase())}</b><small>${esc(u.per)}</small><div class="pips">${pips}</div></div>
        <button class="btn pu-buy" data-up="${u.id}" ${max || P.scrap < c ? 'disabled' : ''}>${max ? '<span>MAX</span>' : `${icon('scrap', 12)}<span>${num(c)}</span>`}</button></div>`;
    }).join('');
    const spent = profile.spent();
    return `<p class="pu-note">Pilot upgrades apply to every ship. Ranks refund for free at any time.</p><div class="pu-grid">${tiles}</div>
      <button class="btn pu-refund" ${spent ? '' : 'disabled'}>${icon('reroll', 15)}<span>REFUND ALL · +${num(spent)}</span></button>`;
  }

  // ---------------- galaxies
  galaxies() {
    const P = profile.get(), top = Math.max(4, P.cleared + 1);
    let html = '';
    for (let g = 1; g <= top; g++) {
      const G = galaxyOf(g), open = g <= P.cleared + 1, cleared = g <= P.cleared, best = P.best[g];
      html += `<button class="gx ${P.galaxy === g ? 'sel' : ''} ${open ? '' : 'locked'} gx-${G.id}" data-g="${g}" ${open ? '' : 'disabled'}>
        <span class="gx-n">${g}</span><span class="gx-t"><b>${esc(galaxyTitle(g).toUpperCase())}</b><small>${esc(G.note)}</small></span>
        <em>${cleared ? 'CLEARED' : open ? (best ? 'BEST ' + fmt(best) : 'OPEN') : icon('lock', 14)}</em></button>`;
    }
    return `<p class="pu-note">Each galaxy starts from zero: level 1 and your ship's starting item. Beat the Gatekeeper at 15:00 to open the next.</p><div class="gx-list">${html}</div>`;
  }

  wire(body) {
    for (const b of body.querySelectorAll('.sh-card')) b.onclick = () => { this.focus = b.dataset.ship; this.render(); };
    const buy = $('.sh-buy', body); if (buy) buy.onclick = () => { const ok = profile.buyShip(this.focus); this.buzz(ok); this.render(); };
    const pick = $('.sh-pick', body); if (pick) pick.onclick = () => { profile.select(this.focus); this.buzz(true); this.render(); };
    const rf = $('.sh-refit', body); if (rf) rf.onclick = () => { const ok = profile.buyRefit(this.focus); this.buzz(ok); this.render(); };
    for (const b of body.querySelectorAll('.pu-buy')) b.onclick = () => { const ok = profile.buyRank(b.dataset.up); this.buzz(ok); this.render(); };
    const rd = $('.pu-refund', body); if (rd) rd.onclick = () => { profile.refundAll(); this.buzz(true); this.render(); };
    for (const b of body.querySelectorAll('.gx')) b.onclick = () => { if (b.disabled) return; profile.get().galaxy = +b.dataset.g; profile.save(); this.render(); };
  }
}

// ---------------- galaxy cleared
export function showCleared(ui, game, g, info, cb) {
  const el = $('#cleared');
  ui.dmgTable($('.c-dmg', el), game);
  $('.c-gal', el).textContent = 'GALAXY ' + g + ' · ' + galaxyTitle(g).toUpperCase();
  $('.c-time', el).textContent = fmt(info.t);
  $('.c-lv', el).textContent = info.level;
  $('.c-kills', el).textContent = num(info.kills);
  $('.c-scrap', el).textContent = '+' + num(info.scrap);
  $('.c-unlock', el).textContent = 'GALAXY ' + (g + 1) + ' · ' + galaxyTitle(g + 1).toUpperCase() + ' UNLOCKED';
  $('.c-hangar', el).onclick = cb;
  ui.show('cleared');
}

// ---------------- settings
export function openSettings(ui, cb) {
  const el = $('#settings'), S = profile.get().settings;
  const draw = () => {
    for (const t of el.querySelectorAll('.tog')) { const on = !!S[t.dataset.k]; t.classList.toggle('on', on); t.textContent = on ? 'ON' : 'OFF'; }
    for (const g of el.querySelectorAll('.seg')) for (const b of g.querySelectorAll('button')) b.classList.toggle('on', (S[g.dataset.k] || (g.dataset.k === 'theme' ? document.body.dataset.theme || 'foundry' : 'auto')) === b.dataset.v);
  };
  for (const t of el.querySelectorAll('.tog')) t.onclick = () => { profile.set(t.dataset.k, !S[t.dataset.k]); draw(); cb.change(t.dataset.k, S[t.dataset.k]); };
  for (const g of el.querySelectorAll('.seg')) for (const b of g.querySelectorAll('button')) b.onclick = () => {
    const k = g.dataset.k, v = b.dataset.v, cur = S[k] || (k === 'theme' ? document.body.dataset.theme : 'auto');
    if (cur === v) return;
    profile.set(k, v); draw(); cb.change(k, v);
  };
  $('.set-close', el).onclick = () => { el.classList.remove('on'); cb.close && cb.close(); };
  draw();
  el.classList.add('on');
}

// ---------------- first-launch theme picker
export function showPicker(ui, cb) {
  const el = $('#pick');
  for (const b of el.querySelectorAll('.pk-card')) b.onclick = () => cb(b.dataset.v);
  ui.show('pick');
}
