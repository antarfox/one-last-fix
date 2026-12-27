/* Original, dependency-free GIF89a writer. No networking or storage. */
(function(root) {
  "use strict";
  class Bytes {
    constructor(){this.parts=[];this.buffer=[];}
    byte(n){this.buffer.push(n&255);if(this.buffer.length>=8192)this.flush();}
    word(n){this.byte(n);this.byte(n>>8);}
    ascii(s){for(let i=0;i<s.length;i++)this.byte(s.charCodeAt(i));}
    flush(){if(this.buffer.length){this.parts.push(Uint8Array.from(this.buffer));this.buffer=[];}}
    blocks(arr){for(let i=0;i<arr.length;i+=255){const length=Math.min(255,arr.length-i);this.byte(length);this.flush();this.parts.push(arr.subarray(i,i+length));}this.byte(0);}
    build(){this.flush();const out=new Uint8Array(this.parts.reduce((n,p)=>n+p.length,0));let pos=0;for(const p of this.parts){out.set(p,pos);pos+=p.length;}return out;}
  }
  function compress(indices){
    const result=[];let accumulator=0,bitsUsed=0,step=9,next=258,dict=new Map();
    const write=(code)=>{accumulator|=code<<bitsUsed;bitsUsed+=step;while(bitsUsed>=8){result.push(accumulator&255);accumulator>>>=8;bitsUsed-=8;}};
    const advanceWidth=()=>{if(next===(1<<step)&&step<12)step++;};
    const reset=()=>{dict=new Map();step=9;next=258;};
    write(256);
    if(indices.length){
      let prefix=indices[0];
      for(let i=1;i<indices.length;i++){
        const symbol=indices[i],key=prefix*256+symbol,found=dict.get(key);
        if(found!==undefined){prefix=found;continue;}
        write(prefix);advanceWidth();
        if(next<4096)dict.set(key,next++);else{write(256);reset();}
        prefix=symbol;
      }
      write(prefix);advanceWidth();
    }
    write(257);if(bitsUsed)result.push(accumulator&255);
    return Uint8Array.from(result);
  }
  function rgb(hex){return [parseInt(hex.slice(1,3),16),parseInt(hex.slice(3,5),16),parseInt(hex.slice(5,7),16)];}
  function paletteFromColors(colors){
    const entries=[],seen=new Set();const add=(c)=>{const key=c.join(",");if(!seen.has(key)&&entries.length<256){seen.add(key);entries.push(c);}};
    const bases=colors.map(rgb);for(const c of bases)add(c);
    // Canvas glyphs have anti-aliased RGB edges. Allocate ramps for foreground/background pairs.
    const backgrounds=bases.slice(0,3),foregrounds=bases.slice(3);
    for(const bg of backgrounds){for(const fg of foregrounds){for(let i=1;i<=12;i++){const q=i/13;add(bg.map((v,j)=>Math.round(v+(fg[j]-v)*q)));}}}
    // Pad unused entries with a neutral ramp. GIF requires a power-of-two palette.
    for(let i=0;entries.length<256&&i<256;i++)add([i,i,i]);
    while(entries.length<256)entries.push(entries[0]);
    return entries;
  }
  class Quantizer {
    constructor(palette){this.palette=palette;this.cache=new Map();for(let i=0;i<palette.length;i++){const p=palette[i];this.cache.set((p[0]<<16)|(p[1]<<8)|p[2],i);}}
    convert(data){const out=new Uint8Array(data.length/4);for(let i=0,j=0;i<data.length;i+=4,j++){
      const r=data[i],g=data[i+1],b=data[i+2],key=(r<<16)|(g<<8)|b;let found=this.cache.get(key);
      if(found===undefined){let best=Infinity;found=0;for(let k=0;k<this.palette.length;k++){const p=this.palette[k],dr=r-p[0],dg=g-p[1],db=b-p[2],d=dr*dr+dg*dg+db*db;if(d<best){best=d;found=k;}}this.cache.set(key,found);}
      out[j]=found;
    }return out;}
  }
  class Encoder {
    constructor(width,height,palette){
      if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>65535||height>65535)throw new Error("Invalid GIF dimensions.");
      if(palette.length!==256)throw new Error("A 256-color palette is required.");
      this.w=width;this.h=height;this.bytes=new Bytes();this.closed=false;
      const b=this.bytes;b.ascii("GIF89a");b.word(width);b.word(height);b.byte(0xf7);b.byte(0);b.byte(0);
      for(const p of palette)for(const c of p)b.byte(c);
      // NETSCAPE2.0, repeat forever.
      b.byte(0x21);b.byte(0xff);b.byte(11);b.ascii("NETSCAPE2.0");b.byte(3);b.byte(1);b.word(0);b.byte(0);
    }
    frame(indices,delayCs=8){
      if(this.closed||indices.length!==this.w*this.h)throw new Error("Invalid frame.");
      const b=this.bytes;b.byte(0x21);b.byte(0xf9);b.byte(4);b.byte(0x04);b.word(Math.min(65535,Math.max(1,delayCs)));b.byte(0);b.byte(0);
      b.byte(0x2c);b.word(0);b.word(0);b.word(this.w);b.word(this.h);b.byte(0);b.byte(8);b.blocks(compress(indices));
    }
    finish(){if(!this.closed){this.bytes.byte(0x3b);this.closed=true;}return this.bytes.build();}
  }
  const api={Encoder,Quantizer,paletteFromColors,compress};
  if(typeof module==="object"&&module.exports)module.exports=api;
  else root.TerminalGif=api;
})(typeof globalThis==="object"?globalThis:this);
