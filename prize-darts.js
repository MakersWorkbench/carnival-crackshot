import { Texture, Vec3 } from "playcanvas";
import { STADIUM } from "./football-pass.mjs";
import { diameter, pubPoints, drawPub } from "./dart-faces.mjs";
import { SkiStroke } from "./ski-stroke.mjs";
import { dressPub } from "./darts-pub.js";
const shellParts = /^(Striped stadium canopy|Side wall boards|Stadium rear wall|Stadium turf floor|Panelled counter body|Bartop unique|Bar moulded walnut edge|Turned entrance pillars|Too Tired marquee|Canopy edge bulbs)/;
function mountPrizeDarts(app, world, group, solid, paint, football, audio) {
  const id = "targetdarts", title = "Target Darts", root = group(world, title);
  root.setLocalPosition(17, 0, STADIUM.z);
  const materials = [], textures = [];
  function color(name, hex) {
    const mat = paint(name, hex);
    return materials.push(mat), mat;
  }
  const body = color("Wall finish", "#1d5236"), trim = color("Counter trim", "#b8903f"), floor = color("Floor finish", "#4a2f1c"), bartop = paint("Mahogany bartop", "#3a1d12", 0.72);
  materials.push(bartop);
  const loaded = football.loaded.then(() => {
    const model = football.shellModel();
    for (const node of model.find((e) => shellParts.test(e.name))) {
      if (/^Too Tired marquee/.test(node.name)) continue;
      const copy = node.clone();
      root.addChild(copy);
      const mat = /Bartop/.test(node.name) ? bartop : /floor/.test(node.name) ? floor : /pillars|edge|moulded/.test(node.name) ? trim : body;
      if (!/lamps|bulbs|gilt|collars/.test(node.name))
        for (const render of copy.findComponents("render")) for (const mi of render.meshInstances) mi.material = mat;
    }
  });
  function panel(name, w, h, position, size, draw, parent = root, round2 = !1) {
    const canvas = document.createElement("canvas");
    canvas.width = w, canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.save(), draw(ctx), ctx.restore();
    const tex = new Texture(app.graphicsDevice, { name, srgb: !0 });
    tex.setSource(canvas), textures.push(tex);
    const mat = color(name, "#ffffff");
    return mat.emissive.set(0.82, 0.82, 0.82), mat.emissiveMap = tex, mat.diffuseMap = tex, mat.update(), round2 && (mat.opacityMap = tex, mat.opacityMapChannel = "a", mat.alphaTest = 0.5, mat.update()), solid(parent, name, "box", mat, position, size), { ctx, tex };
  }
  const subtitle = "PUBLIC HOUSE", stations = [-3.45, -1.15, 1.15, 3.45], firstZ = STADIUM.counterZ - STADIUM.z - 2.37, distanceStep = 1, roundCount = 5, lastZ = firstZ - distanceStep * (roundCount - 1);
  let boardZ = firstZ, round = 1, bulls = 0;
  const roundScores = [], roundHighs = [], centerY = 1.73, carriers = [];
  let lane = 0, returnTime = 0;
  stations.forEach((at, i) => {
    panel("Throw position " + (i + 1), 128, 64, [at, 0.6, 3.91], [0.4, 0.2, 0.03], (ctx) => {
      ctx.fillStyle = "#302b25", ctx.fillRect(0, 0, 128, 64), ctx.fillStyle = "#fff2cc", ctx.font = "bold 48px sans-serif", ctx.textAlign = "center", ctx.fillText(i + 1, 64, 49);
    });
    const end = 3.7, railY = 2.65;
    solid(root, "Overhead return rail " + (i + 1), "box", trim, [at, railY, (end + lastZ) / 2], [0.065, 0.07, end - lastZ + 0.2]);
    const carrier = group(root, "Carrier " + (i + 1));
    carrier.setLocalPosition(at, 0, boardZ), carriers.push(carrier), solid(carrier, "Roller housing", "box", trim, [0, railY - 0.055, 0], [0.16, 0.13, 0.19]), solid(carrier, "Target hanger", "box", trim, [0, 2.32, 0], [0.025, 0.57, 0.025]), solid(carrier, "Bristle board", "cylinder", floor, [0, centerY, 0], [diameter, 0.047, diameter]).setLocalEulerAngles(90, 0, 0), panel("Competition face " + (i + 1), 1024, 1024, [0, centerY, 0.025], [diameter, diameter, 2e-3], drawPub, carrier, !0);
  });
  const eye = new Vec3(), look = new Vec3();
  function pick(px) {
    lane = stations.reduce((best, at, i) => Math.abs(17 + at - px) < Math.abs(17 + stations[best] - px) ? i : best, 0), eye.set(17 + stations[lane], 1.72, STADIUM.counterZ), look.set(17 + stations[lane], centerY, STADIUM.z + boardZ + 0.026);
  }
  pick(17);
  let state = "idle", score = 0, thrown = 0, hits = 0, charging = !1, power = 0, flight = null, message = "";
  const gesture = new SkiStroke(), dartLimit = 3;
  let meterTime = 0, mouseGain = 1, speed = 0, slope = 0, deadline = 0;
  function samplePower(time) {
    speed = gesture.sweepSpeed(time), power = Math.min(1, speed / 6);
  }
  const values = [], flightColor = color("Dart flights", "#ffbd38"), pins = Array.from({ length: dartLimit }, (_, i) => {
    const pin = group(root, "Dart " + (i + 1));
    solid(pin, "Barrel", "sphere", trim, [0, 0, -0.018], [0.01, 0.01, 0.084]), solid(pin, "Stem", "box", trim, [0, 0, 0.034], [3e-3, 3e-3, 0.055]);
    for (const angle of [45, -45]) solid(pin, "Flight vane", "sphere", flightColor, [0, 0, 0.058], [0.028, 2e-3, 0.036]).setLocalEulerAngles(0, 0, angle);
    return pin.setLocalScale(1.85, 1.85, 1.85), pin.setLocalEulerAngles(-12, 0, 0), pin.enabled = !1, pin;
  }), pub = dressPub(app, root, { flight: flightColor });
  let quiver = null;
  const pubPath = (f, s) => [stations[lane] + (f.dx - stations[lane]) * s, 1.6 + (centerY + f.dy - 1.6) * s + (0.09 + 0.015 * (round - 1)) * Math.sin(s * Math.PI), 4.3 + (boardZ + 0.13 - 4.3) * s];
  function leave() {
    state = "idle", score = thrown = hits = power = 0, charging = !1, flight = null, message = "", quiver = null, boardZ = firstZ, round = 1, bulls = 0, roundScores.length = 0, roundHighs.length = 0, look.z = STADIUM.z + boardZ + 0.026, pins.forEach((p) => p.enabled = !1), values.length = 0, returnTime = 0, carriers.forEach((c, i) => c.setLocalPosition(stations[i], 0, boardZ));
  }
  return {
    id,
    title,
    x: 17,
    counterZ: STADIUM.counterZ,
    reach: 4.88,
    loaded,
    fov: 38,
    eye,
    look,
    pick,
    get standX() {
      return eye.x;
    },
    leave,
    start() {
      leave(), deadline = performance.now() + 6e4, state = "playing", audio.sfx("roundStart");
    },
    stroke: !0,
    lockStrokeAim: !0,
    set pushGain(value) {
      mouseGain = value;
    },
    charge(y, time, xPos) {
      state !== "playing" || flight || (charging = !0, power = speed = slope = 0, meterTime = time, gesture.begin(y, time, xPos));
    },
    moveStroke(y, time, xPos) {
      charging && gesture.move(y, time, xPos);
    },
    cancelCharge() {
      charging = !1, power = 0;
    },
    release(origin, aim, ads, time) {
      if (!charging) return;
      if (charging = !1, samplePower(time), !speed) {
        power = 0, message = "Push forward to throw";
        return;
      }
      slope = gesture.forwardSlope(time);
      const powerError = speed - Math.max(0.55, Math.min(2.8, speed)), t = (origin.z - (STADIUM.z + boardZ + 0.03)) / (origin.z - aim.z), driftAngle = Math.max(-2, Math.min(2, slope)), excess = Math.abs(powerError), feather = excess * excess / (excess + 0.65), rangeFactor = 1 + 0.14 * (round - 1), pubLift = Math.sign(powerError) * feather * (powerError < 0 ? 0.4 : 0.15) * rangeFactor, finish = gesture.finish(time), drift = (0.8 * driftAngle + 0.2 * Math.max(-2, Math.min(2, finish.slope))) * 0.18 * rangeFactor * (1 + 0.4 * Math.min(3, feather)), dx = origin.x + (aim.x - origin.x) * t - 17 + drift, dy = origin.y + (aim.y - origin.y) * t - centerY + pubLift, localX = dx - stations[lane], cell = -1;
      let fault = "";
      const points = pubPoints(localX, dy), stuck = Math.hypot(localX, dy) <= diameter / 2;
      flight = { duration: 0.2 + 0.42 / (1 + speed) + 0.06 * (round - 1), age: 0, dx, dy, points, cell, fault, stuck, pin: pins[thrown % dartLimit] }, flight.pin.enabled = !0, audio.sfx("throw"), power = 0;
    },
    tick(dt) {
      if (quiver) {
        quiver.age += dt;
        const k = Math.max(0, 1 - quiver.age / 0.42);
        quiver.pin.setLocalEulerAngles(-12 + 5.5 * k * k * Math.sin(quiver.age * 58), 2.2 * k * k * Math.cos(quiver.age * 47), 0), k || (quiver = null);
      }
      if (state === "outbound") {
        returnTime += dt;
        const t2 = Math.min(1, returnTime / 1.8);
        carriers[lane].setLocalPosition(stations[lane], 0, 3.7 + (boardZ - 3.7) * t2 * t2 * (3 - 2 * t2)), t2 === 1 && (state = "playing", returnTime = 0, audio.sfx("roundStart"));
        return;
      }
      if (state === "returning") {
        returnTime += dt;
        const t2 = Math.min(1, returnTime / 2.7), offset = (3.7 - boardZ) * t2 * t2 * (3 - 2 * t2);
        carriers[lane].setLocalPosition(stations[lane], 0, boardZ + offset);
        for (const pin of pins) if (pin.enabled) {
          const p = pin.getLocalPosition();
          pin.setLocalPosition(p.x, p.y, boardZ + 0.13 + offset);
        }
        returnTime >= 5 && (round === roundCount ? (state = "results", audio.sfx(score >= 18 ? "winSmall" : "lose")) : (round++, boardZ = firstZ - distanceStep * (round - 1), look.z = STADIUM.z + boardZ + 0.026, pins.forEach((pin) => pin.enabled = !1), values.length = 0, message = "", returnTime = 0, state = "outbound", audio.sfx("carrier")));
        return;
      }
      if (charging) {
        const now = performance.now();
        samplePower(now), slope = gesture.forwardSlope(now);
      }
      if (!flight) return;
      const f = flight;
      f.age += dt;
      const t = Math.min(1, f.age / f.duration);
      {
        const s = t * (1.12 - 0.12 * t), p = pubPath(f, s), q = pubPath(f, Math.min(1, s + 0.02)), r = pubPath(f, Math.max(0, s - 0.02)), vx = q[0] - r[0], vy = q[1] - r[1], vz = Math.abs(q[2] - r[2]) || 1e-4, settle = Math.max(0, (t - 0.82) / 0.18), pitch = Math.atan2(vy, vz) * 57.3 * (1 - settle) - 12 * settle, yaw = Math.atan2(-vx, vz) * 57.3 * (1 - settle);
        f.pin.setLocalPosition(...p), f.pin.setLocalEulerAngles(pitch, yaw, t * 560), t >= 1 && (quiver = { pin: f.pin, age: 0 }, f.pin.setLocalEulerAngles(-12, 0, 0));
      }
      if (t < 1) return;
      flight = null;
      f.points === 50 && bulls++, values.push(f.points), thrown++, score += f.points, f.points && hits++, f.pin.enabled = f.stuck, message = f.points ? "+" + f.points : f.stuck ? "Zero" : "Miss", audio.sfx(f.points ? "scorePop" : "ballFloor"), values.length === 3 && (roundScores.push(values.reduce((sum, n) => sum + n, 0)), roundHighs.push(Math.max(...values)), state = "returning", returnTime = 0, audio.sfx("carrier"));
    },
    get state() {
      return state;
    },
    get charging() {
      return charging;
    },
    get power() {
      return power;
    },
    get green() {
      return [0.55 / 6, 2.8 / 6];
    },
    get powerLabel() {
      return !charging || !speed ? "Aim \xB7 hold and push forward" : (speed < 0.55 ? "Underpowered" : speed > 2.8 ? "Overpowered" : "Good power") + (slope < -0.06 ? " \xB7 drifting left" : slope > 0.06 ? " \xB7 drifting right" : " \xB7 straight");
    },
    get inspecting() {
      return state === "returning" || state === "outbound";
    },
    get hud() {
      {
        const status = state === "returning" ? values.join(" + ") + " = " + roundScores[round - 1] : state === "outbound" ? "Board moving back" : 3 - values.length + " darts left   " + message;
        return "Round " + round + "/5   |   " + score + " total   |   " + bulls + " bullseyes   |   " + status;
      }
    },
    get result() {
      return score + " points \xB7 " + bulls + " bullseyes \xB7 Best round " + Math.max(0, ...roundScores);
    },
    get stats() {
      const stats = { hits, thrown };
      return stats.bulls = bulls, roundScores.forEach((value, i) => {
        stats["round" + (i + 1)] = value, stats["dart" + (i + 1)] = roundHighs[i];
      }), { score, stats, extra: { prize: this.result } };
    },
    destroy() {
      pub?.destroy(), root.destroy(), materials.forEach((m) => m.destroy()), textures.forEach((t) => t.destroy());
    }
  };
}
export {
  mountPrizeDarts
};
