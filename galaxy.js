// The portal and the full-screen scene browser share one inclined star field.
(() => {
  'use strict';
  const root = document.getElementById('momainf-galaxy');
  if (!root) return;
  const $ = selector => root.querySelector(selector);
  const html = document.documentElement;
  const text = (en, zh) => html.dataset.lang === 'zh' ? zh : en;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const tau = 2 * Math.PI;
  const interval = 6400;
  const layer = $('.galaxy-stars');
  const bar = $('.galaxy-nav');
  const close = $('.galaxy-close');
  const pause = $('.galaxy-play');
  const meter = $('.elapsed circle');
  const grid = $('.galaxy-grid');
  const scrub = $('.galaxy-scrub');
  const range = $('.galaxy-scale input');
  const ticks = $('.galaxy-ticks');
  const field = $('.sky');
  const entry = document.querySelector('.cosmos .sky');
  const modal = () => document.querySelector('dialog[open]');
  let active = false;
  let playing = !reduced.matches && !navigator.connection?.saveData;
  let opener, records, cards;
  let selected = 0;
  let elapsed = 0;
  let lastFrame = 0;
  let frame = 0;
  let entryVisible = false;
  let orbitTime = 0;
  let dragging = false;
  const skies = new Map();

  // Draw a dense, seeded disk once at the display resolution. Only the
  // foreground stars need their positions projected again during playback.
  function makeSky(container) {
    const full = container === field;
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    const ratio = Math.min(devicePixelRatio, 2, 2800 / w, 2400 / h);
    const prev = skies.get(container);
    if (prev && prev.w === w && prev.h === h && prev.ratio === ratio) return;
    const canvas = () => {
      const node = document.createElement('canvas');
      node.width = Math.round(w * ratio);
      node.height = Math.round(h * ratio);
      return node;
    };
    const base = canvas();
    const disk = canvas();
    const overlay = canvas();
    overlay.className = 'sparkle';
    const bg = base.getContext('2d');
    const stars = disk.getContext('2d');
    const front = overlay.getContext('2d');
    if (!bg || !stars || !front) return;
    let seed = 879;
    const rnd = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
    const bell = () => rnd()+rnd()+rnd()+rnd()-2;
    const accent = ['#b7dbff','#fff4da','#fff','#96b2fd','#d2ceff'];
    const unit = Math.max(.73, Math.min(w / 1400, 1.5));
    const cx = w*.5, cy = h*(full ? .46 : .485);
    const tilt = full ? -.075 : -.205;
    const rx = Math.max(w * (full ? .485 : .426), h * .57);
    const ry = Math.min(h * (full ? .29 : .345), rx * .63);

    bg.scale(ratio,ratio);
    bg.fillStyle = '#020408';
    bg.fillRect(0,0,w,h);
    function cloud(x, y, a, b, color, strength) {
      bg.save();
      bg.translate(x, y);
      bg.rotate(tilt);
      bg.scale(a,b);
      const gradient = bg.createRadialGradient(0,0,0,0,0,1);
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, 'transparent');
      bg.fillStyle = gradient;
      bg.globalAlpha = strength;
      bg.fillRect(-1,-1,2,2);
      bg.restore();
    }
    bg.globalCompositeOperation = 'lighter';
    cloud(cx,cy,rx*1.7,ry*1.65,'#102451',.72);
    cloud(cx,cy,rx*.9,ry*.95,'#03040b',.6);
    cloud(cx-rx*.66,cy+rx*.17,rx*.8,ry*1.08,'#203760',.64);
    cloud(cx+rx*.73,cy-rx*.13,rx*.64,ry*1.1,'#372953',.48);

    // Several stellar populations, from diffuse gas to narrow dust lanes.
    function project(ctx) {
      ctx.scale(ratio,ratio);
      ctx.translate(cx,cy);
      ctx.rotate(tilt);
      ctx.globalCompositeOperation = 'lighter';
    }
    project(stars);
    project(front);
    const groups = [
      [1.0,.33,.21,22000,'#688ed6',.28],
      [1.05,.14,.12,26000,'#799ce7',.36],
      [1,.074,.05,25000,'#9bbdff',.39],
      [.98,.016,.018,12000,'#a5cbff',.61],
      [1.02,.006,.009,5600,'#e9f5ff',.74],
      [1.15,.012,.01,5700,'#787ed0',.46],
      [1.26,.004,.004,2250,'#a5abef',.4],
      [.886,.007,.005,3600,'#deb799',.61],
      [.90,.025,.02,5300,'#edcdb6',.36],
      [.72,.16,.14,4200,'#758cc6',.24]
    ];
    for (const [orbit, spread, thickness, count, color, opacity] of groups) {
      stars.fillStyle = color;
      const total = Math.round(count*unit);
      for (let j=0;j<total;j++) {
        const phase = rnd()*tau;
        const x = Math.cos(phase), y = Math.sin(phase);
        const curve = Math.sin(phase*3+.75) * spread*.29;
        const radius = orbit + curve + spread*bell();
        const px = rx*x*radius, py = ry*(y*radius + thickness*bell());
        const clumps = .7 + .23*Math.sin(phase*5+orbit*6) + .11*Math.cos(phase*17+orbit);
        const light = (1.1-.52*y)*(.46+.95*x*x)*clumps;
        const size = (.22 + .94*rnd()**4) * unit;
        stars.globalAlpha = Math.min(.96,opacity*light*(.25+rnd()*.87));
        stars.fillRect(px,py,size,size);
      }
    }
    // Bloom at two spatial scales. The underlying full-resolution dust stays sharp.
    function paint(blur, strength) {
      bg.save();
      bg.setTransform(1,0,0,1,0,0);
      bg.globalAlpha = strength;
      if (blur) bg.filter = 'blur(' + blur*ratio*unit + 'px)';
      bg.drawImage(disk,0,0);
      bg.restore();
    }
    paint(20,.95);
    paint(4,.76);
    paint(0,1);
    for (let i=0; i<w*h/395; i++) {
      const x = rnd()*w, y = rnd()*h;
      const size = (.35+1.3*rnd()**7)*unit;
      bg.globalAlpha = .13 + .78*rnd();
      bg.fillStyle = accent[i%5];
      bg.fillRect(x,y,size,size);
      if (size>1.16*unit && rnd()<.23) cloud(x,y,size*5,size*5,'#97bdff',.26);
    }
    const beacons = [];
    for (let i=0; i<Math.round(unit*480); i++) {
      const r = .65+rnd()*.7;
      beacons.push({r, a:rnd()*tau, lift:bell()*.15, speed:.026/Math.pow(r,1.5),
        size:(.42+1.34*rnd()**7)*unit, color:accent[i%5], flare:i%41===0});
    }
    const state = {w,h,ratio,beacons,front,rx,ry};
    skies.set(container,state);
    drawLights(state);
    container.replaceChildren(base,overlay);
  }

  function drawLights({w,h,front,beacons,rx,ry}) {
    front.clearRect(-w-h,-w-h,2*(w+h),2*(w+h));
    for (const light of beacons) {
      const angle = light.a + light.speed*orbitTime;
      const x = rx * light.r * Math.cos(angle);
      const y = ry * (light.r*Math.sin(angle) + light.lift);
      const glow = .64 + .35*Math.sin(3*light.a+orbitTime*.9);
      front.globalAlpha = glow;
      front.fillStyle = light.color;
      front.beginPath();
      front.arc(x,y,light.size,0,tau);
      front.fill();
      if (light.flare) {
        const g = front.createRadialGradient(x,y,0,x,y,19);
        g.addColorStop(0,'#ffffff');
        g.addColorStop(.12,'#b8d6ff99');
        g.addColorStop(.5,'#75a6ff31');
        g.addColorStop(1,'#7f99ff00');
        front.fillStyle = g;
        front.fillRect(x-19,y-19,38,38);
        front.fillRect(x-.38,y-14,.76,28);
        front.fillRect(x-14,y-.38,28,.76);
      }
    }
  }

  // Replay the original signature. Keep the final wordmark legible at rest.
  function sign() {
    if (reduced.matches) return;
    const traces = [...root.querySelectorAll('.hw-stroke')];
    const lengths = traces.map(p => p.getTotalLength());
    const total = lengths.reduce((a,b) => a+b,0);
    let delay = 100;
    traces.forEach((p,i) => {
      const length = lengths[i];
      const duration = 1450*length/total;
      p.getAnimations().forEach(a => a.cancel());
      p.style.strokeDasharray = String(length);
      p.animate([{strokeDashoffset:length},{strokeDashoffset:0}],
        {duration,delay,fill:'backwards',easing:'ease-in-out'});
      delay += duration + 22;
    });
  }
  $('.galaxy-lockup').addEventListener('pointerenter',sign);

  // A circular queue keeps all 64 records reachable. Only the nearest neighbours
  // are painted or preloaded. The actual photo is shared with the scene viewer.
  const title = item => text(item.name,item.nameZh);
  const count = n => String(n).padStart(2,'0');
  // Each SceneSpec owns one node throughout the session. Its address in the
  // star field stays the same when the slideshow changes the central preview.
  const mode = $('.galaxy-mode');
  const constellation = $('.constellation');
  const wire = $('.star-link');
  const NS = 'http://www.w3.org/2000/svg';
  const orbits = [0,1,2].map(() => {
    const ellipse = document.createElementNS(NS,'ellipse');
    wire.before(ellipse);
    return ellipse;
  });
  const hoverPreview = $('.star-hint');
  let mapMode = true, focusedStar = -1, stellarTime = 0, mapSize;
  function makeStar({item},i) {
    const pin = document.createElement('button');
    pin.className = 'scene-star';
    pin.type = 'button';
    pin.tabIndex = -1;
    pin.dataset.spec = item.specId;
    pin.innerHTML = '<i aria-hidden="true"></i><span aria-hidden="true"></span>';
    const size = 4.4 + 2.3*(.5+.5*Math.sin(i*43.23));
    pin.style.setProperty('--size',size.toFixed(2)+'px');
    pin.style.setProperty('--spark', ['#acd4ff','#fff0cf','#c8daff','#e7d7ff','#92d5ff'][i%5]);
    pin.addEventListener('pointerenter',e => {
      if (e.pointerType !== 'mouse' || !mapMode || !active) return;
      focusedStar=i;
      if (i === selected) return;
      const img = hoverPreview.querySelector('img');
      hoverPreview.querySelector('span').textContent = title(item);
      img.src=item.image;
      const {x,y} = cards[i];
      const left = Math.max(94, Math.min(mapSize.width-94,x));
      hoverPreview.style.left=left+'px';
      hoverPreview.style.top=(y>175 ? y-150 : y+22)+'px';
      hoverPreview.hidden=false;
    });
    pin.addEventListener('pointerleave',clearHint);
    pin.addEventListener('click',() => {
      if (dragging) return;
      clearHint();
      if (selected === i) cards[i].button.click();
      else moveTo(i,true);
    });
    constellation.append(pin);
    return pin;
  }
  function clearHint() {
    focusedStar=-1;
    hoverPreview.hidden=true;
  }
  function resizeMap() {
    if (!cards || !mapMode) return;
    const width = root.clientWidth, height = root.clientHeight;
    const portrait = width < .88*height;
    const midX = width*.5, midY = height*.455;
    const short = height <= 590 && width > height;
    const rx = (portrait ? [.337,.4,.463] : [.316,.386,.455]).map(r => width*r);
    const heights = short ? [.194,.25,.31] : portrait ? [.209,.258,.303] : [.231,.264,.299];
    const ry = heights.map(r => height*r);
    const slope = short ? -.02 : portrait ? -.035 : -.061;
    const shear = slope*height/width;
    const matrix = 'matrix(1 '+shear+' 0 1 '+midX+' '+midY+')';
    for (let i=0;i<3;i++) {
      orbits[i].setAttribute('rx',rx[i]);
      orbits[i].setAttribute('ry',ry[i]);
      orbits[i].setAttribute('transform',matrix);
    }
    mapSize = {width,height,midX,midY,rx,ry,shear,portrait};
    placeStars();
  }
  function placeStars() {
    if (!mapSize) return;
    const {width,height,midX,midY,rx,ry,shear,portrait} = mapSize;
    const labels = [];
    // Small deterministic eccentricities keep the trails readable in motion.
    for (const c of cards) {
      const ring = c.item.ring;
      const phase = c.item.angleDeg * Math.PI / 180 + stellarTime * [.017,.012,.009][ring] - .32;
      const dx = rx[ring] * Math.cos(phase) * (1+c.item.rJitter*.28);
      const dy = ry[ring] * Math.sin(phase) * (1+c.item.yJitter*.34);
      c.x = midX + dx;
      c.y = midY + dy + dx*shear;
      c.pin.style.transform='translate3d('+c.x.toFixed(2)+'px,'+c.y.toFixed(2)+'px,0) translate(-50%,-50%)';
    }
    const star = cards[selected];
    wire.setAttribute('x1',midX);
    wire.setAttribute('y1',midY);
    wire.setAttribute('x2',star.x);
    wire.setAttribute('y2',star.y);
    // A few names give a sense of scale. On compact displays the selected
    // photo carries the label, leaving space for touch targets in the sky.
    const showNames = !portrait && width>=960 && height>=660;
    for (const [i,c] of cards.entries()) {
      let visible = false;
      if (showNames && i!==selected && c.item.ring>0 && i%4===0) {
        const x=c.x, y=c.y+22;
        visible = x>94 && x<width-94 && y>115 && y<height*.74 &&
          !cards.some(n => Math.abs(x-n.x)<84 && Math.abs(y-n.y)<19) &&
          !labels.some(n=>Math.abs(x-n.x)<168 && Math.abs(y-n.y)<68);
        if (visible) labels.push({x,y});
      }
      if (visible !== c.named) {
        c.named = visible;
        c.pin.classList.toggle('named',visible);
      }
    }
  }
  function labelMode() {
    const name = mapMode ? text('Gallery view','画廊视图') : text('Star map','星图视图');
    mode.setAttribute('aria-label',name);
    mode.title=name;
  }
  mode.addEventListener('click',()=>{
    mapMode=!mapMode;
    root.classList.toggle('map-mode',mapMode);
    constellation.hidden=!mapMode;
    clearHint();
    labelMode();
    resizeMap();
    arrange();
  });

  function makeCard(item,index) {
    const node = document.createElement('div');
    node.className = 'galaxy-star';
    node.hidden = true;
    const button = document.createElement('button');
    button.className = 'star-plate';
    button.tabIndex = -1;
    button.innerHTML = `
      <img alt="" draggable="false">
      <span class="plaque">
        <span class="plaque-name"></span>
        <span class="plaque-meta"></span>
        <span class="plaque-id"></span>
        <span class="plaque-open"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19L19 5M6 5h13v13"/></svg></span>
      </span>`;
    button.querySelector('.plaque-id').textContent = item.specId;
    const image = button.querySelector('img');
    image.addEventListener('load', () => image.classList.add('ready'));
    button.addEventListener('click', () => {
      if (dragging) return;
      if (index !== selected) moveTo(index,true);
      else {
        elapsed = 0;
        document.dispatchEvent(new CustomEvent('momainf:inspect',{detail:item}));
      }
    });
    node.append(button);
    return {node, button, image, item};
  }
  function setLabels() {
    labelMode();
    grid.setAttribute('aria-label',text('All scenes','全部场景'));
    pause.classList.toggle('paused',!playing);
    pause.setAttribute('aria-label', playing ? text('Pause slideshow','暂停轮播') : text('Play slideshow','开始轮播'));
    if (!cards) return;
    for (const {button,item,pin} of cards) {
      pin.setAttribute('aria-label',title(item));
      pin.querySelector('span').textContent = title(item);
      button.querySelector('.plaque-name').textContent = title(item);
      button.querySelector('.plaque-meta').textContent = item.areaM2.toFixed(1) + ' m²   ·   ' +
        item.objects + text(' objects', ' 个物体');
      button.setAttribute('aria-label',title(item));
    }
  }
  function arrange() {
    if (!cards) return;
    const n = cards.length;
    $('.galaxy-index').textContent = count(selected+1);
    range.value = selected+1;
    range.setAttribute('aria-valuetext',count(selected+1)+' / '+n+' · '+title(cards[selected].item));
    ticks.querySelector('.current')?.classList.remove('current');
    ticks.children[selected].classList.add('current');
    for (let i = 0; i<n; i++) {
      const {node,button,image,item,pin} = cards[i];
      pin.setAttribute('aria-current',String(i===selected));
      pin.tabIndex = i===selected ? 0 : -1;
      const offset = (i-selected+Math.floor(n*1.5))%n-Math.floor(n/2);
      const d = Math.abs(offset);
      node.hidden = d > 5;
      if (node.hidden) {
        node.classList.remove('is-hovered');
        button.tabIndex = -1;
        continue;
      }
      // Keep bandwidth available for the main photo on a cold mobile visit.
      image.fetchPriority = !d ? 'high' : d === 1 ? 'auto' : 'low';
      if (d < 5 && !image.hasAttribute('src')) image.src = item.image;
      const sign = Math.sign(offset);
      const mobile = innerWidth <= 690 && innerHeight > innerWidth;
      const x = (mobile ? [0,.791,1.2,1.53,1.73,1.84] : [0,.813,1.245,1.535,1.737,1.875])[d];
      const y = [0,-.046,-.15,-.243,-.31,-.35][d];
      const scale = [1,.525,.34,.22,.14,.08][d];
      node.dataset.depth = d;
      node.style.setProperty('--x', (100*sign*x) + '%');
      node.style.setProperty('--y', (100*y) + '%');
      node.style.setProperty('--s', scale);
      node.style.setProperty('--turn', (sign * Math.min(d*25,48)) + 'deg');
      node.classList.toggle('is-hovered',!d);
      button.tabIndex = d ? -1 : 0;
      button.setAttribute('aria-current',String(!d));
      if (d) button.removeAttribute('aria-haspopup');
      else button.setAttribute('aria-haspopup','dialog');
    }
    if (mapMode) placeStars();
    layer.setAttribute('aria-label',text('Scene ','场景 ') + count(selected+1) + ' / ' + n);
  }

  function moveTo(index,manual = false) {
    if (!cards) return;
    const follow = layer.contains(document.activeElement);
    const starFocus = constellation.contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    selected = (index + cards.length) % cards.length;
    elapsed = 0;
    meter.style.strokeDashoffset = 1;
    arrange();
    if (follow && manual) cards[selected].button.focus({preventScroll:true});
    if (starFocus && manual) cards[selected].pin.focus({preventScroll:true});
  }
  function initialize() {
    if (records) return;
    records = window.sceneCatalog.then(({stars}) => {
      cards = stars.map(makeCard);
      cards.forEach((card,i) => card.pin = makeStar(card,i));
      resizeMap();
      layer.replaceChildren(...cards.map(c=>c.node));
      range.max = cards.length;
      $('.galaxy-total').textContent = count(cards.length);
      ticks.replaceChildren(...cards.map(() => document.createElement('i')));
      setLabels();
      arrange();
      bar.hidden = false;
      scrub.hidden = false;
    }).catch(() => {
      const p = document.createElement('p');
      p.className = 'galaxy-unavailable';
      p.textContent = text('Scenes unavailable. Reload to try again.', '场景加载失败，请刷新。');
      layer.append(p);
      grid.hidden = true;
    });
  }

  // One clock for both skies. Pause behind native dialogs, inactive tabs and
  // keyboard focus on a scene so inspection never changes the selected record.
  let lastPaint = 0;
  function animate(now) {
    frame = 0;
    if (document.hidden || modal() || (!active && !entryVisible)) return;
    if (now - lastPaint >= 30) {
      lastPaint = now;
      const dt = lastFrame ? Math.min(120,now-lastFrame) : 0;
      lastFrame = now;
      const sky = skies.get(active ? field : entry);
      if (sky && !reduced.matches && (!active || playing)) {
        orbitTime += dt*.001;
        drawLights(sky);
        if (active && cards && mapMode && focusedStar<0 && !dragging) {
          stellarTime += dt*.001;
          placeStars();
        }
      }
      if (active && playing && cards && !dragging && focusedStar<0 && !layer.querySelector(':focus-visible') && !constellation.querySelector(':focus-visible')) {
        // Reading time starts when the selected image has loaded. If the
        // next one is still arriving, hold this frame instead of a blank one.
        const current = cards[selected].image;
        const next = cards[(selected + 1) % cards.length].image;
        if (current.complete) {
          elapsed = current.naturalWidth ? Math.min(interval,elapsed+dt) : interval;
          if (elapsed >= interval && next.complete) moveTo(selected+1);
        }
        meter.style.strokeDashoffset = (1-elapsed/interval).toFixed(4);
      }
    }
    if (active ? playing : !reduced.matches) frame = requestAnimationFrame(animate);
  }
  function resume() {
    lastFrame = 0;
    if (!frame) frame = requestAnimationFrame(animate);
  }
  function toggle(value) {
    playing = value;
    setLabels();
    resume();
  }
  reduced.addEventListener('change', () => toggle(!reduced.matches));
  document.addEventListener('momainf:language', () => {
    setLabels();
    if (active) arrange();
  });
  document.addEventListener('visibilitychange', resume);
  document.addEventListener('close',resume,true);
  new IntersectionObserver(([entryState]) => {
    entryVisible = entryState.isIntersecting;
    if (entryVisible) makeSky(entry);
    resume();
  }).observe(entry);

  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (entryVisible) makeSky(entry);
      if (active) {
        makeSky(field);
        resizeMap();
        arrange();
      }
    },120);
  });

  function show(trigger) {
    if (active || modal()) return;
    opener = trigger || document.activeElement;
    active = true;
    html.classList.add('galaxy-open');
    root.inert = false;
    root.setAttribute('aria-hidden','false');
    root.classList.add('is-active');
    initialize();
    makeSky(field);
    resizeMap();
    sign();
    close.focus({preventScroll:true});
    elapsed = 0;
    meter.style.strokeDashoffset = 1;
    resume();
  }
  function dismiss() {
    active = false;
    clearHint();
    root.classList.remove('is-active');
    html.classList.remove('galaxy-open');
    const target = opener?.getClientRects().length && opener !== document.body
      ? opener : document.querySelector('.cosmos .button');
    target?.focus({preventScroll:true});
    root.inert = true;
    root.setAttribute('aria-hidden','true');
    bottomSince = performance.now();
    pull = 0;
    resume();
  }
  close.addEventListener('click',dismiss);
  document.addEventListener('click',e => {
    const trigger = e.target.closest('[data-open-galaxy]');
    if (trigger) show(trigger);
  });
  grid.addEventListener('click', () => { clearHint(); document.getElementById('all-scenes').click(); });
  $('.galaxy-prev').addEventListener('click',()=>moveTo(selected-1,true));
  $('.galaxy-next').addEventListener('click',()=>moveTo(selected+1,true));
  pause.addEventListener('click',()=>toggle(!playing));
  range.addEventListener('input', () => moveTo(Number(range.value)-1,true));
  range.addEventListener('pointerdown', () => { dragging = true; });
  for (const type of ['pointerup','pointercancel']) {
    addEventListener(type, () => { dragging = false; });
  }

  // A deliberate second pull beyond the footer still opens the hidden world.
  let pull = 0, bottomSince = performance.now(), lastPull = 0;
  const atEnd = () => scrollY + innerHeight >= html.scrollHeight-3;
  let bottom = atEnd();
  addEventListener('scroll', () => {
    const arrived = atEnd();
    if (arrived && !bottom) bottomSince = performance.now();
    if (!arrived) pull = 0;
    bottom = arrived;
  },{passive:true});
  addEventListener('wheel',e => {
    if (e.defaultPrevented || modal() || e.ctrlKey) return;
    const now = performance.now();
    const dy = e.deltaY * (e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? innerHeight : 1);
    if (active) {
      e.preventDefault();
      if (dy>=0) pull=0;
      else {
        pull = (now-lastPull > 240 ? 0 : pull)-dy;
        if (pull>235) dismiss();
      }
    } else if (dy>0 && atEnd() && now-bottomSince>180) {
      e.preventDefault();
      pull = (now-lastPull > 260 ? 0 : pull) + dy;
      if (pull>=150) { pull=0; show(); }
    } else pull=0;
    lastPull = now;
  }, {passive:false});

  let gesture;
  addEventListener('touchstart',e => {
    gesture = null;
    if (e.touches.length !== 1 || modal() || e.target === range) return;
    const {clientX:x,clientY:y} = e.touches[0];
    gesture = {x,y,end:atEnd()};
  },{passive:true});
  addEventListener('touchmove',e => {
    if (!gesture || modal() || !active) return;
    if (Math.abs(e.touches[0].clientX-gesture.x) > 15) dragging = true;
    if (e.cancelable) e.preventDefault();
  },{passive:false});
  addEventListener('touchend',e => {
    if (!gesture || modal()) return;
    const dx = e.changedTouches[0].clientX-gesture.x;
    const dy = e.changedTouches[0].clientY-gesture.y;
    if (active) {
      if (Math.abs(dx)>42 && Math.abs(dx)>Math.abs(dy)) moveTo(selected-Math.sign(dx),true);
      else if (dy>100 && Math.abs(dx)<dy) dismiss();
    } else if (gesture.end && dy < -94 && atEnd()) show();
    gesture = null;
    setTimeout(()=>dragging=false,100);
  },{passive:true});
  addEventListener('touchcancel',()=>{ gesture = null; dragging=false; });
  addEventListener('keydown',e => {
    if (e.defaultPrevented || modal() || e.altKey || e.metaKey || e.ctrlKey) return;
    if (!active) {
      if (atEnd() && ['PageDown','ArrowDown'].includes(e.key)) { e.preventDefault(); show(); }
      return;
    }
    if (e.target === range && !['Escape','Tab'].includes(e.key)) return;
    if (e.key === 'Tab') {
      const last = bar.hidden ? close : $('.galaxy-next');
      if (document.activeElement === (e.shiftKey ? mode : last) || !root.contains(document.activeElement)) {
        e.preventDefault();
        (e.shiftKey ? last : mode).focus({preventScroll:true});
      }
      return;
    }
    if (['Escape','Home','PageUp','ArrowUp'].includes(e.key)) dismiss();
    else if (e.key === 'ArrowLeft') moveTo(selected-1,true);
    else if (e.key === 'ArrowRight') moveTo(selected+1,true);
    else return;
    e.preventDefault();
  });
})();
