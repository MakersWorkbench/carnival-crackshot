// After npm run build, run node scripts/package-friend.mjs from the checkout.
// --check creates an isolated temporary copy, tests it and removes only that copy.
import {cp, copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rm, writeFile} from "node:fs/promises";
import {basename, dirname, extname, join, relative, resolve, sep} from "node:path";
import {fileURLToPath} from "node:url";
import {tmpdir} from "node:os";
import {spawn,execFileSync} from "node:child_process";
import {constants} from "node:fs";
import {createHash} from "node:crypto";
import {once} from "node:events";
import assert from "node:assert/strict";

const root=fileURLToPath(new URL("../",import.meta.url));
const check=process.argv.includes("--check");
const scratch=await mkdtemp(join(tmpdir(),"park-play-check-"));
const work=check ? scratch : dirname(root);
const out=join(work,"Carnival Crackshot - Play");
const read=name=>readFile(join(root,name),"utf8");
const write=(name,body)=>writeFile(join(out,name),body);
const copy=(from,to=from)=>copyFile(join(root,from),join(out,to));

// Only bundle an authenticated, installed x64 Node distribution if its
// matching MSI is available locally with the complete third-party notices.
async function bundleNode(){
    if(process.platform!=="win32"||process.arch!=="x64")return false;
    const probe=String.raw`
$ErrorActionPreference="Stop"
$env:PSModulePath=Join-Path $PSHOME "Modules"
$signature=Get-AuthenticodeSignature -LiteralPath $env:PARK_NODE
if($signature.Status -ne "Valid" -or $signature.SignerCertificate.Subject -notmatch 'CN=OpenJS Foundation,'){exit 1}
$product=Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*' | Where-Object { $_.DisplayName -eq "Node.js" -and $_.DisplayVersion -eq $env:PARK_VERSION } | Select-Object -First 1
$installer=New-Object -ComObject WindowsInstaller.Installer
$db=$installer.OpenDatabase($installer.ProductInfo($product.PSChildName,"LocalPackage"),0)
$view=$db.OpenView("SELECT * FROM Control")
$view.Execute()
while($record=$view.Fetch()){
    if($record.StringData(1) -eq "LicenseAgreementDlg" -and $record.StringData(3) -eq "ScrollableText"){
        $text=$record.StringData(10)
        if($text.Length -lt 100000 -or !$text.Contains("Copyright Node.js contributors")){exit 1}
        [Console]::Write([Convert]::ToBase64String([Text.Encoding]::GetEncoding(1252).GetBytes($text)))
        exit 0
    }
}
exit 1`;
    let license;
    try{
        const systemShell=join(process.env.SystemRoot,"System32","WindowsPowerShell","v1.0","powershell.exe");
        const data=execFileSync(systemShell,["-NoProfile","-NonInteractive","-Command",probe],{
            windowsHide:true,env:{...process.env,PARK_NODE:process.execPath,PARK_VERSION:process.versions.node},
            stdio:["ignore","pipe","pipe"],timeout:30000,maxBuffer:2e6
        });
        license=Buffer.from(data.toString().trim(),"base64");
        assert.ok(license.length>100000&&license.includes("Copyright Node.js contributors"));
    }catch{
        console.warn("No verified matching Windows runtime and license. Packaging with a Node.js prerequisite.");
        return false;
    }
    await mkdir(join(out,"runtime"));
    await copyFile(process.execPath,join(out,"runtime","node.exe"));
    await write("notices/node-license.rtf",license);
    await write("runtime/README.txt","Node.js "+process.version+" for Windows x64, OpenJS Foundation. See notices/node-license.rtf.\r\n");
    await write("Play Carnival.cmd",'@echo off\r\ncd /d "%~dp0"\r\n"runtime\\node.exe" "scripts\\play-local.mjs"\r\nif errorlevel 1 pause\r\n');
    return true;
}

