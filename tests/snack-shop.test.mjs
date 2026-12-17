import test from "node:test";
import assert from "node:assert/strict";
import {spend,sumLedger,entryText} from "../wallet.mjs";
import {menu,snackOrder} from "../snack-shop.mjs";
import {benches,benchRails,concessions,nearSnack,clearFront} from "../park-stops.mjs";
import {walkable,onTrail} from "../park-map.mjs";

test("one ticket per snack, no collectible prize and no negative balance",()=>{
    for(const food of menu){
        const result=spend({balance:1},food.id,12);
        assert.equal(result.item,undefined);
        assert.equal(sumLedger(result.entries).sum,-1);
        assert.equal(entryText(result.entries[0]),"−1 "+food.name);
        assert.ok(spend({balance:0},food.id).error);
    }
});
test("a purchase can't be charged twice and a snack takes three separate bites",async()=>{
    for(let i=0;i<menu.length;i++){
        const order=snackOrder();
        let calls=0;
        const scores={async buy(id){calls++;return {ok:true,result:spend({balance:1},id)};}};
        await Promise.all([order.buy(scores,i),order.buy(scores,i)]);
        assert.equal(order.item,menu[i]);
        order.tick(.31);
        for(let n=3;n>0;n--){
            assert.equal(order.bites,n);
            assert.equal(order.eat(),true);
            assert.equal(order.eat(),false);
            order.tick(.65);
        }
        assert.equal(order.item,null);
        assert.equal(calls,1);
    }
});
test("a declined sale gives no food and releases the counter",async()=>{
    const order=snackOrder();
    await order.buy({buy:async()=>({ok:false,error:"No tickets"})},1);
    assert.equal(order.item,null);assert.equal(order.message,"No tickets");assert.equal(order.busy,false);
});
test("all counters are reachable and no rope through a seat or primary walking lane",()=>{
    for(const stand of concessions){
        const {x,z}=stand.approach;
        assert.ok(walkable(x,z),stand.name);
        assert.equal(nearSnack({x,z}),stand);
        assert.equal(clearFront(x,z),false,"Keep the counter approach free of ropes");
    }
    for(const seat of benches){
        const pts=benchRails(seat);
        for(let i=1;i<pts.length;i++)for(let j=0;j<=10;j++){
            const t=j/10,x=pts[i][0]*t+pts[i-1][0]*(1-t),z=pts[i][2]*t+pts[i-1][2]*(1-t);
            assert.ok(!onTrail(x,z,1.3),seat.id);
            const c=Math.cos(seat.yaw),s=Math.sin(seat.yaw),dx=x-seat.x,dz=z-seat.z;
            assert.ok(Math.abs(dx*c-dz*s)>.95||dx*s+dz*c<-.38,seat.id);
        }
    }
});
