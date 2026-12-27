const test=require("node:test");
const assert=require("node:assert/strict");
const {Encoder,Quantizer,paletteFromColors}=require("../skills/one-last-fix/scripts/gif.js");

function decodeLzw(bytes,minSize,expectedLength) {
  let bit=0,width=minSize+1,clear=1<<minSize,end=clear+1,dict=[],previous=null;
  const reset=()=>{dict=Array.from({length:clear},(_,i)=>[i]);dict.push(null,null);width=minSize+1;previous=null;};
  const read=()=>{let n=0;if(bit+width>bytes.length*8)throw Error("Truncated code");for(let i=0;i<width;i++,bit++)n|=((bytes[bit>>3]>>(bit&7))&1)<<i;return n;};
  reset();const out=[];
  while(true){
    const code=read();
    if(code===clear){reset();continue;}
    if(code===end)break;
    let word=dict[code];
    if(!word&&code===dict.length&&previous)word=previous.concat(previous[0]);
    if(!word)throw Error("Invalid dictionary code "+code+" width="+width);
    out.push(...word);
    if(previous&&dict.length<4096){dict.push(previous.concat(word[0]));if(dict.length===(1<<width)&&width<12)width++;}
    previous=word;
    if(out.length>expectedLength)throw Error("Overrun");
  }
  assert.equal(out.length,expectedLength);return Uint8Array.from(out);
}
function inspect(gif) {
  const data=Buffer.from(gif);assert.equal(data.toString("ascii",0,6),"GIF89a");
  const width=data.readUInt16LE(6),height=data.readUInt16LE(8),packed=data[10];
  const paletteSize=(packed&128)?3*(1<<((packed&7)+1)):0;
  let p=13+paletteSize,delay=0,loop=null,ended=false;const frames=[];
  function blocks(){const chunks=[];while(true){const n=data[p++];if(!n)break;chunks.push(data.subarray(p,p+n));p+=n;}return Buffer.concat(chunks);}
  while(p<data.length){
    const tag=data[p++];
    if(tag===0x3b){ended=true;break;}
    if(tag===0x21){
      const type=data[p++];
      if(type===0xf9){assert.equal(data[p++],4);p++;delay=data.readUInt16LE(p);p+=2;p++;assert.equal(data[p++],0);}
      else if(type===0xff){const n=data[p++];const name=data.toString("ascii",p,p+n);p+=n;const b=blocks();if(name==="NETSCAPE2.0")loop=b.readUInt16LE(1);}
      else blocks();
    }else if(tag===0x2c){
      assert.equal(data.readUInt16LE(p),0);assert.equal(data.readUInt16LE(p+2),0);assert.equal(data.readUInt16LE(p+4),width);assert.equal(data.readUInt16LE(p+6),height);const imagePacked=data[p+8];p+=9;
      if(imagePacked&128)p+=3*(1<<((imagePacked&7)+1));
      const min=data[p++];frames.push({delay,pixels:decodeLzw(blocks(),min,width*height)});
    }else throw Error("Unexpected tag "+tag);
  }
  assert.ok(ended);assert.equal(p,data.length);return {width,height,frames,loop};
}
const palette=paletteFromColors(["#161411","#211e1b","#2c2824","#f6e9dc","#ff936f","#a99d8b","#403830","#f3bc76","#e07961"]);
test("index palette and exact colors",()=>{
  assert.equal(palette.length,256);const quant=new Quantizer(palette);
  assert.deepEqual([...quant.convert(Uint8ClampedArray.from([22,20,17,255,246,233,220,255]))],[0,3]);
});
test("loop extension, timing and repetitive frames",()=>{
  const w=128,h=48,a=Uint8Array.from({length:w*h},(_,i)=>Math.floor(i/w)%2),b=Uint8Array.from({length:w*h},(_,i)=>i%7);
  const encoder=new Encoder(w,h,palette);encoder.frame(a,8);encoder.frame(b,21);
  const decoded=inspect(encoder.finish());
  assert.equal(decoded.loop,0);assert.equal(decoded.width,w);assert.equal(decoded.height,h);assert.equal(decoded.frames.length,2);
  assert.deepEqual(decoded.frames[0],{delay:8,pixels:a});assert.deepEqual(decoded.frames[1],{delay:21,pixels:b});
});
test("dictionary growth and resets with noisy image",()=>{
  const w=290,h=210;let rnd=314159;
  const a=Uint8Array.from({length:w*h},()=>{rnd=(Math.imul(1664525,rnd)+1013904223)>>>0;return rnd>>>24;});
  const encoder=new Encoder(w,h,palette);encoder.frame(a,3);const decoded=inspect(encoder.finish());
  assert.deepEqual(decoded.frames[0].pixels,a);
});
