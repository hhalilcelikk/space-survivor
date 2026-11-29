// Runs before any theme module: picks the theme variant (Foundry or Ink Nova) from the saved settings.
import { setVariant } from './theme/palette.js';
import { profile } from './profile.js';

const Q = new URLSearchParams(location.search);
const want = Q.get('theme') || profile.get().settings.theme || 'foundry';
setVariant(want === 'ink' ? 'ink' : 'foundry');
document.body.dataset.theme = want === 'ink' ? 'ink' : 'foundry';
