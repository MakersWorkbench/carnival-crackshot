// Distances are in the cabinet's frame. Across is to the player's right;
// out is from the cabinet origin towards the aisle. Most machines have
// controls on the centreline. Peg Drop and Wheel use side pedestals.
const stations = {
    //        across, out, seconds per play
    blocks:  [-.17, 1.03, 4.8],
    pegdrop: [1.17, 1.45, 4.6],
    wheel:   [1.14, 1.43, 5.2],
    crane:   [0,    1.05, 6.8],
    horses:  [0,     .98, 6.2],
    striker: [0,    1.82, 4.7],
    oracle:  [.21,  1.01, 6.5],
    punch:   [.08,   .99, 3.5],
    chase:   [-.16, 1.10, 4.1],
    reels:   [1.075, .035, 4.9],
    drums:   [.12,   .85, 5.2],
    pusher:  [.24,  1.24, 3.6]
};

export function arcadeSpot(id, cabinetX, cabinetZ, dir){
    const [across, out] = stations[id];
    // Lucky Reels has a high lever on the right side, behind the glass
    // front. Stand alongside it so the arm doesn't pass through the case.
    const yaw = (dir > 0 ? Math.PI : 0) + (id === "reels" ? Math.PI/2 : 0);
    return {id, cabinetX, cabinetZ, dir, arcade:true, yaw,
        x:cabinetX+dir*across, z:cabinetZ+dir*out};
}

const turn = Math.PI*2;
const clamp = x => Math.max(0, Math.min(1, x));
function ease(x){
    x = clamp(x);
    return x*x*(3-2*x);
}
const mix = (a,b,f) => a+(b-a)*f;
const blend = (p,q,f) => p.map((a,i)=>mix(a,q[i],f));
const reach = (hand,point,f,grip=.22,pitch=-79) =>
    [...blend(hand,point,f),mix(.14,grip,f),mix(-43,pitch,f)];
const down = [-.251,.917,.139], rest = [.248,.925,.144];
const still = [0,0,0], full = [1,1,1];

