// Dine & Dash: numbered china plates hang on a four-tier chrome rack in front of the diner's plate shelves.
// A dead-centre hit breaks a plate for double its number, a slightly off-centre hit breaks it only sometimes,
// and a glancing hit just spins it on its hook for nothing.
export const DINER_TIERS=[
    {num:1,R:.2,y:1.43,z:-2.8,n:11},
    {num:2,R:.18,y:1.88,z:-2.88,n:12},
    {num:3,R:.16,y:2.3,z:-2.96,n:13},
    {num:5,R:.14,y:2.7,z:-3.04,n:14}
];
export const BALL_R=.085,CENTRE=.5,EDGE=.85;   // a solid hit on the inner half always breaks; only a true glance just spins it
// d is the hit's distance from the plate centre over the plate radius plus part of the ball's.
export function plateHit(d,roll){
    if(d>=1)return "miss";
    if(d<CENTRE)return "centre";
    if(d<EDGE&&roll<1-(d-CENTRE)/(EDGE-CENTRE))return "break";
    return "spin";
}
export function platePoints(kind,num){return kind==="centre"?2*num:kind==="break"?num:0;}
