// Run with bun tests/sweep_shadows.js. No drawing, timing or UI work.
import '../src/kernels.js';
import '../src/draw.js';
import '../src/cascades.js';
import '../src/shadow-path.js';

const cases={
  still:{path:'still'},pan:{path:'pan'},turn:{},tight:{fit:'tight'},
  blend:{blend:true},filter:{filter:true},low:{size:32},high:{size:256},quarter:{yaw:90}
};
console.log('case,grid,meanShimmerPct,meanChanged,meanFloorPct,meanEdgeF1Pct,meanReads,peakSplitFrame,peakSplitDelta,maxChangedOutsideCrossings');
for(const [label,options] of Object.entries(cases)) {
  for(const snapped of [false,true]) {
    const rows=Array.from({length:64},(_,frame)=>GameTricks.measureShadows({
      frame,travel:.85,path:'turn',count:3,size:128,...options
    },snapped));
    const mean=f=>+(rows.reduce((sum,x)=>sum+f(x),0)/rows.length).toFixed(6);
    const worst=rows.reduce((a,b)=>a.crossDelta>=b.crossDelta?a:b);
    console.log([label,snapped?'snapped':'free',mean(x=>100*x.shimmer),mean(x=>x.changed),
      mean(x=>100*x.mae),mean(x=>100*x.edges.f1),mean(x=>x.depthReads),
      worst.crossDelta?worst.frame:'',worst.crossDelta,
      Math.max(...rows.map(x=>x.changed-x.crossChanged))].join(','));
  }
}
