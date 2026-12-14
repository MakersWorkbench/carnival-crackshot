// Settles a few token pusher boards once, so the game loads them ready instead of settling eight at start-up
// (about 0.8 s each). Writes coin-pusher-primed.json. Run from game/: node scripts/pusher-primed.mjs
import { writeFileSync } from "node:fs";
import { createBoard, prime, saveBoard, SPEC } from "../coin-pusher-sim.mjs";
const boards = [3, 7, 11, 19].map(seed => {
    const b = createBoard(SPEC);
    prime(b, { seed });
    const saved = saveBoard(b);
    // Leave a fraction of a millimetre at the lip after rounding the settled coordinates.
    saved.tokens = saved.tokens.filter(([, depth]) => depth >= .2);
    return saved;
});
writeFileSync(new URL("../coin-pusher-primed.json", import.meta.url), JSON.stringify(boards));
console.log("primed", boards.map(b => b.tokens.length).join(" "), "tokens");
