import {power,lamp,stack,blockX,toys} from "./big-top.mjs";

// Cabinet coordinates match the engraved 800 × 520 field. Only the occupied cabinet needs moving parts.
export function mechanism(site,parent,{part,group,brass,red,black,ivory,chrome,lights,trim,labels}){
 const {fw,fh,id}=site;
 const scale=Math.min(fw/800,fh/520);
 const stage=group(parent,"Mechanism");
 stage.setLocalPosition(site.x,site.cy,site.z+site.dir*(site.front-.114));
 stage.setLocalEulerAngles(0,site.dir===1?0:180,0);
 stage.setLocalScale(scale,scale,scale);
 function place(obj,x,y,z=10){obj.setLocalPosition((x-400)*fw/800/scale,(260-y)*fh/520/scale,z)}
 function body(m,x,y,z,w,h,d,type="box",e=stage){return part(e,m,x,y,z,w,h,d,type)}
 function stud(m,x,y,r,depth=12){
    const obj=body(m,0,0,0,r,depth,r,"cylinder");
    obj.setLocalEulerAngles(90,0,0);place(obj,x,y,depth/2);return obj;
 }
 const updates=[];
 if(id==="pegdrop"){
    for(let j=0;j<10;j++)for(let i=0;i<=10-j%2;i++)stud(brass,60+i*68+34*(j%2),64+j*40,12,10);
    for(let i=0;i<10;i++)place(body(brass,0,0,0,4,56,15),94+i*68,482);
    const puck=group(stage,"Enamel puck");
    for(const [m,r,z] of [[red,36,0],[brass,29,4],[black,16,8]])body(m,0,0,z,r,6,r,"cylinder",puck).setLocalEulerAngles(90,0,0);
    updates.push(s=>{
       const f=s.p*11,j=Math.min(10,Math.floor(f)),path=s.out?.path;
       const u=path?60+34*(path[j]+((path[j+1]??path[j])-path[j])*(f-j)):60+68*s.choice;
       place(puck,u,29+f*39-11*Math.abs(Math.sin(Math.PI*f)),16);
    });
 }
 if(id==="horses"){
    for(let j=0;j<5;j++){
       const horse=group(stage,"Derby runner");
       const shape=(m,x,y,z,w,h,d,angle=0)=>{const part=body(m,x,y,z,w,h,d,"sphere",horse);part.setLocalEulerAngles(0,0,angle);return part};
       const coat=[ivory,black,brass,red,chrome][j];
       shape(coat,0,0,0,45,21,16);shape(coat,18,10,0,14,30,13,-27);
       shape(coat,27,21,0,22,12,12,-26);shape(black,24,23,6,3,3,3);
       shape(black,-23,0,0,9,31,7,-42);
       shape(trim[j%4],0,8,7,19,14,7);shape(ivory,5,18,4,10,12,10);shape(trim[j%4],5,23,5,14,7,12);
       const legs=[-1,1].flatMap(a=>[-1,1].map(b=>shape(coat,a*13,-14,b*5,6,24,5,a*24)));
       updates.push(({p,out})=>{
          const q=out?Math.min(1,p*(j===out.winner?1:.78+j*.028)+.1*Math.sin(p*16+j*7)*Math.sin(p*Math.PI)):0;
          place(horse,110+530*q,55+j*69+3*Math.sin(p*150+j),18);
          legs.forEach((l,k)=>l.setLocalEulerAngles(0,0,Math.sin(p*138+k*3)*35));
       });
    }
 }
 if(id==="crane"){
    for(const [index,toy] of toys.entries()){
       const doll=group(stage,"Ticket bear"),fur=trim[toy.value===4?1:toy.value===8?0:3];
       const sew=(m,x,y,z,w,h,d)=>body(m,x,y,z,w,h,d,"sphere",doll);
       sew(fur,0,-13,0,53,55,31);
       sew(fur,0,14,4,62,46,36);
       for(const a of [-1,1]){
          sew(fur,23*a,29,4,22,21,15);sew(ivory,23*a,29,12,11,11,4);
          sew(black,11*a,18,22,6,7,5);sew(fur,22*a,-35,8,24,20,23);
          sew(fur,29*a,-10,0,18,35,20);
       }
       sew(ivory,0,8,21,20,14,6);sew(black,0,10,24,8,6,3);
       const tag=body(labels[toy.value],0,-17,18,30,1,26,"plane",doll);
       tag.setLocalEulerAngles(90,0,0);
       updates.push(({out,p})=>{
          const held=out?.target===index&&p>.28;
          const q=held?Math.min(out.slip?.33:1,Math.max(0,(p-.35)*1.65)):0;
          doll.enabled=!(held&&!out.slip&&p>.95);
          place(doll,toy.x+(118-toy.x)*q,toy.y+(110-toy.y)*q,held&&(!out.slip||q<.33)?36:6);
          doll.setLocalEulerAngles(0,0,held?Math.sin(25*p)*15:Math.sin(index*4)*12);
       });
    }
    const grip=group(stage,"Nickel grab");
    const fingers=[0,1,2].map(j=>{
       const arm=group(grip,"Tong");arm.setLocalEulerAngles(0,0,j*120);
       body(chrome,0,41,0,9,32,8,"box",arm);body(black,0,55,0,18,18,9,"sphere",arm);body(brass,0,55,0,13,13,12,"sphere",arm);
       return arm;
    });
    updates.push(s=>{
       const f=Math.max(0,Math.min(1,(s.p-.35)*1.65));
       place(grip,s.x+(118-s.x)*f,s.y+(110-s.y)*f,65);
       fingers.forEach((a,i)=>a.setLocalEulerAngles(0,0,i*120+f*50));
       const r=s.p>.24&&s.p<.93?.64:1;grip.setLocalScale(r,r,1);
    });
 }
 if(id==="striker"){
    const hammer=group(stage,"Hammer");
    body(brass,0,74,0,13,150,14,"cylinder",hammer);
    body(red,0,149,0,121,56,58,"cylinder",hammer).setLocalEulerAngles(0,0,90);
    for(const x of [-53,53])body(black,x,149,0,126/2,14,63,"cylinder",hammer).setLocalEulerAngles(0,0,90);
    place(hammer,636,437,40);
    const weight=body(lights[1],0,0,0,102,36,21);
    updates.push(s=>{place(weight,400,465-(s.hit??power(Math.floor(s.t)))*4,15);hammer.setLocalEulerAngles(0,0,s.hit!=null?74:-18)});
 }
 if(id==="wheel"){
    stud(brass,400,218,61,28);
    const pegs=Array.from({length:24},()=>stud(ivory,0,0,9,20));
    updates.push(({p,out})=>pegs.forEach((o,j)=>{
       const a=Math.PI*j/12+(out?(10*Math.PI-(out.slot+.5)*Math.PI/12)*(1-(1-p)**4):0);
       place(o,400+193*2*Math.sin(a),218-193*1.06*Math.cos(a));
    }));
 }
 if(id==="reels"){
    const knob=body(red,0,0,0,74,74,74,"sphere");
    updates.push(s=>place(knob,729,102+290*Math.sin(Math.PI*Math.min(1,s.p*3)),43));
 }
 if(id==="chase"){
    const glow=body(lights[0],0,0,0,29,29,16,"sphere");
    updates.push(s=>{const a=(s.out?.slot??lamp(s.t,s.serial))*Math.PI/16;place(glow,400+216*1.4374*Math.sin(a),258-216*Math.cos(a))});
 }
 if(id==="blocks"){
    const blocks=Array.from({length:3},()=>body(lights[2],0,0,0,41,53,10));
    updates.push(s=>{
       const row=s.times.length,rows=stack(s.times),last=rows.at(-1);
       blocks.forEach((b,j)=>{
          b.enabled=!s.out&&j<(last?last.right-last.left:3);
          place(b,198+(blockX(s.t,row)+j)*51,479-row*47,6);
       });
    });
 }
 if(id==="punch"){
    const slip=body(ivory,0,0,0,91,22,5);
    updates.push(s=>{slip.enabled=!!s.out;place(slip,128+s.choice%5*136,101+Math.floor(s.choice/5)*123,s.p*35)});
 }
 if(id==="oracle"){
    const gem=body(lights[1],0,0,0,28,28,13);place(gem,400,106);
    updates.push(s=>gem.setLocalEulerAngles(0,0,45+360*s.p));
 }
 return {stage,update(s){for(const f of updates)f(s)}};
}
