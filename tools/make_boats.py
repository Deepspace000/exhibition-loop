# The boats of Astra's harbour model by themselves, for the other marinas, the jetty and the bay: data/boats.bin, cut out of data/harbour.bin.
# Run after tools/make_harbour.py:  python tools/make_boats.py
import json, re, struct, numpy as np
b = open('data/harbour.bin', 'rb').read(); n = struct.unpack('<I', b[:4])[0]; H = json.loads(b[4:4 + n]); o = 4 + n
I = np.frombuffer(b, '<u4', H['ni'], o); o += H['ni'] * 4 + H['nq'] * 40; C = np.frombuffer(b, 'u1', H['nv'] * 4, o).reshape(-1, 4); o += H['nv'] * 4; P = np.frombuffer(b, '<i2', H['nv'] * 3, o).reshape(-1, 3)
want = re.compile(r'^(tinny|canopy|fish|sport|motor_yacht|moored_yacht|sports_cruiser|houseboat|catamaran|trawler_jade|trawler_ochre|trawler_indigo|sailing)~?$'); M = []; vi = ii = 0; Is, Cs, Ps = [], [], []
for m in H['models']:
    if not want.match(m['name']): continue
    v, nv = m['v']; i, ni = m['i']; Is.append(I[i:i + ni]); Cs.append(C[v:v + nv]); Ps.append(P[v:v + nv]); M.append({'name': m['name'], 'v': [vi, nv], 'i': [ii, ni], 'u': m['u']}); vi += nv; ii += ni
h = json.dumps({'nv': vi, 'ni': ii, 'models': M}, separators=(',', ':')).encode(); h += b' ' * (-(len(h) + 4) % 4)
open('data/boats.bin', 'wb').write(struct.pack('<I', len(h)) + h + np.concatenate(Is).astype('<u4').tobytes() + np.concatenate(Cs).tobytes() + np.concatenate(Ps).astype('<i2').tobytes()); print(len(M), 'boats', vi, 'points')
