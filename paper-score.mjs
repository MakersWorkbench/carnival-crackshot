// Paper Punch scoring. Only red that a BB actually punches out scores.
// Punching all of the red with clean hits is worth 1,000 points; a hit that
// also tears white paper pays half for the red it takes. Red that drops out
// because it was cut loose from the sheet scores nothing.
export const FULL_POINTS = 1000;
export const WIN_FRACTION = .99;
export const PAY_FRACTION = .88;
// Ticket payouts confirmed by the user on 2026-12-02.
export const WIN_TICKETS = 10;
export const PAY_TICKETS = 4;
export const BONUS_TICKETS = 5;
export const BONUS_BBS = 10;

export function punchPoints(redCells, whiteCells, totalRed) {
    if(!redCells || !totalRed) return 0;
    return FULL_POINTS * redCells / totalRed * (whiteCells ? .5 : 1);
}

export function paperTickets(punchedFraction, ammoLeft) {
    if(punchedFraction >= WIN_FRACTION) return WIN_TICKETS + (ammoLeft >= BONUS_BBS ? BONUS_TICKETS : 0);
    return punchedFraction >= PAY_FRACTION ? PAY_TICKETS : 0;
}

// The sheet hangs from clips along its top edge. Marks every paper cell that
// no longer connects to the top row through other paper (4-connected) in
// `loose` and returns how many there are.
export function looseCells(paper, width, height, loose, stack = new Int32Array(width * height)) {
    loose.fill(0);
    const held = loose; // reuse: 1 = reached from the clips, flipped below
    let top = 0;
    for(let col = 0; col < width; col++) if(paper[col]) {held[col] = 1; stack[top++] = col;}
    while(top) {
        const i = stack[--top], col = i % width;
        let j = i - width;
        if(j >= 0 && paper[j] && !held[j]) {held[j] = 1; stack[top++] = j;}
        j = i + width;
        if(j < paper.length && paper[j] && !held[j]) {held[j] = 1; stack[top++] = j;}
        j = i - 1;
        if(col && paper[j] && !held[j]) {held[j] = 1; stack[top++] = j;}
        j = i + 1;
        if(col < width - 1 && paper[j] && !held[j]) {held[j] = 1; stack[top++] = j;}
    }
    let count = 0;
    for(let i = 0; i < paper.length; i++) {
        const isLoose = paper[i] && !held[i] ? 1 : 0;
        loose[i] = isLoose;
        count += isLoose;
    }
    return count;
}
