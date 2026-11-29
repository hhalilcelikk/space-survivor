# Composite shot 5: Foundry frames, then an ink wipe sweeps left to right into the Ink Nova frames.
import math, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter
A, B, OUT = 'test/trailer/frames/s5', 'test/trailer/frames/s5-ink', 'test/trailer/clips/s5.tmp.mp4'
W, H, N, F0, F1 = 1920, 1080, 144, 58, 76
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
                       '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', OUT], stdin=subprocess.PIPE)
def ease(u): u = max(0, min(1, u)); return u * u * (3 - 2 * u)
SLANT = 0.42
# fixed splatter along the edge (seeded, so the blots don't jump around)
import random
rng = random.Random(7)
blots = [(rng.uniform(0, H), rng.uniform(-90, 50), rng.uniform(8, 34)) for _ in range(34)]
for f in range(N):
    a = Image.open(f'{A}/{f:05d}.jpg').convert('RGB')
    if f < F0: frame = a
    else:
        b = Image.open(f'{B}/{f:05d}.jpg').convert('RGB')
        if f >= F1: frame = b
        else:
            p = ease((f - F0) / (F1 - F0))
            e = -SLANT * H - 160 + p * (W + SLANT * H + 320)
            def edge(y, off=0): return e - SLANT * (H - y) + 26 * math.sin(y / 41 + f * 0.35) + 12 * math.sin(y / 13.0) + off
            ys = list(range(0, H + 1, 6))
            mask = Image.new('L', (W, H), 0); d = ImageDraw.Draw(mask)
            d.polygon([(0, 0)] + [(edge(y), y) for y in ys] + [(0, H)], fill=255)
            for (y, dx, r) in blots:
                x = edge(y) + dx
                d.ellipse([x - r, y - r, x + r, y + r], fill=255)
            mask = mask.filter(ImageFilter.GaussianBlur(0.8))
            frame = Image.composite(b, a, mask)
            # a thick ink line on the wipe's edge, with a yellow highlight on the ink side
            ink = ImageDraw.Draw(frame)
            pts = [(edge(y), y) for y in ys]
            ink.line([(x - 4, y) for x, y in pts], fill=(255, 210, 58), width=10)
            ink.line(pts, fill=(13, 11, 20), width=14)
            for (y, dx, r) in blots[::3]:
                x = edge(y) + dx + r * 1.6
                rr = r * 0.35
                ink.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(13, 11, 20))
    ff.stdin.write(frame.tobytes())
ff.stdin.close(); ff.wait()
sys.exit(ff.returncode)
