// Dedicated ride bus. All persistent sources are shared for the duration of a
// single trip and glide between settings. Nothing is scheduled for idle rides.
const profiles={
    "Rattler":          ["steel",77,.15],
    "Backwoods Bolt":   ["timber",52,.13],
    "Tiny Tank Rally":  ["kart",72,.21],
    "Golden Gallop":    ["organ",47,.06],
    "Firecracker":      ["cage",88,.14],
    "Moon Diver":       ["wheel",43,.07],
    "Star Swings":      ["chain",66,.12],
    "Comet Flyer":      ["chain",94,.15],
    "Sky Plunge":       ["drop",76,.16],
    "Lookout":          ["lift",56,.08],
    "Sidewinder":       ["spin",103,.15],
    "Thunder Pendulum": ["pendulum",64,.17],
    "Sky Clipper":      ["ship",45,.12]
};
const {abs,sin,cos}=Math;
const clamp=t=>Math.max(0,Math.min(1,t));
export const rideNames=Object.keys(profiles);

// Original short hurdy-gurdy waltz, scored in semitones with an alternating bass.
const melody=[4,7,9,7,4,0,2,4,5,4,2,-1,0,4,7,12,11,9,7,5,4,2,-1,2,
    4,7,12,11,9,7,5,9,12,14,12,9,7,4,0,2,5,-1,0,7,4,0,4,2];
const bass=[0,0,-5,-5,0,-3,-5,-5,0,0,-7,-7,0,-5,0,-5];

