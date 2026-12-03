// The midway music. All six original LoopCraft tracks (public/music; sources in Assets/Music)
// play from one broadcast speaker on an avenue light pole, one after another in random order.
// How loud it is depends only on how far the listener is from that pole.

export const TRACK_IDS = ["midway-ambient", "sky-pop", "splash-and-dash", "mallard-lake", "paper-punch", "spilled-milk"];

// The one speaker, on an avenue light pole (the lights stand at z 10.75). Move it here.
export const SPEAKER = { x: 9, z: 10.75 };
export const SPEAKER_NEAR = 3;   // within this of the pole the music is at full level
export const SPEAKER_FAR = 46;   // beyond this it is inaudible (the farthest booth still catches a trace)
export const SPEAKER_LEVEL = .6; // full level, before the master music level; it was a little loud

// How much of the music reaches a listener at (x, z), 0 to SPEAKER_LEVEL: loudest beside the
// pole, fading smoothly and steadily with distance, silent past SPEAKER_FAR.
export function speakerGain(x, z) {
    const d = Math.hypot(x - SPEAKER.x, z - SPEAKER.z);
    const u = Math.min(1, Math.max(0, (d - SPEAKER_NEAR) / (SPEAKER_FAR - SPEAKER_NEAR)));
    return (1 - u) * (1 - u) * SPEAKER_LEVEL;
}

// A shuffled play order of every track. Each round plays all six once; the first of a new round
// is never the track that just played.
export function shuffleBag(ids = TRACK_IDS, last = null, random = Math.random) {
    const bag = ids.slice();
    for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (bag.length > 1 && bag[0] === last) [bag[0], bag[1]] = [bag[1], bag[0]];
    return bag;
}
