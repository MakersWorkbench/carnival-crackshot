// Clip a stroke to the paper. Coordinates are fractions of its printed width.
export function paperStroke(x0,y0,x1,y1) {
    const dx=x1-x0,dy=y1-y0;
    let start=0,end=1;
    for(const [a,b] of [[x0,dx],[y0,dy]]) {
        if(Math.abs(b)<1e-8) { if(a<0 || a>1) return null;continue; }
        const lo=-a/b,hi=(1-a)/b;
        start=Math.max(start,Math.min(lo,hi));end=Math.min(end,Math.max(lo,hi));
    }
    const length=Math.hypot(dx,dy);
    return end>start && length>0 ? {start,end,length} : null;
}

export class PaperTrigger {
    constructor(fire,stroke=()=>null) { this.fire=fire; this.stroke=stroke;this.cancel(); }

    cancel() { this.pending=0;this.previous=null;this.crossing=null; }

    press(mode,time,x,y) {
        if(this.pending>0) return;
        this.fire(x,y);
        this.pending=[0,2,Infinity][mode];
        this.next=time+120;
        this.previous={time,x,y};
        this.crossing=null;
    }

    // Retain the most recent crossing of the paper until the next scheduled BB.
    // Crossing, reversing direction and releasing never create an extra shot.
    trace(ax,ay,bx,by) {
        if(ax===bx && ay===by) return;
        const clipped=this.stroke(ax,ay,bx,by);
        if(!clipped) return;
        const t=clipped.end>=1 ? 1 : (clipped.start+clipped.end)*.5;
        this.crossing=[ax+(bx-ax)*t,ay+(by-ay)*t];
    }

    move(time,x,y) {
        const from=this.previous;
        if(!from || !this.pending) return;
        time=Math.max(time,from.time);
        const duration=time-from.time;
        let ax=from.x,ay=from.y;
        while(this.pending && this.next<=time) {
            const t=(this.next-from.time)/(duration||1);
            const bx=from.x+(x-from.x)*t,by=from.y+(y-from.y)*t;
            if(this.pending===Infinity) this.trace(ax,ay,bx,by);
            const point=this.crossing ?? [bx,by];
            this.crossing=null;
            this.next+=120;this.pending--;
            this.fire(...point);
            ax=bx;ay=by;
        }
        if(this.pending===Infinity) this.trace(ax,ay,x,y);
        this.previous={time,x,y};
    }

    release() { if(this.pending===Infinity) this.cancel(); }
}
