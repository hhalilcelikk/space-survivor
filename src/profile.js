// The saved profile: scrap, Hangar purchases, galaxies cleared, best times and settings. One localStorage key.
import { SHIPS, SHIP_ORDER, PILOT, REFITS, pilotCost } from './data.js';

const KEY = 'space-survivor.profile.v2';
const DEFAULT = () => ({
  scrap: 0, ship: 'vanguard', ships: { vanguard: { owned: true, refit: 0 } }, pilot: {},
  cleared: 0, galaxy: 1, best: {}, runs: 0,
  settings: { theme: null, sound: true, music: true, quality: 'auto', nums: true, shake: true },
});

let mem = null;
function read() {
  try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s); } catch (_) {}
  // carry over the old single values from build 1
  const p = DEFAULT();
  try {
    const old = (k, d) => { for (const pre of ['ss.', 'space-survivor.']) { const v = localStorage.getItem(pre + k); if (v != null) return JSON.parse(v); } return d; };
    p.scrap = old('scrap', 0) | 0;
    p.settings.sound = old('sound', true) !== false;
    const b = +old('best', 0); if (b > 0) p.best[1] = b;
  } catch (_) {}
  return p;
}

export const profile = {
  get() {
    if (!mem) {
      mem = Object.assign(DEFAULT(), read());
      mem.settings = Object.assign(DEFAULT().settings, mem.settings || {});
      mem.ships = mem.ships || {}; mem.ships.vanguard = Object.assign({ owned: true, refit: 0 }, mem.ships.vanguard);
      if (!SHIPS[mem.ship] || !mem.ships[mem.ship] || !mem.ships[mem.ship].owned) mem.ship = 'vanguard';
    }
    return mem;
  },
  save() { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (_) {} },
  set(k, v) { this.get().settings[k] = v; this.save(); },

  // ---- shop
  owns(id) { const s = this.get().ships[id]; return !!(s && s.owned); },
  refit(id) { const s = this.get().ships[id]; return (s && s.refit) || 0; },
  buyShip(id) {
    const P = this.get(), cost = SHIPS[id].cost;
    if (this.owns(id) || P.scrap < cost) return false;
    P.scrap -= cost; P.ships[id] = { owned: true, refit: 0 }; P.ship = id; this.save(); return true;
  },
  select(id) { if (!this.owns(id)) return false; this.get().ship = id; this.save(); return true; },
  buyRefit(id) {
    const P = this.get(), r = this.refit(id);
    if (!this.owns(id) || r >= REFITS.length || P.scrap < REFITS[r].cost) return false;
    P.scrap -= REFITS[r].cost; P.ships[id].refit = r + 1; this.save(); return true;
  },
  rank(id) { return this.get().pilot[id] || 0; },
  buyRank(id) {
    const P = this.get(), u = PILOT.find((x) => x.id === id), r = this.rank(id);
    if (!u || r >= u.ranks) return false;
    const c = pilotCost(u, r + 1);
    if (P.scrap < c) return false;
    P.scrap -= c; P.pilot[id] = r + 1; this.save(); return true;
  },
  // ranks refund for free at any time
  refundAll() {
    const P = this.get();
    let back = 0;
    for (const u of PILOT) for (let r = 1; r <= (P.pilot[u.id] || 0); r++) back += pilotCost(u, r);
    P.pilot = {}; P.scrap += back; this.save(); return back;
  },
  spent() { const P = this.get(); let n = 0; for (const u of PILOT) for (let r = 1; r <= (P.pilot[u.id] || 0); r++) n += pilotCost(u, r); return n; },
  // ---- runs
  bank(scrap, galaxy, t, cleared) {
    const P = this.get();
    P.scrap += Math.max(0, Math.round(scrap)); P.runs++;
    if (cleared) { P.cleared = Math.max(P.cleared, galaxy); P.galaxy = Math.min(galaxy + 1, P.cleared + 1); }
    const b = P.best[galaxy] || 0;
    if (t > b && !cleared) P.best[galaxy] = t;
    if (cleared) P.best[galaxy] = Math.max(b, 900);
    this.save();
  },
  order: SHIP_ORDER,
};