async function assemble(){
    // A previous handoff may have been edited by its recipient. Never merge
    // into it or recursively delete it. Pick an explicit fresh destination.
    await lstat(join(root,"dist/index.html"));
    await mkdir(out);
    await mkdir(join(out,"scripts"));
    await mkdir(join(out,"notices"));
    const index=await read("dist/index.html");
    assert.match(index,/<title>Carnival Crackshot<\/title>/);
    const dist=join(root,"dist");
    const allowed=new Set([".js",".mjs",".glb",".ktx2",".bin",".wasm",".webp",".jpg",".png",".svg",".ogg",".mp3",".css",".woff2",".webmanifest"]);
    await cp(dist,join(out,"dist"),{recursive:true,filter:async src=>{
        const info=await lstat(src);
        assert.ok(!info.isSymbolicLink(),`Unexpected symlink in build: ${src}`);
        const parts=relative(dist,src).split(sep);
        if(src===dist)return true;
        if(parts.some(p=>p.startsWith(".")))return false;
        if(parts.length===1)return ["assets","basis","ambience","music","index.html","loader-bg.webp","manifest.webmanifest","og-image.jpg"].includes(parts[0]);
        if(parts[0]==="assets"&&/^.+-[\w-]{8}\.json$/.test(basename(src)))return true;
        if(/^index-[\w-]+\.js$/.test(basename(src))&&!index.includes(basename(src)))return false;
        return allowed.has(extname(src));
    }});
    const modules=["stats.mjs","wallet.mjs","snack-shop.mjs","arcade.mjs","big-top.mjs","bingo.mjs","prizes.mjs"];
    for(const file of [...modules,"HANDOFF.md","Play Carnival.cmd"])await copy(file);
    const api=(await read("leaderboard-api.mjs")).replace("process.env.SCORE_SECRET || ","");
    await write("leaderboard-api.mjs",api);
    const store=await read("leaderboard-store.mjs");
    const boundary=store.indexOf("export async function postgresStore(");
    assert.ok(boundary>0,"Check the file-store exports before packaging.");
    await write("leaderboard-store.mjs",store.slice(0,boundary));
    // Bind only to loopback, ignore database variables, and keep personal
    // scores outside the distributed directory on every platform.
    const server=(await read("server.mjs"))
        .replace("import { openStore }","import { homedir } from 'node:os';\nimport { fileStore }")
        .replace("Number(process.env.PORT) || 3000","4394")
        .replace("await openStore()",`fileStore(join(process.platform==="win32" && process.env.LOCALAPPDATA ?
          join(process.env.LOCALAPPDATA,"Carnival Crackshot Play") : join(homedir(),".carnival-crackshot-play"),"scores.json"))`)
        .replace(".listen(port, ()", ".listen(port, '127.0.0.1', ()")
        .replace("console.log(`Serving ${root} on ${port}`)","console.log(`Open http://127.0.0.1:${port}/?fps`)");
    assert.ok(server.includes("fileStore(join(")&&server.includes(".listen(port, '127.0.0.1'")&&server.includes("const port = 4394;"));
    await write("server.mjs",server);
    const launcher=(await read("scripts/play-local.mjs"))
        .replace('const port = "4393"', 'const port = "4394"')
        .replace('"Carnival Crackshot", "Edge"','"Carnival Crackshot Play", "Edge"');
    assert.ok(launcher.includes('"4394"')&&launcher.includes('"Carnival Crackshot Play"'));
    await write("scripts/play-local.mjs",launcher);

    for(const file of await readdir(root))if(/^(license|copying|notice)(\..*)?$/i.test(file))await copy(file);
    for(const [name,file] of [["playcanvas","LICENSE"],["cannon-es","LICENSE"],["meshoptimizer","LICENSE.md"]]){
        await copy("node_modules/"+name+"/"+file,"notices/"+name+".txt");
    }
    const apache=await read("node_modules/sharp/LICENSE");
    assert.match(apache,/Apache License\s+Version 2.0/);
    await write("notices/basis-universal.txt","Basis Universal transcoder · https://github.com/BinomialLLC/basis_universal\n\n"+apache);
    console.log("Prepared",out);
}

