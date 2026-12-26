// Keep the physical width of each cascade fixed, then snap its centre to
// the light-space texel grid. Only the eye translates, never the casters.
(() => {
  'use strict';
  const {viaduct,splits,cascadeIndex,makeMap,mapShadow,surface,mix,clamp}=GameTricks;
  const {near,far,lens,horizon,eye,boxes,vista,architecture}=viaduct;
  const panAt=(frame,travel)=>travel*Math.sin(frame*Math.PI/32);
  const snapCentre=(x,step)=>Math.round(x/step)*step;

  function movingMaps(ends,n,pan,snap) {
    return ends.slice(1).map((end,i)=>{
      const step=2*(end*300/lens)/(n-2);
      const centre=snap?snapCentre(pan,step):pan;
      return makeMap(boxes,ends[i],end,n,-1.25,centre);
    });
  }

  function stable(p,reference=false,preview=false) {
    const pan=panAt(p.frame,p.travel), previous=panAt((p.frame+63)%64,p.travel);
    const n=Number(p.size),ends=splits(p.count,.75);
    const now=movingMaps(ends,n,pan,!reference),old=movingMaps(ends,n,previous,!reference);
    const w=preview?240:600,h=preview?140:350,scale=600/w,c=surface(w,h);
    c.scale(1/scale,1/scale);
    vista(c,true);
    const image=c.getImageData(0,0,w,h);
    let pixels=0,changed=0,total=0;
    for(let j=0;j<h;j++) {
      const z=eye*lens/((j+.5)*scale-horizon);
      if(z<near || z>far) continue;
      const band=cascadeIndex(ends,z),m=now[band],last=old[band];
      const fog=clamp((z-9)/80);
      for(let i=0;i<w;i++) {
        const x=pan+((i+.5)*scale-300)*z/lens,a=Math.abs(x);
        const shadow=mapShadow(m,x,z,p.filter);
        // Compare the same world point, excluding the newly exposed strip.
        let delta=0;
        if(Math.abs(x-previous)<300*z/lens) {
          delta=Math.abs(shadow-mapShadow(last,x,z,p.filter));
          total+=delta;
          if(delta>1/255) changed++;
          pixels++;
        }
        const line=a<.055 && z%4<2.25 || Math.abs(a-2.76)<.05;
        const tile=a>3 && (a%1.4<.035 || z%1.4<.035);
        const rgb=line?[95,248,252]:tile?[154,108,194]:a<3?[82,105,161]:[139,111,164];
        for(let k=0;k<3;k++) {
          const colour=mix(mix(rgb[k],[15,14,43][k],shadow),[200,115,182][k],fog);
          image.data[4*(w*j+i)+k]=p.mask?mix(.37*colour,[255,183,42][k],clamp(4*delta)):colour;
        }
      }
    }
    c.putImageData(image,0,0);
    if(!p.mask) architecture(c,pan,true);
    const stats={frame:p.frame,panM:pan,previousM:previous,snapped:!reference,
      stepM:now.map(m=>m.dx),originsM:now.map(m=>m.left),changed,pixels,shimmer:total/pixels};
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0,1200,700),stats,
      metrics:['Shimmer',(100*stats.shimmer).toFixed(3)+'%','Changed',changed.toLocaleString('en-US')],
      note:'Eye '+pan.toFixed(3)+' m · Near texel '+(now[0].dx*100).toFixed(1)+' cm'};
  }
  Object.assign(GameTricks,{snapCentre,movingMaps});
  GameTricks.scenes.stable=stable;
})();
