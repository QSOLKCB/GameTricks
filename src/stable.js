// The UI paints scored receivers. The maps, reference and metrics live in
// shadow-path.js so the same comparison runs under Bun without a canvas.
(() => {
  'use strict';
  const {viaduct,shadowPose,measureShadows,compareShadows,surface,mix,clamp}=GameTricks;
  const {lens,horizon,eye,vista,architecture}=viaduct;

  function splitLines(c,stats) {
    c.save();
    c.font='bold 10px monospace';
    for(const [i,d] of stats.splits.slice(1,-1).entries()) {
      const row=z=>horizon+eye*lens/z;
      const y=Math.round(row(d))+.5;
      const width=stats.splitWidthsM?.[i]??stats.overlapM;
      if(width) {
        c.fillStyle='#79faff40';
        const start=row(d+width);
        c.fillRect(0,start,600,row(d-width)-start);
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

  const stripe=[95,248,252],grout=[154,108,194],road=[82,105,161],paving=[139,111,164];
  const shade=[15,14,43],haze=[200,115,182],excluded=[47,67,107];
  const split=[131,255,143],amber=[255,183,42],pink=[255,86,157];

  // A pair visits the same receiver twice in succession. Share one material
  // lookup across the two paints. Never reuse it on a later frame.
  function layer(p,preview,floor) {
    const w=preview?240:600,h=preview?140:350,c=surface(w,h);
    c.scale(w/600,h/350);
    const yaw=shadowPose(p.frame,p.travel,p.path,p.yaw).degrees*Math.PI/180;
    vista(c,true,yaw);
    const image=c.getImageData(0,0,w,h);
    function visit(i,x,z,d,shadow,exact,delta,visible,crossed) {
      if(floor.index!==i) {
        const a=Math.abs(x);
        const line=a<.055 && Math.abs(z)%4<2.25 || Math.abs(a-2.76)<.05;
        const tile=a>3 && (a%1.4<.035 || Math.abs(z)%1.4<.035);
        floor.rgb=line?stripe:tile?grout:a<3?road:paving;
        floor.fog=clamp((d-9)/80);
        floor.index=i;
      }
      const error=shadow-exact;
      for(let k=0;k<3;k++) {
        const colour=mix(mix(floor.rgb[k],shade[k],shadow),haze[k],floor.fog);
        let value=colour;
        if(p.mask) {
          const tint=crossed?split:amber;
          value=visible?mix(.37*colour,tint[k],clamp(4*delta)):excluded[k];
        } else if(p.errors) {
          const tint=error<0?amber:pink;
          value=mix(.37*colour,tint[k],Math.abs(error));
        }
        image.data[4*i+k]=value;
      }
    }
    function finish(stats) {
      c.putImageData(image,0,0);
      if(!p.mask && !p.errors) architecture(c,stats.panM,true,yaw);
      if(p.lines) splitLines(c,stats);
      return {paint:ctx=>ctx.drawImage(c.canvas,0,0,1200,700),stats,
        metrics:['Shimmer',(100*stats.shimmer).toFixed(3)+'%','Changed',stats.changed.toLocaleString('en-US')],
        note:'Eye '+stats.panM.toFixed(3)+' m · Yaw '+(+stats.yawDeg.toFixed(2))+'° · '+stats.mapBytes/1024+
          ' KiB · Near texel '+(stats.stepM[0]*100).toFixed(1)+' × '+(stats.zStepM[0]*100).toFixed(1)+' cm'};
    }
    return {visit,finish};
  }
  function stable(p,reference=false,preview=false) {
    const view=layer(p,preview,{});
    return view.finish(measureShadows(p,!reference,view.visit,preview));
  }
  stable.pair=p=>{
    const floor={},snapped=layer(p,false,floor),free=layer(p,false,floor);
    const [a,b]=compareShadows(p,snapped.visit,free.visit);
    return {...snapped.finish(a),reference:free.finish(b)};
  };
  GameTricks.scenes.stable=stable;
})();
