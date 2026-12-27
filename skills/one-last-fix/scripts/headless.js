/* Read-only renderer entry point for the isolated CLI browser. */
(() => {
  "use strict";
  const output=document.getElementById("result");
  function base64(bytes){
    let result="";
    const chunk=0x6000; // divisible by 3, so intermediate chunks do not add padding
    for(let i=0;i<bytes.length;i+=chunk)result+=btoa(String.fromCharCode(...bytes.subarray(i,i+chunk)));
    return result;
  }
  try {
    const {spec,wantPreview}=globalThis.OLF_INPUT;
    const renderer=globalThis.OneLastFixRenderer;
    // Fixed local generic monospace stack; rasterization can vary by OS/browser.
    renderer.setFont("monospace");
    const canvas=document.createElement("canvas");
    canvas.width=spec.width;canvas.height=spec.height;
    const ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
    const timeline=renderer.getTimeline(spec),layout=renderer.computeLayout(ctx,spec,timeline);
    const {delay,frames}=renderer.framePlan(spec,timeline);
    const palette=TerminalGif.paletteFromColors(renderer.themes[spec.theme].colors);
    const encoder=new TerminalGif.Encoder(spec.width,spec.height,palette),quant=new TerminalGif.Quantizer(palette);
    for(let frame=0;frame<frames;frame++){
      const time=frame*delay/100;
      renderer.draw(ctx,spec,timeline,layout,time);
      const remaining=Math.max(1,Math.round((timeline.duration-time)*100));
      encoder.frame(quant.convert(ctx.getImageData(0,0,spec.width,spec.height).data),Math.min(delay,remaining));
    }
    const response={ok:true,gif:base64(encoder.finish()),width:spec.width,height:spec.height,frames,duration:timeline.duration};
    if(wantPreview){
      renderer.draw(ctx,spec,timeline,layout,Math.max(0,timeline.duration-.01));
      response.preview=canvas.toDataURL("image/png").split(",")[1];
    }
    output.textContent=JSON.stringify(response);
  } catch (_) {
    output.textContent=JSON.stringify({ok:false,error:"Local canvas rendering failed."});
  }
})();
