import test from "node:test";
import assert from "node:assert/strict";
import {basketPhysics,base,tilt} from "../basket-toss.mjs";

test("most balls entering the bushel rebound out, with repeatable winning lobs",()=>{
    let entered=0,kept=0;
    const angle=tilt;
    for(const x of [-.08,0,.08]) for(const y of [1.35,1.45,1.55]) for(let i=0;i<=12;i++){
        const game=basketPhysics(),power=i/12;
        const ball=game.lob(x,y,power);
        let crossed=false;
        for(let frame=0;frame<410&&!ball.outcome;frame++){
            game.step(1/60);
            const p=ball.body.position,dy=p.y-1.19,dz=p.z+1.85;
            const axial=dy*Math.cos(angle)+dz*Math.sin(angle);
            const radial=Math.hypot(p.x,dz*Math.cos(angle)-dy*Math.sin(angle));
            if(axial>.04 && axial<.32 && radial<.23)crossed=true;
        }
        if(crossed)entered++;
        if(ball.outcome==="kept")kept++;
    }
    assert.ok(entered>45);
    assert.ok(kept>5 && kept<entered*.4,`kept ${kept} of ${entered} entries`);
    console.log(`117 throws: ${entered} entered, ${kept} retained`);
});

test("a grazing throw follows the inside wall then escapes over the lip",()=>{
 const g=basketPhysics(),b=g.lob(-.224,1.19,.9);let prev=null,total=0,max=0,exited=false;
 for(let n=0;n<1000&&!b.outcome;n++){g.step(1/180);const p=b.body.position,dy=p.y-base.y,dz=p.z-base.z,a=tilt,h=dy*Math.cos(a)+dz*Math.sin(a),z=dz*Math.cos(a)-dy*Math.sin(a),r=Math.hypot(p.x,z);
 if(h>.015&&h<.34&&r>.105&&r<.246){const t=Math.atan2(p.x,z);if(prev!==null){const delta=Math.atan2(Math.sin(t-prev),Math.cos(t-prev));total+=delta;max=Math.max(max,Math.abs(total));}prev=t;}
 else {if(h>.34&&max>.8)exited=true;prev=null;total=0;}
 }
 assert.ok(exited && max > Math.PI);
 assert.equal(b.outcome,"miss");
});
import {validateRound,ticketsFor,basketPrize} from "../stats.mjs";
test("Basket Case pays prizes by softballs kept and refuses impossible rounds",()=>{
 assert.equal(basketPrize(2),null);
 assert.equal(basketPrize(3).prize,"Pip the Barnyard Chick");
 assert.equal(basketPrize(7).prize,"Woolly the Sheep");
 assert.equal(basketPrize(12).prize,"Big Kernel the Corn Cob");
 assert.deepEqual([0,300,600,1000].map(s=>ticketsFor("basket",s)),[0,2,4,10]);
 const ok=validateRound("basket",{score:700,stats:{kept:7,thrown:16,streak:3,rimOuts:4,accuracy:44}});
 assert.equal(ok.tickets,4);
 assert.equal(validateRound("basket",{score:700,stats:{kept:7,thrown:16,streak:8,rimOuts:4,accuracy:44}}),null);
 assert.equal(validateRound("basket",{score:700,stats:{kept:7,thrown:16,streak:3,rimOuts:10,accuracy:44}}),null);
 assert.equal(validateRound("basket",{score:700,stats:{kept:7,thrown:16,streak:3,rimOuts:4,accuracy:90}}),null);
});
