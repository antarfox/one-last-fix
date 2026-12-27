#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const {spawnSync}=require("node:child_process");
const {createHash}=require("node:crypto");

const FORMATS={readme:[960,340],wide:[800,400],square:[1080,1080],post:[1080,1350],story:[1080,1920]};
const THEMES=new Set(["ember","mint","violet","paper"]);
const USAGE="Usage: node render-terminal.js --input dialogue.json --out terminal.gif [--preview preview.png] [--mp4 terminal.mp4] [--chrome /path/to/chromium]\nNode.js 18+ and a locally installed Chromium-compatible browser required. --mp4 additionally needs FFmpeg with libx264. No network access or installation is required.";
function fail(message){throw new Error(message);}
function parseArgs(args){
  if(args.includes("--help")||args.includes("-h"))return {help:true};
  const valid=new Set(["--input","--out","--preview","--mp4","--chrome"]),result={};
  for(let i=0;i<args.length;i++){
    const key=args[i];if(!valid.has(key)||Object.hasOwn(result,key))fail("Unknown or duplicate argument: "+key);
    if(i+1>=args.length||args[i+1].startsWith("--"))fail("Missing value for "+key);
    result[key]=args[++i];
  }
  if(!result["--input"]||!result["--out"])fail("Both --input and --out are required.");
  return result;
}
function str(value,label,max,{optional=false}={}){
  if(value===undefined&&optional)return "";
  if(typeof value!=="string"||value.length>max||/[\u0000-\u001f\u007f]/.test(value))fail(label+" must be a string of at most "+max+" characters without control characters.");
  return value;
}
function number(value,label,min,max,fallback){
  value=value===undefined?fallback:value;
  if(typeof value!=="number"||!Number.isFinite(value)||value<min||value>max)fail(label+" must be between "+min+" and "+max+".");
  return value;
}
function validate(input){
  if(!input||typeof input!=="object"||Array.isArray(input))fail("Input must be a JSON object.");
  const keys=new Set(["title","theme","format","speed","hold","chrome","rows"]);
  for(const key of Object.keys(input))if(!keys.has(key))fail("Unknown input field: "+key);
  const format=input.format===undefined?"readme":input.format,theme=input.theme===undefined?"ember":input.theme;
  if(!Object.hasOwn(FORMATS,format))fail("format must be readme, wide, square, post, or story.");
  if(!THEMES.has(theme))fail("theme must be ember, mint, violet, or paper.");
  if(input.chrome!==undefined&&typeof input.chrome!=="boolean")fail("chrome must be true or false.");
  if(!Array.isArray(input.rows)||input.rows.length<1||input.rows.length>8)fail("rows must have between 1 and 8 dialogue lines.");
  const rows=input.rows.map((row,i)=>{
    if(!row||typeof row!=="object"||Array.isArray(row)||Object.keys(row).some(key=>key!=="speaker"&&key!=="text"))fail("Invalid row "+(i+1)+".");
    const speaker=str(row.speaker,"Speaker on row "+(i+1),18).trim(),text=str(row.text,"Text on row "+(i+1),160);
    if(!speaker||!text.trim())fail("Speaker and text on row "+(i+1)+" must be nonempty.");
    return {speaker,text};
  });
  const [width,height]=FORMATS[format];
  return {title:input.title===undefined?"terminal":str(input.title,"title",70),theme,format,width,height,speed:number(input.speed,"speed",12,90,24),hold:number(input.hold,"hold",.3,5,2.5),chrome:input.chrome!==false,rows,displayName:""};
}
function executable(file){
  if(!file)return false;
  try{fs.accessSync(file,process.platform==="win32"?fs.constants.F_OK:fs.constants.X_OK);return fs.statSync(file).isFile();}catch(_){return false;}
}
function fromPath(names){
  for(const dir of (process.env.PATH||"").split(path.delimiter)){
    if(!dir)continue;
    for(const name of names){const file=path.join(dir,name);if(executable(file))return file;}
  }
  return null;
}
function chromePath(explicit){
  if(explicit){const file=path.resolve(explicit);if(!executable(file))fail("The --chrome executable is not available.");return file;}
  const configured=process.env.CHROME_PATH;
  if(configured&&executable(configured))return configured;
  const candidates=process.platform==="darwin"?[
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge"
  ]:process.platform==="win32"?[
    path.join(process.env.PROGRAMFILES||"C:\\Program Files","Google","Chrome","Application","chrome.exe"),
    path.join(process.env["PROGRAMFILES(X86)"]||"C:\\Program Files (x86)","Google","Chrome","Application","chrome.exe"),
    path.join(process.env.LOCALAPPDATA||"","Google","Chrome","Application","chrome.exe"),
    path.join(process.env["PROGRAMFILES(X86)"]||"C:\\Program Files (x86)","Microsoft","Edge","Application","msedge.exe")
  ]:["/usr/bin/chromium","/usr/bin/chromium-browser","/usr/bin/google-chrome","/usr/bin/google-chrome-stable","/usr/bin/microsoft-edge"];
  return candidates.find(executable)||fromPath(process.platform==="win32"?["chrome.exe","chromium.exe","msedge.exe"]:["google-chrome","chromium","chromium-browser","microsoft-edge","chrome"]);
}
function outputPath(file,extension){
  const full=path.resolve(file);
  if(path.extname(full).toLowerCase()!==extension)fail("Output must use extension "+extension+".");
  try{fs.lstatSync(full);fail("An output file already exists; choose a new name.");}catch(error){if(error.code!=="ENOENT")throw error;}
  if(!fs.statSync(path.dirname(full),{throwIfNoEntry:false})?.isDirectory())fail("Output directory does not exist.");
  return full;
}
function sha256(bytes){return createHash("sha256").update(bytes).digest("hex");}
function render(browser,spec,wantPreview,temp){
  for(const name of ["renderer.js","gif.js","headless.js"])fs.copyFileSync(path.join(__dirname,name),path.join(temp,name));
  fs.writeFileSync(path.join(temp,"input.js"),"globalThis.OLF_INPUT = "+JSON.stringify({spec,wantPreview})+";\n",{mode:0o600});
  // Only packaged local files can load. The separate input script is JSON data, not evaluated commands.
  fs.writeFileSync(path.join(temp,"render.html"),"<!doctype html><html><head><meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'\"></head><body><pre id=\"result\"></pre><script src=\"input.js\"></script><script src=\"gif.js\"></script><script src=\"renderer.js\"></script><script src=\"headless.js\"></script></body></html>",{mode:0o600});
  const args=["--headless=new","--disable-background-networking","--disable-sync","--disable-component-update","--disable-default-apps","--disable-extensions","--disable-client-side-phishing-detection","--disable-domain-reliability","--disable-features=MediaRouter,OptimizationHints","--metrics-recording-only","--no-first-run","--no-default-browser-check","--disable-gpu","--host-resolver-rules=MAP * ~NOTFOUND","--proxy-server=direct://","--user-data-dir="+path.join(temp,"profile"),"--dump-dom",pathToFileURL(path.join(temp,"render.html")).href];
  const run=spawnSync(browser,args,{encoding:"utf8",timeout:240000,maxBuffer:128*1024*1024,windowsHide:true});
  if(run.error)fail("Local browser could not finish the render ("+(run.error.code||"execution error")+").");
  if(run.status!==0)fail("Local browser rendering exited with code "+run.status+". Use a supported browser with its sandbox enabled.");
  const match=run.stdout.match(/<pre id="result">([^<]*)<\/pre>/);
  if(!match||!match[1])fail("No local render output. Check your browser supports headless Canvas.");
  let result;
  try{result=JSON.parse(match[1]);}catch(_){fail("The local browser returned invalid render metadata.");}
  if(!result.ok)fail("The local canvas renderer could not complete.");
  const gif=Buffer.from(result.gif,"base64");
  if(gif.subarray(0,6).toString()!=="GIF89a"||gif.readUInt16LE(6)!==spec.width||gif.readUInt16LE(8)!==spec.height)fail("Generated GIF dimensions could not be verified.");
  const preview=wantPreview?Buffer.from(result.preview,"base64"):null;
  if(preview&&(!preview.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||preview.readUInt32BE(16)!==spec.width||preview.readUInt32BE(20)!==spec.height))fail("Generated PNG dimensions could not be verified.");
  return {gif,preview,frames:result.frames,duration:result.duration};
}
function makeVideo(ffmpeg,gif,temp){
  const input=path.join(temp,"video-input.gif"),output=path.join(temp,"video.mp4");
  fs.writeFileSync(input,gif,{mode:0o600});
  const run=spawnSync(ffmpeg,["-nostdin","-hide_banner","-loglevel","error","-ignore_loop","1","-i",input,"-an","-vf","fps=25","-c:v","libx264","-pix_fmt","yuv420p","-movflags","+faststart","-n",output],{encoding:"utf8",maxBuffer:1024*1024,timeout:240000,windowsHide:true});
  if(run.error||run.status!==0)fail("Local MP4 conversion failed. FFmpeg with libx264 is required.");
  const bytes=fs.readFileSync(output);
  if(bytes.length<16||bytes.subarray(4,8).toString()!=="ftyp")fail("MP4 output could not be verified.");
  return bytes;
}
function main(){
  const options=parseArgs(process.argv.slice(2));
  if(options.help){console.log(USAGE);return;}
  const info=fs.statSync(options["--input"]);
  if(!info.isFile()||info.size>65536)fail("Input must be a regular JSON file under 64 KiB.");
  let input;try{input=JSON.parse(fs.readFileSync(options["--input"],"utf8"));}catch(_){fail("Invalid JSON input.");}
  const spec=validate(input);
  const output=outputPath(options["--out"],".gif"),previewPath=options["--preview"]?outputPath(options["--preview"],".png"):null,videoPath=options["--mp4"]?outputPath(options["--mp4"],".mp4"):null;
  const browser=chromePath(options["--chrome"]);if(!browser)fail("No local Chromium-compatible browser found. Pass --chrome with its executable; nothing is installed automatically.");
  const ffmpeg=videoPath?fromPath(process.platform==="win32"?["ffmpeg.exe"]:["ffmpeg"]):null;if(videoPath&&!ffmpeg)fail("--mp4 requires locally installed FFmpeg with libx264.");
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),"one-last-fix-"));
  try{
    const result=render(browser,spec,Boolean(previewPath),temp);
    const video=videoPath?makeVideo(ffmpeg,result.gif,temp):null;
    // Exclusive writes ensure the helper never overwrites existing files.
    fs.writeFileSync(output,result.gif,{flag:"wx"});
    if(previewPath)fs.writeFileSync(previewPath,result.preview,{flag:"wx"});
    if(videoPath)fs.writeFileSync(videoPath,video,{flag:"wx"});
    console.log(JSON.stringify({ok:true,gif:output,width:spec.width,height:spec.height,frames:result.frames,duration:Number(result.duration.toFixed(3)),bytes:result.gif.length,sha256:sha256(result.gif),markdown:"![Animated terminal dialogue](./"+encodeURIComponent(path.basename(output))+")",preview:previewPath,mp4:videoPath},null,2));
  }finally{fs.rmSync(temp,{recursive:true,force:true,maxRetries:3,retryDelay:100});}
}
try{main();}catch(error){console.error("One Last Fix: "+error.message);process.exitCode=1;}