async function verify(folder,portable){
    // Use an OS-assigned port, without starting a browser or touching any
    // saved player account. Fail if any local dependencies are absent.
    const scriptPath=join(folder,"server.mjs"), source=await readFile(scriptPath,"utf8");
    await writeFile(scriptPath,source.replace("const port = 4394;","const port = 0;")
        .replace("createServer(async","const server = createServer(async")
        .replace("console.log(`Open http://127.0.0.1:${port}/?fps`)","console.log(server.address().port)"));
    const exe=portable?join(folder,"runtime","node.exe"):process.execPath;
    const child=spawn(exe,["server.mjs"],{cwd:folder,windowsHide:true,
        env:{...process.env,HOME:scratch,USERPROFILE:scratch,LOCALAPPDATA:scratch},stdio:["ignore","pipe","inherit"]});
    const exit=once(child,"exit");
    try{
        let text="";
        const port=await new Promise((ok,fail)=>{
            const timer=setTimeout(()=>fail(Error("Packaged server did not start in time.")),15000);
            timer.unref();
            child.stdout.on("data",chunk=>{
                text+=chunk;
                const m=text.match(/^([0-9]+)\r?$/m);
                if(m){clearTimeout(timer);ok(Number(m[1]));}
            });
            exit.then(()=>fail(Error("Packaged server exited early.")),fail);
        });
        const base="http://127.0.0.1:"+port;
        assert.equal(await (await fetch(base+"/health")).text(),"ok");
        const html=await (await fetch(base)).text();
        const script=html.match(/<script[^>]+src="([^"]+)"/)[1];
        assert.ok((await fetch(new URL(script,base),{method:"HEAD"})).ok);
        assert.ok((await fetch(base+"/api/board")).ok);
        const testPlayer={handle:"LocalCheck",token:"aa".repeat(12)};
        for(const endpoint of ["claim","account"]){
            const response=await fetch(base+"/api/"+endpoint,{method:"POST",body:JSON.stringify(testPlayer)});
            assert.equal(response.status,200);
        }
        for(const file of ["basis/basis.wasm.wasm","loader-bg.webp","manifest.webmanifest"]){
            assert.ok((await fetch(base+"/"+file,{method:"HEAD"})).ok,file);
        }
        console.log("Server, entry script, account, leaderboard, runtime assets and health check passed.");
    }finally{
        child.kill();
        await exit;
    }
}

async function zipAndVerify(portable){
    const name=basename(out), archive=join(scratch,name+".zip");
    const tar=process.platform==="win32"?join(process.env.SystemRoot,"System32","tar.exe"):"zip";
    const extracted=join(scratch,"round trip");
    await mkdir(extracted);
    if(process.platform==="win32"){
        execFileSync(tar,["-a","-cf",archive,name],{cwd:work,windowsHide:true});
        execFileSync(tar,["-xf",archive,"-C",extracted],{windowsHide:true});
    }else{
        execFileSync("zip",["-qr",archive,name],{cwd:work});
        execFileSync("unzip",["-q",archive,"-d",extracted]);
    }
    const folder=join(extracted,name);
    const checksum=async file=>createHash("sha256").update(await readFile(file)).digest("hex");
    let files=0;
    for(const file of await readdir(out,{recursive:true})){
        if(!(await lstat(join(out,file))).isFile())continue;
        assert.equal(await checksum(join(out,file)),await checksum(join(folder,file)),file);
        files++;
    }
    console.log("ZIP verified",files,"files,",Math.round((await lstat(archive)).size/1e6),"MB");
    await verify(folder,portable);
    if(!check){
        await copyFile(archive,out+".zip",constants.COPYFILE_EXCL);
        console.log("Ready",out+".zip");
    }
}

try{
    if(!check)await lstat(out+".zip").then(()=>{throw Error("ZIP already exists. Move it before building again.");},e=>{if(e.code!=="ENOENT")throw e;});
    await assemble();
    const portable=await bundleNode();
    console.log(portable?"Bundled verified Windows x64 Node runtime":"System Node.js required");
    await zipAndVerify(portable);
}finally{
    if(dirname(resolve(scratch))===resolve(tmpdir()) && basename(scratch).startsWith("park-play-check-")){
        await rm(scratch,{recursive:true});
    }
}
