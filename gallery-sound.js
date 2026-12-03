// Original synthesized effects and band-organ music. A user gesture opens the browser audio device.
//
// The music is an original carousel waltz in C major, played live by a small Web Audio
// band organ: a vibrato calliope melody, oom-pah-pah bass and chords, glockenspiel
// accents and soft organ percussion, heard through a little hall reverb as if it were
// drifting over from the carousel. Nothing is sampled or licensed.

const BEAT = 60 / 152;                    // waltz tempo, seconds per beat
// Melody: [midi note, beats] per bar; three beats a bar. Chords name each bar's harmony.
const TUNE = [
    // A section
    [[76,2],[79,1]], [[84,2],[83,1]], [[81,1],[79,1],[77,1]], [[76,3]],
    [[74,2],[77,1]], [[83,2],[81,1]], [[79,1],[77,1],[74,1]], [[76,3]],
    [[76,2],[79,1]], [[84,2],[88,1]], [[86,1],[84,1],[81,1]], [[79,3]],
    [[77,1],[81,1],[86,1]], [[84,2],[83,1]], [[86,1],[83,1],[79,1]], [[84,3]],
    // B section
    [[81,1],[81,1],[84,1]], [[89,2],[84,1]], [[83,1],[81,1],[79,1]], [[76,3]],
    [[79,1],[79,1],[83,1]], [[86,2],[83,1]], [[81,1],[79,1],[77,1]], [[76,2],[79,1]],
    [[81,1],[84,1],[89,1]], [[88,2],[86,1]], [[84,1],[83,1],[81,1]], [[79,3]],
    [[76,1],[79,1],[84,1]], [[83,1],[86,1],[89,1]], [[88,1],[86,1],[83,1]], [[84,3]],
];
const HARMONY = ["C","C","F","C","G","G7","G7","C", "C","C","F","C","Dm","G7","G7","C",
                 "F","F","C","C","G","G7","G7","C", "F","C","Am","G", "C","G7","G7","C"];
const CHORDS = {
    C:  {bass:[36,43], tones:[60,64,67]},
    F:  {bass:[41,36], tones:[60,65,69]},
    G:  {bass:[43,38], tones:[59,62,67]},
    G7: {bass:[43,38], tones:[59,62,65]},
    Am: {bass:[45,40], tones:[60,64,69]},
    Dm: {bass:[38,45], tones:[62,65,69]},
};
const hz = midi => 440 * Math.pow(2, (midi - 69) / 12);

