// The rear avenue's booth origin. Moved +2.2 m in z on 2026-12-09 (was 35.32) so every back-row booth clears the
// front-row booth behind it by at least 2 ft; the Stadium Walk fences, far lamps and passage sign stay put (too-tired.js).
export const WALK_SHIFT = 2.2;
// The walk's far deck (and the carousel, big top and trees behind it) moved this far out the same day, widening the
// straw for a coin game in the middle (scripts/stadium-widen.mjs baked it into midway.glb).
export const WALK_FAR = 4.8;
export const FROG_X = 8.6, PUB_X = 19.55;
export const STADIUM = { x:30.2, z:37.52, counterZ:42.07, targetZ:31.82, pivotY:3.9, length:1.95 };
export const LANES = [-3,0,3].map(offset => STADIUM.x + offset);
export const HELMETS = ["Cardinal", "Gold", "Sapphire"];
export function prizes(hits, lane) {
    if (hits >= 30) return ["Football plush", HELMETS[lane] + " helmet plush"];
    if (hits >= 20) return ["Football plush"];
    if (hits >= 17) return ["Tire plush"];
    return [];
}
export function reward(hits,lane) {
    return prizes(hits,lane).join(" + ") || "No prize this round";
}
// The rope is longer than Astra's first cut and the tire swings higher on each side (26 degrees each way, about
// 0.87 m out and 0.2 m up at the ends). On top of that the tire turns a little about its own rope, back one way and
// then the other on a beat that never lines up with the swing: the booth's gotcha, since a yawed tire shows a narrower
// hole. It never turns more than YAW (about 18 degrees), so the hole is always open to the counter.
export const AMPLITUDE = .46, YAW = .32;
export function swing(time, lane) {
    const phase = time*Math.sqrt(9.81/STADIUM.length) + lane*1.8;
    const sweep = Math.sin(phase);
    // A small rope oscillation around each reversal, fading out across mid-swing.
    const wobble = .013 * sweep**6 * Math.sin(8*phase);
    const angle = AMPLITUDE*sweep + wobble;
    const yaw = YAW*Math.sin(1.53*phase + .9 + lane*.7)*(.8 + .2*Math.sin(.37*phase + lane));
    return { x:LANES[lane]+STADIUM.length*Math.sin(angle), y:STADIUM.pivotY-STADIUM.length*Math.cos(angle), angle, yaw, phase };
}
// A point in the tire's own frame: its axis is local Z, so the hole lies in local X/Y.
export function tireFrame(px, py, pz, tire) {
    const dx=px-tire.x, dy=py-tire.y, dz=pz-STADIUM.targetZ;
    const ca=Math.cos(tire.angle), sa=Math.sin(tire.angle), cy=Math.cos(tire.yaw), sy=Math.sin(tire.yaw);
    const x=dx*ca+dy*sa, y=-dx*sa+dy*ca;
    return { x:x*cy-dz*sy, y, z:x*sy+dz*cy };
}
export function launch(origin, aim, lane, power) {
    const t = (STADIUM.targetZ-origin.z)/(aim.z-origin.z);
    const tx=origin.x+(aim.x-origin.x)*t, ty=origin.y+(aim.y-origin.y)*t;
    const x=LANES[lane]-.13, y=1.52, z=STADIUM.counterZ-.43;
    const speed=15+9*power, flight=(z-STADIUM.targetZ)/speed;
    return {x,y,z,vx:(tx-x)/flight,vy:(ty-y)/flight+9.81*flight/2,vz:-speed,age:0,outcome:null};
}
// Sample the nose, waist and tail against the moving tire's elliptical cross-section, all in the tire's own turned
// frame so its yaw narrows the hole. The ball passes when its waist crosses the tire's plane inside the hole; that
// becomes final only after the tail clears the rear sidewall.
const R=.2389, TUBE=.0611, DEPTH=.095;
export function advance(ball, dt, time, lane) {
    ball.age+=dt;
    ball.x+=ball.vx*dt; ball.y+=ball.vy*dt-4.905*dt*dt; ball.z+=ball.vz*dt; ball.vy-=9.81*dt;
    if (ball.outcome) return;
    const dz=STADIUM.targetZ-ball.z;
    if (Math.abs(dz)<.36) {
        const tire=swing(time,lane);
        const speed=Math.hypot(ball.vx,ball.vy,ball.vz), ux=ball.vx/speed, uy=ball.vy/speed, uz=ball.vz/speed;
        for (let i=-6;i<=6;i++) {
            const slice=i/6, l=tireFrame(ball.x+ux*.142*slice, ball.y+uy*.142*slice, ball.z+uz*.142*slice, tire);
            if (i===0) {
                if (ball.side!==undefined && ball.side>0 && l.z<=0) ball.through=Math.hypot(l.x,l.y)<R;
                ball.side=l.z;
            }
            const depth=l.z/DEPTH;
            if (Math.abs(depth)>1) continue;
            const radial=Math.hypot(l.x,l.y), width=TUBE*Math.sqrt(1-depth*depth);
            const radius=.085*(1-slice*slice)**.725;
            if (radial+radius>=R-width && radial-radius<=R+width) {
                ball.outcome="rim";ball.vz*=-.25;ball.vy*=.45;return;
            }
        }
    }
    if (dz>.33) ball.outcome=ball.through?"pass":"wide";
    else if (ball.y<.14 || ball.age>2) ball.outcome="wide";
}
