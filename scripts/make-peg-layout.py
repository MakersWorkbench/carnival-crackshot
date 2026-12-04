"""Scatter the pegs of Put A Ring On It and give them values 1-50. Higher values sit in tight clusters of decoy pegs,
so only a near-perfect shot threads them. Writes the pegs list into game/bottle-layout.json (peg.pegs)."""
import json, math, random
from pathlib import Path
p = Path("game/bottle-layout.json"); lay = json.loads(p.read_text())
rnd = random.Random(1904)
X0, X1, Y0, Y1 = -2.45, 2.45, 1.2, 2.7
pegs = []
def ok(x, y, gap):
    for q in pegs:
        dx, dy = x - q["x"], y - q["y"]
        if math.hypot(dx, dy) < gap: return False
        # a numeral hangs 0.28 m below each peg's base: keep other pegs off it
        if abs(dx) < .17 and -.33 < dy < -.03: return False
        if abs(dx) < .17 and .03 < dy < .33: return False
    return True
# pass 1: widely spaced anchors, pass 2: decoys packed round the anchors, pass 3: fill
anchors = []
for _ in range(4000):
    if len(anchors) >= 9: break
    x, y = rnd.uniform(X0 + .15, X1 - .15), rnd.uniform(Y0 + .35, Y1 - .15)
    if all(math.hypot(x - a[0], y - a[1]) > .85 for a in anchors): anchors.append((x, y)); pegs.append({"x": round(x, 3), "y": round(y, 3), "role": "anchor"})
for a in list(anchors):
    for k in range(rnd.choice((4, 5, 6))):
        for _ in range(60):
            ang, r = rnd.uniform(0, 6.283), rnd.uniform(.25, .3)
            x, y = a[0] + r*math.cos(ang), a[1] + r*math.sin(ang)
            if X0 <= x <= X1 and Y0 <= y <= Y1 and ok(x, y, .24): pegs.append({"x": round(x, 3), "y": round(y, 3), "role": "decoy"}); break
# fill the board: best-candidate sampling keeps the gaps even until nothing more fits
while True:
    best, bd = None, 0
    for _ in range(400):
        x, y = rnd.uniform(X0, X1), rnd.uniform(Y0, Y1)
        if not ok(x, y, .27): continue
        d = min(math.hypot(x - q["x"], y - q["y"]) for q in pegs)
        if d > bd: best, bd = (x, y), d
    if not best or bd < .3: break
    pegs.append({"x": round(best[0], 3), "y": round(best[1], 3), "role": "open"})
# values: crowding drives difficulty
def crowd(q): return sum(1 for o in pegs if o is not q and math.hypot(q["x"] - o["x"], q["y"] - o["y"]) < .36)
for q in pegs:
    q["score"] = crowd(q)*10 + rnd.uniform(0, 6) + (4 if q["role"] == "anchor" else 0) + (q["y"] - Y0)*1.5
order = sorted(pegs, key=lambda q: q["score"])
n = len(order)
for i, q in enumerate(order):
    q["points"] = max(1, min(50, round(1 + 49*(i/(n - 1))**1.5 + rnd.uniform(-2, 2))))
out = [{"x": q["x"], "y": q["y"], "points": q["points"]} for q in sorted(pegs, key=lambda q: (q["y"], q["x"]))]
lay["peg"]["pegs"] = out; lay["peg"]["ballRadius"] = .04
for k in ("cols", "rows", "spacing", "y0", "rowGap"): lay["peg"].pop(k, None)
p.write_text(json.dumps(lay, indent=1))
print(len(out), "pegs", sorted(q["points"] for q in out))
