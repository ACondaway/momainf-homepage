(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const html = document.documentElement;
  const text = (en, zh) => html.dataset.lang === 'zh' ? zh : en;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wrap = (i, length) => (i + length) % length;
  const label = el => $(text('[lang=en]', '[lang=zh]'), el).textContent;

  function translateLabels() {
    for (const el of $$('[data-zh-label]')) {
      el.dataset.enLabel ??= el.getAttribute('aria-label');
      el.setAttribute('aria-label', text(el.dataset.enLabel, el.dataset.zhLabel));
    }
    document.dispatchEvent(new Event('momainf:language'));
  }
  $('.lang-toggle').addEventListener('click', () => {
    html.dataset.lang = text('zh', 'en');
    html.lang = text('en', 'zh-CN');
    try { localStorage.setItem('momainf-lang', html.dataset.lang); } catch {}
    translateLabels();
  });
  translateLabels();
  if (!$('#overview')) return;

  async function getFile(path, type) {
    const result = await fetch(path);
    if (!result.ok) throw new Error('Unavailable: ' + path);
    return result[type]();
  }

  const links = $('#links');
  const menu = $('.menu-btn');
  function setMenu(open) {
    links.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
  }
  document.addEventListener('click', e => {
    setMenu(menu.contains(e.target) && !links.classList.contains('open'));
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && links.classList.contains('open')) {
      setMenu(false);
      menu.focus();
    }
  });
  const anchors = $$('a', links);
  const sections = anchors.map(a => $(a.hash));
  function tracePosition() {
    const index = sections.findLastIndex(el => el.getBoundingClientRect().top < innerHeight * .32);
    anchors.forEach((a, i) => {
      if (i === index) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', tracePosition, { passive: true });
  tracePosition();

  // The first still is the only large image needed to paint the cover.
  const shots = $$('.shots button');
  let chosen = shots[0];
  function updateShotLabel() {
    $('.shot.visible').alt = chosen.getAttribute('aria-label');
  }
  for (const shot of shots) {
    shot.addEventListener('click', async () => {
      chosen = shot;
      const next = new Image();
      next.className = 'shot';
      next.src = 'media/' + shot.dataset.shot + '.webp';
      try { await next.decode(); } catch { return; }
      if (shot !== chosen) return;
      const old = $('.shot.visible');
      const container = $('.backdrop');
      container.append(next);
      next.getBoundingClientRect();
      old.classList.remove('visible');
      next.classList.add('visible');
      setTimeout(() => old.remove(), 650);
      shots.forEach(button => button.setAttribute('aria-pressed', button === shot));
      updateShotLabel();
    });
  }
  document.addEventListener('momainf:language', updateShotLabel);

  const dialogs = $$('dialog');
  for (const dialog of dialogs) {
    $('[data-close]', dialog).addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (e.clientX < rect.left || e.clientX > rect.right ||
          e.clientY < rect.top || e.clientY > rect.bottom) dialog.close();
    });
  }

  function bindArrows(parent, change) {
    $('.previous', parent).addEventListener('click', () => change(-1));
    $('.next', parent).addEventListener('click', () => change(1));
    parent.addEventListener('keydown', e => {
      if (e.target.matches('input, video') || e.altKey || e.metaKey) return;
      if (['ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        change(e.key === 'ArrowLeft' ? -1 : 1);
      }
    });
  }

  // Each short film is a silent standalone file. Release the popup player on close.
  const stages = $$('.stage');
  const monitor = $('.monitor video');
  const player = $('#player');
  const film = $('video', player);
  const clips = stages.map(stage => ({
    file: stage.dataset.file, title: () => label(stage), poster: stage.dataset.file
  }));
  clips.push({file: 'pullback', title: () => text('From one room to many', '从一个房间到更多场景'), poster: 'parallel'});
  let inView = false;
  let stageIndex = 0;
  let manualPause = false;
  let playing = 0;
  function setFilm(video, clip) {
    video.muted = true;
    video.poster = 'media/' + clip.poster + '.webp';
    video.src = 'media/' + clip.file + '.mp4';
    video.load();
  }
  function resumeMonitor() {
    if (inView && !document.hidden && !manualPause && !html.classList.contains('galaxy-open') && !$('dialog[open]')) {
      monitor.play().catch(() => {});
    }
  }
  function syncMotion() {
    if (document.hidden || $('dialog[open]') || html.classList.contains('galaxy-open')) monitor.pause();
    else resumeMonitor();
  }
  monitor.addEventListener('pause', () => {
    if (inView && !document.hidden && !monitor.seeking && !$('dialog[open]') && !html.classList.contains('galaxy-open') && monitor.readyState >= 2) manualPause = true;
  });
  monitor.addEventListener('play', () => { manualPause = false; });
  manualPause = reduced.matches || !!navigator.connection?.saveData;
  setFilm(monitor, clips[0]);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) resumeMonitor();
    else monitor.pause();
  }, {threshold: .32}).observe(monitor);
  new MutationObserver(syncMotion).observe(html, {attributeFilter:['class']});
  dialogs.forEach(dialog => new MutationObserver(syncMotion).observe(dialog, {attributeFilter: ['open']}));
  document.addEventListener('visibilitychange', syncMotion);
  stages.forEach((stage, i) => {
    const heading = $('button', stage);
    heading.addEventListener('click', () => {
      if (stageIndex === i) {
        const expanded = heading.getAttribute('aria-expanded') === 'true';
        heading.setAttribute('aria-expanded', !expanded);
        $('p', stage).hidden = expanded;
        if (expanded) monitor.pause();
        else monitor.play().catch(() => {});
        return;
      }
      stageIndex = i;
      stages.forEach((el, j) => {
        $('button', el).setAttribute('aria-expanded', j === i);
        $('p', el).hidden = j !== i;
      });
      monitor.setAttribute('aria-labelledby', heading.id);
      setFilm(monitor, clips[i]);
      manualPause = false;
      if (monitor.getBoundingClientRect().bottom < 140) monitor.scrollIntoView({block:'center'});
      monitor.play().catch(() => {});
    });
  });
  function selectClip(index) {
    playing = wrap(index, clips.length);
    $('#clip-name').textContent = clips[playing].title();
    $('.clip-count').textContent = '0' + (playing + 1) + ' / 0' + clips.length;
    $$('.clip-dots button').forEach((dot, j) => dot.setAttribute('aria-pressed', j === playing));
    setFilm(film, clips[playing]);
    film.play().catch(() => {});
  }
  clips.forEach((clip, i) => {
    const dot = document.createElement('button');
    dot.setAttribute('aria-label', clip.title());
    dot.addEventListener('click', () => selectClip(i));
    $('.clip-dots').append(dot);
  });
  $('#highlights').addEventListener('click', () => {
    player.showModal();
    selectClip(0);
  });
  bindArrows(player, n => selectClip(playing + n));
  film.addEventListener('ended', () => {
    if (playing < clips.length - 1) selectClip(playing + 1);
  });
  player.addEventListener('close', () => {
    film.pause();
    film.removeAttribute('src');
    film.removeAttribute('poster');
    film.load();
  });

  $('.rotate-btn').addEventListener('click', e => {
    const btn = e.currentTarget;
    const side = btn.getAttribute('aria-pressed') === 'false';
    const pic = $('.exhibit img');
    const path = 'media/ceramics' + (side ? '-side' : '');
    btn.setAttribute('aria-pressed', side);
    pic.srcset = path + '.webp 1920w, ' + path + '-2x.webp 3840w';
    pic.src = path + '.webp';
  });

  // Both browsing modes resolve the same SceneSpec records.
  const shelf = $('#featured');
  const catalog = $('#catalog');
  const input = $('.search input');
  const viewer = $('#scene-viewer');
  const planButton = $('.toggle-plan');
  const title = item => text(item.name, item.nameZh);
  const stats = item => item.areaM2.toFixed(1) + ' m²  ·  ' + item.objects + text(' objects', ' 个物体');
  const curated = ['oak-house', 'glass-greenhouse', 'lakeside-library', 'ceramics-gallery',
    'tea-garden', 'linden-cafe', 'recording-studio', 'model-railway', 'puppet-theatre'];
  let scenes = [];
  let matches = [];
  let current;
  let navigation;
  let plan = false;

  function tile(item, collection) {
    const button = document.createElement('button');
    button.className = 'tile';
    button.dataset.scene = item.specId;
    button.setAttribute('aria-haspopup', 'dialog');
    const photo = new Image(item.width, item.height);
    photo.loading = 'lazy';
    photo.decoding = 'async';
    photo.alt = '';
    photo.src = item.image;
    const caption = document.createElement('span');
    const meta = document.createElement('small');
    meta.textContent = stats(item);
    caption.append(title(item), meta);
    button.append(photo, caption, $('.stage .plus').cloneNode(true));
    button.addEventListener('click', () => inspect(item, collection));
    return button;
  }
  function filter() {
    const query = input.value.toLowerCase().trim().replace(/[ _-]/g, '');
    matches = scenes.filter(item => [item.specId, item.name, item.nameZh, item.code].some(value =>
      value.toLowerCase().replace(/[ _-]/g, '').includes(query)));
    $('#results').replaceChildren(...matches.map(item => tile(item, matches)));
    $('#match-count').textContent = matches.length
      ? text(matches.length + (matches.length === 1 ? ' scene' : ' scenes'), '共 ' + matches.length + ' 个场景')
      : text('No matches. Try a different name or ID.', '没有匹配的场景，请尝试其他名称或编号。');
    catalog.scrollTop = 0;
  }
  function updateShelf() {
    $('.shelf-nav .previous').disabled = shelf.scrollLeft < 2;
    $('.shelf-nav .next').disabled = shelf.scrollWidth - shelf.clientWidth - shelf.scrollLeft < 2;
  }
  function setupCollection() {
    const selected = curated.map(id => scenes.find(scene => scene.slug === id)).filter(Boolean);
    shelf.replaceChildren(...selected.map(item => tile(item, selected)));
    updateShelf();
    input.placeholder = text('Search by name or SceneSpec ID', '按场景名称或 SceneSpec 编号搜索');
    $$('.clip-dots button').forEach((dot, i) => dot.setAttribute('aria-label', clips[i].title()));
  }
  window.sceneCatalog = getFile('galaxy-data.json?v=film1', 'json');
  window.sceneCatalog.then(data => {
    scenes = data.stars;
    setupCollection();
    $('.exhibit [data-scene]').addEventListener('click', e => {
      inspect(scenes.find(item => item.specId === e.currentTarget.dataset.scene), scenes);
    });
    $('#all-scenes').addEventListener('click', () => {
      input.value = '';
      catalog.showModal();
      filter();
      input.focus();
    });
    document.addEventListener('momainf:language', setupCollection);
  }).catch(() => {
    shelf.textContent = text('Scene previews unavailable. Please reload.', '暂时无法载入场景预览，请刷新。');
    $$('#all-scenes,.exhibit [data-scene],.shelf-nav').forEach(el => el.hidden = true);
  });
  input.addEventListener('input', filter);
  shelf.addEventListener('scroll', updateShelf, {passive: true});
  new ResizeObserver(updateShelf).observe(shelf);
  bindArrows($('.shelf-nav'), delta => {
    const [first, second] = shelf.children;
    if (second) shelf.scrollBy({left: (second.offsetLeft - first.offsetLeft) * delta, behavior: reduced.matches ? 'instant' : 'smooth'});
  });

  // The plan is in metres, with the origin and yaw from the source scene.
  function floorPlan(item) {
    function svg(tag, attrs) {
      const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
      return node;
    }
    const x = item.floor.map(p => p[0]);
    const y = item.floor.map(p => p[1]);
    const pad = .55;
    const box = [Math.min(...x)-pad, -Math.max(...y)-pad, Math.max(...x)-Math.min(...x)+2*pad, Math.max(...y)-Math.min(...y)+2*pad];
    const drawing = svg('svg', {class: 'plan', role:'img', 'aria-label': title(item) + text(' floor plan', '平面图'), viewBox: box.join(' ')});
    const group = svg('g', {transform:'scale(1 -1)'});
    group.append(svg('polygon', {points: item.floor.map(p => p.join(',')).join(' ')}));
    for (const [cx,cy,w,h,yaw] of item.layout) {
      group.append(svg('rect', {x:-w/2, y:-h/2, width:w, height:h, rx:.034, transform:'translate(' + cx + ' ' + cy + ') rotate(' + yaw + ')'}));
    }
    drawing.append(group);
    return drawing;
  }
  function displayScene() {
    $('#scene-name').textContent = title(current);
    $('.spec').textContent = 'SceneSpec · ' + current.specId;
    $('.scene-stats').textContent = stats(current);
    planButton.textContent = plan ? text('Scene view', '场景图') : text('Floor plan', '平面图');
    const photo = new Image(current.width, current.height);
    if (!plan) {
      photo.src = current.image;
      photo.alt = title(current);
    }
    $('.scene-content').replaceChildren(plan ? floorPlan(current) : photo);
    $('.scene-nav').hidden = navigation.length < 2;
  }
  function inspect(item, collection) {
    if (!item) return;
    current = item;
    navigation = collection;
    plan = false;
    displayScene();
    viewer.showModal();
  }
  planButton.addEventListener('click', () => { plan = !plan; displayScene(); });
  bindArrows(viewer, delta => {
    current = navigation[wrap(navigation.indexOf(current) + delta, navigation.length)];
    displayScene();
  });
  document.addEventListener('momainf:inspect', e => inspect(e.detail, scenes));

  // Show, copy and download the same arXiv record.
  const copy = $('#copy');
  const bib = $('#bibtex');
  const status = $('#copy-status');
  let confirmation;
  copy.disabled = true;
  getFile('citation.bib', 'text').then(record => {
    bib.textContent = record;
    copy.disabled = false;
  }).catch(() => {
    copy.hidden = true;
    $('.research details').hidden = true;
  });
  copy.addEventListener('click', async () => {
    clearTimeout(confirmation);
    try {
      await navigator.clipboard.writeText(bib.textContent);
      status.textContent = text('BibTeX copied.', '已复制 BibTeX。');
      confirmation = setTimeout(() => status.textContent = '', 2800);
    } catch {
      $('.research details').open = true;
      const range = document.createRange();
      range.selectNodeContents(bib);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      status.textContent = text('BibTeX selected. Use Copy to save it.', '已选中 BibTeX，请手动复制。');
    }
  });

  // A static, low-cost counterpart to the interactive galaxy below the footer.
  const sky = $('.sky');
  const canvas = document.createElement('canvas');
  sky.append(canvas);
  function drawSky() {
    const w = sky.clientWidth, h = sky.clientHeight;
    const scale = Math.min(devicePixelRatio, 2);
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    let seed = 21;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    function point(x, y, r, alpha) {
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI*2);
      ctx.fill();
    }
    ctx.fillStyle = '#cdeaff';
    for (let i=0; i<w*h/480; i++) point(w*rnd(), h*rnd(), .2+rnd()**4*1.03, .18+rnd()*.76);
    ctx.translate(w*.5, h*.53);
    ctx.rotate(-.14);
    ctx.globalCompositeOperation = 'lighter';
    for (let i=0; i<20000; i++) {
      const a = rnd()*Math.PI*2;
      const t = (rnd()+rnd()+rnd()-1.5);
      const r = 1 + t*.27;
      ctx.fillStyle = rnd() < .45 ? '#5bbaff' : '#cedfff';
      point(r*Math.cos(a)*Math.max(w*.43,320), r*Math.sin(a)*h*.34, .14+rnd()*.89, .06+rnd()*.6);
    }
  }
  new ResizeObserver(drawSky).observe(sky);
})();
