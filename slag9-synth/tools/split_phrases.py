"""Cuts whole-verse takes into single phrases at the pauses, so the engine can place
each phrase on the beat. Writes voice/recordings/<prefix>_NN.wav.
  python3 tools/split_phrases.py <take.mp3> <prefix> [start_s] [end_s]
"""
import re, subprocess, sys, os
src, prefix = sys.argv[1], sys.argv[2]
t0 = float(sys.argv[3]) if len(sys.argv) > 3 else 0.0
t1 = float(sys.argv[4]) if len(sys.argv) > 4 else None
dur = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', src], capture_output=True, text=True).stdout)
t1 = t1 or dur
log = subprocess.run(['ffmpeg', '-hide_banner', '-ss', str(t0), '-to', str(t1), '-i', src, '-af', 'silencedetect=noise=-38dB:d=0.2', '-f', 'null', '-'], capture_output=True, text=True).stderr
starts = [float(x) for x in re.findall(r'silence_start: ([0-9.]+)', log)]
ends = [float(x) for x in re.findall(r'silence_end: ([0-9.]+)', log)]
# speech = the gaps between silences
segs, cur = [], 0.0
for s, e in zip(starts, ends + [None] * (len(starts) - len(ends))):
    if s - cur > 0.18: segs.append((cur, s))
    cur = e if e is not None else (t1 - t0)
if (t1 - t0) - cur > 0.18: segs.append((cur, t1 - t0))
out = os.path.join(os.path.dirname(__file__), '..', 'voice', 'recordings')
for f in os.listdir(out):
    if re.match(rf'{re.escape(prefix)}_\d\d\.wav$', f): os.remove(os.path.join(out, f))
for i, (a, b) in enumerate(segs, 1):
    a2, b2 = t0 + max(0, a - 0.03), t0 + b + 0.06  # a little air around each phrase
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-ss', f'{a2:.3f}', '-to', f'{b2:.3f}', '-i', src, os.path.join(out, f'{prefix}_{i:02d}.wav')], check=True)
    print(f'{prefix}_{i:02d}  {a2:6.2f}–{b2:6.2f}s  ({b2 - a2:.2f}s)')
