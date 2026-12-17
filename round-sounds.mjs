import {awardFor} from "./prizes.mjs";

// Called once per completed midway round. Cabinets have their own payouts.
// Sky Pop's hidden tickets can pay out without winning a plush.
export function roundSounds(play, round) {
    const {game}=round;
    if (["mallard","critter","darts","backroad"].includes(game)) play("buzzer");
    const delay = game === "bingo" ? 1.1 : game === "milk" ? .9 : game === "derby" ? .7 : .55;
    const award=awardFor(game,round);
    if (award) play(award.tickets >= 10 ? "winBig" : "winSmall", {delay});
    else if (game==="darts" && round.stats.found) play("bonusPing", {delay});
    else {
        play("lose", {delay});
        return;
    }
    play("ticketPrint", {delay:delay+.72});
    if (award) play("plush", {delay:delay+1.35});
}
