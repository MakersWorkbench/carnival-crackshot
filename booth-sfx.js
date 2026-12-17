// Synthesized sound effects for the booth games: Spilled Milk, Basket Case, Put A Ring On It and
// Bottle Wrangler. Everything is generated with the Web Audio API (no sample files), the same way
// gallery-sound.js makes its shots and pings.
//
//   const sfx = boothSfx(() => ({context, master}) | null);   // null until the audio device runs
//   sfx.play("ballBottle", {vel: .8});  // vel 0..1.3 scales loudness and brightness, pitch nudges the tone
//
// Nothing here ever creates or resumes an AudioContext: it only plays when the caller's environment
// function hands back a running context, so no sound can start before the player's first click.

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const rnd = (a, b) => a + Math.random() * (b - a);
// Overall trim for every booth effect, so they sit with the louder gun and balloon sounds.
const LEVEL = 1.6;

// Ratios, amplitudes and decay scales of the partials that make glass, bells and brass ring.
const GLASS = [[1, 1, 1], [2.32, .55, .6], [4.25, .3, .35], [6.63, .15, .2]];
const BELL = [[1, 1, 1], [2, .5, .7], [2.76, .4, .5], [5.4, .2, .3]];
const BRASS = [[1, 1, 1], [2.76, .6, .55], [5.4, .3, .3], [8.9, .12, .15]];

function voice(c, out, buf) {
    const done = (src, ...nodes) => { src.onended = () => { try { src.disconnect(); nodes.forEach(n => n.disconnect()); } catch { /* already gone */ } }; };
    function env(t, peak, decay, attack = .003) {
        const g = c.createGain();
        g.gain.setValueAtTime(.0001, t);
        g.gain.exponentialRampToValueAtTime(Math.max(peak * LEVEL, .0002), t + attack);
        g.gain.exponentialRampToValueAtTime(.0001, t + attack + decay);
        g.connect(out);
        return g;
    }
    function osc(t, type, f0, f1, peak, decay, attack = .003) {
        const o = c.createOscillator(); o.type = type;
        o.frequency.setValueAtTime(f0, t);
        if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
        const g = env(t, peak, decay, attack);
        o.connect(g); done(o, g); o.start(t); o.stop(t + attack + decay + .03);
        return o;
    }
    function hiss(t, {type = "bandpass", f = 1500, f1, q = 1, peak = .3, decay = .08, attack = .003, rate = 1} = {}) {
        const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate;
        const fl = c.createBiquadFilter(); fl.type = type; fl.Q.value = q;
        fl.frequency.setValueAtTime(f, t);
        if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + attack + decay);
        const g = env(t, peak, decay, attack);
        s.connect(fl); fl.connect(g); done(s, fl, g);
        s.start(t, Math.random() * (buf.duration - .5)); s.stop(t + attack + decay + .03);
    }
    // A set of decaying sine partials: the ring of glass, a bell or a brass ball.
    function partials(t, f, list, peak, decay) {
        for (const [ratio, amp, scale] of list) {
            if (f * ratio > 15000) continue;
            osc(t, "sine", f * ratio, f * ratio * .998, peak * amp, decay * scale, .002);
        }
    }
    // Rumble of something rolling: looped noise through a band, wobbled at the rate it turns.
    function roll(t, dur, peak, f = 380, q = .9, turn = 11) {
        const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rnd(.9, 1.1);
        const fl = c.createBiquadFilter(); fl.type = "bandpass"; fl.frequency.value = f; fl.Q.value = q;
        const g = c.createGain();
        g.gain.setValueAtTime(.0001, t);
        peak *= LEVEL;
        g.gain.linearRampToValueAtTime(peak, t + Math.min(.06, dur * .3));
        g.gain.setValueAtTime(peak, t + Math.max(.07, dur - .18));
        g.gain.linearRampToValueAtTime(.0001, t + dur);
        const lfo = c.createOscillator(); lfo.frequency.value = turn * rnd(.85, 1.15);
        const depth = c.createGain(); depth.gain.value = peak * .5;
        lfo.connect(depth); depth.connect(g.gain);
        s.connect(fl); fl.connect(g); g.connect(out);
        done(s, fl, g, lfo, depth);
        s.start(t, Math.random() * (buf.duration - dur - .1 > 0 ? buf.duration - dur - .1 : .1)); s.stop(t + dur + .03);
        lfo.start(t); lfo.stop(t + dur + .03);
    }
    // A wobbling ring or ball settling: taps that come faster and fade until it lies flat.
    function settleTaps(t, count, first, level, tap) {
        let at = t, gap = first;
        for (let i = 0; i < count; i++) {
            tap(at, level * Math.pow(.84, i) * rnd(.85, 1.1));
            at += gap; gap *= .76;
        }
        return at;
    }
    const bell = (t, f, level, decay) => partials(t, f, BELL, level, decay);
    const glass = (t, f, level, decay) => {
        partials(t, f, GLASS, level, decay);
        hiss(t, {type: "highpass", f: 3600, peak: level * .45, decay: .012});
    };
    const brass = (t, f, level, decay) => {
        partials(t, f, BRASS, level, decay);
        hiss(t, {type: "highpass", f: 5200, peak: level * .3, decay: .008});
    };
    // Dull knock of wood: a short body tone plus a tap of grain.
    const wood = (t, f, level, decay = .07) => {
        osc(t, "sine", f * 1.25, f * .8, level, decay);
        hiss(t, {f: f * 6, q: 1.4, peak: level * .6, decay: decay * .55});
    };
    const thud = (t, f, level, decay = .14) => {
        osc(t, "sine", f, f * .45, level, decay);
        hiss(t, {type: "lowpass", f: f * 4, peak: level * .55, decay: decay * .7});
    };
    return {env, osc, hiss, partials, roll, settleTaps, bell, glass, brass, wood, thud, ctx: c, out};
}

