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
