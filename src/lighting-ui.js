// Presentation only. The chart cursor uses the existing parameter inputs so
// keyboard, touch, URL, replay and exported settings all follow one path.
(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const number=x=>x.toLocaleString('en-US');
  const amber='#ffba52',pink='#ff72a8',mint='#c0fa72';
  const cursor=get('study-cursor'),plot=get('study-plot');
  function select(key,value) {
    const input=get('param-'+key);
    input.value=value;
    input.dispatchEvent(new Event('input'));
  }
  function plotSeries(lines,index,labels,onSelect) {
    const canvas=plot.querySelector('canvas'),c=canvas.getContext('2d');
    const peak=Math.max(1,...lines.flatMap(line=>line.data));
    const end=labels.length-1;
    const x=i=>end?12+1176*i/end:600,y=v=>136-v*122/peak;
    c.clearRect(0,0,1200,150);
    c.lineWidth=2;
    c.strokeStyle='#3b4249';
    for(const value of [0,.5,1]) {
      c.beginPath(); c.moveTo(12,y(value*peak)); c.lineTo(1188,y(value*peak)); c.stroke();
    }
    if(index<=end) {
      c.strokeStyle='#e8e8f0';
      c.beginPath(); c.moveTo(x(index),4); c.lineTo(x(index),146); c.stroke();
    }
    for(const {data,colour} of lines) {
      c.beginPath();
      data.forEach((v,i)=>c.lineTo(x(i),y(v)));
      c.strokeStyle=c.fillStyle=colour;
      c.lineWidth=5;
      c.stroke();
      if(index<=end) {
        c.beginPath(); c.arc(x(index),y(data[index]),9,0,Math.PI*2); c.fill();
      }
    }
    cursor.max=end;
    cursor.value=Math.min(index,end);
    cursor.disabled=end===0;
    cursor.setAttribute('aria-valuetext',labels[cursor.valueAsNumber]);
    cursor.oninput=()=>onSelect(cursor.valueAsNumber);
    get('axis-left').textContent=labels[0];
    get('axis-right').textContent=labels[end];
    get('axis-scale').textContent='0 – '+number(peak)+' pixels';
  }

  function lightingUI(id,p,s) {
    const history=id==='reuse' && p.camera!=='loop',panel=id==='ssgi' && p.panel==='orange';
    const show=history || panel || id==='contact';
    get('viewer').classList.toggle('lighting',show);
    get('lighting').hidden=!show;
    if(!show) return;
    const title=get('study-title'),values=get('study-values'),note=get('study-note');
    const jump=get('jump-cut');
    jump.hidden=!history;
    plot.hidden=get('study-axis').hidden=panel;
    values.replaceChildren();
    function value(text,colour) {
      const span=document.createElement('span');
      span.textContent=text;
      if(colour) span.style.color=colour;
      values.append(span);
    }
    if(history) {
      const rows=s.retainedCurve;
      jump.onclick=()=>select('frame',rows[0].frame);
      title.textContent='After the cut · '+(s.offsetPx<0?'B':'A')+' camera';
      cursor.setAttribute('aria-label','Inspect a frame after the camera cut');
      plotSeries([{data:rows.map(r=>r.changed),colour:amber},{data:rows.map(()=>0),colour:mint}],
        s.age,rows.map(r=>'Frame '+r.frame),i=>select('frame',rows[i].frame));
      value('Keep '+number(rows[s.age]?.changed??0),amber);
      value('Reset 0',mint);
      value('Recovery · '+s.recoveryFrames+' frames');
      note.textContent='Residual pixels against a clean restart. Drag the plot to inspect the history window.';
    } else if(panel) {
      title.textContent=s.wallLeaks?'Rejected · light behind the partition':'Orange panel · identical rays';
      value(number(s.visible)+' visible rays');
      value(number(s.recovered)+' recovered',mint);
      value(number(s.edgeLeaks)+' outside panel',pink);
      value(number(s.occludedLeaks)+' obstructed',pink);
      note.textContent='No fill loses '+s.expectedLight.toFixed(4)+' mean RGB. '+
        (p.leaks?'Amber marks lost light and pink marks excess.':'Compare to see the effect of the probe on misses.');
    } else {
      const rows=s.sweep;
      title.textContent='Depth thickness · '+p.length.toFixed(2)+' m ray';
      cursor.setAttribute('aria-label','Inspect depth thickness');
      plotSeries([{data:rows.map(r=>r.missed),colour:amber},{data:rows.map(r=>r.falseHits),colour:pink}],
        Math.round(p.thickness*20)-1,rows.map(r=>r.thickness.toFixed(2)+' m'),i=>select('thickness',rows[i].thickness));
      value(number(s.missed)+' missed',amber);
      value(number(s.falseHits)+' false hits',pink);
      value('At '+p.thickness.toFixed(2)+' m');
      note.textContent='Drag the plot to change thickness. The ray length and step count stay fixed.';
    }
  }
  GameTricks.lightingUI=lightingUI;
})();
