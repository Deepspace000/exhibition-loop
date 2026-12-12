"""Cut the game's sounds from the downloaded recordings (all CC0 from freesound.org, see sounds/CREDITS.md).
python tools/make_sounds.py <folder with the <id>.mp3 files>.  Loops get PAD seconds of themselves before and after, so the player can loop inside the file without a gap."""
import subprocess, sys, os, numpy as np
RAW, OUT, SR, PAD = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'sounds'), 44100, 0.25
def load(i, ch): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{RAW}/{i}.mp3', '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32).reshape(-1, ch).copy()
def band(a, lo, hi):
    f = np.fft.rfftfreq(len(a), 1 / SR); g = 1 / (1 + (lo / np.maximum(f, 1)) ** 4) / (1 + (f / hi) ** 6)
    return np.fft.irfft(np.fft.rfft(a, axis=0) * g[:, None], len(a), axis=0)
def level(a, db):      # loudness of the part people hear best, then a soft limit on the peaks
    w = band(a, 300, 9000); k = 10 ** (db / 20) / (np.sqrt((w ** 2).mean()) + 1e-9); a = a * k; return np.tanh(a * 0.95 / 0.9) * 0.9
def even(a, t=1.0):    # takes out slow swells, so that a loop does not give itself away
    n = int(t * SR); p = np.pad((a ** 2).mean(1), n // 2, 'reflect'); c = np.concatenate([[0], np.cumsum(p)]); e = np.sqrt((c[n:] - c[:-n])[:len(a)] / n + 1e-12); e = np.pad(e, (0, len(a) - len(e)), 'edge'); g = np.clip(np.median(e) / e, 0.35, 2.2); return a * g[:, None]
def save(name, a, br):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', str(a.shape[1]), '-i', '-', '-b:a', br, f'{OUT}/{name}.mp3'], input=a.astype(np.float32).tobytes(), check=True)
    print(name, round(len(a) / SR, 2), 's', os.path.getsize(f'{OUT}/{name}.mp3') // 1024, 'KB', 'rms', round(20 * np.log10(np.sqrt((a ** 2).mean())), 1))
def loop(name, i, t0, t1, x, db, ch=1, lo=60, hi=12000, br='64k', flat=True):
    a = band(load(i, ch), lo, hi)[int(t0 * SR):int(t1 * SR)]; n = int(x * SR)
    if flat: a = even(a)
    t = np.linspace(0, np.pi / 2, n)[:, None]; b = a[n:].copy(); b[-n:] = b[-n:] * np.cos(t) + a[:n] * np.sin(t); p = int(PAD * SR)
    save(name, level(np.concatenate([b[-p:], b, b[:p]]), db), br); print('   loop', len(b) / SR)
def shot(name, i, t0, t1, db, fi=0.01, fo=0.08, lo=60, hi=14000, br='80k'):
    a = band(load(i, 1), lo, hi)[int(t0 * SR):int(t1 * SR)]; n, m = int(fi * SR), int(fo * SR); a[:n] *= np.linspace(0, 1, n)[:, None]; a[-m:] *= np.linspace(1, 0, m)[:, None] ** 2
    save(name, level(a, db), br)
# trains
loop('roll', 348852, 4.2, 14.2, 1.5, -20, lo=80); loop('motor', 700034, 0, 2.43, 0.4, -20); loop('squeal', 700035, 0.2, 14.8, 1.5, -20, lo=500); loop('inside', 197124, 3, 43, 3, -27, 2, lo=130, br='96k')
shot('depart', 348851, 4.0, 19.5, -20, 1.5, 4, lo=80); shot('arrive', 110119, 40.5, 70, -17, 2, 4)
shot('horn_short', 662553, 0.22, 0.87, -12, 0.02, 0.22, lo=170); shot('horn_long', 455157, 1.36, 5.75, -12, 0.06, 0.5, lo=170)
shot('doors_close', 705146, 0.6, 3.3, -16); shot('doors_open', 341270, 3.6, 5.6, -18, 0.03, 0.5)
shot('chime', 651590, 0, 1.79, -18, 0.005, 0.2); loop('bell', 647679, 0, 1.845, 0.12, -18, lo=300, flat=False)
# places
loop('station', 619010, 4, 54, 4, -22, 2, br='96k'); loop('crowd', 504906, 4, 46, 3, -20, 2, br='96k')
loop('traffic', 700948, 2, 60, 4, -24, 2, lo=80, br='96k'); loop('motorway', 678350, 12, 56, 4, -21, 2, br='96k')
loop('city', 444660, 2, 62, 5, -26, 2, lo=80, br='96k'); loop('birds', 758866, 60, 120, 4, -22, 2, lo=350, br='96k', flat=False)