// The visitor and the cabinet can have opposite headings. Transform the
// physical control to the actual standing point after pathfinding; this
// avoids aiming at the empty centre of a cabinet on the opposite wall.
// All props below are local visual effects, never plays on the user's wallet.
export function playArcadePose(s,t,scale,emit){
    const {id,dir,yaw}=s, cs=Math.cos(yaw), sn=Math.sin(yaw);
    function control(across,y,out){
        const dx=s.cabinetX+across*dir-s.x, dz=s.cabinetZ+out*dir-s.z;
        return [(dx*cs-dz*sn)/scale,y/scale,(dx*sn+dz*cs)/scale];
    }
    const length=stations[id][2], round=Math.floor(t/length), u=t/length-round;
    const rise=(a,b)=>ease((u-a)/(b-a));
    const hold=(a,b,c,d)=>rise(a,b)-rise(c,d);
    const press=(a,duration)=>hold(a,a+.07,a+.07+duration,a+.19+duration);
    const glance = hold(.10,.18,.39,.56), follow=hold(.35,.52,.78,.93);
    const result = hold(.74,.82,.86,.98);
    const high = clamp((scale-.90)*5);
    const acting = hold(.025,.16,.68,.94);
    const pose = {lean:.054,forward:.031*acting,shift:.012*Math.sin(2*Math.PI*u),
        twist:.048*acting,look:0,pitch:-.12*glance,crouch:0};
    // A cabinet at waist level asks taller guests to stoop and bend their knees.
    function leanIn(amount){
        pose.lean+=amount*(.17+.11*high);
        pose.forward+=.053*amount;
        pose.crouch+=(.035+.115*high)*amount;
    }
    function tap(x,y,z,f){
        const point=control(x,y,z);
        leanIn(f);
        pose.right=reach(down,point,f,.16,-51);
        pose.right[1]+=.15*Math.sin(Math.PI*f);
        if(f>.975)emit("glint",point,still,full);
    }
    switch(id){
        case "striker":{
            const wind=rise(.138,.352),slam=rise(.378,.457),recover=rise(.509,.708);
            const peak=wind-slam,low=slam-recover;
            // Keep both palms and the head on one rigid handle. Its head
            // centre is 0.9 m from the grip. The striking pad top is 46 cm.
            const pitch=12-111*peak+10*low;
            const angle=pitch*Math.PI/180;
            const contactAngle=22*Math.PI/180;
            const impact=control(0,.46+.17*Math.cos(contactAngle),.55);
            const end=[impact[0],impact[1]+.9*Math.sin(contactAngle)/scale,impact[2]-.9*Math.cos(contactAngle)/scale];
            const base=blend([0,1.076+.62*peak,.321-.076*peak],end,low);
            const along=(d)=>[base[0],base[1]-d*Math.sin(angle)/scale,base[2]+d*Math.cos(angle)/scale];
            const size=1/scale;
            emit("mallet",base,[pitch,0,0],[size,size,size]);
            pose.right=[...along(.039),.93,-68-61*peak];
            pose.left=[...along(-.063),.93,-68-61*peak];
            pose.lean=.16-.21*peak+.30*low;
            pose.crouch=.054+.18*low+.06*high;
            pose.pitch=-.48+.65*peak+.91*follow;
            const flight=clamp((u-.459)/.34);
            if(flight>0&&flight<1){
                const y=.475+(round%3===2?3.745:2.86)*4*flight*(1-flight);
                emit("puck",control(0,y,-.274),still,[size,size,size]);
            }
            break;
        }
        case "crane":{
            // Steering, settling the carriage, then pressing DROP with
            // the other hand. Watch the claw descend and return.
            const grip=hold(.035,.18,.6,.77);
            const steer=hold(.17,.24,.4,.46);
            pose.left=reach(rest,control(-.36+.027*steer,1.086,.604),grip,.8,-84);
            tap(.32,1.021,.573,press(.394,.025));
            leanIn(.8*grip);
            pose.pitch=.35*hold(.13,.21,.42,.56)-.283*hold(.51,.605,.83,.94);
            pose.look=.24*(round%2?1:-1)*steer-.27*result;
            break;
        }
        case "oracle":{
            // Hover over the crystal case, wait for the lamp, take the
            // printed slip from the side slot, then raise and read it.
            const touch=hold(.04,.17,.27,.39),take=hold(.44,.55,.736,.884);
            const reading=hold(.55,.65,.76,.88);
            pose.left=reach(rest,control(.053,1.553,.467),touch,.06,-128);
            const card=blend(control(.426,1.288,.632),[-.102,1.413,.35],reading);
            pose.right=reach(down,card,take,.45,-83);
            if(u>.55&&u<.878)emit("ticket",card,[83-97*reading,0,8*reading],full);
            pose.look=.18*touch-.167*take;
            pose.lean+=touch*.17;
            pose.forward+=.053*touch;
            pose.pitch=-.403*take+.08*touch;
            break;
        }
        case "punch":{
            const wind=hold(.096,.212,.249,.321),hit=hold(.241,.326,.344,.487);
            const target=control(.30,scale<.97?1.20:1.50,.056);
            pose.right=[...blend([-.218,1.27+.11*wind,.286-.207*wind],target,hit),.98,-89];
            pose.left=[.213,1.28,.302-.164*hit,.89,-98];
            pose.twist=.406*hit-.34*wind;
            pose.lean+=.56*hit;
            pose.forward+=.206*hit;
            pose.crouch=.055*wind;
            pose.pitch=-.054*acting;
            if(hit>.985)emit("glint",target,still,full);
            break;
        }
        case "reels":{
            // Grip the reachable section of the tall ball-ended shaft.
            const grab=hold(.012,.178,.365,.516),pull=hold(.183,.309,.345,.471);
            const angle=pull*1.14,arm=.035+.174*high;
            pose.right=reach(down,control(.711,1.62+arm*Math.cos(angle),-.2+arm*Math.sin(angle)),grab,.94,-129+42*pull);
            pose.lean+=.112*grab;
            pose.forward+=.044*grab;
            pose.look=.417*follow;
            pose.pitch=.223*grab-.04*follow;
            break;
        }
        case "drums":{
            const reachIn=hold(.04,.18,.319,.435),pull=hold(.184,.28,.318,.451);
            const right=round%2===0;
            const target=control(right?.31:-.31,1.115-.127*pull,.31+.126*pull);
            leanIn(reachIn);
            pose[right?"right":"left"]=reach(right?down:rest,target,reachIn,.93,-79+26*pull);
            pose.look=(right?-.214:.214)*glance;
            pose.pitch=-.362*glance+.19*follow;
            break;
        }
        case "pusher":{
            const insert=hold(.025,.255,.465,.615);
            const aim=(round%3-1)*.138;
            const slot=control(.36+aim,1.273,.697);
            const hand=reach(down,slot,insert,.48,-80);
            hand[1]+=.115*Math.sin(insert*Math.PI);
            pose.right=hand;
            leanIn(.75*insert);
            pose.look=-aim*glance;
            pose.pitch=-.27-.32*follow;
            const coin=hand.slice(0,3);
            if(u<.36){
                coin[2]+=.047;
                if(u>.19)emit("coin",coin,still,full);
            }else if(u<.65){
                const f=clamp((u-.36)/.29);
                const drop=control(.36+aim,1.247-.165*f*f,.243+.096*f);
                emit("coin",drop,[90*f,0,0],full);
            }
            break;
        }
        case "pegdrop":{
            tap(1.35,1.095,.944,press(.195,.023));
            const f=clamp((u-.288)/.422);
            pose.look=.15+.395*hold(.14,.26,.671,.89);
            pose.pitch=.44*glance-.368*follow;
            if(f>0&&f<1){
                // Alternate the lane direction each turn. The side wall
                // leaves 1.25 m either way and pins are 0.165 m apart.
                const x=.621*(round%2?1:-1)*(1-f)+.063*Math.sin(f*35);
                emit("puck",control(x,2.565-f*1.97,.052),still,full);
            }
            break;
        }
        case "wheel":{
            const button=round%4;
            tap(1.30+(button%2)*.08,button<2?1.124:1.088,button<2?.852:.929,press(.079,.014));
            pose.look=.637*follow;
            pose.pitch=-.22*glance+.257*follow;
            break;
        }
        case "horses":{
            tap(.22*(round%2),1.027,.466,press(.138,.016));
            pose.pitch=-.39*glance+.049*follow;
            pose.look=.166*Math.sin(11*u)*follow;
            break;
        }
        case "chase":{
            tap(0,1.138,.614,press(.337,.023));
            const a=turn*u*2;
            pose.look=.208*Math.cos(a)*glance;
            pose.pitch=.227*Math.sin(a)*glance-.37*hold(.34,.394,.43,.514);
            break;
        }
        case "blocks":{
            const tapIndex=Math.floor(u*6);
            const f=(u*6-tapIndex);
            const strike=tapIndex<5?ease(f/.34)-ease((f-.423)/.56):0;
            pose.right=reach([-.168,.978,.382],control(0,.853,.606),strike,.15,-52);
            leanIn(1-result*.81);
            pose.crouch+=.069;
            pose.pitch=-.23+.46*rise(0,.73);
            pose.look=.177*Math.sin(u*turn*5);
            break;
        }
    }
    // A short, one-sided celebratory gesture between rounds.
    if(result>0&&id!=="oracle"&&id!=="striker"&&round%3===1){
        pose.left=reach(rest,[.301,1.562,.117],result,.89,-146);
        pose.lean-=result*.095;
    }
    return pose;
}
