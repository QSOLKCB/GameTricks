(() => {
  'use strict';
  const { labs, sources, scenes, surface, W, H, benchmark } = GameTricks;
  const get = id => document.getElementById(id);
  const scene = get('scene').getContext('2d');
  const dialog = document.querySelector('dialog');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const make = (tag, text) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const defaults = def => Object.fromEntries(def.fields.map(f=>[f.key,f.value]));
  const pad = n => String(n).padStart(2,'0');
  const stamp = secs => Math.floor(secs/60)+':'+pad(secs%60);
  let lab, params, current, other, index, compare, paused, clock, last;
  let showFrame, nextTick = 0, dirty = false, frame = 0, timing = null, revision = 0;

  function configure() {
    const [id, query] = location.hash.slice(1).split('?');
    index = Math.max(0, labs.findIndex(l=>l.id===id));
    lab = labs[index];
    params = defaults(lab);
    const args = new URLSearchParams(id===lab.id ? query : '');
    for (const f of lab.fields) {
      if (!args.has(f.key)) continue;
      const v = args.get(f.key);
      if (f.options) {
        if (Object.hasOwn(f.options,v)) params[f.key] = v;
      } else if (typeof f.value === 'boolean') {
        params[f.key] = v === 'true';
      } else {
        const value = Number(v);
        if (value >= f.min && value <= f.max) {
          const rounded = Math.round((value-f.min)/f.step)*f.step+f.min;
          params[f.key] = +rounded.toFixed(6);
        }
      }
    }
    compare = args.get('compare') === 'true';
    get('wipe').value = args.get('cut') || lab.cut || 50;
    clock = lab.id==='rig' ? .82 : 0;
    paused = reduced.matches || Boolean(lab.frames);
    last = undefined;
    nextTick = 0;
    get('viewer').classList.toggle('dense',lab.fields.length>4);
    get('viewer').classList.toggle('inspect',lab.id==='stable');
    get('inspection').hidden=lab.id!=='stable';
    get('track').replaceChildren();
    get('peaks').hidden=true;
    if(lab.id==='stable' && params.mask) params.errors=false;
    document.title = lab.title+' · GameTricks';
    get('number').textContent = 'Lab '+pad(index+1);
    for (const key of ['category','title','description']) get(key).textContent = lab[key];
    get('scene').setAttribute('aria-label',lab.alt);
    get('viewer').classList.toggle('chart',Boolean(lab.overlay));
    // Keep the playback badge off chart labels at narrow widths.
    get(lab.overlay?'compare':'scene').after(get('live'));
    get('viewer').classList.toggle('stone',lab.id==='texture');
    get('motion').hidden = !lab.animated;
    get('run').hidden = lab.id!=='maths';
    get('tile').hidden = lab.id!=='texture';
    get('rebake').hidden = lab.id!=='baked';
    scene.canvas.classList.toggle('interactive',lab.id==='grip');
    for (const card of get('cards').children) {
      if (card.hash === '#'+lab.id) card.setAttribute('aria-current','page');
      else card.removeAttribute('aria-current');
    }
    buildFields();
    invalidate();
  }

  function updateAddress() {
    const args = new URLSearchParams();
    for(const f of lab.fields) if (params[f.key]!==f.value) args.set(f.key,params[f.key]);
    if (compare) {
      args.set('compare','true');
      if (!lab.overlay) args.set('cut',get('wipe').value);
    }
    history.replaceState(null,'','#'+lab.id+(args.size ? '?'+args : ''));
  }

  const displays = new Map();
  function buildFields() {
    displays.clear();
    get('controls').replaceChildren();
    for(const f of lab.fields) {
      const toggle = typeof f.value==='boolean';
      const row = make('div'), label = make('label',f.name);
      const input = make(f.options ? 'select':'input'), out = make('output');
      input.id = 'param-'+f.key;
      label.htmlFor = input.id;
      row.className = 'field';
      row.append(label);
      if(toggle) {
        label.className='switch';
        input.type='checkbox';
        input.checked=params[f.key];
        label.append(input);
      } else {
        if(f.options) {
          for (const [value,name] of Object.entries(f.options)) input.add(new Option(name,value));
        } else {
          Object.assign(input,{type:'range',min:f.min,max:f.max,step:f.step});
          out.setAttribute('for', input.id);
          label.append(out);
        }
        input.value = params[f.key];
        row.append(input);
      }
      const display = () => {
        if (toggle || f.options) return;
        out.value = input.value+f.unit;
        input.setAttribute('aria-valuetext',out.value);
        input.style.setProperty('--amount',(input.value-f.min)/(f.max-f.min)*100+'%');
      };
      displays.set(f.key,display);
      // Reuse the range display for animation without dispatching an input event.
      if (lab.frames && f.key==='frame') showFrame=display;
      input.oninput = () => {
        const startCut=lab.id==='reuse' && f.key==='camera' && params.camera==='loop';
        params[f.key] = toggle ? input.checked : f.options ? input.value : input.valueAsNumber;
        if(startCut) {
          get('param-frame').value=params.frame=40;
          showFrame();
        }
        if(lab.id==='contact' && f.key==='view' && params.view==='truth') compare=true;
        if(lab.id==='stable') {
          if(!['frame','mask','errors','lines'].includes(f.key)) get('peaks').hidden=true;
          if(input.checked && (f.key==='mask' || f.key==='errors')) {
            const off=f.key==='mask'?'errors':'mask';
            get('param-'+off).checked=params[off]=false;
          }
        }
        if (lab.frames) paused=true;
        display();
        syncFields();
        updateAddress();
        invalidate();
      };
      display();
      get(lab.id==='stable' && f.key==='frame'?'track':'controls').append(row);
    }
    syncFields();
  }
  function syncFields() {
    if(lab.id==='splitabs') {
      const preset=params.turning && (params.case677 || params.loadCase!=='manual');
      get('param-loadCase').disabled=!params.turning || params.case677;
      const transfer=params.case677 || (GameTricks.loadCases[params.loadCase]?.transfer??params.transfer);
      get('param-midLoad').disabled=!params.turning || !transfer;
      for(const key of ['fine','case677','valves','impulse']) get('param-'+key).disabled=!params.turning;
      for(const key of Object.keys(GameTricks.case677))
        get('param-'+key).closest('.field').hidden=preset;
      get('swap-grip').hidden=get('equal-grip').hidden=preset;
    }
    if(lab.id==='reuse') get('param-residual').disabled=params.camera==='loop';
    if(lab.id==='ssgi') {
      for(const key of ['probe','wall','leaks']) get('param-'+key).disabled=params.panel!=='orange';
    }
    if(lab.id==='stable') {
      get('param-travel').disabled=params.path==='still';
      get('param-yaw').disabled=params.path!=='turn';
      get('param-fit').disabled=params.path!=='turn' || !params.yaw;
      get('param-matched').disabled=get('param-blend').disabled=get('param-lines').disabled=params.count===1;
      get('param-band').disabled=!params.matched || !params.blend || params.count===1;
    }
    if(lab.id==='baked') get('rebake').disabled=params.baked===params.lamp;
    if(lab.id==='viewmodel') get('param-toolFov').disabled=!params.isolate;
  }

  function changeGrip(equal) {
    const {left,right}=params;
    const mean=+((left+right)/2).toFixed(2);
    paused=true;
    setSliders(equal?{left:mean,right:mean}:{left:right,right:left});
    updateAddress();
  }
  get('swap-grip').onclick=()=>changeGrip(false);
  get('equal-grip').onclick=()=>changeGrip(true);

  function setSliders(changes) {
    for(const [key,value] of Object.entries(changes)) {
      const input=get('param-'+key);
      input.value=value;
      params[key]=input.valueAsNumber;
      displays.get(key)();
    }
    syncFields();
    invalidate();
  }
  get('rebake').onclick=()=>{
    setSliders({baked:params.lamp});
    updateAddress();
  };

  function seekShadow(frame) {
    paused=true;
    setSliders({frame:(frame+64)%64});
    updateAddress();
  }
  get('step-back').onclick=()=>seekShadow(params.frame-1);
  get('step-ahead').onclick=()=>seekShadow(params.frame+1);
  get('scan').onclick=async()=>{
    paused=true;
    viewerControls();
    updateAddress();
    const id=revision,button=get('scan'),peaks=get('peaks');
    button.disabled=true;
    peaks.hidden=true;
    let split,shimmer,mean=0,edge=0,mae=0,reads=0;
    for(let frame=0;frame<64;frame++) {
      button.textContent=(frame+1)+' / 64';
      await new Promise(requestAnimationFrame);
      if(id!==revision) return;
      const s=GameTricks.measureShadows({...params,frame});
      mean+=s.shimmer/64;
      edge+=s.edges.f1/64;
      mae+=s.mae/64;
      reads+=s.depthReads/64;
      if(s.crossDelta>0 && (!split || s.crossDelta>split.crossDelta)) split=s;
      // A filtered lookup on an integer-shifted grid can differ by roundoff.
      if(s.shimmer>1e-12 && (!shimmer || s.shimmer>shimmer.shimmer)) shimmer=s;
    }
    peaks.replaceChildren(make('span',split?'Peak split change · '+split.crossDelta.toFixed(2):
      shimmer?'No split changes':'No snapped changes'));
    peaks.append(make('span','Snapped means · Shimmer '+(100*mean).toFixed(6)+'% · Edge F1 '+
      (100*edge).toFixed(4)+'% · Floor MAE '+(100*mae).toFixed(6)+'% · '+reads.toFixed(1)+' depth reads'));
    const targets=split && split===shimmer ? [['Worst split & shimmer',split]] :
      [['Worst split',split],['Peak shimmer',shimmer]];
    for(const [label,s] of targets) {
      if(!s) continue;
      const jump=make('button',label+' · '+s.frame);
      jump.onclick=()=>seekShadow(s.frame);
      peaks.append(jump);
    }
    peaks.hidden=false;
    seekShadow((split || shimmer || params).frame);
  };

  function showScores() {
    const scores=get('scores'),s=current.stats;
    scores.replaceChildren();
    for(const view of other?[other,current]:[current]) {
      const a=view.stats,tr=make('tr');
      const percent=(v,n)=>(100*v).toFixed(n)+'%';
      tr.append(make('th',a.snapped?'Snapped':'Free'),make('td',percent(a.shimmer,3)),
        make('td',percent(a.mae,2)),make('td',percent(a.edges.f1,2)),make('td',a.crossChanged));
      scores.append(tr);
    }
    const count=n=>n.toLocaleString('en-US');
    const width=s.splitWidthsM?(['median','near','far'].includes(params.band)?'Path medians ':'Half-widths ')+
      s.splitWidthsM.map(v=>(v*100).toFixed(2)+' cm').join(' / '):
      params.blend?'15 cm blend':'hard split';
    get('coverage').textContent=count(s.pixels)+' shared · '+count(s.excluded)+' excluded · '+
      count(s.crossings)+' crossed a split · '+count(s.depthReads)+' depth reads per grid'+
      (params.matched && params.count>1?' · 60 cm margins · '+width+
        ' · Snapped split change '+s.crossDelta.toFixed(2):'');
    get('legend').textContent=params.mask?'Amber shows change, green marks change on a split crossing and blue marks excluded ground.':
      params.errors?'Amber marks missing shadow and pink marks excess shadow against the exact boxes.':
      'Lower shimmer and floor error are better. Higher edge F1 means closer agreement within one pixel.';
  }

  // Share the same force controls with keyboard users. Commit one URL per drag.
  function plotPoint(event,dragging) {
    const rect=scene.canvas.getBoundingClientRect();
    return GameTricks.gripDemand((event.clientX-rect.left)*W/rect.width,
      (event.clientY-rect.top)*H/rect.height,dragging);
  }
  let plotPointer=null;
  scene.canvas.onpointerdown=event=>{
    if(lab.id!=='grip' || event.button!==0 || !event.isPrimary) return;
    const demand=plotPoint(event,false);
    if(!demand) return;
    plotPointer=event.pointerId;
    scene.canvas.setPointerCapture(plotPointer);
    setSliders(demand);
  };
  scene.canvas.onpointermove=event=>{
    if(lab.id==='grip' && plotPointer===event.pointerId) {
      setSliders(plotPoint(event,true));
    }
  };
  scene.canvas.onlostpointercapture=event=>{
    if(plotPointer!==event.pointerId) return;
    plotPointer=null;
    if(lab.id==='grip') updateAddress();
  };

  function comparisonLabels() {
    if(lab.id==='ssgi' && params.panel==='orange')
      return ['Zero on miss',params.probe==='local'?'Local probe':'Open probe'];
    if(lab.id==='contact' && params.view==='truth') return ['Geometry','Screen trace'];
    return lab.compare;
  }
  function viewerControls() {
    const split = compare && !lab.overlay;
    get('divider').hidden = !split;
    get('divider').style.setProperty('--cut',get('wipe').value+'%');
    get('before').hidden = get('after').hidden = !split;
    const labels=comparisonLabels();
    get('before').textContent = labels[0];
    get('after').textContent = labels[1];
    get('compare').setAttribute('aria-pressed',compare);
    get('compare').title = labels.join(' vs ');
    get('motion').setAttribute('aria-label',paused ? 'Play':'Pause');
    get('motion').querySelector('use').setAttribute('href',paused ? '#play':'#pause');
    get('metrics').setAttribute('aria-live',lab.frames && !paused?'off':'polite');
    get('live').hidden = split || !lab.animated;
    get('live').classList.toggle('paused',paused);
    get('live').querySelector('span').textContent = paused ? 'Paused':'Live';
  }

  function invalidate() {
    revision++;
    get('scan').disabled=false;
    get('scan').textContent='Scan path';
    timing = null;
    get('run').disabled = false;
    get('run').textContent = 'Run benchmark';
    get('extra').hidden = true;
    dirty = true;
    viewerControls();
    schedule();
  }

  function rebuild() {
    const render = scenes[lab.id];
    current = compare && render.pair ? render.pair(params) : render(params, compare && lab.overlay);
    other = compare && !lab.overlay ? (current.reference || render(params,true)) : null;
    GameTricks.lightingUI(lab.id,params,current.stats);
    const driving=lab.id==='splitabs' && params.turning;
    get('viewer').classList.toggle('driving',driving);
    get('drive').hidden=!driving;
    if(driving) GameTricks.turnScores(current.stats);
    const values = current.metrics;
    get('metrics').replaceChildren();
    for(let i=0;i<values.length;i+=2) {
      const pair = make('div');
      pair.append(make('dt',values[i]),make('dd',values[i+1]));
      get('metrics').append(pair);
    }
    get('sample').hidden = lab.id!=='maths';
    if (lab.id==='maths') {
      const stats=current.stats;
      get('sample').textContent='At x = '+params.x+' · Reference '+stats.exact.toPrecision(8)+
        ' · Estimate '+stats.estimate.toPrecision(8)+' · Error '+(stats.signedRelativeError*100).toPrecision(4)+'%';
    }
    if (current.note) {
      get('extra').hidden=false;
      get('extra').textContent=current.note;
      if (lab.id==='stable') showScores();
      if (lab.id==='cascades' && other) {
        get('extra').textContent+=' · One map near error '+(100*other.stats.nearMae).toFixed(2)+'%';
      }
      if (lab.id==='reuse' && other) {
        get('extra').textContent+=' · Fresh mask error '+(100*other.stats.mae).toFixed(2)+'%';
      }
      if (lab.id==='viewmodel' && other) {
        const {hiddenPixels,projectedPixels}=other.stats;
        get('extra').textContent+=' · Reference loss '+(100*hiddenPixels/projectedPixels).toFixed(1)+'%';
      }
    }
    if (current.tile) {
      get('extra').hidden = false;
      get('extra').textContent = 'Generated in '+current.stats.generationMs.toFixed(2)+' ms';
    }
    dirty = false;
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function draw(now) {
    frame = 0;
    const playing = lab.animated && !paused && !dialog.open && !document.hidden;
    if (playing && lab.frames && now>=nextTick) {
      nextTick=now+100;
      params.frame=(params.frame+1)%lab.frames;
      const input=get('param-frame');
      input.value=params.frame;
      showFrame();
      dirty=true;
    }
    if (dirty) rebuild();
    if (playing && last !== undefined) clock += Math.min(.1,(now-last)/1000);
    last = playing ? now : undefined;
    current.paint(scene,clock);
    if (other) {
      scene.save();
      scene.beginPath();
      // The stone canvas may be cropped evenly to fill a tall panel.
      const screen = get('scene');
      const visible = lab.id==='texture' ? Math.min(W,H*screen.clientWidth/screen.clientHeight) : W;
      scene.rect(0,0,(W-visible)/2+visible*get('wipe').valueAsNumber/100,H);
      scene.clip();
      other.paint(scene,clock);
      scene.restore();
    }
    if (playing) schedule();
  }

  function download(blob,name) {
    const url=URL.createObjectURL(blob);
    const link=make('a');
    link.href=url;
    link.download=name;
    link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }
  get('export').onclick=()=>{
    if(lab.frames) { paused=true; viewerControls(); updateAddress(); }
    if (dirty) rebuild();
    const report = {
      schema:'GameTricks/1',lab:lab.id,settings:{...params,...current.stats.fixture},replay:location.hash||'#alpine',
      reference:compare ? comparisonLabels()[0] : null, measured:current.stats,
      ...(other ? {referenceMeasurements:other.stats} : {}),
      ...(timing ? {benchmark:timing} : {}),
      scope:lab.limits
    };
    download(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}),'GameTricks-'+lab.id+'.json');
  };
  get('tile').onclick=()=>{
    if(dirty) rebuild();
    const name='stone-'+params.seed+'-'+params.size+'.png';
    current.tile.toBlob(blob=>download(blob,name));
  };
  get('run').onclick=async()=>{
    const id=revision;
    get('run').disabled=true;
    get('run').textContent='Measuring…';
    const results=await benchmark({...params});
    if (revision!==id) return;
    timing=results;
    get('run').disabled=false;
    get('run').textContent='Run again';
    get('extra').hidden=false;
    get('extra').textContent='Median per 262,144 calls · Native '+timing.medianReferenceMs.toFixed(2)+
      ' ms · Estimate '+timing.medianApproximationMs.toFixed(2)+' ms';
  };
  get('motion').onclick=()=>{
    if(get('scan').disabled) invalidate();
    paused=!paused;
    if(lab.frames && paused) updateAddress();
    viewerControls();
    schedule();
  };
  get('compare').onclick=()=>{ compare=!compare; updateAddress(); invalidate(); };
  get('wipe').oninput=()=>{ updateAddress(); viewerControls(); schedule(); };
  get('clear').onclick=()=>{
    history.replaceState(null,'','#'+lab.id);
    configure();
  };
  function expand() {
    const big = get('viewer').classList.toggle('big');
    get('enlarge').setAttribute('aria-label',big?'Exit expanded view':'Expand view');
    get('enlarge').querySelector('use').setAttribute('href',big?'#close':'#expand');
    for (const el of document.querySelectorAll('header,.intro,aside,#collection,footer')) el.inert=big;
    get('enlarge').focus({preventScroll:true});
  }
  get('enlarge').onclick=expand;
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape' && get('viewer').classList.contains('big')) expand();
  });
  document.addEventListener('visibilitychange',schedule);
  window.addEventListener('resize',schedule);
  new ResizeObserver(schedule).observe(get('scene'));

  function go(id) {
    const hash = '#'+id;
    if (location.hash !== hash) history.pushState(null,'',hash);
    configure();
    window.scrollTo(0,0);
  }
  window.addEventListener('hashchange',()=>{
    if (location.hash==='#collection') return;
    window.scrollTo(0,0);
    if(get('viewer').classList.contains('big')) expand();
    configure();
  });
  get('previous').onclick=()=>go(labs[(index+labs.length-1)%labs.length].id);
  get('next').onclick=()=>go(labs[(index+1)%labs.length].id);
  document.querySelector('.browse').onclick=e=>{
    e.preventDefault();
    get('collection').scrollIntoView({block:'start'});
    get('cards').querySelector('[aria-current]').focus({preventScroll:true});
  };

  const notes=get('notes');
  function link(url,title) {
    const a=make('a',title);
    a.href=url;
    a.target='_blank';
    a.rel='noopener noreferrer';
    return a;
  }
  function reference(i,at,forLab) {
    const h=make('h3');
    if (i===5) {
      h.append(link('https://0x5f37642f.com/documents/LomontInvSqrt.pdf','Fast Inverse Square Root'));
      notes.append(h,make('p','Chris Lomont · Numerical analysis of the classic seed and the 0x5f375a86 variant.'));
      return;
    }
    const s=sources[i];
    at ??= s.at;
    h.append(link('https://www.youtube.com/watch?v='+s.id+'&t='+at+'s',s.title+' ↗'));
    notes.append(h,make('p',[s.channel,s.published.slice(0,10),stamp(at)+' / '+stamp(s.seconds)].join(' · ')),make('p',s.note));
    if(i===3) {
      const guide='https://vehicle-fundamentals.prototypeeverything.com/';
      for(const [id,path,title] of [
        ['rig','suspension/spring-damper/','Spring and damper guide'],
        ['loads','suspension/wheel-load/','Weight transfer and wheel load'],
        ['abs','assists/anti-lock/','Anti-lock brakes and combined tyre forces']
      ]) {
        if(forLab && id!==(['grip','splitabs'].includes(forLab)?'abs':forLab)) continue;
        const paragraph=make('p');
        paragraph.append(link(guide+path,title+' ↗'));
        notes.append(paragraph);
      }
    }
    if(i===2) notes.append(link('https://learnopengl.com/Advanced-Lighting/Parallax-Mapping','Parallax mapping reference ↗'));
  }
  function reading(def) {
    if(!def.reading) return;
    const title=make('h3');
    title.append(link(def.reading[1],def.reading[0]+' ↗'));
    notes.append(title);
  }
  get('explain').onclick=()=>{
    get('dialog-title').textContent=lab.title;
    notes.replaceChildren(make('h3','Try this'),make('p',lab.try),make('h3','How it works'),make('p',lab.idea),
      make('code',lab.code),make('h3','Before using it in a game'),make('p',lab.limits),
      make('h3','Implementation'),make('p',lab.files));
    if(lab.source!=null) reference(lab.source,lab.at,lab.id);
    reading(lab);
    dialog.showModal();
  };
  get('sources').onclick=()=>{
    get('dialog-title').textContent='Sources';
    notes.replaceChildren(make('p','Video links jump to the relevant passage. Dates follow the source metadata. The experiments are independent implementations.'));
    for(let i=0;i<=5;i++) reference(i);
    labs.forEach(reading);
    dialog.showModal();
  };
  dialog.onclose=schedule;
  dialog.addEventListener('click',event=>{
    if(event.target!==dialog) return;
    const r=dialog.getBoundingClientRect();
    if(event.clientX<r.left || event.clientX>r.right || event.clientY<r.top || event.clientY>r.bottom) dialog.close();
  });

  // Small previews are rendered locally, one at a time, after the active lab.
  const previews=[];
  for(const [i,def] of labs.entries()) {
    const card=make('a'), thumb=surface(360,210);
    card.href='#'+def.id;
    card.className='card';
    const num=make('span',pad(i+1)), name=make('span',def.short||def.title);
    num.className='index';
    name.className='name';
    card.append(thumb.canvas,num,name);
    card.onclick=e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey) return;
      e.preventDefault();
      go(def.id);
    };
    get('cards').append(card);
    previews.push(()=>{
      const ctx=surface();
      const preview=def===lab && !compare && def.fields.every(f=>params[f.key]===f.value)
        ? current : scenes[def.id](defaults(def), false, true);
      preview.paint(ctx,.82);
      thumb.drawImage(ctx.canvas,0,0,360,210);
    });
  }
  configure();
  function thumbnail() {
    if(previews.length) {
      previews.shift()();
      requestAnimationFrame(thumbnail);
    }
  }
  requestAnimationFrame(()=>requestAnimationFrame(thumbnail));
})();