export function gallerySound() {
    let context, master, noise, musicBus, musicLevel, timer = null, nextBar = 0, barIndex = 0;
    let musicOn = true;
    try { musicOn = localStorage.getItem("carnival-crackshot.music") !== "off"; } catch { /* storage may be blocked */ }
    function unlock() {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!context) {
            context = new Audio();
            master = context.createGain();
            master.gain.value = .34;
            master.connect(context.destination);
            noise = context.createBuffer(1, Math.ceil(context.sampleRate*.09), context.sampleRate);
            const samples = noise.getChannelData(0);
            for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
            buildMusicBus();
        }
        if (context.state === "suspended") context.resume().catch(()=>{});
        if (musicOn) startMusic();
    }
    function envelope(source, time, level, decay) {
        const gain = context.createGain();
        gain.gain.setValueAtTime(.0001,time);
        gain.gain.exponentialRampToValueAtTime(level,time+.003);
        gain.gain.exponentialRampToValueAtTime(.0001,time+decay);
        source.connect(gain);
        gain.connect(master);
        return gain;
    }
    function tone(time, hz, endHz, level, decay) {
        const osc = context.createOscillator();
        osc.frequency.setValueAtTime(hz,time);
        osc.frequency.exponentialRampToValueAtTime(endHz,time+decay);
        const gain = envelope(osc,time,level,decay);
        osc.onended = ()=>{osc.disconnect(); gain.disconnect();};
        osc.start(time); osc.stop(time+decay);
    }
    // size: 0 large, 1 medium, 2 small. Small keeps the original snap; big ones bang.
    function dartImpact(pop, size=2){
        if(!context || context.state!=="running")return;
        const now=context.currentTime;
        if(!pop){tone(now,160,78,.16,.05);return;}
        const loud=[2.6,1.6,1][size]??1, length=[1.9,1.35,1][size]??1;
        const burst=context.createBufferSource();burst.buffer=noise;
        burst.playbackRate.value=(.88+Math.random()*.28)/length;
        const filter=context.createBiquadFilter();filter.type="highpass";filter.frequency.value=940/length;
        burst.connect(filter);
        const gain=envelope(filter,now,.64*loud,.034*length);
        burst.onended=()=>{burst.disconnect();filter.disconnect();gain.disconnect();};burst.start(now);
        tone(now,(340+Math.random()*70)/length,65/length,.44*loud,.052*length);
        // A big balloon adds a low body thump under the crack.
        if(size===0)tone(now,120,42,.9,.16);
    }
    // A dart springing off taut latex: a short rubbery boing.
    function bounce(){
        if(!context || context.state!=="running")return;
        const now=context.currentTime, osc=context.createOscillator(), wobble=context.createOscillator(), depth=context.createGain();
        osc.type="triangle";osc.frequency.setValueAtTime(260,now);osc.frequency.exponentialRampToValueAtTime(520,now+.05);
        osc.frequency.exponentialRampToValueAtTime(170,now+.3);
        wobble.frequency.value=28;depth.gain.value=38;wobble.connect(depth);depth.connect(osc.frequency);
        const gain=envelope(osc,now,.42,.32);
        osc.onended=()=>{osc.disconnect();wobble.disconnect();depth.disconnect();gain.disconnect();};
        osc.start(now);wobble.start(now);osc.stop(now+.32);wobble.stop(now+.32);
        tone(now,180,90,.18,.04);
    }
    // Bonus points or tickets found: a bright rising arpeggio with a sparkle on top.
    function celebrate(){
        if(!context || context.state!=="running")return;
        const now=context.currentTime+.06;
        [523.25,659.25,783.99,1046.5].forEach((hz,i)=>{
            const t=now+i*.085, osc=context.createOscillator();osc.type="square";osc.frequency.value=hz;
            const filter=context.createBiquadFilter();filter.type="lowpass";filter.frequency.value=2600;osc.connect(filter);
            const gain=envelope(filter,t,.16,i===3?.6:.22);
            osc.onended=()=>{osc.disconnect();filter.disconnect();gain.disconnect();};osc.start(t);osc.stop(t+(i===3?.6:.22));
            tone(t,hz*2,hz*2,.07,.18);
        });
        for(let i=0;i<6;i++){const t=now+.34+i*.05;tone(t,2600+Math.random()*1800,3200+Math.random()*1500,.05,.12);}
    }
    function fire(hit) {
        if (!context || context.state !== "running") return;
        const now=context.currentTime;
        const puff=context.createBufferSource();
        puff.buffer=noise;
        const filter=context.createBiquadFilter();
        filter.type="bandpass"; filter.frequency.value=1450; filter.Q.value=.8;
        puff.connect(filter);
        const gain=envelope(filter,now,.49,.079);
        puff.onended=()=>{puff.disconnect();filter.disconnect();gain.disconnect();};
        puff.start(now);
        tone(now,205,74,.64,.106);
        if (hit) {
            const strike=now+.052;
            tone(strike,1440,1428,.39,.55);
            tone(strike,3125,3090,.15,.24);
            tone(strike,4210,4150,.065,.12);
        }
    }

    // ---- Band organ -------------------------------------------------------------------
    function buildMusicBus() {
        musicLevel = context.createGain();
        musicLevel.gain.value = 0;
        // Heard from across the midway: a gentle top cut and a short hall.
        const tone = context.createBiquadFilter();
        tone.type = "lowpass"; tone.frequency.value = 3600; tone.Q.value = .4;
        const verb = context.createConvolver();
        const length = Math.ceil(context.sampleRate * 1.6);
        const impulse = context.createBuffer(2, length, context.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
            const data = impulse.getChannelData(ch);
            for (let i = 0; i < length; i++) data[i] = (Math.random()*2 - 1) * Math.pow(1 - i/length, 3.2);
        }
        verb.buffer = impulse;
        const wet = context.createGain(); wet.gain.value = .28;
        musicBus = context.createGain(); musicBus.gain.value = 1;
        musicBus.connect(tone);
        tone.connect(musicLevel);
        tone.connect(verb); verb.connect(wet); wet.connect(musicLevel);
        musicLevel.connect(master);
    }
    function voice(type, freq, start, length, level, opts = {}) {
        const osc = context.createOscillator();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);
        osc.detune.value = opts.detune || 0;
        const gain = context.createGain();
        const attack = opts.attack ?? .012, release = opts.release ?? .06;
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.exponentialRampToValueAtTime(level, start + attack);
        if (opts.decay) gain.gain.exponentialRampToValueAtTime(.0001, start + opts.decay);
        else {
            gain.gain.setValueAtTime(level, start + Math.max(attack, length - release));
            gain.gain.exponentialRampToValueAtTime(.0001, start + length);
        }
        let lfo, lfoGain;
        if (opts.vibrato) {
            lfo = context.createOscillator(); lfo.frequency.value = 6.2;
            lfoGain = context.createGain(); lfoGain.gain.value = freq * opts.vibrato;
            lfo.connect(lfoGain); lfoGain.connect(osc.frequency);
            lfo.start(start); lfo.stop(start + length + .05);
        }
        let out = osc;
        if (opts.lowpass) {
            const f = context.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = opts.lowpass;
            osc.connect(f); out = f;
        }
        out.connect(gain); gain.connect(musicBus);
        const end = start + (opts.decay || length) + .05;
        osc.start(start); osc.stop(end);
        osc.onended = () => { osc.disconnect(); gain.disconnect(); if (out !== osc) out.disconnect(); lfo?.disconnect(); lfoGain?.disconnect(); };
    }
    function thump(start, level, freq = 90) {
        const osc = context.createOscillator();
        osc.frequency.setValueAtTime(freq, start);
        osc.frequency.exponentialRampToValueAtTime(40, start + .12);
        const g = context.createGain();
        g.gain.setValueAtTime(level, start);
        g.gain.exponentialRampToValueAtTime(.0001, start + .16);
        osc.connect(g); g.connect(musicBus);
        osc.start(start); osc.stop(start + .18);
        osc.onended = () => { osc.disconnect(); g.disconnect(); };
    }
    function tap(start, level, freq = 5200, length = .05) {
        const src = context.createBufferSource(); src.buffer = noise;
        const f = context.createBiquadFilter(); f.type = "highpass"; f.frequency.value = freq;
        const g = context.createGain();
        g.gain.setValueAtTime(level, start);
        g.gain.exponentialRampToValueAtTime(.0001, start + length);
        src.connect(f); f.connect(g); g.connect(musicBus);
        src.start(start); src.stop(start + length + .01);
        src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
    }
    function scheduleBar(t, index) {
        const melody = TUNE[index % TUNE.length];
        const chord = CHORDS[HARMONY[index % HARMONY.length]];
        // Calliope melody: a reedy square doubled by a soft triangle an octave down.
        let beat = 0;
        for (const [note, beats] of melody) {
            const start = t + beat*BEAT, length = beats*BEAT*.92;
            voice("square", hz(note), start, length, .045, {vibrato: .006, lowpass: 2600, detune: 4});
            voice("triangle", hz(note - 12), start, length, .05, {vibrato: .005, detune: -5});
            if (index % 2 === 0 && beat === 0) voice("sine", hz(note + 12), start, .5, .05, {attack: .003, decay: .7});
            beat += beats;
        }
        // Oom: bass on beat one (alternating root and fifth each bar), pah-pah chords on two and three.
        const bass = chord.bass[index % 2];
        voice("triangle", hz(bass), t, BEAT*.85, .16, {release: .08});
        voice("sine", hz(bass - 12), t, BEAT*.7, .1, {release: .08});
        for (const b of [1, 2]) for (const n of chord.tones)
            voice("square", hz(n), t + b*BEAT, BEAT*.42, .016, {lowpass: 1500, attack: .006, release: .05});
        thump(t, .22);
        tap(t + BEAT, .03); tap(t + 2*BEAT, .03);
        if (index % 8 === 7) tap(t + 2*BEAT, .05, 3000, .6);   // cymbal at the end of each phrase
    }
    function pump() {
        if (!context || !musicOn) return;
        while (nextBar < context.currentTime + .35) {
            scheduleBar(nextBar, barIndex++);
            nextBar += 3*BEAT;
        }
    }
    let duck = 1;
    function applyLevel(seconds = .6) {
        if (!musicLevel) return;
        const target = musicOn ? .5 * duck : 0;
        musicLevel.gain.cancelScheduledValues(context.currentTime);
        musicLevel.gain.setTargetAtTime(Math.max(target, .0001), context.currentTime, seconds/3);
    }
    function startMusic() {
        if (!context || timer) return;
        nextBar = context.currentTime + .1;
        timer = setInterval(pump, 60);
        pump();
        applyLevel(1.5);
    }
    function stopMusic() {
        clearInterval(timer); timer = null;
        applyLevel(.3);
    }
    // Splash & Dash: a continuous water stream while spraying, and a steady soft whistle
    // only while the stream is going through the target's centre hole. The whistle's
    // pitch climbs a fifth as the player's lobster moves up the track.
    let waterNodes = null;
    function buildWater() {
        const t = context.currentTime;
        const length = context.sampleRate*2;
        const hiss = context.createBuffer(1, length, context.sampleRate);
        const data = hiss.getChannelData(0);
        let brown = 0;
        for (let i=0; i<length; i++) {
            const white = Math.random()*2-1;
            brown = (brown + .02*white)/1.02;
            data[i] = white*.55 + brown*3.2;
        }
        const source = context.createBufferSource(); source.buffer = hiss; source.loop = true;
        const band = context.createBiquadFilter(); band.type = "bandpass"; band.frequency.value = 1500; band.Q.value = .6;
        const low = context.createBiquadFilter(); low.type = "lowpass"; low.frequency.value = 5200;
        const stream = context.createGain(); stream.gain.value = 0;
        // Slow wobble in the band gives the hiss a running-water gurgle.
        const gurgle = context.createOscillator(); gurgle.frequency.value = 5.3;
        const gurgleDepth = context.createGain(); gurgleDepth.gain.value = 320;
        gurgle.connect(gurgleDepth); gurgleDepth.connect(band.frequency);
        source.connect(band); band.connect(low); low.connect(stream); stream.connect(master);
        source.start(t); gurgle.start(t);

        const tone = context.createOscillator(); tone.type = "triangle"; tone.frequency.value = 523;
        const fifth = context.createOscillator(); fifth.type = "sine"; fifth.frequency.value = 784;
        const fifthLevel = context.createGain(); fifthLevel.gain.value = .35;
        const soften = context.createBiquadFilter(); soften.type = "lowpass"; soften.frequency.value = 1800;
        const hum = context.createGain(); hum.gain.value = 0;
        const trem = context.createOscillator(); trem.frequency.value = 6;
        const tremDepth = context.createGain(); tremDepth.gain.value = .25;
        const humLevel = context.createGain(); humLevel.gain.value = 1;
        trem.connect(tremDepth); tremDepth.connect(humLevel.gain);
        tone.connect(soften); fifth.connect(fifthLevel); fifthLevel.connect(soften);
        soften.connect(humLevel); humLevel.connect(hum); hum.connect(master);
        tone.start(t); fifth.start(t); trem.start(t);
        waterNodes = {stream, hum, tone, fifth, spraying:false, onTarget:false, all:[source,gurgle,tone,fifth,trem]};
    }
    function water(spraying, onTarget, progress = 0) {
        if (!context || context.state !== "running") return;
        if (!waterNodes) { if (!spraying) return; buildWater(); }
        const w = waterNodes, t = context.currentTime;
        onTarget = spraying && onTarget;
        if (spraying !== w.spraying) {
            w.stream.gain.cancelScheduledValues(t);
            w.stream.gain.setTargetAtTime(spraying ? .5 : 0, t, spraying ? .03 : .06);
            w.spraying = spraying;
        }
        if (onTarget !== w.onTarget) {
            w.hum.gain.cancelScheduledValues(t);
            w.hum.gain.setTargetAtTime(onTarget ? .085 : 0, t, onTarget ? .035 : .05);
            w.onTarget = onTarget;
        }
        const base = 523*Math.pow(2, 7/12*Math.min(1, Math.max(0, progress)));
        w.tone.frequency.setTargetAtTime(base, t, .2);
        w.fifth.frequency.setTargetAtTime(base*1.5, t, .2);
    }
    return {
        unlock, fire, water, dartImpact, bounce, celebrate,
        // Lower the organ while a round is in play so shots and pings stay clear.
        musicDuck(playing) {
            const next = playing ? .55 : 1;
            if (next !== duck) { duck = next; applyLevel(); }
        },
        toggleMusic() {
            musicOn = !musicOn;
            try { localStorage.setItem("carnival-crackshot.music", musicOn ? "on" : "off"); } catch { /* ignore */ }
            if (musicOn) { unlock(); startMusic(); } else stopMusic();
            return musicOn;
        },
        get musicOn() { return musicOn; },
        destroy(){ clearInterval(timer); if(waterNodes) for(const n of waterNodes.all) try{n.stop();}catch{} if(context) context.close().catch(()=>{}); }
    };
}
