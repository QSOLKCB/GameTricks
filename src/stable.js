// The UI paints scored receivers. The maps, reference and metrics live in
// shadow-path.js so the same comparison runs under Bun without a canvas.
(() => {
  'use strict';
  const {viaduct,shadowPair,scoreShadows,surface,mix,clamp}=GameTricks;
  const {lens,horizon,eye,vista,architecture}=viaduct;

  function splitLines(c,stats) {
    c.save();
    c.font='bold 10px monospace';
    for(const d of stats.splits.slice(1,-1)) {
      const row=z=>horizon+eye*lens/z;
      const y=Math.round(row(d))+.5;
      if(stats.overlapM) {
        c.fillStyle='#79faff40';
        const start=row(d+stats.overlapM);
        c.fillRect(0,start,600,row(d-stats.overlapM)-start);
      }
      c.strokeStyle='#8affff';
      c.setLineDash([5,5]);
      c.beginPath();
      c.moveTo(0,y);
      c.lineTo(600,y);
      c.stroke();
      c.fillStyle='#121835';
      c.fillRect(0,y-14,58,14);
      c.fillStyle='#8affff';
      c.fillText(d.toFixed(2)+' m',5,y-4);
    }
    c.restore();
  }

  function stable(p,reference=false,preview=false) {
    const w=preview?240:600,h=preview?140:350,c=surface(w,h);
    c.scale(w/600,h/350);
    const pair=shadowPair(p,!reference),yaw=pair.current.degrees*Math.PI/180;
    vista(c,true,yaw);
    const image=c.getImageData(0,0,w,h);
    const stats=scoreShadows(pair,(i,x,z,d,shadow,exact,delta,visible,crossed)=>{
      const a=Math.abs(x),fog=clamp((d-9)/80);
      const line=a<.055 && Math.abs(z)%4<2.25 || Math.abs(a-2.76)<.05;
      const tile=a>3 && (a%1.4<.035 || Math.abs(z)%1.4<.035);
      const rgb=line?[95,248,252]:tile?[154,108,194]:a<3?[82,105,161]:[139,111,164];
      const error=shadow-exact;
      for(let k=0;k<3;k++) {
        const colour=mix(mix(rgb[k],[15,14,43][k],shadow),[200,115,182][k],fog);
        let value=colour;
        if(p.mask) {
          const tint=crossed?[131,255,143]:[255,183,42];
          value=visible?mix(.37*colour,tint[k],clamp(4*delta)):[47,67,107][k];
        } else if(p.errors) {
          const tint=error<0?[255,183,42]:[255,86,157];
          value=mix(.37*colour,tint[k],Math.abs(error));
        }
        image.data[4*i+k]=value;
      }
    },preview);
    c.putImageData(image,0,0);
    if(!p.mask && !p.errors) architecture(c,stats.panM,true,yaw);
    if(p.lines) splitLines(c,stats);
    return {paint:ctx=>ctx.drawImage(c.canvas,0,0,1200,700),stats,
      metrics:['Shimmer',(100*stats.shimmer).toFixed(3)+'%','Changed',stats.changed.toLocaleString('en-US')],
      note:'Eye '+stats.panM.toFixed(3)+' m · Yaw '+(+stats.yawDeg.toFixed(2))+'° · '+stats.mapBytes/1024+
        ' KiB · Near texel '+(stats.stepM[0]*100).toFixed(1)+' × '+(stats.zStepM[0]*100).toFixed(1)+' cm'};
  }
  GameTricks.scenes.stable=stable;
})();
