// The walkable midway lot that visitors share with the player: the avenue between
// the two stall rows, the carousel gap, Stadium Walk, the hall approach and the Big Top.
const aisles = [
    [-45,38,3.9,17.6],[-1.9,1.3,17,43],[-45,38,41.86,58.4],
    [37,40.7,7.55,13.95],[37,39,43.72,55.88],[38.5,71.1,41.9,58]
];
export function walkable(x,z) {
    for(const r of aisles)if(x>=r[0]&&x<=r[1]&&z>=r[2]&&z<=r[3])return true;
    return false;
}
