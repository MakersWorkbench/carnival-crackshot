// Original synthesized effects and the midway music. A user gesture opens the browser audio device.
//
// The music is a set of original loops composed in LoopCraft (public/music, sources in Assets/Music):
// one feed in random order, heard from the two pole speakers on each midway.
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
    // overlapping the end of one with the start of the next for a short crossfade. There are
    // too many tracks to keep them all decoded, so only the playing one and the next one in
    // the bag are held; the next is fetched while the current one plays.
    const FADE = 1.2, KEEP = 3;
    const buffers = {}, loading = {}, failed = new Set();
    let tracksLoading = false, listener = null, appliedLevel = -1, bag = [], lastId = null, nextAt = 0, playTimer = null, queuing = false;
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
    function loadTrack(id) {
        if (buffers[id]) return Promise.resolve(buffers[id]);
        if (!loading[id]) loading[id] = (async () => {
            try {
                const response = await fetch(new URL(`music/${id}.ogg`, document.baseURI).href);
                if (!response.ok) throw new Error(response.status);
                buffers[id] = await context.decodeAudioData(await response.arrayBuffer());
            } catch (error) { failed.add(id); console.warn(`Music track ${id} did not load`, error); }
            delete loading[id];
            return buffers[id] || null;
        })();
        return loading[id];
    }
    function upNext() {
        const ids = TRACK_IDS.filter(id => !failed.has(id));
        if (!ids.length) return null;
        bag = bag.filter(id => !failed.has(id));
        if (!bag.length) bag = shuffleBag(ids, lastId);
        return bag[0];
    }
    async function playNext() {
        let id = upNext(), buffer = null;
        while (id && !(buffer = await loadTrack(id))) id = upNext();
        if (!buffer || !context || context.state === "closed") return;
        bag.shift();
        lastId = id;
        const keep = new Set([id, upNext()]);
        for (const old of Object.keys(buffers)) if (!keep.has(old) && Object.keys(buffers).length > KEEP) delete buffers[old];
        const following = upNext();
        if (following) loadTrack(following);
        const start = Math.max(nextAt, context.currentTime + .05);
        const source = context.createBufferSource(), gain = context.createGain();
        source.buffer = buffer;
        gain.gain.setValueAtTime(.0001, start);
        gain.gain.linearRampToValueAtTime(1, start + FADE);
        gain.gain.setValueAtTime(1, start + buffer.duration - FADE);
        gain.gain.linearRampToValueAtTime(.0001, start + buffer.duration);
        source.connect(gain); gain.connect(speakerBus);
        source.onended = () => { source.disconnect(); gain.disconnect(); };
        source.start(start);
        nextAt = start + buffer.duration - FADE;
    }
    function pump() {
        if (!context || context.state === "closed" || queuing) return;
        if (context.currentTime > nextAt - 2) {
            queuing = true;
            playNext().finally(() => { queuing = false; });
        }
    }
    async function loadTracks() {
        await loadTrack(upNext());
        if (!context || context.state === "closed") return;
        nextAt = context.currentTime + .1;
        playTimer = setInterval(pump, 500);
        pump();
        applyMix();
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
        if (!tracksLoading) { tracksLoading = true; loadTracks(); }
        applyLevel(1.5);
    }
    function setMusicOn(enabled) {
        if (musicOn === enabled) return musicOn;
        musicOn = enabled;
        try { localStorage.setItem(musicKey, String(musicOn)); } catch { /* storage may be blocked */ }
        if (musicOn) unlock(); else applyLevel(.3);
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
        destroy(){ ambience?.destroy(); clearInterval(playTimer); if(waterNodes) for(const n of waterNodes.all) try{n.stop();}catch{} if(context) context.close().catch(()=>{}); }
    };
}
