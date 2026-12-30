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
  const anchors = $$('a[href^="#"]', links);
  const sections = anchors.map(a => $(a.hash));
  function tracePosition() {
    const inGalaxy = $('.cosmos').getBoundingClientRect().top < innerHeight * .45;
    $('#links [data-open-galaxy]').classList.toggle('current', inGalaxy);
    const index = inGalaxy ? -1 : sections.findLastIndex(el => el.getBoundingClientRect().top < innerHeight * .32);
    anchors.forEach((a, i) => {
      if (i === index) a.setAttribute('aria-current', 'location');
      else a.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', tracePosition, { passive: true });
  tracePosition();

  // Keep each carousel's position and remaining time while it is off screen.
  const dialogs = $$('dialog');
  const autoEnabled = () => !reduced.matches && !navigator.connection?.saveData;
  const covered = () => document.hidden || html.classList.contains('galaxy-open') || $('dialog[open]');
  const syncMotion = () => document.dispatchEvent(new Event('momainf:motion'));
  new MutationObserver(syncMotion).observe(html, { attributeFilter: ['class'] });
  for (const dialog of dialogs) {
    new MutationObserver(syncMotion).observe(dialog, { attributeFilter: ['open'] });
  }
  document.addEventListener('visibilitychange', syncMotion);
  reduced.addEventListener('change', syncMotion);

  function onScreen(target, update) {
    let visible = false;
    const sync = () => update(visible && !covered());
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= .25;
      sync();
    }, { threshold: .25 }).observe(target);
    document.addEventListener('momainf:motion', sync);
  }

  function carousel(target, controls, duration, advance, en, zh) {
    const toggle = document.createElement('button');
    toggle.className = 'reel-toggle';
    toggle.type = 'button';
    toggle.innerHTML = '<svg viewBox="0 0 40 40" aria-hidden="true">' +
      '<circle class="track" cx="20" cy="20" r="17"/>' +
      '<circle class="elapsed" cx="20" cy="20" r="17" pathLength="1" transform="rotate(-90 20 20)"/>' +
      '<path class="pause-icon" d="M15 14h3.3v12H15zM21.7 14H25v12h-3.3z"/>' +
      '<path class="play-icon" d="M16 13.6 26.4 20 16 26.4Z"/></svg>';
    controls.append(toggle);
    const ring = $('.elapsed', toggle);
    let enabled = autoEnabled();
    let visible = false;
    let start, frame, elapsed = 0;
    function paint() {
      toggle.dataset.running = enabled;
      const action = enabled ? text('Pause ', '暂停') : text('Play ', '播放');
      toggle.setAttribute('aria-label', action + text(en, zh));
      toggle.title = toggle.getAttribute('aria-label');
    }
    function reset() {
      elapsed = 0;
      start = performance.now();
      ring.style.strokeDashoffset = 1;
    }
    function tick(now) {
      elapsed += Math.max(0, now - start);
      start = now;
      if (elapsed >= duration) {
        reset();
        advance();
      }
      ring.style.strokeDashoffset = 1 - elapsed / duration;
      frame = requestAnimationFrame(tick);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && enabled) {
        start = performance.now();
        frame = requestAnimationFrame(tick);
      }
      paint();
    }
    onScreen(target, active => { visible = active; sync(); });
    toggle.addEventListener('click', () => { enabled = !enabled; sync(); });
    reduced.addEventListener('change', () => { enabled = autoEnabled(); sync(); });
    document.addEventListener('momainf:language', paint);
    paint();
    return { reset, running: () => visible && enabled };
  }

  // Decode before swapping so a slow connection never leaves the hero blank.
  const shots = $$('.shots [data-shot]');
  let chosen = shots[0];
  let requested = chosen;
  function updateShotLabel() {
    $('.shot.visible').alt = chosen.getAttribute('aria-label');
  }
  async function showShot(shot, automatic) {
    requested = shot;
    if (shot === chosen) return;
    const next = new Image();
    next.className = 'shot';
    next.src = 'media/' + shot.dataset.shot + '.webp';
    try { await next.decode(); } catch { return; }
    if (shot !== requested || (automatic && !coverReel.running())) return;
    const old = $('.shot.visible');
    old.alt = '';
    old.className = 'shot leaving';
    chosen = shot;
    $('.backdrop').append(next);
    next.getBoundingClientRect();
    next.classList.add('visible');
    setTimeout(() => old.remove(), 680);
    shots.forEach(button => button.setAttribute('aria-pressed', button === shot));
    updateShotLabel();
    coverReel.reset();
  }
  const coverReel = carousel($('.hero'), $('.shots'), 6000, () => {
    showShot(shots[wrap(shots.indexOf(chosen) + 1, shots.length)], true);
  }, 'featured images', '首屏轮播');
  for (const shot of shots) {
    shot.addEventListener('click', () => {
      coverReel.reset();
      showShot(shot, false);
    });
  }
  document.addEventListener('momainf:language', updateShotLabel);
  updateShotLabel();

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
  let manualPause = !autoEnabled();
  let playing = 0;
  monitor.loop = false;
  function setFilm(video, clip) {
    video.muted = true;
    video.poster = 'media/' + clip.poster + '.webp';
    video.src = 'media/' + clip.file + '.mp4';
    video.load();
  }
  // Reserve enough space for the longest description at the current width.
  const descriptions = stages.map(el => $('p', el));
  const stageList = $('.stages');
  function sizeDescriptions() {
    const hidden = descriptions.map(el => el.hidden);
    stageList.style.removeProperty('--story-height');
    descriptions.forEach(el => el.hidden = false);
    const height = Math.max(...descriptions.map(el => el.offsetHeight));
    descriptions.forEach((el, i) => el.hidden = hidden[i]);
    stageList.style.setProperty('--story-height', height + 'px');
  }
  new ResizeObserver(sizeDescriptions).observe(stageList);
  document.addEventListener('momainf:language', sizeDescriptions);

  function expandStage(index) {
    stageIndex = index;
    stages.forEach((el, j) => {
      $('button', el).setAttribute('aria-expanded', index === j);
      descriptions[j].hidden = index !== j;
    });
    monitor.setAttribute('aria-labelledby', $('button', stages[index]).id);
  }
  function playStage(index) {
    expandStage(index);
    stageList.style.setProperty('--played', 0);
    setFilm(monitor, clips[index]);
    manualPause = false;
    monitor.play().catch(() => {});
  }
  monitor.addEventListener('timeupdate', () => {
    stageList.style.setProperty('--played', monitor.currentTime / monitor.duration || 0);
  });
  monitor.addEventListener('pause', () => {
    if (inView && !covered() && !monitor.ended && monitor.paused && monitor.readyState >= 2) manualPause = true;
  });
  monitor.addEventListener('play', () => {
    manualPause = false;
    if (descriptions[stageIndex].hidden) expandStage(stageIndex);
  });
  monitor.addEventListener('ended', () => {
    if (inView && !covered() && !manualPause && autoEnabled()) {
      playStage(wrap(stageIndex + 1, stages.length));
    }
  });
  setFilm(monitor, clips[0]);
  onScreen(monitor, active => {
    inView = active;
    if (!active) monitor.pause();
    else if (!manualPause && monitor.paused) monitor.play().catch(() => {});
  });
  reduced.addEventListener('change', () => {
    manualPause = !autoEnabled();
    if (manualPause) monitor.pause();
    else if (inView) monitor.play().catch(() => {});
  });
  stages.forEach((stage, i) => {
    const heading = $('button', stage);
    heading.addEventListener('click', () => {
      if (stageIndex === i && !descriptions[i].hidden) {
        heading.setAttribute('aria-expanded', 'false');
        descriptions[i].hidden = true;
        manualPause = true;
        monitor.pause();
        return;
      }
      if (monitor.getBoundingClientRect().bottom < 140) monitor.scrollIntoView({block:'center'});
      if (stageIndex === i) {
        expandStage(i);
        monitor.play().catch(() => {});
      } else playStage(i);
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
    if (player.open && !document.hidden && (playing < clips.length - 1 || autoEnabled())) {
      selectClip(playing + 1);
    }
  });
  let resumeFilm = false;
  document.addEventListener('visibilitychange', () => {
    if (!player.open) return;
    if (document.hidden) {
      resumeFilm = !film.paused;
      film.pause();
    } else if (resumeFilm) film.play().catch(() => {});
  });
  player.addEventListener('close', () => {
    film.pause();
    film.removeAttribute('src');
    film.removeAttribute('poster');
    film.load();
  });

  const camera = $('.rotate-btn');
  const figure = $('.exhibit figure');
  const cameraReel = carousel(figure, figure, 6000, () => changeAngle(true), 'camera views', '展厅视角轮播');
  let angleRequest = 0;
  async function changeAngle(automatic) {
    const request = ++angleRequest;
    const side = camera.getAttribute('aria-pressed') === 'false';
    const pic = $('img', figure);
    const next = pic.cloneNode(false);
    const path = 'media/ceramics' + (side ? '-side' : '');
    next.loading = 'eager';
    next.srcset = path + '.webp 1920w, ' + path + '-2x.webp 3840w';
    next.src = path + '.webp';
    try { await next.decode(); } catch { return; }
    if (request !== angleRequest || (automatic && !cameraReel.running())) return;
    camera.setAttribute('aria-pressed', side);
    pic.before(next);
    pic.className = 'departing';
    pic.alt = '';
    setTimeout(() => pic.remove(), 550);
    cameraReel.reset();
  }
  camera.addEventListener('click', () => { cameraReel.reset(); changeAngle(false); });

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
  // Frame Oak House with the garden and gallery on either side of the wrap.
  window.sceneCatalog = getFile('galaxy-data.json?v=film1', 'json').then(data => {
    const garden = data.stars.findIndex(item => item.slug === 'tea-garden');
    if (garden >= 0) data.stars.push(...data.stars.splice(garden, 1));
    return data;
  });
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
  function stepShelf(delta) {
    const [first, second] = shelf.children;
    if (!second) return;
    const step = second.offsetLeft - first.offsetLeft;
    if (delta > 0 && shelf.scrollLeft + shelf.clientWidth >= shelf.scrollWidth - 2) {
      shelf.scrollTo({left: 0, behavior: 'instant'});
      if (!reduced.matches) shelf.animate([{opacity:.45},{opacity:1}], {duration:400});
    } else {
      shelf.scrollBy({left: step * delta, behavior: reduced.matches ? 'instant' : 'smooth'});
    }
  }
  const shelfReel = carousel(shelf, $('.shelf-nav'), 5500, () => stepShelf(1), 'scene carousel', '场景轮播');
  shelf.addEventListener('scroll', shelfReel.reset, {passive: true});
  shelf.addEventListener('pointerdown', shelfReel.reset, {passive: true});
  bindArrows($('.shelf-nav'), delta => { shelfReel.reset(); stepShelf(delta); });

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

  // Keep the displayed command, including the pinned digest, identical to the clipboard.
  async function copyText(source, reveal) {
    try {
      await navigator.clipboard.writeText(source.textContent);
      return true;
    } catch {
      reveal?.();
      const range = document.createRange();
      range.selectNodeContents(source);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      return false;
    }
  }

  for (const block of $$('.commands')) {
    const button = $('button', block);
    const icon = $('#copy .ico').cloneNode(true);
    const tick = icon.cloneNode(false);
    const path = document.createElementNS(tick.namespaceURI, 'path');
    path.setAttribute('d', 'm4 12 5 5L20 6');
    tick.append(path);
    const message = document.createElement('span');
    message.setAttribute('role', 'status');
    block.append(message);
    button.append(icon);
    button.hidden = false;
    let timer;
    function reset() {
      clearTimeout(timer);
      button.classList.remove('done');
      button.replaceChildren(icon);
      message.textContent = '';
    }
    button.addEventListener('click', async () => {
      reset();
      if (await copyText($('code', block))) {
        button.classList.add('done');
        button.replaceChildren(tick);
        message.textContent = text('Copied', '已复制');
      } else {
        message.textContent = text('Commands selected. Use Copy to save them.', '已选中命令，请手动复制。');
      }
      timer = setTimeout(reset, 3000);
    });
    document.addEventListener('momainf:language', reset);
  }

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
    if (await copyText(bib, () => { $('.research details').open = true; })) {
      status.textContent = text('BibTeX copied.', '已复制 BibTeX。');
      confirmation = setTimeout(() => status.textContent = '', 2800);
    } else {
      status.textContent = text('BibTeX selected. Use Copy to save it.', '已选中 BibTeX，请手动复制。');
    }
  });
})();
