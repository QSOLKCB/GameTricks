// A single directional radiance probe and a separate orange-panel ray audit.
// World directions are unit vectors. All distances are in metres.
(() => {
  'use strict';
  const {blocksRay}=GameTricks;
  const orange=[6,.32,.04];
  const divider=-2.22;

  // Capture the isolated orange source from (-2.55, 1.6, .28). Equal-area
  // bins in azimuth and vertical direction. Store distance, zero for dark.
  // The emissive colour is constant. Neither screen depth nor the reference
  // intersection test participates in this deliberately sparse capture.
  function bakePanel(columns=24,rows=12) {
    if(!Number.isInteger(columns) || !Number.isInteger(rows) ||
       columns<1 || rows<1 || columns*rows>1048576) throw new RangeError('Invalid probe dimensions');
    const map=new Float32Array(columns*rows);
    for(let j=0;j<rows;j++) for(let i=0;i<columns;i++) {
      const y=2*(j+.5)/rows-1,r=Math.sqrt(1-y*y),a=2*Math.PI*(i+.5)/columns;
      const x=r*Math.cos(a),z=r*Math.sin(a);
      if(x>=0) continue;
      const distance=-.56/x;
      if(Math.abs(distance*y)<1.16 && Math.abs(distance*z)<2.35) map[j*columns+i]=distance;
    }
    return {map,columns,rows};
  }
  const capture=bakePanel();
  function probeRange(x,y,z,{map,columns,rows}=capture) {
    const u=Math.atan2(z,x)/(2*Math.PI);
    const col=Math.floor((u-Math.floor(u))*columns)%columns;
    const row=Math.max(0,Math.min(rows-1,Math.floor((y+1)*rows/2)));
    return map[row*columns+col];
  }
  // Authored room membership is an effect input. The full, unbounded mode
  // is an intentional failure control. Never query geometry to fix a miss.
  function insideProbe(mode,wall,x) {
    if(!['open','local'].includes(mode) || !Number.isFinite(x)) throw new RangeError('Invalid probe');
    return mode==='open' || !wall || x<divider;
  }

  // Reproject onto the proxy room boundary before indexing the local
  // capture. This approximate plane is independent of source geometry.
  function lookupProbe(mode,wall,x,y,z,dx,dy,dz,reach,table=capture) {
    if(!insideProbe(mode,wall,x)) return null;
    if(mode==='open') {
      const distance=probeRange(dx,dy,dz,table);
      return distance>0 && distance<=reach;
    }
    if(dx>=0) return null;
    const t=(-3.2-x)/dx;
    if(t<=0 || t>reach) return null;
    const a=-3.2+2.55,b=y+t*dy-1.6,c=z+t*dz-.28;
    const length=Math.sqrt(a*a+b*b+c*c);
    return probeRange(a/length,b/length,c/length,table)>0;
  }

  // Independent finite-segment score. A ray either misses the emitter
  // outline, hits intervening geometry, or reaches its inward (+X) face.
  function orangeRay(objects,owner,x,y,z,dx,dy,dz,reach) {
    const panel=objects[3];
    if(dx>=0) return 'outside';
    const t=(panel.x+panel.w-x)/dx;
    if(t<=0 || t>reach || Math.abs(y+t*dy-panel.y)>panel.h || Math.abs(z+t*dz-panel.z)>panel.d)
      return 'outside';
    const direction=[dx,dy,dz];
    for(let j=0;j<objects.length;j++) {
      if(j===3 || j+1===owner) continue;
      if(blocksRay(objects[j],x,y,z,direction,t)) return 'blocked';
    }
    return 'visible';
  }

  function panelPass(scene,p,count,table=capture) {
    const {g,albedo}=scene,n=g.id.length;
    const fill=Array.from({length:3},()=>new Float32Array(n));
    const lost=new Float32Array(n),leak=new Float32Array(n),zeroLoss=new Float32Array(n);
    const stats={lookups:0,fills:0,edgeLeaks:0,occludedLeaks:0,wallLeaks:0,
      visible:0,recovered:0,missing:0,excess:0,expected:0};
    const {right,down,forward}=g;
    function visit(i,u,v,w,miss) {
      const x=g.x[i],y=g.y[i],z=g.z[i];
      const dx=u*right[0]+v*down[0]+w*forward[0];
      const dy=u*right[1]+v*down[1]+w*forward[1];
      const dz=u*right[2]+v*down[2]+w*forward[2];
      let added=false;
      if(miss) {
        const hit=lookupProbe(p.probe,!!g.wall,x,y,z,dx,dy,dz,p.reach,table);
        if(hit!==null) stats.lookups++;
        if(hit) {
          added=true;
          stats.fills++;
          for(let m=0;m<3;m++) fill[m][i]+=orange[m]*albedo[3*i+m]/count;
        }
      }

      // Score only after the lighting decision. No diagnostic contributes
      // to the shaded channels, including the wall-side failure count.
      const test=orangeRay(g.objects,g.id[i],x,y,z,dx,dy,dz,p.reach);
      if(test!=='visible' && !added) return;
      let energy=0;
      for(let m=0;m<3;m++) energy+=orange[m]*albedo[3*i+m]/(3*count);
      if(added && g.wall && x>=g.wall.x+g.wall.w-1e-5) stats.wallLeaks++;
      if(test==='visible') {
        stats.visible++;
        stats.expected+=energy;
        zeroLoss[i]+=energy;
        if(added) stats.recovered++;
        else { lost[i]+=energy; stats.missing+=energy; }
      } else {
        if(test==='outside') stats.edgeLeaks++;
        else stats.occludedLeaks++;
        leak[i]+=energy;
        stats.excess+=energy;
      }
    }
    return {visit,fill,lost,leak,zeroLoss,stats};
  }

  Object.assign(GameTricks,{panelPass,bakePanel,probeRange,insideProbe,lookupProbe,orangeRay,panelDivider:divider});
})();
