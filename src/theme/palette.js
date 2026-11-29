// Effect colours shared by every effect piece. The arrays are changed in place when the theme variant (Foundry or
// Ink) or the galaxy changes, so effects that read them pick up the new colours without rebuilding anything.
const set = (a, b) => { a[0] = b[0]; a[1] = b[1]; a[2] = b[2]; };
const copy = (a) => a.map((x) => [...x]);

// player-side colours (your shots, pickups) — kept dimmer than enemy cores so the field stays readable
export const CYAN = [0.22, 1.15, 1.95];
export const ICE = [1.05, 1.6, 2.0];
export const ELEC = [0.25, 0.6, 2.05];
// fixed warm colours used by both sides' debris
export const HOT = [3.0, 2.5, 1.8];
export const MOLTEN = [3.0, 0.85, 0.12];
export const EMBER = [2.4, 0.4, 0.06];
export const AMBER = [2.6, 1.5, 0.25];
export const RED = [2.8, 0.25, 0.12];
export const SHIELD = [1.25, 0.95, 2.6];
export const HEAL = [0.35, 2.1, 0.75];
// XP gem tiers: 1 blue, 3 red, 10 gold, 30 violet (Ink swaps red for green: red is Ink's enemy-shot colour)
export const GEMS = [[0.25, 0.62, 1.7], [1.9, 0.16, 0.14], [2.2, 1.55, 0.22], [1.35, 0.45, 2.3]];
// enemy and environment effect colours; swapped per galaxy
export const E = { HOT: [...HOT], MOLTEN: [...MOLTEN], EMBER: [...EMBER], AMBER: [...AMBER] };

const VAR = {
  foundry: { CYAN: [0.22, 1.15, 1.95], ICE: [1.05, 1.6, 2.0], ELEC: [0.25, 0.6, 2.05], GEMS: [[0.25, 0.62, 1.7], [1.9, 0.16, 0.14], [2.2, 1.55, 0.22], [1.35, 0.45, 2.3]] },
  // Ink: your shots are yellow and orange, never red
  ink: { CYAN: [1.55, 0.95, 0.14], ICE: [1.75, 1.55, 0.55], ELEC: [1.7, 0.85, 0.12], GEMS: [[0.25, 0.62, 1.7], [0.3, 1.55, 0.35], [2.2, 1.55, 0.22], [1.35, 0.45, 2.3]] },
};
export let VARIANT = 'foundry';
export function setVariant(v) {
  VARIANT = VAR[v] ? v : 'foundry';
  const P = VAR[VARIANT];
  set(CYAN, P.CYAN); set(ICE, P.ICE); set(ELEC, P.ELEC);
  copy(P.GEMS).forEach((g, i) => set(GEMS[i], g));
}
