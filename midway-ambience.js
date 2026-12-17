const fade = value => Math.max(0, Math.min(1, value));

// Overlap the two avenues through Stadium Walk and blend across the tent doors.
export function ambientLevels(x, z) {
    const tent = fade((x - 36) / 9) * fade((z - 37) / 5) * fade((63 - z) / 5);
    const north = fade((z - 18) / 24);
    const wheel = fade(1 - Math.hypot(x + 12, z + 17) / 39);
    return {
        midway: .43 * (1 - north) * (1 - tent),
        stadium: .41 * north * (1 - tent),
        arcade: .39 * tent,
        rides: .85 * wheel
    };
}

export function startAmbience(context, master) {
    const tracks = new Map();
    const abort = new AbortController();
    const bus = context.createGain();
    bus.gain.value = 0;
    bus.connect(master);
    for (const name of Object.keys(ambientLevels(0, 0))) {
        const gain = context.createGain();
        gain.gain.value = 0;
        gain.connect(bus);
        const track = {gain, level:0};
        tracks.set(name, track);
        load(name, track);
    }
    async function load(name, track) {
        try {
            const url = new URL(`ambience/${name}.mp3`, document.baseURI);
            const response = await fetch(url, {signal:abort.signal});
            if (!response.ok) throw Error(response.status);
            const buffer = await context.decodeAudioData(await response.arrayBuffer());
            if (abort.signal.aborted) return;
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.loop = true;
            source.connect(track.gain);
            source.start(0, Math.random() * buffer.duration);
            track.source = source;
            track.gain.gain.setTargetAtTime(track.level, context.currentTime, .35);
        } catch (error) {
            if (!abort.signal.aborted) console.warn("Ambience unavailable", name, error);
        }
    }
    return {
        listen(x,z) {
            const levels = ambientLevels(x,z);
            for (const [name, track] of tracks) {
                if (Math.abs(track.level-levels[name]) < .001 && levels[name] !== 0) continue;
                if (track.level === levels[name]) continue;
                track.level = levels[name];
                if (track.source) track.gain.gain.setTargetAtTime(track.level, context.currentTime, .22);
            }
        },
        volume(value) { bus.gain.setTargetAtTime(value,context.currentTime,.12); },
        destroy() {
            abort.abort();
            for (const track of tracks.values()) track.source?.stop();
            bus.disconnect();
        }
    };
}
