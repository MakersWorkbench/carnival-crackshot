import {MACHINES,stack,fortunes,power,lamp,blockX} from "./big-top.mjs";


const labels={drums:"Spin",pegdrop:"Drop",wheel:"Spin",striker:"Swing",horses:"Start race",oracle:"Read fortune",blocks:"Lock",chase:"Stop",crane:"Drop",reels:"Pull",punch:"Punch"};
const limit=(x,n)=>Math.min(n,Math.max(0,x));
export function controls(audio,scores){
 const host=document.createElement("div"),shadow=host.attachShadow({mode:"open"});
 shadow.innerHTML=`<style>
 :host{position:fixed;inset:0;display:block;background:linear-gradient(#13091499,transparent 13%,transparent 79%,#100913cf);z-index:99999;color:#ffedbd;font:700 16px system-ui;touch-action:none}
 :host([hidden]),[hidden]{display:none}
 canvas{position:absolute;cursor:pointer;opacity:0}
 section{position:absolute;left:2%;right:2%;top:0;pointer-events:none}
 section:last-child{top:auto;bottom:0;justify-content:center}
 button{pointer-events:auto}
 span,output{background:#1d142cf2;border:1px solid #f1bd6c;border-radius:7px;padding:7px 13px;text-align:center}
 output{font-size:clamp(12px,2.1vh,20px);max-width:65%;white-space:pre-line}
 @media(max-width:630px){section:last-child{flex-wrap:wrap}output{max-width:100%;width:100%;padding:4px}button{padding:6px!important}}
 section{display:flex;gap:8px;align-items:center;justify-content:space-between;margin:6px 0}
 button{background:#ffca53;color:#221328;border:none;border-radius:12px;font:900 clamp(14px,2vw,20px) system-ui;padding:10px 16px;cursor:pointer}
 button:disabled{opacity:.55}#exit{background:#42254e;color:#fff}
 nav{position:absolute;top:9px;left:50%;transform:translateX(-50%);display:flex;gap:4px}
 nav button{font-size:14px;padding:6px 9px;border:2px solid transparent;color:white;text-shadow:0 1px 3px black}
 nav button[aria-pressed=true]{border-color:white;box-shadow:0 0 9px gold}
 @media(max-width:620px){nav{top:54px}}
 </style><nav hidden></nav><section><span></span><button id="exit">Leave ×</button></section><canvas width="800" height="700"></canvas><section><output></output><button id="bank" hidden>Bank 6</button><button id="go"></button></section>`;
 document.body.append(host);host.hidden=true;
 const el=q=>shadow.querySelector(q),board=el("canvas"),go=el("#go"),bank=el("#bank");
 const betsUI=el("nav");
 for(const [i,name] of ["♥ Red","♦ Blue","♣ Jade","★ Gold"].entries()){
    const b=document.createElement("button");b.textContent=name;b.style.background=["#bf213b","#1269a1","#047659","#b47704"][i];
    b.onclick=()=>{if(!s.busy&&!s.out){s.choice=i;draw();sound("cardClick")}};
    betsUI.append(b);
 }
 let s=null,drag=null;
 const sound=(name,vel=.6)=>audio.sfx(name,{vel});
 function reset(site){
    const {id,station}=site;
    const bets=[null,null,null];bets[station]=0;
    s={id,station,bets,choice:id==="pegdrop"?5:id==="drums"?station:0,x:400,y:240,t:0,p:0,times:[],pot:scores()?.account?.wallet?.pot??20};
    draw();
 }
 function draw(){
    const m=MACHINES[s.id];
    betsUI.hidden=s.id!=="wheel";
    if(!betsUI.hidden)Array.from(betsUI.children).forEach((b,i)=>b.setAttribute("aria-pressed",String(i===s.choice)));
    el("span").textContent=""+(s.out&&s.p<1?s.before:scores()?.account?.wallet?.balance??0)+" tickets";
    go.textContent=s.busy?"Please wait…":s.out?"Play again · "+m.price+" tickets":s.running?s.offer?"Risk for 24":labels[s.id]:"Play · "+m.price+" tickets";
    if(s.id==="horses"&&s.running&&!s.busy){
       const seats=s.bets.filter(n=>n!==null).length;
       go.textContent="Race • "+seats*m.stake+" total ("+(seats-1)*m.stake+" more)";
       s.message="One wallet • 5 per seat • tap station to join/remove • pick lane";
    }
    go.disabled=!!(s.busy||s.out&&s.p<1||s.hit!=null);
    bank.hidden=!s.offer||s.busy;
    const net=s.out?s.out.tickets-m.stake*(s.out.seats??1):0;
    const result=s.out&&s.p===1;
    const hint=s.message||(s.id==="drums"?"Drum "+(s.choice+1)+" • "+m.hint:s.id==="wheel"?"Choose above • drag down to spin":m.hint);
    const winner=s.id==="horses"&&result?"Horse "+(s.out.winner+1)+" wins  •  ":"";
    const text=result?winner+s.out.tickets+" tickets   •   Net "+(net>0?"+":"")+net+(s.id==="oracle"?"\n"+hint:""):hint+"\n"+m.sign;
    const info=el("output");
    if(info.textContent!==text)info.textContent=text;
 }
 function leave(){
    if(s?.busy)return;
    if(s?.running&&!s.out&&!s.warn){s.warn=true;s.message="Leave again to forfeit your stake";draw();return}
    if(s?.speech)window.speechSynthesis?.cancel();
    s=null;host.hidden=true;drag=null;
 }
 async function send(start){
    const r=s;r.busy=true;r.message="";draw();
    let reply;
    try{reply=await scores()?.playArcade(r.id,start?{start:true}:{serial:r.serial,choice:r.choice,bets:r.bets,x:r.x,y:r.y,times:r.times})}catch{}
    if(s!==r)return;
    r.busy=false;
    if(!reply?.ok){r.message=reply?.error||"Ticket desk unavailable";r.running=false;r.offer=false;draw();return}
    const out=reply.result.outcome;
    if(start){
       Object.assign(r,out,{running:true,before:reply.wallet.balance,t:0});
       sound("roundStart");
    }else{
       r.out=out;r.running=false;r.offer=false;r.p=0;
       sound(r.id==="punch"?"ticketPrint":r.id==="horses"?"roundStart":"windup");
       if(r.id==="oracle"&&window.speechSynthesis){
          r.speech=new SpeechSynthesisUtterance(fortunes[out.card]);r.speech.rate=.9;
          window.speechSynthesis.speak(r.speech);
       }
    }
    draw();
 }
 function action(){
    if(!s||go.disabled)return;
    if(!s.running){reset(s);send(true);return}
    s.warn=false;s.message="";
    if(s.offer){s.offer=false;s.t=0;draw();return}
    const t=Math.floor(s.t);
    if(s.id==="striker"){
       s.times.push(t);s.hit=power(t);s.pause=.52;
       sound(s.hit>=97?"roundStart":"scorePop");draw();return;
    }
    if(s.id==="chase")s.times.push(t);
    if(s.id==="blocks"){
       s.times.push(t);s.t=0;
       const row=stack(s.times).at(-1);
       audio.sfx("blockSlam",{row:s.times.length});
       if(row.right<=row.left)sound("ballFloor",.45);
       if(row.right>row.left&&s.times.length<10){
          sound("scorePop");
          if(s.times.length===6){s.offer=true;s.message="Take 6 now or risk them for 24"}
          draw();return;
       }
    }
    send(false);
 }
 function coords(e){
    const b=board.getBoundingClientRect();
    return [limit(Math.round(800*(e.clientX-b.left)/b.width),799),limit(Math.round(520*(e.clientY-b.top)/b.height),519)];
 }
 function move(e){
    if(!s?.running||s.busy)return;
    const [x,y]=coords(e);
    if(s.id==="pegdrop")s.choice=limit(Math.round((x-60)/68),10);
    if(s.id==="crane"){s.x=x;s.y=y}
 }
 board.onpointerdown=e=>{
    if(!s?.running||s.busy||s.offer||s.hit!=null)return;
    board.setPointerCapture(e.pointerId);
    const [x,y]=coords(e);move(e);drag=null;
    if(s.id==="drums")s.choice=limit(Math.floor(x/200),3);
    if(s.id==="horses"){
       if(y<360){
          s.choice=limit(Math.floor((y-20)/69),4);s.bets[s.station]=s.choice;
       }
       else{
          const i=limit(Math.round((x-176)/224),2);
          if(s.station===i&&s.bets.some((b,j)=>b!==null&&i!==j)){
             s.bets[i]=null;s.station=s.bets.findIndex(b=>b!==null);
          }else{
             if(s.bets[i]===null && s.before<MACHINES.horses.stake*s.bets.filter(v=>v!==null).length){sound("buzzer");return}
             s.station=i;s.bets[i]??=0;
          }
          s.choice=s.bets[s.station];
       }
       sound("cardClick");return;
    }
    if(s.id==="crane")return;
    if(["wheel","pegdrop","reels","drums"].includes(s.id)){drag=y;return}
    if(s.id==="punch")s.choice=limit(Math.round((x-128)/136),4)+5*limit(Math.round((y-69)/123),3);
    action();
 };
 board.onpointermove=e=>{if(e.buttons)move(e)};
 board.onpointerup=e=>{
    if(drag!==null&&s?.running&&(s.id==="pegdrop"||coords(e)[1]-drag>30))action();
    drag=null;
 };
 el("#exit").onclick=leave;go.onclick=action;bank.onclick=()=>send(false);
 function key(e){
    if(!s)return false;
    e.preventDefault();
    const k=e.code;
    if(e.repeat&&!k.startsWith("Arrow"))return true;
    if(k==="Escape"||k==="KeyQ")leave();
    else if(k==="Space"||k==="Enter")action();
    else if(s.running&&!s.busy){
       const dx=+(k==="ArrowRight")-+(k==="ArrowLeft"),dy=+(k==="ArrowDown")-+(k==="ArrowUp");
       s.x=limit(s.x+dx*15,799);s.y=limit(s.y+dy*15,519);
       s.choice=limit(s.choice+dx+dy*(s.id==="punch"?5:1),({drums:3,horses:4,punch:19,wheel:3,pegdrop:10})[s.id]??0);
       if(s.id==="horses")s.bets[s.station]=s.choice;
       if(k==="KeyB"&&s.offer)send(false);
    }
    return true;
 }
 function tick(dt){
    if(!s||s.busy)return;
    if(s.hit!=null){
       if((s.pause-=dt)<=0){
          delete s.hit;s.t=0;
          if(s.times.length===3){send(false);return}
       }
    }else if(!s.offer)s.t=(s.t+dt*1000)%60000;
    if(s.running&&s.id==="crane"&&s.t>=15000){send(false);return}
    if(s.out&&s.p<1){
       s.p=Math.min(1,s.p+dt/(({pegdrop:2.4,drums:3.6,wheel:4,horses:5,crane:3,reels:2.8,oracle:3})[s.id]??.84));
       const beat=Math.floor(({drums:60*(1-(1-s.p)**4),wheel:120*(1-(1-s.p)**4),pegdrop:s.p*11,horses:s.p*35,reels:s.p*23,crane:s.p*10})[s.id]??0);
       if(beat!==s.beat){sound("tick",.38);s.beat=beat}
       if(s.p===1){
          const n=s.out.tickets;
          sound(n>=14?"winBig":n?"winSmall":"buzzer");
          if(n)sound("ticketPrint",.35);
          if(s.id==="oracle"){
             const k="cc-fortunes-"+scores().handle;
             try{const cards=new Set(JSON.parse(localStorage.getItem(k)||"[]"));cards.add(s.out.card);localStorage.setItem(k,JSON.stringify([...cards]));s.message=fortunes[s.out.card]+" • "+cards.size+"/"+fortunes.length}catch{}
          }
       }
    }else if(s.running&&["chase","blocks"].includes(s.id)){
       const beat=s.id==="chase"?lamp(s.t,s.serial):blockX(s.t,s.times.length);
       if(s.beat!==beat){sound("tick",.28);s.beat=beat}
    }
    draw();
 }
 return {get state(){return s},fit(w,h){
    board.style.cssText="width:"+w+"px;height:"+h+"px;left:calc(50% - "+w/2+"px);top:calc(48% - "+h/2+"px)";
 },get active(){return !!s},enter(site){
    document.exitPointerLock?.();host.hidden=false;reset(site);scores()?.refreshAccount?.().catch(()=>{});
 },key,tick,destroy(){if(s?.speech)window.speechSynthesis?.cancel();s=null;host.remove()}};
}
