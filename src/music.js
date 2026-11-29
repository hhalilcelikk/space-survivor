// Written by tools/music-loop.py: each track plays its intro, then loops between loop[0] and loop[1] (seconds).
// lufs is the loop's measured loudness, so the game can play both looks at the same level.
export const MUSIC = {
  "foundry": {
    "src": "music/foundry.mp3",
    "loop": [
      17.16425,
      120.0211042
    ],
    "lufs": -16.0,
    "bpm": 139.99
  },
  "ink": {
    "src": "music/ink.mp3",
    "loop": [
      11.2677292,
      116.2702917
    ],
    "lufs": -16.0,
    "bpm": 128.0
  }
};
