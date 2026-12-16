// Dine & Dash: numbered china plates hang on a four-tier chrome rack in front of the diner's plate shelves.
// Above medium power a dead-centre hit breaks a plate for double its number, a slightly off-centre hit breaks it only sometimes,
// and a glancing hit just spins it on its hook for nothing.
export const DINER_TIERS=[
    {num:1,R:.2,y:1.43,z:-2.8,n:11},
    {num:2,R:.18,y:1.88,z:-2.88,n:12},
    {num:3,R:.16,y:2.3,z:-2.96,n:13},
    {num:5,R:.14,y:2.7,z:-3.04,n:14}
];
export const BALL_R=.085,CENTRE=.5,EDGE=.85,MEDIUM=.5;
// Only the contact test includes the ball's radius. A ball aimed at the
// physical rim must never get the break chance of an interior hit.
export function plateHit(distance,radius,power,roll){
    if(distance>=radius+BALL_R*.6)return "miss";
    const d=distance/radius;
    if(power<=MEDIUM||d>=EDGE)return "spin";
    if(d<CENTRE)return "centre";
    if((roll??Math.random())<1-(d-CENTRE)/(EDGE-CENTRE))return "break";
    return "spin";
}
export function platePoints(kind,num){return kind==="centre"?num+10:kind==="break"?num+4:0;}
export const THROWS=10, CUP_BONUS=50;
export function shuffledPlateNumbers(count, random=Math.random){
    const numbers=Array.from({length:count},(_,i)=>i+1);
    for(let i=count-1;i>0;i--){const j=Math.floor(random()*(i+1));[numbers[i],numbers[j]]=[numbers[j],numbers[i]];}
    return numbers;
}
