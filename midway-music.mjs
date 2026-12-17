// The midway music. All the original LoopCraft tracks (public/music; sources in Assets/Music,
// the second set in Assets/Music/carnival-15) play over the midway's broadcast speakers, one after
// another in a shuffled order. Every speaker carries the same feed at the same moment; how loud it
// is depends only on how far the listener is from each pole. The second set was run through a
// model of the horn speakers (narrow, driven, a little distorted) to match the first six.

export const ORIGINAL_TRACK_IDS = ["midway-ambient", "sky-pop", "splash-and-dash", "mallard-lake", "paper-punch", "spilled-milk"];
export const CARNIVAL_TRACK_IDS = [
    "ringmasters-welcome", "cotton-candy-galop", "ferris-wheel-waltz", "midnight-funhouse", "strongman-stomp",
    "carousel-daydream", "tilt-a-whirl-tarantella", "lucky-ticket-polka", "fog-over-the-midway", "peanut-vendor-rag",
    "hall-of-mirrors", "lightbulb-parade", "last-ride-of-the-night", "popcorn-screamer", "prize-wall-shuffle",
];
export const TRACK_IDS = [...ORIGINAL_TRACK_IDS, ...CARNIVAL_TRACK_IDS];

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
export const MIDWAY_TWO_SPEAKERS = [{x:9,z:51}, {x:-33,z:51},{x:31,z:51}];
export const EAST={x:31,z:10.75};
export const ARCADE={x:55,z:49.8};

function falloff(x, z, at, far, level) {
    const d = Math.hypot(x - at.x, z - at.z);
    const u = Math.min(1, Math.max(0, (d - SPEAKER_NEAR) / (far - SPEAKER_NEAR)));
    return (1 - u) * (1 - u) * level;
}

// How much of the music reaches a listener at (x, z), 0 to SPEAKER_LEVEL: loudest beside a
// pole, fading smoothly and steadily with distance. All speakers play the same feed in step,
// so their levels add as power (no jump where their reaches overlap), capped at full level.
export function speakerGain(x, z) {
    const main = falloff(x, z, SPEAKER, SPEAKER_FAR, SPEAKER_LEVEL);
    const end = falloff(x, z, END_SPEAKER, END_SPEAKER_FAR, END_SPEAKER_LEVEL);
    const farMain = falloff(x, z, MIDWAY_TWO_SPEAKERS[0], SPEAKER_FAR, SPEAKER_LEVEL);
    const farEnd = falloff(x, z, MIDWAY_TWO_SPEAKERS[1], END_SPEAKER_FAR, END_SPEAKER_LEVEL);
    const east = falloff(x,z,EAST,23,SPEAKER_LEVEL);
    const eastTwo = falloff(x,z,MIDWAY_TWO_SPEAKERS[2],23,SPEAKER_LEVEL);
    const outdoor = Math.min(SPEAKER_LEVEL,Math.hypot(main,end,farMain,farEnd,east,eastTwo));
    const indoor = falloff(x,z,ARCADE,40,SPEAKER_LEVEL*.8);
    // Crossfade at the tent entrance so overlapping horns never boost the indoor level.
    const blend = Math.max(0,Math.min(1,(x-36)/9,(13-Math.abs(z-ARCADE.z))/4));
    return outdoor*(1-blend)+indoor*blend;
}

// A shuffled play order of every track. Each round plays every track once; the first of a new round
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
