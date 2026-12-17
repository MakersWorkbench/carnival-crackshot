// Original synthesized effects and the midway music. A user gesture opens the browser audio device.
//
// The music is a set of original loops composed in LoopCraft (public/music, sources in Assets/Music):
// one feed in random order, heard from the midway poles and arcade horns.
// listen(x, z) sets the level from how far the player stands from them (see midway-music.mjs).

import { TRACK_IDS, speakerGain, shuffleBag } from "./midway-music.mjs";
import { boothSfx } from "./booth-sfx.js";
import { startAmbience } from "./midway-ambience.js";

export function gallerySound() {
    let context, master, effectsBus, noise, musicLevel, speakerBus;
    // Booth game effects (milk bottles, basket, rings). They only play once the first click has run the audio device.
    const booth = boothSfx(() => context && context.state === "running" ? {context, master:effectsBus} : null);
    const musicKey = "carnival-crackshot.music.enabled.v1";
    const volumeKey = "carnival-crackshot.music.volume.v1";
    const ambienceKey = "carnival-crackshot.ambience.volume.v1";
    let musicOn = true, musicVolume = 1, ambience, ambienceVolume = .8;
    try {
        musicOn = localStorage.getItem(musicKey) !== "false";
        const level = localStorage.getItem(ambienceKey);
        if (level !== null && Number.isFinite(Number(level))) ambienceVolume = Math.max(0, Math.min(1, Number(level)));
        const saved = localStorage.getItem(volumeKey);
        if (saved !== null && Number.isFinite(Number(saved))) musicVolume = Math.max(0, Math.min(1, Number(saved)));
    } catch { /* storage may be blocked */ }
    function unlock() {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        if (!context) {
            context = new Audio();
            master = context.createGain();
            master.gain.value = .34;
            master.connect(context.destination);
            effectsBus = context.createGain();
            effectsBus.gain.value = 1.44;
            effectsBus.connect(master);
            noise = context.createBuffer(1, Math.ceil(context.sampleRate*.09), context.sampleRate);
            const samples = noise.getChannelData(0);
            for (let i=0; i<samples.length; i++) samples[i] = Math.random()*2-1;
            buildMusicBus();
            ambience = startAmbience(context, master);
            ambience.volume(ambienceVolume * duck);
            if (listener) ambience.listen(listener.x, listener.z);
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
        gain.connect(effectsBus);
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

    // ---- Midway music -----------------------------------------------------------------
    // One feed for every pole speaker: the tracks play one after another in a shuffled order,
    // the end of one overlapping the start of the next for a short crossfade. Each track streams
    // from an <audio> element into the speaker bus, so no track is ever decoded whole (a whole
    // decode froze the game for a few frames and left megabytes to collect). Two decks take
    // turns: one plays while the other buffers the track after it.
    const FADE = 1.2;
    const failed = new Set(), decks = [];
    let musicStarted = false, listener = null, appliedLevel = -1, bag = [], lastId = null, playTimer = null, live = null;
    function buildMusicBus() {
        musicLevel = context.createGain();
        musicLevel.gain.value = 0;
        speakerBus = context.createGain();
        speakerBus.gain.value = 0;
        speakerBus.connect(musicLevel);
        musicLevel.connect(master);
    }
    function applyMix() {
        if (!context || !speakerBus || !listener) return;
        const level = speakerGain(listener.x, listener.z);
        if (Math.abs(level - appliedLevel) < .002) return;
        appliedLevel = level;
        speakerBus.gain.setTargetAtTime(level, context.currentTime, .12);
    }
    function upNext() {
        const ids = TRACK_IDS.filter(id => !failed.has(id));
        if (!ids.length) return null;
        bag = bag.filter(id => !failed.has(id));
        if (!bag.length) bag = shuffleBag(ids, lastId);
        return bag[0];
    }
    function makeDeck() {
        const el = new Audio();
        el.preload = "auto";
        const gain = context.createGain();
        gain.gain.value = 0;
        context.createMediaElementSource(el).connect(gain);
        gain.connect(speakerBus);
        const deck = { el, gain, id: null };
        // A track that will not load is dropped from the shuffle and the deck cues another.
        el.addEventListener("error", () => {
            if (!deck.id) return;
            failed.add(deck.id); console.warn(`Music track ${deck.id} did not load`);
            deck.id = null; cue(deck);
            if (live === deck) start(deck);
        });
        el.addEventListener("ended", () => { if (live === deck) crossfade(); });
        return deck;
    }
    // Load the next track of the shuffle into an idle deck so it is buffered before its turn.
    function cue(deck) {
        const id = upNext();
        deck.id = id;
        if (!id) return;
        bag.shift(); lastId = id;
        deck.el.src = new URL(`music/${id}.ogg`, document.baseURI).href;
        deck.el.load();
    }
    function start(deck) {
        live = deck;
        if (!deck.id) return;
        const t = context.currentTime, g = deck.gain.gain;
        g.cancelScheduledValues(t); g.setValueAtTime(.0001, t); g.linearRampToValueAtTime(1, t + FADE);
        deck.el.currentTime = 0;
        if (musicOn) deck.el.play().catch(() => {});
    }
    function crossfade() {
        const old = live, next = decks.find(d => d !== old);
        if (!next.id) cue(next);
        start(next);
        const t = context.currentTime, g = old.gain.gain;
        g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(.0001, t + FADE);
        setTimeout(() => { if (live !== old) { old.el.pause(); cue(old); } }, FADE * 1000 + 150);
    }
    function pump() {
        if (!live || !context || context.state === "closed") return;
        const el = live.el;
        if (!el.paused && Number.isFinite(el.duration) && el.duration - el.currentTime < FADE + .2) crossfade();
    }
    let duck = 1;
    function applyLevel(seconds = .6) {
        if (!musicLevel) return;
        const target = musicOn ? .85 * musicVolume * duck : 0;
        musicLevel.gain.cancelScheduledValues(context.currentTime);
        musicLevel.gain.setTargetAtTime(target, context.currentTime, seconds/3);
    }
    function startMusic() {
        if (!context) return;
        if (!musicStarted) {
            musicStarted = true;
            decks.push(makeDeck(), makeDeck());
            cue(decks[0]); cue(decks[1]);
            start(decks[0]);
            // This runs inside the player's click, so play the second deck once, silently, too:
            // phone browsers then let it start later on its own for the crossfade.
            const b = decks[1].el;
            b.play().then(() => { if (live !== decks[1]) b.pause(); }).catch(() => {});
            playTimer = setInterval(pump, 250);
            applyMix();
        } else if (live?.id && live.el.paused) live.el.play().catch(() => {});
        applyLevel(1.5);
    }
    function setMusicOn(enabled) {
        if (musicOn === enabled) return musicOn;
        musicOn = enabled;
        try { localStorage.setItem(musicKey, String(musicOn)); } catch { /* storage may be blocked */ }
        // Muted music stops streaming once it has faded out; turning it back on resumes the track.
        if (musicOn) unlock(); else { applyLevel(.3); setTimeout(() => { if (!musicOn) for (const d of decks) d.el.pause(); }, 500); }
        return musicOn;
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
        source.connect(band); band.connect(low); low.connect(stream); stream.connect(effectsBus);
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
        soften.connect(humLevel); humLevel.connect(hum); hum.connect(effectsBus);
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
        sfx: booth.play,
        // Lower the music while a round is in play so shots and pings stay clear.
        musicDuck(playing) {
            const next = playing ? .55 : 1;
            if (next !== duck) { duck = next; applyLevel(); ambience?.volume(ambienceVolume * duck); }
        },
        get ambienceVolume() { return ambienceVolume; },
        setAmbienceVolume(value) {
            ambienceVolume = Math.max(0, Math.min(1, value));
            ambience?.volume(ambienceVolume * duck);
            try { localStorage.setItem(ambienceKey,String(ambienceVolume)); } catch {}
        },
        setMusicOn,
        toggleMusic: () => setMusicOn(!musicOn),
        get musicOn() { return musicOn; },
        get musicVolume() { return musicVolume; },
        setMusicVolume(volume) {
            musicVolume = Math.max(0, Math.min(1, volume));
            try { localStorage.setItem(volumeKey, String(musicVolume)); } catch { /* storage may be blocked */ }
            applyLevel(.15);
        },
        // Where the player stands on the midway: sets how loud each booth and the pole speakers are.
        listen(x, z) {
            if (listener && listener.x === x && listener.z === z) return;
            listener = {x, z}; applyMix(); ambience?.listen(x,z);
        },
        destroy(){ ambience?.destroy(); clearInterval(playTimer); for(const d of decks){d.id=null;d.el.pause();d.el.removeAttribute("src");} if(waterNodes) for(const n of waterNodes.all) try{n.stop();}catch{} if(context) context.close().catch(()=>{}); }
    };
}
