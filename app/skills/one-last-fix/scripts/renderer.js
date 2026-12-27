/* Shared local Canvas renderer for the One Last Fix skill and optional demo. */
(function(root){
  "use strict";
  // First 3 colors are backgrounds (outer, window, bar), remaining colors are foregrounds.
  const themes={
    ember:{colors:["#161411","#211e1b","#2c2824","#f6e9dc","#ff936f","#a99d8b","#403830","#f3bc76","#e07961"],label:"EMBER"},
    mint:{colors:["#101d1a","#172a25","#213a32","#e1f5e9","#a3edbe","#7faaa0","#345048","#b0db89","#de907c"],label:"MINT"},
    violet:{colors:["#191624","#211e30","#302a42","#eeeafd","#bcabff","#aaa1c4","#49405d","#ebc5ff","#e48db5"],label:"VIOLET"},
    paper:{colors:["#dcd2c1","#eee7db","#e6dccb","#302b25","#a7492d","#817260","#c7b9a5","#63584a","#b85b4b"],label:"PAPER"}
  };
  const segmenter=typeof Intl.Segmenter==="function"?new Intl.Segmenter(undefined,{granularity:"grapheme"}):null;
  const chars=(str)=>segmenter?Array.from(segmenter.segment(str),x=>x.segment):Array.from(str);
  let mono="monospace";
  function setFont(value){mono=typeof value==="string"&&value.trim()?value.trim():"monospace";}
  function cleanText(s){return s.replace(/[\u0000-\u001f\u007f]/g," ");}
  function getTimeline(data){
    let t=.2;
    // Match speaker identities, not the line currently being typed. Reserve the
    // primary and secondary theme accents for the human and terminal roles.
    const normalize = label => cleanText(label).trim().toLowerCase();
    const identity = normalize(data.displayName || "");
    const keyFor = label => {
      const key=normalize(label);
      return key==="dev" || (identity && key===identity) ? "dev" : (key==="terminal" || key==="shell" || !key ? "terminal" : key);
    };
    const keys=data.rows.map(row=>keyFor(row.speaker));
    const assigned=new Map();
    if(keys.includes("dev"))assigned.set("dev",0);
    if(keys.includes("terminal"))assigned.set("terminal",1);
    const available=[0,1,2,3,4].filter(index=>![...assigned.values()].includes(index));
    for(const key of keys)if(!assigned.has(key))assigned.set(key,available.shift() ?? (assigned.size%5));
    const events=data.rows.map((row,index)=>{
      const letters=chars(cleanText(row.text));
      const start=t,duration=Math.max(.16,letters.length/data.speed);
      t=start+duration+.36;
      return {speaker:cleanText(row.speaker.trim()||"shell"),speakerColor:assigned.get(keys[index]),letters,start,duration,end:t};
    });
    return {events,duration: Math.max(1.5,t+data.hold)};
  }
  function drawRoundRect(c,x,y,w,h,r){c.beginPath();c.roundRect(x,y,w,h,r);}
  function ellipsis(c,s,max){if(c.measureText(s).width<=max)return s;const letters=chars(s);while(letters.length&&c.measureText(letters.join("")+"…").width>max)letters.pop();return letters.join("")+"…";}
  function wrap(c,letters,maxW){
    if(!letters.length)return [""];
    const result=[];let line="",latestSpace=-1;
    for(const ch of letters){
      if(line&&c.measureText(line+ch).width>maxW){
        if(latestSpace>0){result.push(line.slice(0,latestSpace));line=line.slice(latestSpace+1);}
        else{result.push(line);line="";}
        latestSpace=line.lastIndexOf(" ");
      }
      line+=ch;if(ch===" ")latestSpace=line.length-1;
    }
    result.push(line);return result;
  }
  function computeLayout(c,data,tl){
    const scale=data.width/960,H=data.height/scale,stacked=H>=800,story=H>=1450;
    const frameX=stacked?28:0,frameY=story?104:frameX,frameBottom=story?134:frameX,chromeH=stacked?64:39,footerH=stacked?48:32;
    const x=frameX+(stacked?36:24),top=frameY+(data.chrome?chromeH:0)+(stacked?34:25),footerY=H-frameBottom-footerH,bottom=footerY-(stacked?25:10);
    const fontSize=stacked?(story?43: H>1100?39:35):Math.min(23,Math.max(19,Math.floor(H/14)));
    const labelSize=stacked?22:Math.max(15,fontSize-2),lh=Math.round(fontSize*1.32),rowGap=stacked?30:13,labelGap=stacked?10:0;
    c.save();c.setTransform(1,0,0,1,0,0);c.font="500 "+fontSize+"px "+mono;
    const speakerW=stacked?0:Math.max(90,Math.min(180,Math.max(...tl.events.map(e=>c.measureText(e.speaker).width))+25));
    const textX=x+speakerW,available=960-textX-x;
    let y=top;
    const rowHeightFor=(count)=> (stacked?labelSize+labelGap:0)+lh*count+rowGap;
    const lines=tl.events.map(e=>{const wrapped=wrap(c,e.letters,available);const height=rowHeightFor(wrapped.length);const result={y,height,wrapped};y+=height;return result;});
    // Center short conversations within the portrait composition. The offset is stable
    // throughout the dialogue, while overflowing rows remain scrollable.
    const offset=stacked?Math.max(0,(bottom-y)*.38):0;
    for(const row of lines)row.y+=offset;
    c.restore();
    return {scale,H,stacked,story,frameX,frameY,frameBottom,chromeH,footerH,x,top,bottom,footerY,fontSize,labelSize,lh,rowGap,labelGap,speakerW,textX,available,lines,rowHeightFor,offset};
  }
  function drawCursor(c,x,y,height,scale,color){
    // The cursor is exactly three output pixels in every export format.
    c.fillStyle=color;c.fillRect(Math.round(x*scale)/scale,y,3/scale,height);
  }
  function draw(c,data,tl,lo,time){
    const theme=themes[data.theme]||themes.ember,[outer,bg,bar,fg,accent,muted,border,secondary,red]=theme.colors;
    const {scale,H,stacked,frameX,frameY,frameBottom,chromeH,footerH,x,top,bottom,footerY,fontSize,labelSize,lh,labelGap,speakerW,textX,available,lines,rowHeightFor,offset}=lo;
    c.save();c.setTransform(scale,0,0,scale,0,0);c.globalAlpha=1;
    c.fillStyle=bg;c.fillRect(0,0,960,H);
    const r=0,innerH=H-frameY-frameBottom,frameW=960-frameX*2;
    drawRoundRect(c,frameX,frameY,frameW,innerH,r);c.fillStyle=bg;c.fill();
    c.save();c.clip();
    if(data.chrome){
      c.fillStyle=bar;c.fillRect(frameX,frameY,frameW,chromeH);
      const dotRadius=stacked?6.6:4.5,dotSpace=stacked?27:18,dotX=x+dotRadius;
      [red,secondary,accent].forEach((color,i)=>{c.fillStyle=color;c.beginPath();c.arc(dotX+i*dotSpace,frameY+chromeH/2,dotRadius,0,Math.PI*2);c.fill();});
      c.fillStyle=muted;c.font="500 "+(stacked?19:12)+"px "+mono;c.textAlign="center";c.textBaseline="middle";c.fillText(ellipsis(c,cleanText(data.title),stacked?570:650),480,frameY+chromeH/2);
      c.textAlign="right";c.fillStyle=accent;c.fillText("● LIVE",960-x,frameY+chromeH/2);
      c.fillStyle=border;c.fillRect(frameX,frameY+chromeH-1,frameW,1);
    }
    c.textAlign="left";c.textBaseline="alphabetic";
    let active=-1;for(let i=0;i<tl.events.length;i++){if(time>=tl.events[i].start)active=i;}
    const currentLine=active>=0?lines[active]:null;
    let scroll=0;
    if(currentLine){
      const e=tl.events[active],count=Math.min(e.letters.length,Math.max(0,Math.floor((time-e.start)/e.duration*e.letters.length)));
      c.font="500 "+fontSize+"px "+mono;
      const activeHeight=rowHeightFor(wrap(c,e.letters.slice(0,count),available).length);
      scroll=Math.max(0,currentLine.y+activeHeight-bottom);
    }
    c.save();c.beginPath();c.rect(frameX,top-12,frameW,bottom-top+16);c.clip();
    for(let i=0;i<=active;i++){
      const e=tl.events[i],row=lines[i],rowY=row.y-scroll,baseline=rowY+(stacked?labelSize+labelGap:0)+fontSize;
      if(rowY+row.height<top-12)continue;
      const count=Math.min(e.letters.length,Math.max(0,Math.floor((time-e.start)/e.duration*e.letters.length)));
      c.font="600 "+labelSize+"px "+mono;
      const speakerColor=[accent,secondary,fg,muted,red][e.speakerColor] || accent;
      c.fillStyle=speakerColor;
      c.fillText(ellipsis(c,e.speaker,stacked?available-20:speakerW-24)+":",x,stacked?rowY+labelSize:baseline);
      c.font="500 "+fontSize+"px "+mono;
      const visible=wrap(c,e.letters.slice(0,count),available);
      c.fillStyle=fg;visible.forEach((s,j)=>c.fillText(s,textX,baseline+j*lh));
      if(i===active&&Math.floor(time*2)%2===0){
        const last=visible[visible.length-1],cursorX=Math.min(textX+available-3/scale,textX+c.measureText(last).width+3);
        drawCursor(c,cursorX,baseline+(visible.length-1)*lh-fontSize+3,fontSize,scale,speakerColor);
      }
    }
    if(active<0){const y=top+offset;c.fillStyle=accent;c.font="600 "+fontSize+"px "+mono;c.fillText("›",x,y+fontSize);if(Math.floor(time*4)%2===0)drawCursor(c,x+fontSize,y+3,fontSize,scale,accent);}
    c.restore();
    c.fillStyle=border;c.fillRect(frameX,footerY,frameW,1);
    c.fillStyle=muted;c.font="500 "+(stacked?16:11)+"px "+mono;c.textBaseline="middle";
    c.fillText("›  "+theme.label+"  /  TERMINAL DIALOGUE",x,footerY+footerH/2);
    c.textAlign="right";c.fillStyle=accent;c.fillText(String(Math.max(0,active+1)).padStart(2,"0")+" / "+String(tl.events.length).padStart(2,"0"),960-x,footerY+footerH/2);
    c.restore();
    c.restore();
  }
  function framePlan(data,timeline){
    const maxFrames=Math.min(300,Math.max(60,Math.floor(200000000/(data.width*data.height))));
    const delay=Math.max(8,Math.ceil(timeline.duration*100/maxFrames));
    return {delay,frames:Math.max(1,Math.ceil(timeline.duration*100/delay))};
  }
  root.OneLastFixRenderer={themes,setFont,getTimeline,computeLayout,draw,framePlan};
})(globalThis);
