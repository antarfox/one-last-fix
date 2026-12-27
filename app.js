(() => {
  "use strict";
  if (new URLSearchParams(location.search).get("theme")==="bento") document.documentElement.classList.add("theme-bento");
  const $ = (id) => document.getElementById(id);
  const preview=$("preview"),ctx=preview.getContext("2d",{alpha:false});
  const presets={
    fix:[["dev","Ready to run the tests?"],["terminal","All checks passed."],["dev","Let’s ship."],["terminal","Deployment complete."]],
    build:[["dev","Starting build."],["terminal","Compiling assets…"],["dev","Any errors?"],["terminal","Build succeeded."]],
    hello:[["dev","Hello, terminal."],["terminal","Hello, human."],["dev","What are we building today?"],["terminal","Something worth shipping."]]
  };
  const {themes,setFont,getTimeline,computeLayout,draw,framePlan}=OneLastFixRenderer;
  const copyPreset=(name)=>presets[name].map(([speaker,text])=>({speaker,text}));
  const model={displayName:"",githubName:"",title:"~/workspace — terminal",rows:copyPreset("fix"),theme:"ember",width:960,height:340,speed:24,hold:2.5,chrome:true};
  let timeline,layout,playhead=0,playing=!matchMedia("(prefers-reduced-motion: reduce)").matches,lastTime=null,exporting=false,abortExport=false;
  setFont(getComputedStyle(document.documentElement).getPropertyValue("--u-font").trim());
  function updateTime(){
    $("scrub").value=String(Math.round(playhead/timeline.duration*1000));
    $("time-label").textContent=playhead.toFixed(1)+" / "+timeline.duration.toFixed(1)+"s";
    $("play").textContent=playing?"Ⅱ":"▶";
    $("play").setAttribute("aria-label",playing?"Pause preview":"Play preview");
  }
  function render(){draw(ctx,model,timeline,layout,playhead);updateTime();}
  function refresh({restart=true}={}){
    timeline=getTimeline(model);
    if(preview.width!==model.width||preview.height!==model.height){preview.width=model.width;preview.height=model.height;}
    layout=computeLayout(ctx,model,timeline);
    if(restart)playhead=0;else playhead=Math.min(playhead,timeline.duration);
    lastTime=null;
    const formatNames={"960x340":"README","800x400":"Wide","1080x1080":"Square","1080x1350":"Post","1080x1920":"Story"};
    $("size-label").textContent=(formatNames[model.width+"x"+model.height]||"Custom")+" · "+model.width+" × "+model.height;
    $("format-hint").textContent=model.height>=model.width?"For social posts and Stories, video is often accepted more reliably. Platforms may convert or reject GIF uploads.":"GIF is the default for GitHub README images. Video export depends on your browser.";
    $("speed-value").textContent=model.speed+" chars/s";
    $("speed").setAttribute("aria-valuetext",model.speed+" characters per second");
    render();
  }
  function tick(now){
    if(playing){if(lastTime!==null)playhead=(playhead+Math.min(.25,(now-lastTime)/1000))%timeline.duration;lastTime=now;render();}else lastTime=null;
    requestAnimationFrame(tick);
  }
  function setPlaying(value){playing=value;lastTime=null;render();}
  function editRows(){
    const container=$("rows");container.textContent="";
    model.rows.forEach((row,i)=>{
      const wrapper=document.createElement("div");wrapper.className="row";
      const num=document.createElement("span");num.className="row-num";num.textContent=String(i+1).padStart(2,"0");
      const fields=document.createElement("div");fields.className="row-fields";
      const speaker=document.createElement("input");speaker.type="text";speaker.className="speaker u-control u-control--embedded";speaker.maxLength=18;speaker.spellcheck=false;speaker.value=row.speaker;speaker.placeholder="Speaker";speaker.setAttribute("aria-label","Speaker "+(i+1));
      const message=document.createElement("textarea");message.className="u-control u-control--embedded";message.value=row.text;message.maxLength=160;message.rows=2;message.placeholder="Type a line…";message.spellcheck=false;message.setAttribute("aria-label","Dialogue line "+(i+1));
      speaker.addEventListener("input",()=>{row.speaker=speaker.value;refresh();});message.addEventListener("input",()=>{row.text=message.value;refresh();});
      fields.append(speaker,message);
      const actions=document.createElement("div");actions.className="row-controls";
      const button=(label,caption,fn,disabled=false,extra="")=>{const el=document.createElement("button");el.type="button";el.textContent=caption;el.setAttribute("aria-label",label);el.title=label;el.disabled=disabled;el.className="u-button u-button--small "+extra;el.addEventListener("click",fn);return el;};
      actions.append(
        button("Move line "+(i+1)+" up","↑",()=>{[model.rows[i-1],model.rows[i]]=[model.rows[i],model.rows[i-1]];editRows();refresh();},i===0),
        button("Move line "+(i+1)+" down","↓",()=>{[model.rows[i],model.rows[i+1]]=[model.rows[i+1],model.rows[i]];editRows();refresh();},i===model.rows.length-1),
        button("Remove line "+(i+1),"×",()=>{model.rows.splice(i,1);editRows();refresh();},model.rows.length===1,"remove")
      );
      wrapper.append(num,fields,actions);container.append(wrapper);
    });
    $("count").textContent=model.rows.length+"/8";$("add").disabled=model.rows.length>=8;
  }
  function selectTheme(name){
    model.theme=name;document.querySelectorAll("[data-theme]").forEach(el=>{const selected=el.dataset.theme===name;el.classList.toggle("selected",selected);el.setAttribute("aria-pressed",String(selected));});refresh({restart:false});
  }
  function selectPreset(name){
    model.rows=copyPreset(name);if(model.displayName.trim())model.rows[0].speaker=model.displayName.trim();document.querySelectorAll("[data-preset]").forEach(el=>{const selected=el.dataset.preset===name;el.classList.toggle("active",selected);el.setAttribute("aria-pressed",String(selected));});editRows();refresh();
  }
  function progress(pct,label){$("progress").value=pct;$("progress-label").textContent=label;}
  function setStatus(message){$("export-status").textContent=message;}
  const nextPaint=()=>new Promise(resolve=>setTimeout(resolve,0));
  const videoTypes=typeof MediaRecorder!=="undefined"&&typeof HTMLCanvasElement.prototype.captureStream==="function"?
    ["video/mp4;codecs=avc1.42002A","video/mp4;codecs=avc1.4d002a","video/mp4;codecs=avc1","video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].filter(type=>MediaRecorder.isTypeSupported(type)):[];
  function videoLabel(){return videoTypes.length?(videoTypes[0].startsWith("video/mp4")?"↓ Export MP4":"↓ Export WebM"):"Video unavailable";}
  function resetExportButtons(){$("export").disabled=false;$("export").textContent="↓ Export GIF";$("video-export").disabled=!videoTypes.length;$("video-export").textContent=videoLabel();}
  function saveBlob(blob,filename){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  function sizeLabel(blob){return blob.size<1024*1024?(blob.size/1024).toFixed(0)+" KB":(blob.size/1024/1024).toFixed(1)+" MB";}
  async function exportVideo(){
    if(exporting){abortExport=true;setStatus("Cancelling export…");return;}
    if(!videoTypes.length){setStatus("Video recording is not supported by this browser. GIF export remains available.");return;}
    if(!model.rows.some(r=>r.text.trim())){setStatus("Add at least one dialogue line before exporting.");return;}
    exporting=true;abortExport=false;
    const data={...model,rows:model.rows.map(r=>({...r}))},tl=getTimeline(data);
    const canvas=document.createElement("canvas");canvas.width=data.width;canvas.height=data.height;const c=canvas.getContext("2d",{alpha:false});
    const lo=computeLayout(c,data,tl);draw(c,data,tl,lo,0);
    let stream,recorder;
    $("video-export").textContent="Cancel video";$("export").disabled=true;document.querySelector(".progress-wrap").hidden=false;
    setStatus("Recording one loop locally. Keep this tab visible.");progress(0,"0%");
    try{
      stream=canvas.captureStream(30);
      for(const type of videoTypes){try{recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:3500000});break;}catch(_){}}
      if(!recorder)throw new Error("Unsupported video encoding");
      const chunks=[];let error=null;
      const stopped=new Promise(resolve=>{
        recorder.addEventListener("dataavailable",e=>{if(e.data.size)chunks.push(e.data);});
        recorder.addEventListener("error",e=>{error=e.error||new Error("Video recording failed");resolve();},{once:true});
        recorder.addEventListener("stop",resolve,{once:true});
      });
      recorder.start(500);
      const start=performance.now();
      // Time-based recording of the local canvas, not the user's screen or microphone.
      while(true){
        if(abortExport||error)break;
        const time=Math.min(tl.duration,(performance.now()-start)/1000);
        draw(c,data,tl,lo,time);
        const pct=Math.round(time/tl.duration*100);progress(pct,pct+"%");
        if(time>=tl.duration)break;
        await new Promise(resolve=>setTimeout(resolve,1000/30));
      }
      if(recorder.state!=="inactive")recorder.stop();
      await stopped;
      if(abortExport)throw new Error("Cancelled");
      if(error)throw error;
      const type=recorder.mimeType||chunks[0]?.type||videoTypes[0],ext=type.startsWith("video/mp4")?"mp4":"webm";
      const blob=new Blob(chunks,{type:type.split(";")[0]});
      if(!blob.size)throw new Error("Empty video");
      const filename="terminal."+ext;saveBlob(blob,filename);
      setStatus("Exported "+filename+" · "+sizeLabel(blob)+" · one loop");
    }catch(error){setStatus(error.message==="Cancelled"?"Export cancelled.":"Video export failed in this browser. Try GIF or another browser.");}
    finally{if(recorder&&recorder.state!=="inactive")recorder.stop();if(stream)stream.getTracks().forEach(track=>track.stop());exporting=false;abortExport=false;resetExportButtons();document.querySelector(".progress-wrap").hidden=true;}
  }
  async function exportGif(){
    if(exporting){abortExport=true;setStatus("Cancelling export…");return;}
    if(!model.rows.some(r=>r.text.trim())){setStatus("Add at least one dialogue line before exporting.");return;}
    exporting=true;abortExport=false;
    const data={...model,rows:model.rows.map(r=>({...r}))},tl=getTimeline(data);
    const canvas=document.createElement("canvas");canvas.width=data.width;canvas.height=data.height;const c=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
    const lo=computeLayout(c,data,tl);
    const colors=TerminalGif.paletteFromColors(themes[data.theme].colors);
    const enc=new TerminalGif.Encoder(data.width,data.height,colors),quant=new TerminalGif.Quantizer(colors);
    // Adaptive frame interval for very long dialogues, keeping output and memory bounded.
    const {delay,frames}=framePlan(data,tl);
    $("export").textContent="Cancel GIF";$("video-export").disabled=true;document.querySelector(".progress-wrap").hidden=false;setStatus("Rendering on your device…");progress(0,"0%");
    await nextPaint();
    try{
      for(let i=0;i<frames;i++){
        if(abortExport)throw new Error("Cancelled");
        const t=i*delay/100;draw(c,data,tl,lo,t);
        const remaining=Math.max(1,Math.round((tl.duration-t)*100));
        enc.frame(quant.convert(c.getImageData(0,0,data.width,data.height).data),Math.min(delay,remaining));
        if(i%3===0||i===frames-1){const p=Math.round((i+1)/frames*100);progress(p,p+"%");await nextPaint();}
      }
      if(abortExport)throw new Error("Cancelled");
      const bytes=enc.finish(),blob=new Blob([bytes],{type:"image/gif"});
      saveBlob(blob,"terminal.gif");
      setStatus("Exported terminal.gif · "+sizeLabel(blob)+" · "+tl.duration.toFixed(1)+"s");
    }catch(error){setStatus(error.message==="Cancelled"?"Export cancelled.":"Could not export GIF. Try a shorter dialogue or smaller output size.");}
    finally{exporting=false;abortExport=false;resetExportButtons();document.querySelector(".progress-wrap").hidden=true;}
  }
  async function copyMarkdown() {
    const btn=$("copy");btn.disabled=true;btn.textContent="Copying…";
    try {
      try{await navigator.clipboard.writeText($("markdown").value);}
      catch(_){$("markdown").focus();$("markdown").select();if(!document.execCommand("copy")){setStatus("Select and copy the Markdown manually.");return;}}
      btn.textContent="Copied ✓";setStatus("Markdown copied.");setTimeout(()=>btn.textContent="Copy ↗",2000);
    } catch(_) { setStatus("Select and copy the Markdown manually."); }
    finally { btn.disabled=false;if(btn.textContent==="Copying…")btn.textContent="Copy ↗"; }
  }
  $("play").addEventListener("click",()=>setPlaying(!playing));
  $("restart").addEventListener("click",()=>{playhead=0;lastTime=null;render();});
  $("scrub").addEventListener("input",()=>{playing=false;playhead=Number($("scrub").value)/1000*timeline.duration;render();});
  $("display-name").addEventListener("input",()=>{
    const old=model.displayName.trim();model.displayName=$("display-name").value;
    if(model.rows[0]&&(model.rows[0].speaker===(old||"dev")||!model.rows[0].speaker.trim())){
      model.rows[0].speaker=model.displayName.trim()||"dev";editRows();refresh();
    }
  });
  $("github-name").addEventListener("input",()=>{
    model.githubName=$("github-name").value.trim();
    const value=model.githubName;
    const valid=value.length>0&&value.length<=39&&/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(value)&&!value.includes("--");
    $("destination").textContent=valid?"Put terminal.gif in "+value+"/"+value+", beside README.md.":"Put terminal.gif in your profile repository.";
    if(value&&!valid)$("github-name").setAttribute("aria-invalid","true");else $("github-name").removeAttribute("aria-invalid");
  });
  $("title").addEventListener("input",()=>{model.title=$("title").value;refresh({restart:false});});
  $("speed").addEventListener("input",()=>{const ratio=playhead/timeline.duration;model.speed=Number($("speed").value);refresh({restart:false});playhead=ratio*timeline.duration;render();});
  $("hold").addEventListener("change",()=>{model.hold=Number($("hold").value);refresh();});
  $("size").addEventListener("change",()=>{[model.width,model.height]=$("size").value.split("x").map(Number);refresh();});
  $("chrome").addEventListener("change",()=>{model.chrome=$("chrome").checked;refresh({restart:false});});
  document.querySelectorAll("[data-theme]").forEach(el=>el.addEventListener("click",()=>selectTheme(el.dataset.theme)));
  document.querySelectorAll("[data-preset]").forEach(el=>el.addEventListener("click",()=>selectPreset(el.dataset.preset)));
  $("add").addEventListener("click",()=>{if(model.rows.length>=8)return;model.rows.push({speaker:"dev",text:""});editRows();refresh();const input=$("rows").querySelector(".row:last-child textarea");input.focus();});
  $("reset").addEventListener("click",()=>{
    if(exporting)return;
    Object.assign(model,{displayName:"",githubName:"",title:"~/workspace — terminal",width:960,height:340,speed:24,hold:2.5,chrome:true});
    $("display-name").value="";$("github-name").value="";$("github-name").dispatchEvent(new Event("input"));$("title").value=model.title;$("size").value="960x340";$("speed").value="24";$("hold").value="2.5";$("chrome").checked=true;
    selectPreset("fix");selectTheme("ember");playhead=0;refresh();setStatus("");
  });
  $("export").addEventListener("click",exportGif);$("video-export").addEventListener("click",exportVideo);resetExportButtons();$("copy").addEventListener("click",copyMarkdown);
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&playing)setPlaying(false);});
  editRows();refresh();if(document.fonts)document.fonts.ready.then(()=>refresh({restart:false}));requestAnimationFrame(tick);
})();
