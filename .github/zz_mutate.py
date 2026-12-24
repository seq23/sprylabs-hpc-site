"""Throwaway: run one proof leg. Never merged."""
import json
import pathlib
import subprocess
import sys

spec = json.loads(pathlib.Path(".github/zz_mutants.json").read_text())
leg = sys.argv[1]


def run(args):
    r = subprocess.run(args, capture_output=True, text=True, timeout=900)
    return r.returncode, r.stdout + r.stderr


if leg == "none":
    for args in spec["baseline"]:
        code, out = run(args)
        print(" ".join(args), "-> exit", code)
        print(out[-4000:])
        if code:
            sys.exit(1)
    sys.exit(0)

label, rel, old, new, args = spec["mutants"][leg]
path = pathlib.Path(rel)
original = path.read_text()
if old is None:
    code, mutated = run(["git", "show", spec["base"] + ":" + rel])
    assert code == 0 and mutated != original, "base copy not read or identical"
else:
    assert original.count(old) == 1, f"NOT APPLIED: {original.count(old)} matches"
    mutated = original.replace(old, new)
path.write_text(mutated)
code, out = run(args)
print(out[-3000:])
if not code:
    print(f"SURVIVED {leg} {label}")
    sys.exit(1)
failed = [ln.strip()[:120] for ln in out.splitlines() if ln.lstrip().startswith(("\u2716 ", "FAIL", " FAIL", "\u00d7"))]
if not failed:
    print(f"RED WITHOUT A NAMED TEST {leg} {label}")
    sys.exit(1)
print(f"RED {leg} {label} :: {failed[0]}")
