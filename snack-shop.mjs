// Costs are defined here, shared between the local build and server.
// Snacks are consumables. Buying one never adds an item to the prize locker.
export const menu=[
    {id:"hot_dog",name:"Hot dog",price:1},
    {id:"candy_floss",name:"Candy floss",price:1},
    {id:"popcorn",name:"Popcorn",price:1}
];
export function sellSnack(state,id,now){
    const food=menu.find(s=>s.id===id);
    if(!food)return null;
    if(!(state.balance>=food.price))return {error:"Earn a ticket at a game to buy a snack"};
    return {entries:[{kind:"spend",source:id,amount:-food.price,at:now}],outcome:{snack:id}};
}

export function snackOrder(){
    let item=null,busy=false,bites=0,chew=0,delay=0,notice="",noticeTime=0;
    const say=text=>{notice=text;noticeTime=2.5;};
    return {
        get item(){return item;},get busy(){return busy;},get bites(){return bites;},
        get lift(){return Math.sin(Math.PI*chew/.64);},
        get message(){return busy?"Serving…":noticeTime>0?notice:"";},
        async buy(scores,i){
            if(item||busy||delay>0)return false;
            busy=true;
            try{
                const food=menu[i],result=await scores.buy(food.id);
                if(!result.ok){say(result.error);return false;}
                item=food;bites=3;chew=0;noticeTime=0;delay=.3;return true;
            }catch{say("Couldn't reach the stand");return false;}
            finally{busy=false;}
        },
        eat(){
            if(!item||chew>0||delay>0)return false;
            chew=.64;return true;
        },
        tick(dt){
            noticeTime-=dt;delay-=dt;
            if(chew>0&&(chew-=dt)<=0){
                chew=0;
                if(--bites===0){item=null;delay=.72;say("All gone!");}
            }
        }
    };
}
