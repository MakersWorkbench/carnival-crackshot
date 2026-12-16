import {chargeSeconds} from "./balloon-wall.mjs";

// Spilled Milk and Dine & Dash share the pull distance and the hold-only fallback.
export class BallPitch {
    charging=false;
    power=0;
    manual=false;
    begin(){this.charging=true;this.manual=false;this.power=0;}
    setPull(p){
        if(!this.charging)return;
        this.manual=true;
        this.power=Math.max(0,Math.min(1,p));
    }
    tick(dt){
        if(this.charging&&!this.manual)this.power=Math.min(1,this.power+Math.min(dt,.1)/chargeSeconds);
    }
    release(){
        const power=this.power;
        this.charging=false;
        this.power=0;
        return power;
    }
}

export const pitchSpeed=power=>5+power*35;
