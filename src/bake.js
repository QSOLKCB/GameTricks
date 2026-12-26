(() => {
  'use strict';
  const { clamp, mix, surface, glow, poly, label, disk }=GameTricks;
  const w=600, h=350, horizon=142, lens=480, eye=2.65;

  // Two static receivers, each with its own [0,1]² chart and inward normal.
  function irradiance(wall,u,v,lamp,out) {
    const x=16*u-8, y=wall?8*v:0, z=wall?12:6+6*v;
    const y1=1.58-y, z1=10.4-z;
    const cold=(x+4.2)**2+y1*y1+z1*z1+.6;
    const warm=(x-lamp)**2+y1*y1+z1*z1+.6;
    const cosine=wall?-z1:y1;
    const a=5.2*cosine/(cold*Math.sqrt(cold)), b=5.2*cosine/(warm*Math.sqrt(warm));
    const wash=.15*Math.exp(-x*x/9-(y-4.1)**2/4);
    out[0]=.018+.045*a+1.18*b+wash*.5;
    out[1]=.026+.62*a+.255*b+wash*.75;
    out[2]=.055+1.23*a+.05*b+wash;
    return out;
  }

  function bakeMap(n,lamp) {
    const data=new Float32Array(2*n*n*3), texel=[0,0,0];
    for(let chart=0;chart<2;chart++) for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
      irradiance(chart,x/(n-1),y/(n-1),lamp,texel);
      data.set(texel,3*((chart*n+y)*n+x));
    }
    return {data,n,lamp};
  }

  function lookup(map,wall,u,v,out) {
    const {n,data}=map;
    const x=clamp(u)*(n-1), y=clamp(v)*(n-1);
    const i=Math.min(n-2,Math.floor(x)), j=Math.min(n-2,Math.floor(y));
    const a=3*((Number(wall)*n+j)*n+i), b=a+n*3;
    for(let k=0;k<3;k++) {
      const lo=mix(data[a+k],data[a+k+3],x-i), hi=mix(data[b+k],data[b+k+3],x-i);
      out[k]=mix(lo,hi,y-j);
    }
    return out;
  }

  function material(wall,x,t) {
    if(!wall) {
      if(Math.abs(x)%1.25<.033 || t%1.25<.031) return .19;
      if(Math.abs(Math.abs(x)-2.35)<.082 && t%.8>.17) return 1.65;
      return .81+.1*Math.sin(211*x+23*t)*Math.cos(t*43);
    }
    const a=Math.abs(x);
    // Armoured doors and deeply inset frame.
    const edge=Math.max(a-2,t-3.78,(a+t-5.18)*.707);
    if(edge>0 && edge<.49) return edge<.08 || edge>.41 ? 1.05:.17;
    if(edge<=0) {
      if(a<.04 || Math.abs(a-.17)<.025 || t%.68<.032) return .075;
      if(t<.29 && (x+t+22)%.51<.23) return .09;
      return .47;
    }
    if(t%1.5<.045 || (a+.37)%2.3<.04) return .16;
    if(a>5.4 && t%1.5>.98 && t%.13<.065) return .32;
    return .85;
  }

  function fixtures(c,lamp) {
    label(c,'13',300,175,'#c2e3fc84',41,'center');
    label(c,'LOCK',300,193,'#bde4f999',10,'center');
    for(const side of [-1,1]) {
      const x=300+side*89;
      poly(c,null,[x,217,x,116,x-side*28,89,x-side*53,89],'#b8fbff',2);
      glow(c,x,136,46,'#69cdff49');
      for(let i=0;i<7;i++) disk(c,x+side*13,110+i*20,1.7,'#7892ad');
    }
    for(const [pos,tint] of [[-4.2,'#44dfff'],[lamp,'#ff762f']]) {
      const x=300+pos*lens/10.4, y=horizon+eye*lens/10.4;
      c.fillStyle='#0b1525'; c.fillRect(x-16,y-15,32,15);
      c.fillRect(x-10,y-135,20,133);
      c.fillStyle='#364858'; c.fillRect(x-12,y-130,24,6);
      c.fillRect(x-14,y-18,28,5);
      c.fillStyle=tint; c.fillRect(x-6,y-122,12,100);
      for(let j=0;j<4;j++) glow(c,x,y-113+26*j,51,tint+'af');
      c.fillStyle='#fff5dc'; c.fillRect(x-2.5,y-120,5,96);
      for(let i=0;i<3;i++) {
        c.fillStyle='#273345'; c.fillRect(x-10,y-47-27*i,20,3);
      }
    }
  }

  let cached;
  function baked(p,reference=false) {
    const n=Number(p.size);
    if(cached?.n!==n || cached.lamp!==p.baked) cached=bakeMap(n,p.baked);
    const map=cached;
    const a=surface(w,h), b=surface(w,h);
    const saved=a.createImageData(w,h), live=b.createImageData(w,h);
    const storedRGB=[0,0,0], directRGB=[0,0,0];
    let sum=0;
    for(let py=0;py<h;py++) {
      const wall=py+.5<=horizon+eye*lens/12;
      const z=wall?12:eye*lens/(py+.5-horizon);
      const t=wall ? eye+(horizon-py-.5)*12/lens : z;
      const v=wall?t/8:(z-6)/6;
      for(let px=0;px<w;px++) {
        const x=(px+.5-w/2)*z/lens, u=x/16+.5;
        const albedo=p.only ? 1 : material(wall,x,t);
        lookup(map,wall,u,v,storedRGB);
        irradiance(wall,u,v,p.lamp,directRGB);
        const offset=4*(py*w+px);
        for(let k=0;k<3;k++) {
          saved.data[offset+k]=226*Math.sqrt(albedo*storedRGB[k]);
          live.data[offset+k]=226*Math.sqrt(albedo*directRGB[k]);
          sum+=Math.abs(saved.data[offset+k]-live.data[offset+k]);
        }
        live.data[offset+3]=saved.data[offset+3]=255;
      }
    }
    a.putImageData(saved,0,0); b.putImageData(live,0,0);
    if(!p.only) { fixtures(a,p.lamp); fixtures(b,p.lamp); }
    function view(direct) {
      const bytes=direct?0:map.data.byteLength, mae=direct?0:sum/(w*h*3);
      return {paint:c=>c.drawImage((direct?b:a).canvas,0,0,1200,700),
        stats:{mapBytes:bytes,mae,texels:direct?0:2*n*n,storedX:p.baked,lampX:p.lamp,stale:!direct && p.baked!==p.lamp},
        metrics:['Lightmaps',bytes/1024+' KiB','RGB error',mae.toFixed(2)],
        note:(p.baked===p.lamp?'Current':'Stale')+' bake · stored at '+p.baked+' m'};
    }
    return reference ? view(true) : {...view(false),reference:view(true)};
  }
  Object.assign(GameTricks,{irradiance,bakeMap,lookupLight:lookup});
  GameTricks.scenes.baked=baked;
})();
