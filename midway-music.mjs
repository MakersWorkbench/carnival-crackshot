// The midway music. All six original LoopCraft tracks (public/music; sources in Assets/Music)
// play over the midway's broadcast speakers, one after another in random order. Every speaker
// carries the same feed; how loud it is depends only on how far the listener is from each pole.

export const TRACK_IDS = ["midway-ambient", "sky-pop", "splash-and-dash", "mallard-lake", "paper-punch", "spilled-milk"];

// The main speaker, on an avenue light pole (the lights stand at z 10.75). Move it here.
export const SPEAKER = { x: 9, z: 10.75 };
export const SPEAKER_NEAR = 3;   // within this of the pole the music is at full level
export const SPEAKER_FAR = 46;   // beyond this it is inaudible (the farthest booth still catches a trace)
export const SPEAKER_LEVEL = .6; // full level, before the master music level; it was a little loud

// A second, quieter speaker down the west end by Critter Crack Shot (x -36; Basket Case until 2026-12-07), so that end of the
// midway has music too. It carries a shorter distance than the main one.
export const END_SPEAKER = { x: -33, z: 10.75 };
export const END_SPEAKER_LEVEL = .42;
export const END_SPEAKER_FAR = 26;
export const MIDWAY_TWO_SPEAKERS = [{x:9,z:51}, {x:-33,z:51}];

function falloff(x, z, at, far, level) {
    const d = Math.hypot(x - at.x, z - at.z);
    const u = Math.min(1, Math.max(0, (d - SPEAKER_NEAR) / (far - SPEAKER_NEAR)));
    return (1 - u) * (1 - u) * level;
}

// How much of the music reaches a listener at (x, z), 0 to SPEAKER_LEVEL: loudest beside a
// pole, fading smoothly and steadily with distance. All four speakers play the same feed in step,
// so their levels add as power (no jump where their reaches overlap), capped at full level.
export function speakerGain(x, z) {
    const main = falloff(x, z, SPEAKER, SPEAKER_FAR, SPEAKER_LEVEL);
    const end = falloff(x, z, END_SPEAKER, END_SPEAKER_FAR, END_SPEAKER_LEVEL);
    const farMain = falloff(x, z, MIDWAY_TWO_SPEAKERS[0], SPEAKER_FAR, SPEAKER_LEVEL);
    const farEnd = falloff(x, z, MIDWAY_TWO_SPEAKERS[1], END_SPEAKER_FAR, END_SPEAKER_LEVEL);
    return Math.min(SPEAKER_LEVEL, Math.hypot(main, end, farMain, farEnd));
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
