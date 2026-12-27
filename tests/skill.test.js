const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {spawnSync}=require("node:child_process");
const skill=path.resolve(__dirname,"../skills/one-last-fix");
const cli=path.join(skill,"scripts","render-terminal.js");
const sample=JSON.parse(fs.readFileSync(path.join(skill,"assets","example.json"),"utf8"));
function invoke(args){return spawnSync(process.execPath,[cli,...args],{encoding:"utf8",timeout:260000});}
function withTemp(fn){const dir=fs.mkdtempSync(path.join(os.tmpdir(),"olf-test-"));try{return fn(dir);}finally{fs.rmSync(dir,{recursive:true,force:true,maxRetries:3});}}
test("portable skill metadata and packaged helper",()=>{
 const docs=fs.readFileSync(path.join(skill,"SKILL.md"),"utf8");
 assert.match(docs,/^---\nname: one-last-fix\ndescription: .+\n---\n/);
 for(const file of ["scripts/renderer.js","scripts/gif.js","scripts/headless.js","references/input.md","assets/example.json"])assert.ok(fs.statSync(path.join(skill,file)).isFile());
 const help=invoke(["--help"]);assert.equal(help.status,0);assert.match(help.stdout,/--input dialogue.json/);
});
test("rejects invalid input without opening a browser or writing output",()=>withTemp(dir=>{
 const input=path.join(dir,"input.json"),out=path.join(dir,"terminal.gif");
 fs.writeFileSync(input,JSON.stringify({...sample,rows:[]}));
 const run=invoke(["--input",input,"--out",out]);
 assert.notEqual(run.status,0);assert.match(run.stderr,/rows must have between/);assert.equal(fs.existsSync(out),false);
}));
test("does not overwrite an existing file",()=>withTemp(dir=>{
 const input=path.join(dir,"input.json"),out=path.join(dir,"terminal.gif");fs.writeFileSync(input,JSON.stringify(sample));fs.writeFileSync(out,"existing");
 const run=invoke(["--input",input,"--out",out]);
 assert.notEqual(run.status,0);assert.match(run.stderr,/already exists/);assert.equal(fs.readFileSync(out,"utf8"),"existing");
}));
test("standalone skill render is deterministic in this browser environment",{skip:process.env.OLF_TEST_RENDER!=="1",timeout:520000},()=>withTemp(dir=>{
 const isolated=path.join(dir,"one-last-fix");fs.cpSync(skill,isolated,{recursive:true});
 const helper=path.join(isolated,"scripts","render-terminal.js"),input=path.join(isolated,"assets","example.json");
 const out1=path.join(dir,"first.gif"),out2=path.join(dir,"second.gif"),preview=path.join(dir,"preview.png");
 function render(out,extra=[]){const run=spawnSync(process.execPath,[helper,"--input",input,"--out",out,...extra],{encoding:"utf8",timeout:260000});assert.equal(run.status,0,run.stderr);return JSON.parse(run.stdout);}
 const first=render(out1,["--preview",preview]),second=render(out2);
 assert.equal(first.width,960);assert.equal(first.height,340);assert.ok(first.frames>1);assert.equal(first.sha256,second.sha256);
 assert.deepEqual(fs.readFileSync(out1),fs.readFileSync(out2));assert.equal(fs.readFileSync(preview).readUInt32BE(16),960);
}));
test("terminal chrome and speaker labels share symmetrical horizontal insets",()=>{
 require(path.join(skill,"scripts","renderer.js"));
 const renderer=globalThis.OneLastFixRenderer;
 for(const [width,height] of [[960,340],[800,400],[1080,1080],[1080,1350],[1080,1920]]){
  const spec={width,height,theme:"ember",title:"terminal",chrome:true,speed:24,hold:2.5,rows:[{speaker:"dev",text:"Ready?"},{speaker:"terminal",text:"Done."}]};
  const texts=[],dots=[],noop=()=>{};
  const ctx={save:noop,restore:noop,setTransform:noop,beginPath:noop,roundRect:noop,clip:noop,rect:noop,fillRect:noop,fill:noop,measureText:s=>({width:s.length*10}),fillText:(s,x,y)=>texts.push({s,x,y}),arc:(x,y,r)=>dots.push({x,y,r})};
  const timeline=renderer.getTimeline(spec),layout=renderer.computeLayout(ctx,spec,timeline);
  renderer.draw(ctx,spec,timeline,layout,timeline.duration-.01);
  assert.equal(layout.x-layout.frameX,layout.stacked?36:24);
  assert.equal(layout.footerH,layout.stacked?48:32);
  assert.ok(Math.abs(dots[0].x-dots[0].r-layout.x)<1e-9);
  assert.equal(texts.find(t=>t.s==="dev:").x,layout.x);
  assert.equal(texts.find(t=>t.s.includes("TERMINAL DIALOGUE")).x,layout.x);
  assert.equal(texts.find(t=>t.s==="● LIVE").x,960-layout.x);
  assert.equal(texts.find(t=>t.s==="02 / 02").x,960-layout.x);
  assert.equal(layout.textX+layout.available,960-layout.x);
 }
});
test("cursor is exactly three output pixels and preserves speaker/theme accents",()=>{
 require(path.join(skill,"scripts","renderer.js"));
 const renderer=globalThis.OneLastFixRenderer;
 const noop=()=>{};
 for(const theme of Object.keys(renderer.themes)){
  const colors=renderer.themes[theme].colors;
  assert.equal(colors.length,9);
  for(const [width,height] of [[960,340],[800,400],[1080,1080],[1080,1350],[1080,1920]]){
   const spec={width,height,theme,title:"terminal",chrome:true,speed:24,hold:2.5,rows:[{speaker:"dev",text:"Ready?"},{speaker:"terminal",text:"Done."}]};
   const rects=[];
   const ctx={save:noop,restore:noop,setTransform:noop,beginPath:noop,roundRect:noop,clip:noop,rect:noop,fill:noop,arc:noop,fillText:noop,measureText:s=>({width:s.length*10}),fillRect(x,y,w,h){if([colors[4],colors[7]].includes(this.fillStyle))rects.push({x,w,color:this.fillStyle});}};
   const timeline=renderer.getTimeline(spec),layout=renderer.computeLayout(ctx,spec,timeline);
   for(const time of [0,.3,1.2]){
    rects.length=0;renderer.draw(ctx,spec,timeline,layout,time);
    assert.equal(rects.length,1);
    assert.equal(rects[0].color,time===1.2?colors[7]:colors[4]);
    assert.ok(Math.abs(rects[0].w*layout.scale-3)<1e-9);
    assert.ok(Math.abs(rects[0].x*layout.scale-Math.round(rects[0].x*layout.scale))<1e-9);
   }
  }
 }
});