// Each sound is (voice, t, o): t is the start time, o is {vel, pitch, ...}.
// vel is already clamped; p is the random pitch spread so repeats never sound identical.
const SOUNDS = {
    // Short overlapping drive strokes keep the mechanism in time and wind down on exit.
    // A rising mallet run resolves into a bright major-sixth chord over the tray.
    pusherPrize(v,t,o) {
        const root = o.big ? 523.25 : 440;
        for (const [i,ratio] of [1,1.25,1.5,2,2.5,3].entries()) {
            const at=t+i*.067, f=root*ratio;
            v.bell(at,f,.115*o.vel,.41);
            v.osc(at,"triangle",f*.99,f,.105*o.vel,.24);
        }
        for (const ratio of [.5,1,1.25,1.5,1.6667]) {
            v.osc(t+.41,"triangle",root*ratio,root*ratio,.085*o.vel,.95,.017);
        }
        v.bell(t+.41,root*2,.12*o.vel,1.15);
        if (o.big) v.bell(t+.63,root*3,.11*o.vel,1.2);
    },
    // A short drum pickup and staggered brass chords mark the wheel stopping.
    pusherFanfare(v,t,o) {
        for (let i=0;i<4;i++) {
            v.hiss(t+i*.048,{f:1700,q:.7,peak:.09+i*.025,decay:.085});
        }
        for (const [beat,root,duration] of [[0,293.66,.26],[.19,392,.31],[.38,523.25,1.2]]) {
            const at=t+beat;
            v.thud(at,105,.14,.19);
            for (const r of [.5,1,1.25,1.5]) {
                v.osc(at,"triangle",root*r*.975,root*r,.114*o.vel,duration,.012);
                v.osc(at,"sawtooth",root*r,root*r,.025*o.vel,duration*.74,.018);
            }
        }
        for (const [i,f] of [1046,1318,1568,2093].entries()) v.bell(t+.42+i*.09,f,.085*o.vel,.85);
        if (o.jackpot) for (const [i,f] of [784,1046,1318,1568,2093].entries()) v.bell(t+.94+i*.11,f,.14,1.3);
    },
    pusherDrive(v,t,o) {
        v.roll(t,.38,.17*o.vel,270,1.8,23);
        v.osc(t,"triangle",114*o.p,120*o.p,.055*o.vel,.38,.045);
        v.hiss(t,{f:760*o.p,q:2,peak:.06*o.vel,attack:.055,decay:.32});
    },
    pusherStop(v,t,o) {
        v.thud(t,126,.17*o.vel,.14);
        v.hiss(t+.025,{f:980,peak:.18*o.vel,decay:.085});
    },
    pusherFeed(v,t,o) {
        v.hiss(t,{f:3300,f1:830,peak:.28*o.vel,decay:.12});
        v.roll(t,.14,.29*o.vel,1150,1,35);
        v.partials(t+.065,1320*o.p,[[1,1,1],[2.44,.6,.6]],.14*o.vel,.105);
    },
    pusherCoin(v,t,o) {
        const f=rnd(1580,2200)*o.p;
        v.hiss(t,{f:4200,peak:.25*o.vel,decay:.046});
        v.partials(t,f,[[1,1,1],[1.69,.64,.6],[2.73,.35,.45]],.19*o.vel,.19);
        v.partials(t+rnd(.025,.057),f*.91,[[1,1,1],[2.2,.5,.7]],.09*o.vel,.1);
    },
    pusherTray(v,t,o) {
        v.thud(t+.09,320,.24*o.vel,.12);
        for(let i=0;i<3;i++) SOUNDS.pusherCoin(v,t+.09+i*.055,{p:.73+i*.12,vel:o.vel*(1-i*.28)});
    },
    pusherSlot(v,t,o) {
        v.roll(t,.23,.24*o.vel,530,1.7,21);
        v.thud(t+.18,205,.18*o.vel,.09);
    },
    pusherWheel(v,t,o) {
        v.roll(t,.78,.28*o.vel,610,.9,28);
        v.hiss(t,{f:1800,f1:330,peak:.18*o.vel,attack:.09,decay:1.25});
    },
    duckRoll(v,t,{vel,dur=1}) {
        v.thud(t,157,.23*vel,.16);
        v.wood(t+.009,303,.095*vel);
        v.roll(t+.018,dur,.23*vel,245*vel,1.1,25*vel);
        v.roll(t+.03,dur,.045*vel,920,1.4,12*vel);
    },
    duckGutter(v,t,{dur=.65}) {
        v.wood(t,192,.24,.13);
        v.wood(t+.064,253,.12);
        v.roll(t,Math.max(.15,dur),.19,510,3,19);
    },
    duckImpact(v,t,{vel,p}) {
        v.thud(t,194,.22*vel,.11);
        v.wood(t,493*p,.29*vel,.112);
        v.partials(t,813*p,[[1,1,1],[2.12,.53,.62],[3.68,.28,.45]],.09*vel,.15);
    },
    duckClack(v,t,{vel,p}) {
        v.wood(t,728*p,.19*vel,.086);
        v.wood(t+.016,1124*p,.09*vel,.055);
    },
    duckFall(v,t,{vel,p}) {
        v.settleTaps(t+.067,3,.094,.11*vel,(at,amp)=>v.wood(at,342*p,amp,.078));
    },
    duckPit(v,t) {
        v.thud(t,97,.25,.25);
        v.hiss(t,{f:320,peak:.14,decay:.25});
    },
    duckLift(v,t) {
        v.osc(t,"triangle",86,195,.047,.45,.052);
        v.hiss(t,{f:520,f1:1630,q:4,peak:.092,attack:.08,decay:.29});
        for(let i=0;i<6;i++)v.wood(t+i*.045,705,.043,.04);
        v.brass(t+.28,535,.047,.15);
    },
    duckSet(v,t) {
        v.osc(t,"triangle",165,72,.044,.29,.028);
        for(let i=0;i<5;i++)v.wood(t+.237+i*.009,280+i*39,.061,.086);
    },
    duckReturn(v,t) {
        v.roll(t,.48,.16,318,2,15);
        v.thud(t+.44,164,.17,.13);
        v.wood(t+.48,392,.11);
    },
    fuse(v,t) {
        for(let i=0;i<17;i++){
            const at=t+i*.031;
            v.hiss(at,{f:2300+i*160,q:.75,peak:.105,decay:.135,attack:.009});
            v.hiss(at+rnd(0,.018),{f:rnd(3600,7300),peak:rnd(.07,.2),decay:.028});
        }
    },
    bowLoose(v,t,o) {
        v.hiss(t,{f:2900,f1:540,peak:.34,decay:.28,attack:.01});
        v.osc(t,"triangle",375*o.p,121,.156,.24);
        v.osc(t+.008,"sine",685*o.p,233,.085,.19);
    },
    strawStrike(v,t,o) {
        v.thud(t,168*o.p,.253*o.vel,.26);
        v.wood(t,326*o.p,.11,.098);
        v.hiss(t,{f:2100,f1:590,peak:.15,decay:.17});
        const ring=v.osc(t+.014,"triangle",270*o.p,140,.14,.76);
        for(let j=1;j<32;j++){
            const u=j*.019;
            ring.frequency.setValueAtTime((204+81*Math.cos(73*u)*Math.exp(-5*u))*o.p,t+.014+u);
        }
    },
    rangeMiss(v,t){v.hiss(t,{f:870,f1:225,peak:.16,decay:.31});v.thud(t+.065,103,.18,.15);},
    winch(v,t,o){
        v.hiss(t,{f:420,f1:185,peak:.11,attack:.068,decay:.59});
        for(let j=0;j<6;j++)v.wood(t+j*.066,255*o.p,.05,.055);
        v.wood(t+.49,143,.18,.14);
    },
    // On Point's overhead carriage: steel wheels rumbling along the rail, ticking over the joints.
    railRoll(v,t,o){
        v.roll(t,.3,.05*o.vel,300*o.p,1.1,17);
        v.wood(t+rnd(.02,.12),520*o.p,.03*o.vel,.03);
    },
    // The carriage hitting the end of its run and swinging back.
    railStop(v,t,o){
        v.thud(t,96*o.p,.15*o.vel,.16);
        v.wood(t+.012,240*o.p,.07*o.vel,.06);
        v.osc(t+.01,"triangle",880*o.p,860*o.p,.018*o.vel,.25);
    },
    // Rope and pulley creak at the end of each pendulum swing.
    ropeCreak(v,t,o){
        const c=v.osc(t,"sawtooth",142*o.p,118*o.p,.028*o.vel,.36,.08);
        for(let j=1;j<12;j++)c.frequency.setValueAtTime((130+18*Math.sin(j*2.3))*o.p,t+j*.028);
        v.hiss(t,{f:1300*o.p,q:3,peak:.03*o.vel,attack:.06,decay:.28});
    },
    // The pop-up target's spring kicking the face up, then the latch clacking.
    popSpring(v,t,o){
        v.osc(t,"triangle",210*o.p,540*o.p,.07*o.vel,.18,.01);
        v.hiss(t,{f:2400,f1:900,peak:.06*o.vel,decay:.12});
        v.wood(t+.2,330*o.p,.12*o.vel,.06);
    },
    // A quick whirr as the face spins edge-on.
    spinWhirr(v,t,o){
        v.roll(t,.7,.05*o.vel,640*o.p,2.2,26);
        v.hiss(t,{f:900,f1:1800,q:1.5,peak:.035*o.vel,attack:.1,decay:.5});
    },
    // Water slapping the tank walls, with a running trickle from the pump and small bubbling plops.
    pondLapping(v,t,o){
        v.hiss(t,{f:630*o.p,f1:350,q:.65,peak:.11,attack:.3,decay:1.3});
        v.hiss(t+.1,{f:2600*o.p,f1:1900,q:1.6,peak:.035,attack:.2,decay:.95});
        for(let i=0;i<8;i++)v.osc(t+rnd(0,.85),"sine",rnd(330,610),rnd(775,1290),.027,rnd(.05,.12),.012);
    },
    // A baby duck: a short, high, rising cheep, sometimes twice.
    duckPeep(v,t,o){
        const n=Math.random()<.4?2:1;
        for(let i=0;i<n;i++){
            const at=t+i*rnd(.13,.19),f=rnd(2150,2600)*o.p;
            const a=v.osc(at,"sine",f*.82,f*1.18,.05*o.vel,.085,.012);
            a.frequency.exponentialRampToValueAtTime(f*1.22,at+.05);
            a.frequency.exponentialRampToValueAtTime(f*.9,at+.095);
            v.osc(at,"sine",f*1.64,f*2.3,.012*o.vel,.07,.012);
        }
    },
    // The hook takes the loop: a ratchet of reel clicks, the duck leaving the water, and a drip.
    duckCatch(v,t,o){
        for(let i=0;i<9;i++)v.osc(t+i*.034,"square",2300-i*40,1700,.024*o.vel,.012);
        v.hiss(t+.05,{f:1700,f1:600,q:.9,peak:.2*o.vel,decay:.3});
        v.osc(t+.07,"sine",420,1150,.09*o.vel,.11,.006);
        for(let j=0;j<4;j++)v.osc(t+.42+j*rnd(.08,.15),"sine",rnd(900,1400),rnd(1800,2400),.03*o.vel,.05);
    },
    // A 100, 150 or 300 on the bottom: a fast bell run, a held chord and a sparkle on top.
    bigReveal(v,t,o){
        const root=o.big?659.25:523.25;
        for(const [i,r] of [1,1.25,1.5,2,2.5,3].entries())v.bell(t+i*.06,root*r,.1*o.vel,.6);
        for(const r of [1,1.25,1.5,2])v.osc(t+.38,"triangle",root*r,root*r,.06*o.vel,1.3,.02);
        for(let i=0;i<10;i++)v.glass(t+.4+i*.07,rnd(2600,4200),.03*o.vel,.25);
        if(o.big)for(const [i,r] of [2,2.5,3,4].entries())v.bell(t+.9+i*.09,root*r,.09,1);
    },
    pondCricket(v,t,o){
        for(let j=0;j<2;j++)for(let i=0;i<4;i++)
            v.osc(t+j*.28+i*.036,"sine",3380*o.p,3750*o.p,.018,.035,.008);
    },
    pondSplash(v,t,o){
        v.hiss(t,{f:1250,f1:410,peak:.26*o.vel,decay:.39});
        for(let j=0;j<8;j++)v.osc(t+j*.023,"sine",rnd(245,600),rnd(680,1420),.067*o.vel,.115);
    },
    duckQuack(v,t,o){
        for(const [mul,level] of [[1,.12],[2,.09],[3,.054],[5,.027]]){
            const q=v.osc(t,"triangle",318*mul*o.p,216*mul*o.p,level,.29,.025);
            q.frequency.linearRampToValueAtTime(455*mul*o.p,t+.052);
            q.frequency.exponentialRampToValueAtTime(234*mul*o.p,t+.202);
        }
        v.hiss(t,{f:1280,q:2.6,peak:.1,decay:.22});
    },
    bootKick(v,t,o) {
        v.hiss(t,{f:1100,f1:4300,peak:.12,decay:.052});
        v.thud(t+.012,96*o.p,.21+.21*o.vel,.14);
        v.osc(t+.012,"sine",280*o.p,104,.08+.12*o.vel,.105);
    },
    gloveSave(v,t,o) {
        v.thud(t,135*o.p,.26,.12);
        v.hiss(t,{f:1600,f1:430,peak:.19,decay:.09});
        v.thud(t+.053,86,.09,.075);
    },
    goalNet(v,t,o) {
        v.thud(t,92*o.p,.18,.13);
        v.hiss(t,{f:4200,f1:640,peak:.16,decay:.29});
        for(let i=0;i<5;i++)v.wood(t+.032*i,rnd(460,780),.062-i*.009,.044);
    },
    axeWhoosh(v,t,o) {
        v.hiss(t,{f:420,f1:2300,peak:.16,attack:.045,decay:.15});
        v.hiss(t+.14,{f:1450,f1:310,peak:.12*o.vel,decay:.18});
    },
    axeBite(v,t,o) {
        v.wood(t,215*o.p,.31,.13);
        v.thud(t,78,.23,.23);
        v.partials(t+.012,620*o.p,BRASS,.043,.24);
    },
    hullBreak(v,t,o) {
        // Heavy shot through planking, then irregular splits and falling chips.
        v.thud(t,157*o.p,.45,.31);
        v.wood(t+.009,277*o.p,.25,.19);
        v.hiss(t,{type:"highpass",f:1350,peak:.28,decay:.064});
        for(const dt of [.026,.046,.095,.15,.237,.32]){
            const level=.24*Math.exp(-dt*5);
            v.hiss(t+dt,{f:rnd(2400,5500),f1:680,q:.65,peak:level,decay:.085});
            v.wood(t+dt,rnd(360,1050),level,.105);
        }
    },
    hullSink(v,t) {
        v.roll(t,.85,.24,205,1.6,7);
        v.wood(t+.14,126,.26,.38);
        v.hiss(t+.18,{f:850,f1:145,peak:.26,decay:.8,attack:.09});
    },
    netSwish(v,t) {
        v.hiss(t,{f:4600,f1:970,peak:.32,decay:.25,attack:.035});
        v.hiss(t+.06,{f:1450,f1:4100,peak:.18,decay:.16});
    },
    seatLatch(v,t) {
        v.brass(t,1060,.15,.13);
        v.wood(t+.05,310,.2,.11);
        v.thud(t+.16,118,.23,.17);
    },
    bagSlide(v,t) {
        v.roll(t,.32,.18,1650,.75,19);
        v.hiss(t,{f:3200,f1:820,peak:.13,decay:.33,attack:.04});
    },
    tireHit(v,t,o) {
        v.thud(t,143*o.p,.33,.21);
        v.osc(t,"triangle",540,172,.105,.12);
        v.hiss(t,{f:920,peak:.23,decay:.06});
    },
    spoolMotor(v,t,o) {
        v.osc(t,"triangle",69,182*o.p,.052,1.35,.16);
        v.roll(t,1.24,.12,490*o.p,1.6,24);
    },
    bingoRoll(v,t,o) {
        v.roll(t,.32,.105*o.vel,560*o.p,1.25,11+14*o.vel);
    },
    tankKnock(v,t,o) {
        v.thud(t,157*o.p,.21*o.vel,.16);
        v.partials(t,322*o.p,BRASS,.12*o.vel,.34);
    },
    blockFall(v,t,o) {
        for(let i=0;i<4;i++){
            v.osc(t+i*.064,"square",440-i*72,270-i*58,.045,.11);
            v.wood(t+i*.064,385-i*62,.085,.07);
        }
    },
    bingoPocket(v,t,o) {
        v.wood(t,480*o.p,.15,.045);
        v.wood(t+.056,318*o.p,.12,.06);
        v.thud(t+.1,165,.09,.095);
    },
    chinaSpin(v,t,o) {
        for(let i=0;i<3;i++)v.glass(t+i*.105,1560*o.p,.085/(i+1),.19);
        v.wood(t+.05,650,.045,.05);
    },
    jackpotRun(v,t) {
        [523,659,784,1047,1319,1568].forEach((hz,i)=>v.bell(t+i*.065,hz,.085,.36));
    },
    broadsideBoom(v,t,o) {
        v.hiss(t,{type:"highpass",f:950,peak:.37,decay:.075,attack:.001});
        v.thud(t+.008,148*o.p,.62,.64);
        v.hiss(t,{f:2400,f1:110,peak:.58,decay:.48});
        v.hiss(t+.065,{type:"lowpass",f:540,f1:75,peak:.52,decay:1.1});
        v.wood(t+.103,172,.18,.12);
        v.hiss(t+.22,{f:720,f1:120,peak:.21,decay:.72});
    },
    // ---- Shared by every booth -------------------------------------------------------
    stepUp(v, t) { v.bell(t, 880, .2, .9); v.bell(t + .2, 659, .2, 1.3); },
    cardClick(v, t) { v.osc(t, "square", 1400, 900, .08, .025); v.hiss(t, {type: "highpass", f: 3000, peak: .12, decay: .012}); },
    roundStart(v, t) { v.bell(t, 1568, .26, .9); v.bell(t + .17, 1568, .26, 1.1); },
    windup(v, t, o) { v.hiss(t, {f: 1300 * o.p, f1: 2200 * o.p, q: .8, peak: .14 + .08 * o.vel, decay: .2, attack: .09}); },
    throw(v, t, o) {
        v.hiss(t, {f: 500 * o.p, f1: 600 + 1800 * o.vel, q: .7, peak: .4 + .4 * o.vel, decay: .2 + .1 * (1 - o.vel), attack: .05});
        v.osc(t, "sine", 160, 70, .05 + .05 * o.vel, .1);
    },
    tick(v, t) { v.osc(t, "square", 1900, 1500, .07, .02); v.hiss(t, {type: "highpass", f: 4000, peak: .1, decay: .01}); },
    buzzer(v, t) {
        const dur = .75;
        for (const f of [118, 124, 236]) {
            const o = v.ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f;
            const lp = v.ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1100;
            const g = v.ctx.createGain();
            g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.12, t + .02);
            g.gain.setValueAtTime(.12, t + dur - .08); g.gain.linearRampToValueAtTime(.0001, t + dur);
            o.connect(lp); lp.connect(g); g.connect(v.out);
            o.onended = () => { try { o.disconnect(); lp.disconnect(); g.disconnect(); } catch { /* done */ } };
            o.start(t); o.stop(t + dur + .03);
        }
    },
    scorePop(v, t, o) { v.osc(t, "triangle", 880 * o.p, 1320 * o.p, .16, .09); v.osc(t + .05, "sine", 2640 * o.p, 2640 * o.p, .05, .12); },
    ticketPrint(v, t) {
        // A ratcheting printer: a run of clicks that slows, then a paper tear.
        let at = t;
        for (let i = 0; i < 18; i++) { v.hiss(at, {f: 3400, q: 2, peak: .09 * (1 - i / 30), decay: .02}); v.osc(at, "square", 700, 500, .02, .015); at += .034 + i * .0014; }
        v.hiss(at + .03, {type: "highpass", f: 2200, f1: 6000, peak: .1, decay: .13, attack: .02});
    },
    winSmall(v, t) {
        [523.25, 659.25, 783.99].forEach((f, i) => {
            v.osc(t + i * .09, "triangle", f, f, .13, .3);
            v.osc(t + i * .09, "square", f, f, .03, .2);
        });
        v.bell(t + .3, 1046.5, .12, .7);
    },
    winBig(v, t) {
        const notes = [[523.25, 0], [659.25, .11], [783.99, .22], [1046.5, .33]];
        for (const [f, d] of notes) { v.osc(t + d, "sawtooth", f, f, .05, .5); v.osc(t + d, "triangle", f, f, .12, .5); }
        for (const f of [523.25, 659.25, 783.99, 1046.5]) { v.osc(t + .5, "triangle", f, f, .09, 1.1, .02); v.bell(t + .5, f * 2, .05, 1.2); }
        for (let i = 0; i < 9; i++) v.osc(t + .55 + i * .06, "sine", rnd(2600, 4800), rnd(3200, 5200), .04, .14);
    },
    lose(v, t) {
        // A gentle "wah wah" trombone slide down, not a harsh buzz.
        [[311, 0, .28], [294, .3, .28], [277, .6, .3], [233, .92, .7]].forEach(([f, d, dur], i) => {
            const o = v.ctx.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(f, t + d);
            if (i === 3) o.frequency.exponentialRampToValueAtTime(f * .8, t + d + dur);
            const lp = v.ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.setValueAtTime(500, t + d); lp.frequency.linearRampToValueAtTime(1100, t + d + dur * .4); lp.frequency.linearRampToValueAtTime(420, t + d + dur);
            const g = v.env(t + d, .1, dur, .04);
            o.connect(lp); lp.connect(g);
            o.onended = () => { try { o.disconnect(); lp.disconnect(); g.disconnect(); } catch { /* done */ } };
            o.start(t + d); o.stop(t + d + dur + .06);
        });
    },
    plush(v, t) {
        v.osc(t, "sine", 95, 55, .3, .2);
        v.hiss(t, {type: "lowpass", f: 500, peak: .16, decay: .22});
        v.hiss(t + .02, {type: "highpass", f: 1800, peak: .035, decay: .2, attack: .03});
    },
    moo(v, t, o) {
        const dur = rnd(.8, 1.0), c = v.ctx;
        const saw = c.createOscillator(); saw.type = "sawtooth";
        saw.frequency.setValueAtTime(100 * o.p, t); saw.frequency.linearRampToValueAtTime(128 * o.p, t + dur * .3); saw.frequency.linearRampToValueAtTime(82 * o.p, t + dur);
        const vib = c.createOscillator(); vib.frequency.value = 5.5; const vd = c.createGain(); vd.gain.value = 4; vib.connect(vd); vd.connect(saw.frequency);
        const f1 = c.createBiquadFilter(); f1.type = "bandpass"; f1.Q.value = 3; f1.frequency.setValueAtTime(420, t); f1.frequency.linearRampToValueAtTime(330, t + dur);
        const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.4, t + .15); g.gain.setValueAtTime(.4, t + dur * .6); g.gain.linearRampToValueAtTime(.0001, t + dur);
        saw.connect(f1); f1.connect(g); g.connect(v.out);
        saw.onended = () => { try { saw.disconnect(); vib.disconnect(); vd.disconnect(); f1.disconnect(); g.disconnect(); } catch { /* done */ } };
        saw.start(t); vib.start(t); saw.stop(t + dur + .03); vib.stop(t + dur + .03);
    },

    // ---- Spilled Milk: baseball against heavy milk bottles ------------------------------
    ballBottle(v, t, o) {
        // A hard leather ball on thick glass: a dull clonk with only a short glassy ring.
        v.thud(t, 170 * o.p, .3 + .35 * o.vel, .1);
        v.partials(t, 900 * o.p, GLASS, .09 + .13 * o.vel, .12);
        v.hiss(t, {type: "highpass", f: 2800, peak: .12 + .12 * o.vel, decay: .02});
    },
    bottleBottle(v, t, o) { v.glass(t, 1100 * o.p, .1 + .2 * o.vel, .16 + .1 * o.vel); v.thud(t, 220, .08 + .1 * o.vel, .06); },
    bottleBoard(v, t, o) { v.wood(t, 200 * o.p, .16 + .22 * o.vel, .08); v.partials(t, 760 * o.p, GLASS, .05 + .08 * o.vel, .09); },
    bottleFloor(v, t, o) { v.thud(t, 110 * o.p, .26 + .4 * o.vel, .17); v.partials(t, 640 * o.p, GLASS, .05 + .08 * o.vel, .1); },
    ballWood(v, t, o) { v.wood(t, 170 * o.p, .1 + .3 * o.vel, .09); },
    ballBounce(v, t, o) { v.thud(t, 130 * o.p, .08 + .3 * o.vel, .09); v.hiss(t, {type: "lowpass", f: 700, peak: .06 + .1 * o.vel, decay: .05}); },
    bagLand(v,t,o) { v.thud(t,92*o.p,.23,.11); v.hiss(t,{type:"lowpass",f:520,peak:.083,decay:.09}); },
    ballFloor(v, t, o) {
        // Lands, bounces twice more, then rolls off.
        SOUNDS.ballBounce(v, t, o);
        SOUNDS.ballBounce(v, t + .22, {...o, vel: o.vel * .5});
        SOUNDS.ballBounce(v, t + .36, {...o, vel: o.vel * .25});
        v.roll(t + .42, .7, .12 + .1 * o.vel, 260, .8, 7);
    },
    roll(v, t, o) { v.roll(t, o.dur || .3, .12 + .18 * o.vel, 260 * o.p, .8, 6 + 8 * o.vel); },
    bottleRoll(v, t, o) { v.roll(t, o.dur || .3, .14 + .2 * o.vel, 480 * o.p, 1.4, 5 + 6 * o.vel); v.hiss(t, {f: 2200, q: 3, peak: .05 + .05 * o.vel, decay: .25}); },
    bottleRack(v, t) { for (let i = 0; i < 3; i++) { SOUNDS.bottleBoard(v, t + i * .13, {vel: .45, p: rnd(.92, 1.08)}); } },
    creak(v, t, o) {
        const dur = rnd(.25, .45), c = v.ctx;
        const s = c.createOscillator(); s.type = "sawtooth"; s.frequency.setValueAtTime(95 * o.p, t);
        for (let i = 1; i < 6; i++) s.frequency.linearRampToValueAtTime(95 * o.p * rnd(.85, 1.25), t + dur * i / 6);
        const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 650 * o.p; bp.Q.value = 7;
        const g = v.env(t, .35 + .15 * o.vel, dur, .05);
        s.connect(bp); bp.connect(g);
        s.onended = () => { try { s.disconnect(); bp.disconnect(); g.disconnect(); } catch { /* done */ } };
        s.start(t); s.stop(t + dur + .08);
    },

    // ---- Basket Case: a softball into a wicker bushel basket ------------------------------
    rimTock(v, t, o) { v.wood(t, 340 * o.p, .16 + .3 * o.vel, .07); v.hiss(t, {f: 1500, q: 2, peak: .08 + .08 * o.vel, decay: .05}); },
    wickerThud(v, t, o) {
        v.hiss(t, {f: 1000 * o.p, q: 1.1, peak: .12 + .22 * o.vel, decay: .09});
        v.thud(t, 210 * o.p, .1 + .22 * o.vel, .08);
        for (let i = 0; i < 3; i++) v.hiss(t + .01 + i * rnd(.012, .03), {f: rnd(1800, 3200), q: 2, peak: .035 * o.vel, decay: .02});
    },
    basketLand(v, t, o) { v.thud(t, 150 * o.p, .16 + .28 * o.vel, .12); v.hiss(t, {f: 1200, q: .9, peak: .07 + .08 * o.vel, decay: .12}); },
    plunk(v, t, o) { v.thud(t, 175 * o.p, .26, .13); v.hiss(t + .01, {f: 1000, q: 1.2, peak: .08, decay: .14}); },
    basketEmpty(v, t) { v.settleTaps(t, 4, .09, .13, (at, l) => { SOUNDS.wickerThud(v, at, {vel: l * 2, p: rnd(.9, 1.1)}); }); },

    // ---- Put A Ring On It and Bottle Wrangler: rope rings ---------------------------------
    ringWhirr(v, t, o) {
        v.hiss(t, {f: 900 * o.p, f1: 2600, q: 2.2, peak: .35 + .25 * o.vel, decay: .35, attack: .06});
        v.osc(t, "triangle", 300 * o.p, 520 * o.p, .02, .3, .08);
    },
    ringPeg(v, t, o) { v.wood(t, 520 * o.p, .1 + .24 * o.vel, .06); v.hiss(t, {f: 2400, q: .8, peak: .06 + .08 * o.vel, decay: .05}); },
    ringBrass(v, t, o) { v.brass(t, (1900 + rnd(-120, 120)) * o.p, .06 + .12 * o.vel, .24); },
    boardSlap(v, t, o) { v.wood(t, 230 * o.p, .16 + .22 * o.vel, .1); v.hiss(t, {type: "lowpass", f: 900, peak: .08, decay: .06}); },
    ringRattle(v, t, o) {
        // Rope spinning and rattling against what it just hit, slowing down.
        const dur = o.dur || .8;
        v.settleTaps(t, Math.max(3, Math.round(dur * 9)), .08, .1 + .18 * o.vel, (at, l) => {
            v.hiss(at, {f: rnd(1700, 2700), q: 1.5, peak: l * 2.2, decay: .03});
            if (o.glass) v.partials(at, rnd(1500, 2300), GLASS, l * .6, .06);
        });
    },
    ringCatch(v, t, o) {
        if (o.soda) {
            // Over the neck: rope sliding down glass with a squeak, a settle clink and its ring-out.
            v.glass(t, 1650 * o.p, .15, .5);
            v.hiss(t + .02, {f: 2400, f1: 1300, q: 3, peak: .05, decay: .3, attack: .05});
            v.glass(t + .38, 1250 * o.p, .1, .3);
        } else {
            // Over a peg: rope on wood, a slide, and a brass tink that rises with the peg's value.
            const rise = 1 + clamp(Math.log10(Math.max(1, o.points || 1)) * .18, 0, .4);
            v.wood(t, 300, .22, .1);
            v.hiss(t + .02, {f: 2200, f1: 1200, q: 2, peak: .06, decay: .28, attack: .04});
            v.brass(t + .15, 1500 * rise, .12, .6);
        }
    },
    goldBell(v, t, o) { v.bell(t, 1319 * o.p, .24, 1.6); v.bell(t + .1, 1760, .18, 1.8); for (let i = 0; i < 7; i++) v.osc(t + .18 + i * .05, "sine", rnd(3000, 5200), rnd(3200, 5400), .035, .15); },
    ringFloor(v, t, o) {
        const s = o.surface || "wood", L = .1 + .3 * o.vel;
        if (s === "tile") { v.hiss(t, {type: "highpass", f: 1800, peak: L, decay: .05}); v.osc(t, "sine", 900 * o.p, 600, L * .7, .05); }
        else if (s === "marble") { v.hiss(t, {type: "highpass", f: 2400, peak: L * 1.1, decay: .04}); v.osc(t, "sine", 1200 * o.p, 900, L * .6, .06); }
        else { v.wood(t, 240 * o.p, L, .08); v.hiss(t, {f: 2100, q: 1, peak: L * .4, decay: .06}); if (s === "deck") v.glass(t, rnd(1200, 1700), L * .25, .12); }
    },
    coinSpin(v, t, o) {
        // A ring losing its spin: taps that speed up into a flat clatter.
        const s = o.surface || "wood";
        const tap = (at, l) => SOUNDS.ringFloor(v, at, {vel: l * 2, p: rnd(.95, 1.1), surface: s});
        const end = v.settleTaps(t, 9, .13, .09 + .08 * o.vel, tap);
        v.osc(t, "triangle", 420, 1100, .015, end - t, .15);
    },
    plateBreak(v,t,o) {
        const pitch=o.p*(o.cup?1.48:1);
        v.thud(t,255,.23,.12);
        v.glass(t,810*pitch,.22,.24);
        v.hiss(t,{f:3800,f1:1200,q:.65,peak:.43,decay:.17});
        // Short fracture cluster followed by shards hitting the deck.
        for(const dt of [.012,.026,.051,.079,.121,.29,.36,.39,.48,.55,.63]){
            const hz=rnd(1150,3280)*pitch;
            v.glass(t+dt+rnd(0,.009),hz,.19*Math.exp(-dt*2.7),rnd(.105,.27));
        }
    },
    glassTink(v, t, o) { v.glass(t, rnd(1900, 2500) * o.p, .08 + .17 * o.vel, .14 + .1 * o.vel); v.hiss(t, {f: 2300, q: 1, peak: .04, decay: .03}); },
    glassTonk(v, t, o) { v.glass(t, rnd(1100, 1500) * o.p, .1 + .2 * o.vel, .2); v.thud(t, 260, .06 + .08 * o.vel, .05); },
    glassClink(v, t, o) { v.glass(t, rnd(1500, 2600), .03 + .09 * o.vel, .12); },
    glassScrape(v, t, o) { v.hiss(t, {f: 2300 * o.p, q: 4, peak: .25 + .15 * o.vel, decay: o.dur || .3, attack: .04}); },
    flip(v, t, o) {
        // A split-flap card dropping: two quick clacks, a longer double clatter on the big flip.
        const n = o.big ? 5 : 2;
        for (let i = 0; i < n; i++) { v.hiss(t + i * .028, {type: "highpass", f: 1800, peak: .12 - i * .01, decay: .022}); v.osc(t + i * .028, "square", 900 - i * 80, 500, .035, .02); }
        if (o.big) v.thud(t + .16, 150, .1, .08);
    },
    // ---- Mallard Lake: tin ducks on moving rails ------------------------------------------
    // row 0 is the big bottom duck (low, fat clang) up to row 3, the small top duck (high, bright ping).
    tinDuck(v, t, o) {
        const f = [620, 880, 1180, 1560][clamp(o.row ?? 1, 0, 3)] * o.p;
        v.partials(t, f, BRASS, .16 + .1 * o.vel, .3);
        v.hiss(t, {type: "highpass", f: 3000, peak: .22, decay: .02});
        v.osc(t + .02, "triangle", f * .5, f * .3, .08, .1);   // the duck flapping flat
    },
    // ---- Critter Crack Shot: a true bullseye --------------------------------------------------
    // A hard strike on the centre plate, then a high bell that rings clear over the clang.
    critterBull(v, t, o) {
        v.hiss(t, {type: "highpass", f: 5200, peak: .26, decay: .008});
        v.partials(t, 1760 * o.p, BRASS, .12 + .06 * o.vel, .14);
        v.bell(t + .012, 2637 * o.p, .19 + .05 * o.vel, .85);
        v.bell(t + .012, 3951 * o.p, .06, .45);
    },
    duckPop(v, t, o) { v.osc(t, "triangle", 200 * o.p, 460 * o.p, .1, .09); v.osc(t + .07, "sine", 380, 150, .09, .12); v.wood(t + .1, 320, .1, .05); },
    railClink(v, t, o) { v.partials(t, rnd(2400, 3400), BRASS, .02 + .03 * o.vel, .08); },
    bbMiss(v, t, o) { v.hiss(t, {type: "highpass", f: 2200, f1: 6000, peak: .08, decay: .09}); v.wood(t + .03, 420 * o.p, .1, .04); v.osc(t + .05, "sine", 3000, 2400, .02, .08); },
    emptyClick(v, t) { v.osc(t, "square", 1100, 600, .1, .02); v.hiss(t, {type: "highpass", f: 3000, peak: .12, decay: .015}); },
    reloadClicks(v, t) {
        // Magazine slides in, then the action cocks.
        v.hiss(t, {f: 1800, f1: 900, q: 1.5, peak: .1, decay: .12, attack: .02});
        v.osc(t + .14, "square", 900, 500, .1, .03); v.hiss(t + .14, {type: "highpass", f: 2500, peak: .14, decay: .02});
        v.hiss(t + .4, {f: 1200, f1: 2400, q: 1.5, peak: .09, decay: .14, attack: .03});
        v.osc(t + .56, "square", 700, 350, .13, .04); v.hiss(t + .56, {type: "highpass", f: 2000, peak: .16, decay: .025});
    },
    comboPing(v, t, o) { const f = 784 * Math.pow(2, clamp(o.streak ?? 1, 1, 4) * 2 / 12); v.bell(t, f, .13, .5); v.bell(t + .07, f * 1.5, .08, .4); },

    // ---- Paper Punch: BBs through paper -----------------------------------------------------
    paperPunch(v, t, o) {
        v.hiss(t, {type: "highpass", f: 2500, peak: .1 + .12 * o.vel, decay: .03});
        v.osc(t, "sine", 520 * o.p, 220, .07 + .07 * o.vel, .05);
        v.hiss(t + .015, {f: 4500, q: 1.2, peak: .05, decay: .05});
    },
    paperTear(v, t) {
        for (let i = 0; i < 6; i++) v.hiss(t + i * .02, {type: "highpass", f: rnd(2500, 4500), peak: .08, decay: .035});
        v.hiss(t, {f: 3200, f1: 1500, q: .8, peak: .08, decay: .15, attack: .02});
    },
    paperDing(v, t, o) { v.bell(t, 1319 * Math.pow(1.122, o.step ?? 0), .12, .45); },
    starFlourish(v, t) { [1046.5, 1318.5, 1568, 2093].forEach((f, i) => v.bell(t + i * .07, f, .12, .8)); for (let i = 0; i < 6; i++) v.osc(t + .25 + i * .05, "sine", rnd(3200, 5400), rnd(3400, 5600), .03, .15); },
    carrier(v, t) {
        // The target carrier trundling along its rail: a motor whine and rail clunks at each end.
        v.osc(t, "sawtooth", 90, 170, .035, 2.4, .25);
        v.hiss(t, {f: 500, q: .8, peak: .05, decay: 2.4, attack: .3});
        v.wood(t, 150, .14, .1); v.wood(t + 2.6, 150, .16, .1);
    },

    // ---- Splash & Dash: water-gun lobster race ----------------------------------------------
    lobsterClatter(v, t, o) { v.hiss(t, {f: rnd(2600, 3600), q: 3, peak: .03 + .03 * o.vel, decay: .03}); v.wood(t, rnd(500, 700), .03 + .03 * o.vel, .03); },
    splashHit(v, t, o) { v.hiss(t, {f: 1800 * o.p, f1: 900, q: .7, peak: .12, decay: .18, attack: .01}); v.hiss(t + .03, {type: "highpass", f: 4500, peak: .06, decay: .1}); },
    raceBell(v, t, o) { v.bell(t, o.go ? 1568 : 1046.5, .2, o.go ? 1.2 : .4); },
    finishBell(v, t) { for (let i = 0; i < 5; i++) v.bell(t + i * .12, 1760, .17, .5); },

    // ---- Sky Pop: darts at balloons ---------------------------------------------------------
    dartFlutter(v, t, o) { v.hiss(t, {f: 2500 * o.p, f1: 5200, q: 3, peak: .2 + .2 * o.vel, decay: .22, attack: .05}); },
    dartThunk(v, t, o) { v.wood(t, 260 * o.p, .16 + .12 * o.vel, .05); v.osc(t + .01, "sine", 3600, 3000, .03, .1); },
    rubberStretch(v, t) { v.osc(t, "triangle", 220, 440, .12, .16, .03); v.hiss(t, {f: 1500, f1: 3000, q: 2, peak: .12, decay: .16}); },
    squeakPop(v, t, o) { v.osc(t, "sine", 2600 * o.p, 1700, .1, .05); v.hiss(t, {type: "highpass", f: 3000, peak: .16, decay: .03}); },
    bonusPing(v, t) { v.bell(t, 1568, .15, .7); v.bell(t + .09, 2093, .13, .8); for (let i = 0; i < 5; i++) v.osc(t + .15 + i * .05, "sine", rnd(3200, 5200), rnd(3400, 5400), .03, .13); },

    // ---- Footsteps: one step; the surface sets the sound -----------------------------------
    // Something's Fishy: a hollow celluloid ping-pong ball on glass, wood and floor, and the plop into a bowl.
    // The "pock" is a short hollow body tone (the shell) over a dry click; the surface changes the body.
    lobToss(v, t, o) { v.hiss(t, {f: 900 * o.p, f1: 1500 + 1200 * o.vel, q: .9, peak: .12 + .14 * o.vel, decay: .16, attack: .04}); },
    pingRim(v, t, o) {
        v.glass(t, rnd(2300, 2900) * o.p, .06 + .14 * o.vel, .16 + .12 * o.vel);
        v.osc(t, "sine", 3300 * o.p, 2900 * o.p, .05 + .08 * o.vel, .02);
    },
    pingGlass(v, t, o) {
        v.glass(t, rnd(1500, 2000) * o.p * (o.inside ? .85 : 1), .04 + .1 * o.vel, .12 + .08 * o.vel);
        v.osc(t, "sine", 2700 * o.p, 2300 * o.p, .04 + .06 * o.vel, .018);
    },
    pingWood(v, t, o) {
        v.osc(t, "sine", 1850 * o.p, 1500 * o.p, .1 + .18 * o.vel, .03);
        v.wood(t, 420 * o.p, .05 + .1 * o.vel, .035);
        v.hiss(t, {type: "highpass", f: 3800, peak: .05 + .07 * o.vel, decay: .01});
    },
    pingFloor(v, t, o) {
        v.osc(t, "sine", 1550 * o.p, 1250 * o.p, .08 + .16 * o.vel, .035);
        v.thud(t, 180 * o.p, .04 + .08 * o.vel, .05);
        v.hiss(t, {type: "highpass", f: 3200, peak: .04 + .06 * o.vel, decay: .012});
    },
    pingClick(v, t, o) { v.osc(t, "sine", 3600 * o.p, 3100 * o.p, .05 + .08 * o.vel, .015); v.hiss(t, {type: "highpass", f: 5000, peak: .04 + .05 * o.vel, decay: .008}); },
    bowlPlop(v, t, o) {
        // A small closed splash: the drop's bubble rings upward, then a few drips back into the bowl.
        v.osc(t, "sine", 380 * o.p, 1100 * o.p, .16, .06, .004);
        v.hiss(t, {f: 2400 * o.p, f1: 1200, q: .8, peak: .09, decay: .09, attack: .006});
        for (let i = 0; i < 3; i++) v.osc(t + .07 + i * rnd(.04, .07), "sine", rnd(900, 1400) * o.p, rnd(1600, 2200) * o.p, .03, .03);
        if (o.scored) v.bell(t + .06, 1568 * o.p, .07, .45);
    },
    // ---- Beat-A-Beaver: rubber mallet, log stumps and cartoon beavers --------------------
    beaverPop(v, t, o) {
        // Up out of the stump: a springy rising chirp over a soft wooden knock as the lift tops out.
        v.osc(t, "sine", 260 * o.p, 720 * o.p, .1 + .06 * o.vel, .09, .01);
        v.osc(t + .01, "triangle", 520 * o.p, 1300 * o.p, .03, .07, .01);
        v.wood(t + .08, 240 * o.p, .07 + .05 * o.vel, .06);
    },
    malletBonk(v, t, o) {
        // A full-swing wallop: a sharp crack of mallet on head, a hollow cartoon bonk, a deep body slam
        // through the stump and table, the stump rattling in its hole, then a dizzy little squeak.
        v.hiss(t, {type: "highpass", f: 1800, peak: .22 + .12 * o.vel, decay: .012});
        v.wood(t, 260 * o.p, .24 + .16 * o.vel, .07);
        v.osc(t, "sine", 340 * o.p, 120 * o.p, .4 + .2 * o.vel, .2, .002);
        v.osc(t, "triangle", 680 * o.p, 240 * o.p, .12 + .06 * o.vel, .11, .002);
        v.thud(t, 95 * o.p, .34 + .2 * o.vel, .16);
        v.thud(t + .004, 55, .42 + .18 * o.vel, .24);
        v.hiss(t, {type: "lowpass", f: 1100, peak: .2 + .1 * o.vel, decay: .05});
        for (let i = 0; i < 3; i++) v.wood(t + .05 + i * rnd(.03, .045), rnd(180, 240) * o.p, (.07 - i * .02) * (.6 + .4 * o.vel), .05);
        v.osc(t + .11, "sine", 1650 * o.p, 1000 * o.p, .05, .12, .015);
    },
    malletMiss(v, t, o) {
        // The mallet lands on the painted deck: a flat thunk of planking with a short rattle.
        v.wood(t, 150 * o.p, .2 + .18 * o.vel, .1);
        v.thud(t, 80 * o.p, .16 + .12 * o.vel, .12);
        v.hiss(t + .015, {f: 2600, q: 1.5, peak: .04 + .03 * o.vel, decay: .05});
    },
    beaverDuck(v, t, o) {
        // A short slide-whistle drop as a beaver ducks back into its stump unbonked.
        v.osc(t, "sine", 980 * o.p, 420 * o.p, .05 + .03 * o.vel, .16, .015);
        v.hiss(t, {type: "lowpass", f: 600, peak: .025, decay: .1, attack: .02});
    },
    malletSwing(v, t, o) {
        v.hiss(t, {f: 700 * o.p, f1: 1800 * o.p, q: .7, peak: .12 + .1 * o.vel, decay: .09, attack: .03});
    },
    // ---- Frog Bog: mallet on the strike pad, the lever flinging a rubber frog, lily pads and bog water ----
    frogLaunch(v, t, o) {
        // Rubber mallet on the red strike pad, the lever slamming its spring, a springy boing as the frog goes up.
        v.thud(t, 110 * o.p, .3 + .15 * o.vel, .12);
        v.wood(t, 230 * o.p, .16 + .1 * o.vel, .06);
        v.osc(t + .01, "triangle", 190 * o.p, 620 * o.p, .1 + .06 * o.vel, .22, .004);
        v.osc(t + .015, "sine", 380 * o.p, 1240 * o.p, .05, .18, .004);
        v.hiss(t + .02, {f: 900 * o.p, f1: 2400 * o.p, q: .8, peak: .05 + .04 * o.vel, decay: .14, attack: .02});
    },
    frogPad(v, t, o) {
        // A rubber frog smacking down on a wet lily pad: a soft slap, a damp pat and a tiny water flick.
        v.hiss(t, {type: "lowpass", f: 1400 * o.p, peak: .16 + .08 * o.vel, decay: .05});
        v.thud(t, 140 * o.p, .12 + .06 * o.vel, .07);
        v.hiss(t + .025, {f: 3200 * o.p, q: 1.2, peak: .04, decay: .06});
    },
    frogCroak(v, t, o) {
        // Dead centre: a cartoon ribbit, two throaty pulses.
        for (let i = 0; i < 2; i++) {
            const s = t + i * .13;
            v.osc(s, "square", 150 * o.p, 120 * o.p, .05 + .02 * o.vel, .08, .01);
            v.osc(s, "sawtooth", 300 * o.p, 230 * o.p, .025, .07, .01);
            v.hiss(s, {f: 600 * o.p, q: 3, peak: .05, decay: .07, attack: .01});
        }
    },
    frogSplash(v, t, o) {
        // Into the bog: a plunk, a spray of droplets and a gulp of water closing over it.
        v.osc(t, "sine", 620 * o.p, 180 * o.p, .14 + .06 * o.vel, .1, .004);
        v.hiss(t, {f: 1600 * o.p, f1: 700, q: .7, peak: .14 + .08 * o.vel, decay: .22, attack: .01});
        v.hiss(t + .04, {type: "highpass", f: 4200, peak: .05, decay: .16});
        v.osc(t + .12, "sine", 260 * o.p, 520 * o.p, .04, .08, .01);
    },
    padTip(v, t, o) {
        // Too much frog on one pad: the leaf creaks over and both frogs slither off into the water.
        v.osc(t, "sawtooth", 140 * o.p, 95 * o.p, .03, .3, .05);
        v.hiss(t, {type: "lowpass", f: 500, peak: .05, decay: .3, attack: .06});
        v.osc(t + .05, "sine", 900 * o.p, 300 * o.p, .05 + .02 * o.vel, .32, .02);
    },
    // ---- Ticket Arcade machines (arcade-*.js) ----
    // Tickets sliding into the slot: a short motor whirr with paper chatter.
    ticketFeed(v, t, o) {
        v.osc(t, "sawtooth", 95 * o.p, 120 * o.p, .04, .32, .02);
        v.hiss(t, {f: 2600 * o.p, q: 1.4, peak: .06, decay: .3, attack: .03});
        for (let i = 0; i < 6; i++) v.hiss(t + .03 + i * .045, {f: 3800, q: 3, peak: .05, decay: .02});
        v.osc(t + .34, "square", 1800, 1600, .04, .03);
    },
    // A chunky arcade push button: plastic click and a switch snap.
    buttonPress(v, t, o) { v.osc(t, "square", 620 * o.p, 380 * o.p, .09, .03); v.wood(t, 900 * o.p, .08, .03); v.hiss(t, {type: "highpass", f: 3500, peak: .08, decay: .012}); },
    // A carriage or claw gantry stepping along its rail: a low geared hum.
    railHum(v, t, o) { v.osc(t, "sawtooth", 70 * o.p, 75 * o.p, .03 + .03 * o.vel, o.dur || .12, .01); v.hiss(t, {type: "lowpass", f: 600, peak: .03 + .03 * o.vel, decay: o.dur || .12}); },
    // The puck lets go of the carriage: a latch clack and a breath.
    puckRelease(v, t, o) { v.wood(t, 520 * o.p, .18, .05); v.osc(t, "square", 1400, 700, .05, .03); v.hiss(t + .02, {f: 900, f1: 400, q: .8, peak: .06, decay: .2}); },
    // Puck on peg: a bright plastic tock with a tiny metallic ring, pitched by row.
    pegClack(v, t, o) {
        v.wood(t, (700 + 60 * (o.row ?? 0)) * o.p, .09 + .12 * o.vel, .035);
        v.partials(t, (2200 + 90 * (o.row ?? 0)) * o.p, BRASS, .02 + .03 * o.vel, .07);
    },
    // Landing in a bin: a felt-damped thump and a rattle on the divider.
    puckLand(v, t, o) { v.thud(t, 120 * o.p, .22 + .1 * o.vel, .14); v.wood(t + .02, 380 * o.p, .1, .05); v.wood(t + .1, 420 * o.p, .05, .04); },
    // Air carrying a puck up the glass return tube.
    tubeWhoosh(v, t, o) { v.hiss(t, {f: 600 * o.p, f1: 2400 * o.p, q: 1.1, peak: .1, decay: o.dur || .7, attack: .2}); v.osc(t, "sine", 180, 420, .03, o.dur || .7, .2); },
    // Lights chasing around a marquee: a fast clicking relay ladder.
    relayChase(v, t, o) { for (let i = 0; i < (o.n || 8); i++) v.osc(t + i * .045, "square", 2200 + i * 80, 1800, .025, .012); },
    // The flapper on a big wheel striking a peg; pitched lower for the huge wheel.
    flapperTick(v, t, o) { v.wood(t, 1100 * o.p, .1 + .12 * o.vel, .03); v.osc(t, "triangle", 2400 * o.p, 1900 * o.p, .04 + .04 * o.vel, .025); },
    // The wheel's last slow tick and the flapper settling.
    wheelStop(v, t, o) { v.wood(t, 900 * o.p, .2, .05); v.wood(t + .11, 820 * o.p, .1, .05); v.wood(t + .2, 760 * o.p, .05, .04); },
    // A spring-loaded handle pulled down and let go.
    leverPull(v, t, o) { v.osc(t, "sawtooth", 180 * o.p, 90 * o.p, .05, .22, .03); v.hiss(t, {f: 1200, f1: 500, q: 2, peak: .05, decay: .2}); v.wood(t + .24, 300 * o.p, .16, .06); v.osc(t + .25, "sine", 2400, 2200, .04, .25); },
    // A reel locking into place.
    reelStop(v, t, o) { v.thud(t, 160 * o.p, .18, .08); v.wood(t, 650 * o.p, .14, .04); v.osc(t + .02, "square", 900, 600, .03, .02); },
    // A claw opening and closing: solenoid buzz, then the clack of the tines.
    clawGrab(v, t, o) { v.osc(t, "sawtooth", 120 * o.p, 120 * o.p, .05, .35, .01); v.hiss(t, {type: "lowpass", f: 900, peak: .04, decay: .35}); v.wood(t + .34, 1300 * o.p, .1, .03); v.wood(t + .37, 1200 * o.p, .07, .03); },
    clawWinch(v, t, o) { v.osc(t, "sawtooth", 95 * o.p, (o.up ? 140 : 70) * o.p, .035, o.dur || .8, .05); v.hiss(t, {f: 400, q: 3, peak: .03, decay: o.dur || .8, attack: .05}); },
    // A plush toy dropping down the prize chute.
    chuteDrop(v, t, o) { v.thud(t, 110 * o.p, .2, .12); v.hiss(t, {type: "lowpass", f: 1200, peak: .08, decay: .1}); v.thud(t + .14, 90, .1, .1); },
    // A tin horse step on its track: a cam click, pitched per lane.
    horseClick(v, t, o) { v.osc(t, "square", (1400 + 160 * (o.lane ?? 0)) * o.p, 1000, .03 + .02 * o.vel, .02); v.wood(t, (500 + 50 * (o.lane ?? 0)) * o.p, .05, .025); },
    // The race bugle call: a short brassy run up.
    bugle(v, t) {
        [[392, 0, .12], [523.25, .14, .12], [659.25, .28, .12], [783.99, .42, .12], [659.25, .58, .1], [783.99, .7, .45]].forEach(([f, d, dur]) => {
            v.osc(t + d, "sawtooth", f, f, .05, dur, .01); v.osc(t + d, "triangle", f, f, .08, dur, .01);
        });
    },
    // A strength-test puck rising up the tower, the bell clang and a fall.
    strikerRise(v, t, o) { v.osc(t, "sine", 200 * o.p, 200 + 900 * o.vel, .06, .45 * (o.vel + .2), .02); v.hiss(t, {f: 1400, f1: 3000, q: 2, peak: .04, decay: .4 * (o.vel + .2)}); },
    strikerBell(v, t) { v.bell(t, 988, .3, 2.4); v.bell(t, 1480, .18, 2); v.bell(t, 2349, .1, 1.4); v.thud(t, 140, .14, .1); },
    malletThump(v, t, o) { v.thud(t, 80 * o.p, .32 + .12 * o.vel, .2); v.wood(t, 220 * o.p, .14, .08); },
    // A paper seal punched through on a punch board.
    sealPunch(v, t, o) { v.thud(t, 150 * o.p, .14, .06); v.hiss(t, {type: "highpass", f: 1800, f1: 4200, peak: .16, decay: .06}); v.osc(t + .05, "sine", 900, 1300, .03, .05); },
    // A block sliding to a stop on the stacker.
    blockSlam(v, t, o) { v.thud(t, (140 + 12 * (o.row ?? 0)) * o.p, .18, .08); v.osc(t, "square", (520 + 50 * (o.row ?? 0)) * o.p, (440 + 50 * (o.row ?? 0)) * o.p, .06, .09); },
    // The fortune teller's crystal ball: a wavering glass shimmer.
    crystalShimmer(v, t, o) { for (let i = 0; i < 8; i++) v.glass(t + i * .09, rnd(1700, 3200) * o.p, .04, .4); v.osc(t, "sine", 330, 335, .04, 1.4, .3); },
    // A card dropping out of the fortune slot.
    cardSlide(v, t, o) { v.hiss(t, {f: 2400 * o.p, f1: 1200, q: 1.2, peak: .08, decay: .25, attack: .04}); v.wood(t + .26, 700, .05, .03); },
    footstep(v, t, o) {
        const s = o.surface || "dirt", L = .5 + .5 * o.vel;
        if (s === "wood" || s === "stairs") { v.wood(t, (s === "stairs" ? 150 : 200) * o.p, .11 * L, .09); v.hiss(t, {f: 1100, q: 1, peak: .04 * L, decay: .06}); if (s === "stairs") v.thud(t, 85, .07 * L, .12); }
        else { v.hiss(t, {type: "lowpass", f: 900 * o.p, peak: .1 * L, decay: .09}); v.hiss(t + .02, {f: rnd(1800, 3000), q: 1, peak: .035 * L, decay: .08}); v.thud(t, 70, .035 * L, .08); }
    }
};

export function boothSfx(env) {
    let noiseFor = null, noiseBuf = null;
    const lastPlay = new Map();
    const getBuf = c => {
        if (noiseFor === c) return noiseBuf;
        // Two seconds of white noise: long enough that looped rolls do not buzz at the loop rate.
        noiseBuf = c.createBuffer(1, Math.ceil(c.sampleRate * 2), c.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        noiseFor = c;
        return noiseBuf;
    };
    function play(name, opts = {}) {
        const e = env(), fn = SOUNDS[name];
        if (!e || !fn) return false;
        const c = e.context;
        // The same sound never stacks tighter than 25 ms: a pile of rattling bottles must not turn into noise.
        const now = c.currentTime;
        if (!opts.force && now - (lastPlay.get(name) ?? -1) < .025) return false;
        lastPlay.set(name, now);
        const v = voice(c, e.master, getBuf(c));
        const o = {...opts, vel: clamp(opts.vel ?? .7, .05, 1.3), p: (opts.pitch ?? 1) * rnd(.95, 1.05)};
        fn(v, now + (opts.delay || 0) + .005, o);
        return true;
    }
    return {play, names: Object.keys(SOUNDS)};
}
