# Space Survivor

A space survivor-like in a single HTML file. Your guns aim and fire on their own; you steer one small ship through fifteen minutes of swarms, bosses and black holes, and forge your weapons into ultimates on the way. Built with three.js, mobile-first, and playable with WASD on desktop.

**Play it:** https://hhalilcelikk.github.io/space-survivor/

[![Space Survivor trailer](media/title.jpg)](https://hhalilcelikk.github.io/space-survivor/media/trailer.mp4)

▶ [Watch the 30-second trailer](https://hhalilcelikk.github.io/space-survivor/media/trailer.mp4)

## How a run works

Each run is fifteen minutes in one galaxy. Kills drop XP crystals, and every level-up deals three cards: a new gun, base upgrade or core, or a level for one you already have. Rerolls, skips and banishes let you steer the deck. Elites drop chests, and a boss arrives at 5:00 (the Breaker), 10:00 (the Mother Hive) and 15:00 (the Gatekeeper). Destroy the Gatekeeper to clear the galaxy and open the next one. Win or lose, the scrap you picked up goes to the Hangar.

**Formulas.** Every gun and core has an ultimate form. Max a gun and own its partner upgrade (Pulse Blaster + Overcharger → Nova Repeater), or max a core and own both of its upgrades (Gravity Core + Field Expander + Tractor Beam → Event Horizon). The cards show each formula and what is still missing; once it is complete, the ultimate comes with the next level-up or chest.

![Level-up cards showing formulas](media/formulas.jpg)

## Controls

| Input | Action |
| --- | --- |
| Drag anywhere (touch) | Fly; the stick appears under your thumb |
| WASD / arrows | Fly |
| Tap or click a card | Choose an upgrade |
| Esc / P | Pause |
| M | Sound effects on / off |

## What's in it

- 12 guns and 5 cores, each with an ultimate form, plus 12 base upgrades
- 4 galaxies with their own hazards: lightning in Storm Reach, twice the asteroids in the Shard Field, a drifting black hole in The Maw. After the fourth they loop, harder each lap (Slag Belt II, Storm Reach II…)
- 11 enemy types, elites with five affixes (volatile, shielded, swift, splitting, summoner) and three bosses
- The Hangar: 6 ships, each with its own starting gun, plus ship refits and 13 pilot upgrades, all bought with scrap
- Two looks, picked on first launch and switchable in Settings: Red Giant Foundry (molten metal and glow) and Ink Nova (comic-book ink and halftone)
- Music made with ElevenLabs Music: a dark synth-thriller loop for Foundry and a bouncy cartoon-funk loop for Ink Nova
- Sound effects generated in code with Web Audio; settings for quality, damage numbers and screen shake; progress saved in your browser

<p>
  <img src="media/foundry.jpg" width="49%" alt="The Red Giant Foundry look">
  <img src="media/ink.jpg" width="49%" alt="The Ink Nova look">
</p>

## Build

The game is ES modules in `src/`, on three.js r187. `build.mjs` bundles them with esbuild, together with the CSS and three fonts, into one self-contained HTML file of about 1 MB that also opens straight from disk. The two music tracks in `music/` load next to it over the web; without them (opened from disk, say) the game still plays, just without music.

```
npm install
npm run build   # writes index.html (published) and dist/index.html (used by the tests)
```

## Tests

`test/` holds headless scripts. The browser ones use Playwright: set `CHROME` to a Chrome binary, or run `npx playwright install chromium` first.

```
node test/sim.mjs 15 7             # balance sim of a 15-minute run in Node, no rendering
node test/play.mjs desktop basic   # plays the game in a browser and reports errors
node test/shots.mjs phone hud      # screenshots into test/out/ (phone, desktop or land)
node test/music.mjs                # serves dist/ over http: both tracks load, loop and line up at the seam
```

## Music

Each look has one track from ElevenLabs Music (`eleven_music_v2_5`, instrumental). `tools/music-loop.py` turns a take into a game loop: it finds the beat grid and bar lines, picks a loop of whole 4-bar phrases whose edges match, bakes a one-bar crossfade into the seam, levels it to -16 LUFS and writes the loop points to `src/music.js`. The game plays the intro once and then loops the rest.

```
python3 tools/music-loop.py analyze take1.mp3 take2.mp3   # compare takes: tempo, loudness, best loop
python3 tools/music-loop.py make foundry take.mp3          # writes music/foundry.mp3 and its loop points
```

## Trailer

`test/trailer/` films the trailer from the game itself. Loading the game with `?cine=1` exposes a camera hook; `capture.mjs full s1 … s9` films each shot into `test/trailer/clips/` (add `:ink` to a shot for the Ink Nova look), `wipe.py` joins shot 5's two looks with an ink wipe, and `audio.mjs` renders the score in `score.js` with Web Audio. ffmpeg joins the clips and lays the score underneath.

## Credits

[three.js](https://threejs.org) (MIT). Fonts: Saira Stencil One, Barlow Condensed and Bangers, under the [SIL Open Font License](https://openfontlicense.org), via [Fontsource](https://fontsource.org). Simplex noise by Ashima Arts and Stefan Gustavson (MIT). Some rendering techniques are adapted from Cinderwatch by kevintngo (MIT). Music made with ElevenLabs Music. Inspired by Vampire Survivors and Survivor.io.

## License

MIT, see [LICENSE](LICENSE). The bundled three.js is MIT too, and the fonts keep their SIL Open Font License. The music tracks in `music/` were made with ElevenLabs Music, so their use also follows ElevenLabs' terms.