export function rideAudio(settings,createContext=()=>{
    const Audio=window.AudioContext||window.webkitAudioContext;
    return Audio?new Audio():null;
}){
    let ctx,noise,trip;
    function envelope(src,at,level,duration,attack=.005){
        const env=ctx.createGain(),gain=env.gain;
        gain.setValueAtTime(.00001,at);
        gain.exponentialRampToValueAtTime(Math.max(.00002,level),at+attack);
        gain.exponentialRampToValueAtTime(.00001,at+attack+duration);
        src.connect(env);env.connect(trip.bus);
        src.start(at);src.stop(at+duration+attack+.015);
        src.onended=()=>{src.disconnect();env.disconnect();};
    }
    function note(hz,end,level,duration,delay=0,wave="sine",attack=.005){
        const at=ctx.currentTime+delay+.002,osc=ctx.createOscillator();
        osc.type=wave;osc.frequency.setValueAtTime(hz,at);
        osc.frequency.exponentialRampToValueAtTime(end,at+duration);
        envelope(osc,at,level,duration,attack);
    }
    function bell(hz,level=.14){
        note(hz,hz*.995,level,1.1);note(hz*2.71,hz*2.69,level*.35,.46);
    }
    function unlock(){
        ctx??=createContext();
        if(!ctx)return;
        if(ctx.state==="suspended")ctx.resume?.().catch(()=>{});

        if(!noise){
            noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
            const data=noise.getChannelData(0);
            for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        }
    }
    function snack(i,eating){
        unlock();
        if(!ctx)return;
        // Tongs and griddle hiss, candy spinner, popcorn popping. A paper
        // rustle and a short bite or crunch when the snack comes up.
        const at=ctx.currentTime;
        const peaks=eating?[.09,.05,.023]:[.058,.036,.027,.02];
        peaks.forEach((value,k)=>{
            const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
            const t=at+k*(i===2?.066:.044),d=i===0&&!eating?.36:.083;
            src.buffer=noise;filter.type="bandpass";filter.frequency.value=eating?[820,2100,3420][i]:[3880,1440,860][i];
            gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(value,t+.008);
            gain.gain.exponentialRampToValueAtTime(.0001,t+d);
            src.connect(filter);filter.connect(gain);gain.connect(ctx.destination);
            src.start(t,.19*k);src.stop(t+d);src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect();};
        });
        if(!eating)for(let k=0;k<3;k++){
            const osc=ctx.createOscillator(),gain=ctx.createGain(),t=at+.098*k;
            const hz=[970,454,330][i]*[1,1.26,1.5][k];
            osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(hz*[1,1.36,.41][i],t+.12);
            gain.gain.setValueAtTime(.035,t);gain.gain.exponentialRampToValueAtTime(.0001,t+.22);
            osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.22);
            osc.onended=()=>{osc.disconnect();gain.disconnect();};
        }
    }
    function begin(name){
        end();unlock();if(!ctx)return;
        const [type,base,level]=profiles[name];
        const bus=ctx.createGain(),motor=ctx.createOscillator(),hum=ctx.createGain();
        const wind=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),air=ctx.createGain();
        bus.gain.value=.29;bus.connect(ctx.destination);
        motor.type="triangle";motor.frequency.value=base;hum.gain.value=.0001;
        motor.connect(hum);hum.connect(bus);motor.start();
        wind.buffer=noise;wind.loop=true;
        filter.type="lowpass";filter.frequency.value=240;filter.Q.value=.75;
        air.gain.value=0;wind.connect(filter);filter.connect(air);air.connect(bus);wind.start();
        trip={type,base,level,bus,motor,hum,wind,filter,air,elapsed:0,next:0,beat:0,last:0,travel:0,clack:0,phase:0,lap:false};
        bell(type==="kart"?784:659);
    }
    function end(){
        if(!trip)return;
        const {bus,motor,wind}=trip,t=ctx.currentTime;
        bus.gain.cancelScheduledValues(t);
        bus.gain.setTargetAtTime(0,t,.018);
        wind.onended=()=>bus.disconnect();
        motor.stop(t+.12);wind.stop(t+.12);trip=null;
    }
    function horn(){
        if(trip?.type!=="kart"||ctx.currentTime<(trip.hornUntil||0))return;
        trip.hornUntil=ctx.currentTime+.24;
        note(578,415,.34,.21,0,"triangle");note(425,307,.117,.23,.112,"square");
    }
    function tune(s){
        const i=s.beat++%melody.length;
        if(!settings.musicOn||!settings.musicVolume)return;
        const f=329.63*2**(melody[i]/12),level=settings.musicVolume*.112;
        note(f,f*.995,level,.57,0,"triangle",.024);
        note(f*2,f*1.996,level*.31,.41,.01,"sine",.02);
        const b=82.41*2**(bass[Math.floor(i/3)]/12)*(i%3?3:1);
        note(b,b*.993,level*.81,.38,.01,"triangle");
    }
    function tick(dt,clock,velocity,finished=false){
        const s=trip;
        if(!s)return;
        s.elapsed+=dt;s.travel+=abs(velocity)*dt;
        const {elapsed:t,type}=s;
        if(t<s.last+.035&&(!finished||s.lap))return;
        s.last=t;
        let v=.38,wind=.19;
        const pulse=(rate,fn)=>{if(t>=s.next){s.next=t+rate;fn();}};
        if(type==="steel"||type==="timber"){
            v=clamp(velocity/19);wind=v;
            if(t<4){
                pulse(.75,()=>{note(190,79,.16,.11);note(960,675,.045,.086,.055);});
            }else if(s.travel>=s.clack){
                s.clack=s.travel+(v<.3?.63:2.12);
                const wood=type==="timber";
                note(wood?173:260,83,.19,.101,0,"triangle");
                note(wood?209:1250,wood?129:910,.075,.103,.043);
                if(v<.28)note(1759,1701,.036,.074,.021);
            }
        }else if(type==="kart"){
            v=finished?0:clamp(abs(velocity)/7);wind=v*.42;
            if(finished&&!s.lap){
                s.lap=true;
                for(const [i,hz] of [392,523,659,784].entries())note(hz,hz,.22,.52,.095*i,"triangle");
            }
            if(v>.08)pulse(.164-.087*v,()=>note(110,64,.082,.077,0,"triangle"));
        }else if(type==="organ"){
            pulse(.333,()=>tune(s));
            v=.17;wind=.09;
        }else if(type==="drop"||type==="lift"){
            const drop=type==="drop";
            v=drop?(clock<3||clock>15?0:.73):abs(sin(.11*clock))*.56;
            wind=drop&&clock>=18&&clock<19.56?1.26:.12;
            const phase=drop?(clock<3?0:clock<15?1:clock<18?2:clock<19.42?3:4):0;
            if(phase!==s.phase){
                if(phase===2)bell(1174,.08);
                if(phase===3)note(920,124,.19,.95,0,"triangle");
                if(phase===4){note(127,38,.44,.49);note(319,88,.19,.53,.04,"triangle");}
                s.phase=phase;
            }
            if(v>.1)pulse(.31,()=>note(162,91,.072,.11));
        }else if(type==="ship"||type==="pendulum"){
            const ship=type==="ship",swing=abs(cos(clock*(ship?.82:.8)));
            v=swing*(ship?1:clamp((clock-2)/12)*clamp((42-clock)/12));wind=v**2*.95;
            if(swing<.13)pulse(1,()=>{note(ship?314:198,ship?182:132,.11,.41,0,"triangle",.079);note(427,256,.038,.41,.076);});
        }else if(type==="wheel"||type==="cage"){
            const fast=type==="cage";
            v=fast?.64+.18*sin(2.1*clock):.17;wind=fast?.53:.11;
            pulse(fast?.38:1.55,()=>{note(155,99,.09,.13);note(fast?816:524,fast?729:376,.047,.31,.033,"triangle");});
        }else{
            const spin=type==="spin";
            v=.55+.3*sin(clock*(spin?1.5:1.05));wind=spin?.55:.54+.21*v;
            pulse(spin?.66:.84,()=>{
                note(spin?246:1740,spin?112:1720,.062,.14);
                note(spin?164:2420,spin?89:2350,.043,.15,.051);
            });
        }
        const now=ctx.currentTime;
        s.motor.frequency.setTargetAtTime(s.base*(.62+v*1.31)+1.4*sin(t*4),now,.057);
        s.hum.gain.setTargetAtTime(s.level*(.14+.68*v),now,.058);
        s.air.gain.setTargetAtTime(wind*.52,now,.095);
        s.filter.frequency.setTargetAtTime(190+wind*1300,now,.095);
    }
    return {unlock,snack,begin,end,tick,horn,destroy(){end();ctx?.close?.().catch(()=>{});}};
}
