import {createServer} from "vite";
import {createRequire} from "node:module";
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH||"playwright");
const server=await createServer({server:{host:"127.0.0.1",port:5189}});
await server.listen();
const browser=await chromium.launch({channel:"chrome",args:["--enable-unsafe-swiftshader"]});
try{
const p=await browser.newPage({viewport:{width:960,height:540}});
p.setDefaultTimeout(90000);
p.on("pageerror",e=>console.log("ERROR",e.message));
await p.route("**/api/**",r=>r.abort());
await p.goto(server.resolvedUrls.local[0]+"?debug");
await p.locator("#handle").fill("OfflineTest");await p.locator("#card-ok").click();
for(const id of ["duckpin","broadside"]){
    await p.evaluate(async id=>{
        const a=window.__crackshot,b=a.rings.find(r=>r.id===id);
        await b.loaded;
        a.player.x=b.x;a.player.z=55;window.gameUnderTest=b;
    },id);
    await p.waitForTimeout(650);await p.keyboard.press("e");await p.locator("#card-ok").click();
    await p.waitForTimeout(700);
    await p.screenshot({path:"../Assets/Booth/Row Four/"+id+".jpg"});
    await p.mouse.move(480,270);await p.mouse.down();await p.waitForTimeout(580);await p.mouse.up();
    console.log(id,await p.evaluate(()=>{
        const b=window.gameUnderTest,first=b.stats;
        for(let i=0;i<32&&b.state==="playing";i++){
            b.charge();b.tick(.5);b.release(b.eye,b.look);
            for(let j=0;j<180;j++)b.tick(1/30);
        }
        return {first,final:b.stats,state:b.state};
    }));
    await p.keyboard.press("Escape");await p.waitForTimeout(500);
}
}finally{await browser.close();await server.close();}
