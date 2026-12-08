export const STADIUM = { x:30.2, z:35.32, counterZ:39.87, targetZ:29.62, pivotY:3.62, length:1.67 };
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
export function swing(time, lane) {
    const phase = time*Math.sqrt(9.81/STADIUM.length) + lane*1.8;
    const sweep = Math.sin(phase);
    // A small rope oscillation around each reversal, fading out across mid-swing.
    // Both the suspension and the collision test use this angle.
    const wobble = .013 * sweep**6 * Math.sin(8*phase);
    const angle = .33*sweep + wobble;
    return { x:LANES[lane]+STADIUM.length*Math.sin(angle), y:STADIUM.pivotY-STADIUM.length*Math.cos(angle), angle };
}
export function launch(origin, aim, lane, power) {
    const t = (STADIUM.targetZ-origin.z)/(aim.z-origin.z);
    const tx=origin.x+(aim.x-origin.x)*t, ty=origin.y+(aim.y-origin.y)*t;
    const x=LANES[lane]-.13, y=1.52, z=STADIUM.counterZ-.43;
    const speed=15+9*power, flight=(z-STADIUM.targetZ)/speed;
    return {x,y,z,vx:(tx-x)/flight,vy:(ty-y)/flight+9.81*flight/2,vz:-speed,age:0,outcome:null};
}
// Sample the nose, waist and tail against the moving tire's elliptical cross-section.
// A pass becomes final only after the tail clears the rear sidewall.
export function advance(ball, dt, time, lane) {
    ball.age+=dt;
    ball.x+=ball.vx*dt; ball.y+=ball.vy*dt-4.905*dt*dt; ball.z+=ball.vz*dt; ball.vy-=9.81*dt;
    if (ball.outcome) return;
    const dz=STADIUM.targetZ-ball.z;
    if (Math.abs(dz)<.25) {
        const tire=swing(time,lane);
        const radial=Math.hypot(ball.x-tire.x,ball.y-tire.y);
        for (let i=-6;i<=6;i++) {
            const slice=i/6, depth=(dz+.142*slice)/.095;
            if (Math.abs(depth)>1) continue;
            const width=.0611*Math.sqrt(1-depth*depth);
            const radius=.085*(1-slice*slice)**.725;
            if (radial+radius>=.2389-width && radial-radius<=.2389+width) {
                ball.outcome="rim";ball.vz*=-.25;ball.vy*=.45;return;
            }
        }
    }
    if (dz>.237) ball.outcome=Math.hypot(ball.x-swing(time,lane).x,ball.y-swing(time,lane).y)<.2389?"pass":"wide";
    else if (ball.y<.14 || ball.age>2) ball.outcome="wide";
}
