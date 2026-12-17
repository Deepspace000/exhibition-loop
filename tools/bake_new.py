# Makes everything that the game loads of newly added sections, and of the squares they share with their neighbours; the rest of the map stays as it is.
#   python tools/bake_new.py <section> ...        after tools/pack_lines.py; needs the local server on port 8079
import json, os, subprocess, sys, tempfile, time
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); import part_full as PF
new = sys.argv[1:]; py = sys.executable; A = {n: sorted(PF.squares(n)) for n in PF.names()}; S = {tuple(q) for n in new for q in A[n]}
near = [n for n in A if n not in new and {tuple(q) for q in A[n]} & S]; Q = [f'{i},{j}' for i, j in sorted(S, key=lambda q: (q[1], q[0]))]; new = [n for n in A if n in new]
print(len(S), 'squares; beside the new sections:', near, flush=True); f = os.path.join(tempfile.gettempdir(), 'btel_linesq.json'); json.dump(A, open(f, 'w'))
env = {**os.environ, 'LINESQ': f, 'NEW': ' '.join(near + new), 'FRESH': ' '.join(new), 'PYTHONIOENCODING': 'utf8'}; step = os.environ.get('FROM', 'far'); order = ['far', 'need', 'packs', 'life']; go = lambda s: order.index(s) >= order.index(step)
def run(*a): print('\n==', a[0], flush=True); subprocess.run([py, '-u', *a], env=env, check=True)
if go('far'): run('tools/make_rail.py'); run('tools/bake_far.py', '8079', *new)
if go('need'): run('tools/find_need.py', '8079'); run('tools/make_rail.py')
snap = subprocess.Popen([py, 'tools/snapshot.py'], env=env)
try:
    time.sleep(12)
    if go('packs'): run('tools/bake_packs.py', '8179', *Q)
    run('tools/bake_life.py', '8179', *Q)
finally: snap.terminate()
run('tools/join_packs.py'); print('ALLDONE', flush=True)
