/* Shared page behavior. Native scrolling and dialogs keep interaction interruptible. */
(() => {
  'use strict';
  const root = document.documentElement;
  const all = (selector) => [...document.querySelectorAll(selector)];
  let lang = root.dataset.lang === 'zh' ? 'zh' : 'en';
  const localized = (en, zh) => lang === 'zh' ? zh : en;
  function applyLanguage() {
    root.dataset.lang = lang;
    root.lang = lang === 'zh' ? 'zh-CN' : 'en';
    const title = document.body.dataset[lang === 'zh' ? 'pageTitleZh' : 'pageTitleEn'];
    if (title) document.title = title;
    for (const [attribute, dataAttribute] of [['alt', 'data-zh-alt'], ['aria-label', 'data-zh-label']]) {
      all(`[${dataAttribute}]`).forEach(el => {
        const saved = `data-en-${attribute}`;
        if (!el.hasAttribute(saved)) el.setAttribute(saved, el.getAttribute(attribute) || '');
        el.setAttribute(attribute, el.getAttribute(lang === 'zh' ? dataAttribute : saved));
      });
    }
    document.dispatchEvent(new CustomEvent('momainf:language', {detail: lang}));
  }
  try {
    const saved = localStorage.getItem('momainf-lang');
    if (saved === 'zh' || saved === 'en') lang = saved;
    else lang = navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  } catch {}
  applyLanguage();
  // Keep the intranet workspace links on private hosts only.
  const host = location.hostname;
  const privateHost = host === 'localhost' || host === '127.0.0.1' || host === '[::1]' ||
    /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  if (privateHost) {
    all('[data-intranet-port]').forEach(link => {
      const destination = new URL(location.href);
      destination.port = link.dataset.intranetPort;
      destination.pathname = '/'; destination.search = ''; destination.hash = '';
      link.href = destination.href;
    });
    document.getElementById('intranet-workspace')?.removeAttribute('hidden');
  }
  document.querySelector('.lang-toggle')?.addEventListener('click', () => {
    lang = lang === 'zh' ? 'en' : 'zh';
    try { localStorage.setItem('momainf-lang', lang); } catch {}
    applyLanguage();
    if (selectedView) setView(selectedView);
    if (activeScene && dialog?.open) showSceneImage();
  });

  const scenes = {
    "continuum": {
      "title": [
        "Watering & Soil Loosening · Hybrid Continuum",
        "浇水与松土 · 刚柔混合连续介质仿真"
      ],
      "meta": [
        "600 HZ MUJOCO + OPT-IN CUDA NEWTON IMPLICIT MPM · NATIVE OVRTX",
        "600 HZ MUJOCO + 按需启用 CUDA NEWTON IMPLICIT MPM · 原生 OVRTX"
      ],
      "description": [
        "Opt-in GPU Newton Implicit MPM co-simulation coupled with 600 Hz CPU MuJoCo rigid/articulated dynamics, demonstrating fluid watering and granular soil loosening rendered through native ovrtx.",
        "600 Hz CPU MuJoCo 刚体/铰链动力学与按需挂载的 GPU Newton Implicit MPM 协同仿真，通过原生 ovrtx 渲染通道呈现流体浇水与颗粒松土交互。"
      ],
      "note": [
        "Newton Implicit MPM is strictly opt-in for tasks declaring continuum needs; standard rigid and articulated tasks run on default 600 Hz CPU MuJoCo.",
        "Newton Implicit MPM 仅对显式声明连续介质需求的任务按需启用；常规刚体与铰链任务默认运行于 600 Hz CPU MuJoCo。"
      ],
      "images": [
        {
          "kind": "video",
          "src": "media/newton_continuum_demo.mp4",
          "poster": "media/newton_watering_hero.webp",
          "caption": [
            "Hybrid continuum demo — watering & soil loosening sequence",
            "连续介质混合仿真演示 — 浇水与松土完整序列"
          ]
        },
        {
          "src": "media/newton_watering_hero.webp",
          "caption": [
            "Fluid watering — dexterous pouring and plant soaking",
            "流体浇水 — 灵巧手倾倒水流与盆栽浸润"
          ]
        },
        {
          "src": "media/newton_watering_closeup.webp",
          "caption": [
            "Fluid watering — close-up of liquid stream and hand grip",
            "流体浇水 — 水流形态与灵巧手抓握特写"
          ]
        },
        {
          "src": "media/newton_soil_hero.webp",
          "caption": [
            "Granular soil loosening — tool plunging and soil displacement",
            "颗粒松土 — 铲具入土与颗粒位移耦合"
          ]
        },
        {
          "src": "media/newton_soil_closeup.webp",
          "caption": [
            "Granular soil loosening — close-up of trowel and granular tumble",
            "颗粒松土 — 园艺铲与颗粒崩落特写"
          ]
        }
      ]
    },
    "watering": {
      "title": [
        "Watering · Fluid Continuum Coupling",
        "浇水演示 · 流体连续介质耦合"
      ],
      "meta": [
        "600 HZ MUJOCO + NEWTON IMPLICIT MPM · NATIVE OVRTX",
        "600 HZ MUJOCO + NEWTON IMPLICIT MPM · 原生 OVRTX"
      ],
      "description": [
        "600 Hz rigid-body dexterous manipulation coupled with opt-in GPU Newton Implicit MPM liquid pouring, splashing, and absorption inside a sealed SceneSpec 1.1 greenhouse.",
        "在规范封装的 SceneSpec 1.1 温室中，将 600 Hz 灵巧手刚体控制与按需启用的 GPU Newton Implicit MPM 流体浇注、飞溅及浸润过程实时耦合。"
      ],
      "note": [
        "Rendered via native ovrtx with pre-baked composable Visual USD and the opt-in continuum surface channel.",
        "采用原生 ovrtx 配合预烘焙可组合 Visual USD 与按需连续介质表面通道渲染。"
      ],
      "images": [
        {
          "kind": "video",
          "src": "media/newton_watering_demo.mp4",
          "poster": "media/newton_watering_hero.webp",
          "caption": [
            "Watering demo — fluid continuum co-simulation rollout",
            "浇水演示 — 流体连续介质协同仿真动态过程"
          ]
        },
        {
          "src": "media/newton_watering_hero.webp",
          "caption": [
            "Watering — greenhouse overview during pouring",
            "浇水演示 — 温室视角倾倒水流瞬间"
          ]
        },
        {
          "src": "media/newton_watering_closeup.webp",
          "caption": [
            "Watering — close-up of liquid stream and dexterous grasp",
            "浇水演示 — 水柱与五指灵巧抓握特写"
          ]
        }
      ]
    },
    "soil": {
      "title": [
        "Soil Loosening · Granular Continuum Coupling",
        "松土演示 · 颗粒连续介质耦合"
      ],
      "meta": [
        "600 HZ MUJOCO + NEWTON IMPLICIT MPM · NATIVE OVRTX",
        "600 HZ MUJOCO + NEWTON IMPLICIT MPM · 原生 OVRTX"
      ],
      "description": [
        "Dexterous tool manipulation coupled with opt-in GPU Newton Implicit MPM granular media, simulating soil plunging, lifting, and particle tumbling under 600 Hz master physics.",
        "在 600 Hz 主物理时钟下，将灵巧手工具操作与按需启用的 GPU Newton Implicit MPM 颗粒介质耦合，模拟入土、挑土与颗粒滚落。"
      ],
      "note": [
        "Rendered via native ovrtx with pre-baked composable Visual USD and the opt-in continuum channel.",
        "采用原生 ovrtx 配合预烘焙可组合 Visual USD 与按需连续介质通道渲染。"
      ],
      "images": [
        {
          "kind": "video",
          "src": "media/newton_soil_demo.mp4",
          "poster": "media/newton_soil_hero.webp",
          "caption": [
            "Soil loosening demo — granular continuum co-simulation rollout",
            "松土演示 — 颗粒连续介质协同仿真动态过程"
          ]
        },
        {
          "src": "media/newton_soil_hero.webp",
          "caption": [
            "Soil loosening — overview during granular excavation",
            "松土演示 — 颗粒翻松全景视角"
          ]
        },
        {
          "src": "media/newton_soil_closeup.webp",
          "caption": [
            "Soil loosening — close-up of hand trowel and soil tumble",
            "松土演示 — 园艺铲与土壤颗粒翻动特写"
          ]
        }
      ]
    },
    "augmentation": {
      "title": [
        "Skill Library & Data Augmentation",
        "外置技能库与数据增广"
      ],
      "meta": [
        "SKILL_LIBRARY · DATA 2.0 · MULTI-EMBODIMENT",
        "外置技能库 · DATA 2.0 · 跨本体复用"
      ],
      "description": [
        "Versioned skills with explicit parameter bounds and tool semantics expand seed demonstrations into diverse, embodiment-agnostic Data 2.0 trajectories at 600 Hz physics / 60 Hz control.",
        "带有显式参数上下界与工具语义的版本化技能库，可将少量先验演示自动增广为跨本体、多样化的 600 Hz 物理 / 60 Hz 控制 Data 2.0 轨迹。"
      ],
      "note": [
        "Every generated episode logs exact skill ID, version, parameter vector, float64 references, validity masks, and declared tactile streams.",
        "每条增广轨迹均完整登记技能 ID、版本、参数向量、float64 参考动作、有效性掩码与声明的触觉流。"
      ],
      "images": [
        {
          "src": "media/kitchen_grasp_modes.webp",
          "caption": [
            "Parameterized skill variations expanding one prior into diverse grasp modes",
            "通过参数化技能变体将单条先验增广为多种抓取模式轨迹"
          ]
        },
        {
          "src": "media/kitchen_robots_lineup.webp",
          "caption": [
            "Shared skill invocation layer across heterogeneous robot embodiments",
            "跨异构机器人本体的统一技能调用与数据采集层"
          ]
        }
      ]
    },
    "kitchen": {
      "title": [
        "Sealed Environments · SceneSpec 1.1",
        "规范环境包 · SceneSpec 1.1"
      ],
      "meta": [
        "SCENESPEC 1.1 · VISUAL USD · ARCHIVAL REFERENCE VIEWS",
        "SCENESPEC 1.1 · VISUAL USD · 规范参考视图"
      ],
      "description": [
        "Self-contained, robot-free SceneSpec 1.1 packages unify geometry, articulated mechanisms, resource closure, scene graphs, costmaps, and pre-baked Visual USD across diverse indoor worlds.",
        "无机器人的闭合 SceneSpec 1.1 规范包统一封装几何、铰链机构、资源闭包、场景图、代价图与预烘焙 Visual USD，支撑多类室内环境复用。"
      ],
      "note": [
        "Static reference views document native geometry and packaging contracts; closed-loop evaluation results are tracked separately in Data 2.0.",
        "静态参考视角用于说明原生几何与封包规范；闭环评测指标以独立 Data 2.0 证据归档记录。"
      ],
      "images": [
        {
          "src": "media/current-scenes/kitchen-overview.png",
          "caption": [
            "Residential kitchen — articulated cabinetry and tabletop assets",
            "住宅厨房 — 铰链橱柜与台面物体规范环境"
          ]
        },
        {
          "src": "media/current-scenes/kitchen-tableware.png",
          "caption": [
            "AssetSpec 2.1 — explicit collision geometry and provenance",
            "AssetSpec 2.1 — 显式碰撞几何与来源元数据"
          ]
        },
        {
          "src": "media/current-scenes/warehouse-entrance.png",
          "caption": [
            "Logistics warehouse — dense shelving and spatial costmap coverage",
            "仓储物流环境 — 密集货架与空间代价图覆盖"
          ]
        },
        {
          "src": "media/current-scenes/print-room-photo.png",
          "caption": [
            "Compact workspace — cabinetry, equipment, and fine tabletop layout",
            "紧凑办公空间 — 储物柜、设备与精细台面布局"
          ]
        },
        {
          "src": "media/current-scenes/print-room-overview.png",
          "caption": [
            "Full environment overview — self-contained SceneSpec 1.1 package",
            "完整环境全景 — 资源闭合的 SceneSpec 1.1 规范包"
          ]
        }
      ]
    }
  };

  const views = {
    "cinema": {
      "kind": "video",
      "src": "media/teaser_full_3d_cinema.mp4",
      "poster": "media/teaser_full_3d_cinema_hero.webp",
      "hideCaption": true,
      "top": "",
      "alt": [
        "MoMaInf teaser rendered in native ovrtx",
        "MoMaInf 原生 ovrtx 预告片"
      ],
      "caption": ["", ""]
    },
    "continuum": {
      "kind": "video",
      "src": "media/newton_continuum_demo.mp4",
      "poster": "media/newton_watering_hero.webp",
      "top": "HYBRID CONTINUUM DEMO · 600 HZ MUJOCO + NEWTON IMPLICIT MPM",
      "alt": [
        "Watering and soil loosening continuum co-simulation demo",
        "浇水与松土连续介质协同仿真演示"
      ],
      "caption": [
        "Opt-in GPU Newton Implicit MPM fluid watering and granular soil loosening coupled with 600 Hz dexterous manipulation.",
        "600 Hz 灵巧手刚体控制与按需启用 GPU Newton Implicit MPM 流体浇水、颗粒松土协同仿真。"
      ]
    },
    "watering": {
      "kind": "video",
      "src": "media/newton_watering_demo.mp4",
      "poster": "media/newton_watering_hero.webp",
      "top": "FLUID CONTINUUM · 600 HZ MUJOCO + NEWTON MPM",
      "alt": [
        "Fluid watering demo rendered in native ovrtx",
        "原生 ovrtx 渲染的流体浇水演示"
      ],
      "caption": [
        "Fluid pouring and absorption coupled seamlessly with 600 Hz articulated hand dynamics.",
        "流体倾倒与浸润过程与 600 Hz 灵巧手动力学实时耦合。"
      ]
    },
    "soil": {
      "kind": "video",
      "src": "media/newton_soil_demo.mp4",
      "poster": "media/newton_soil_hero.webp",
      "top": "GRANULAR CONTINUUM · 600 HZ MUJOCO + NEWTON MPM",
      "alt": [
        "Granular soil loosening demo rendered in native ovrtx",
        "原生 ovrtx 渲染的颗粒松土演示"
      ],
      "caption": [
        "Tool-driven granular soil plunging, lifting, and tumbling via opt-in implicit MPM.",
        "工具入土、翻挑与颗粒崩落全过程隐式 MPM 耦合。"
      ]
    },
    "kitchen": {
      "kind": "image",
      "src": "media/current-scenes/kitchen-overview.png",
      "top": "SCENESPEC 1.1 · SEALED REFERENCE ENVIRONMENTS",
      "alt": [
        "Sealed SceneSpec 1.1 reference environment",
        "封印的 SceneSpec 1.1 规范参考环境"
      ],
      "caption": [
        "Robot-free sealed environments carrying native geometry, mechanisms, costmaps, and pre-baked Visual USD.",
        "无机器人的规范环境包，统一承载原生几何、机构、代价图与预烘焙 Visual USD。"
      ]
    }
  };

  const tabs = all('[data-view]');
  let selectedView = tabs.length && document.getElementById('hero-panel') ? 'cinema' : null;
  function setView(key) {
    const view = views[key];
    const panel = document.getElementById('hero-panel');
    const img = document.getElementById('hero-image');
    const vid = document.getElementById('hero-video');
    if (!view || !panel) return;
    selectedView = key;
    const figcaption = document.getElementById('hero-figcaption');
    if (view.kind === 'video' && vid) {
      panel.dataset.media = 'video';
      if (img) img.hidden = true;
      vid.hidden = false;
      if (vid.getAttribute('src') !== view.src) {
        vid.setAttribute('src', view.src);
        vid.setAttribute('poster', view.poster || '');
        vid.load();
      }
      vid.setAttribute('aria-label', localized(...view.alt));
      vid.setAttribute('data-zh-label', view.alt[1]);
      vid.setAttribute('data-en-label', view.alt[0]);
    } else if (img) {
      panel.dataset.media = 'image';
      if (vid) {
        vid.pause();
        vid.hidden = true;
      }
      img.hidden = false;
      img.src = view.src;
      img.alt = localized(...view.alt);
      img.setAttribute('data-zh-alt', view.alt[1]);
      img.setAttribute('data-en-alt', view.alt[0]);
    }
    if (figcaption) {
      figcaption.hidden = Boolean(view.hideCaption);
    }
    if (!view.hideCaption) {
      const topEl = document.getElementById('hero-caption-top');
      const capEl = document.getElementById('hero-caption');
      if (topEl) topEl.textContent = view.top;
      if (capEl) capEl.textContent = localized(...view.caption);
    }
    panel.setAttribute('aria-labelledby', `view-${key}`);
    panel.dataset.scene = key;
    tabs.forEach(tab => {
      tab.setAttribute('aria-selected', String(tab.dataset.view === key));
      tab.tabIndex = tab.dataset.view === key ? 0 : -1;
    });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => setView(tab.dataset.view));
    tab.addEventListener('keydown', e => {
      let next;
      if (e.key === 'ArrowRight') next = (i+1)%tabs.length;
      if (e.key === 'ArrowLeft') next = (i+tabs.length-1)%tabs.length;
      if (e.key === 'Home') next = 0;
      if (e.key === 'End') next = tabs.length-1;
      if (next === undefined) return;
      e.preventDefault(); tabs[next].focus(); setView(tabs[next].dataset.view);
    });
  });

  if (selectedView) setView(selectedView);

  const dialog = document.querySelector('.lightbox');
  let opener = null, oldOverflow = '', activeScene = null, sceneImageIndex = 0;
  function beginDialog(trigger) {
    opener = trigger;
    oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialog.showModal();
  }
  function openImage(img, trigger) {
    if (!dialog || !img) return;
    activeScene = null;
    const lbVid = dialog.querySelector('#lightbox-video');
    if (lbVid) { lbVid.pause(); lbVid.hidden = true; }
    const lbImg = dialog.querySelector('img');
    lbImg.hidden = false;
    dialog.querySelectorAll('.lightbox-scene-copy,.lightbox-view-controls,.lightbox-scene-note').forEach(el => {el.hidden = true;});
    lbImg.src = img.currentSrc || img.src;
    lbImg.alt = img.alt;
    dialog.querySelector('.lightbox-caption').textContent = img.alt;
    beginDialog(trigger);
  }
  function showSceneImage() {
    const scene = scenes[activeScene];
    if (!scene || !dialog) return;
    const view = scene.images[sceneImageIndex];
    const lbImg = dialog.querySelector('img');
    const lbVid = dialog.querySelector('#lightbox-video');
    if (view.kind === 'video' && lbVid) {
      lbImg.hidden = true;
      lbVid.hidden = false;
      if (lbVid.getAttribute('src') !== view.src) {
        lbVid.setAttribute('src', view.src);
        lbVid.setAttribute('poster', view.poster || '');
        lbVid.load();
      }
      lbVid.play().catch(() => {});
    } else {
      if (lbVid) { lbVid.pause(); lbVid.hidden = true; }
      lbImg.hidden = false;
      lbImg.src = view.src;
      lbImg.alt = localized(...view.caption);
    }
    dialog.querySelector('.lightbox-caption').textContent = `${sceneImageIndex + 1} / ${scene.images.length} · ${localized(...view.caption)}`;
    document.getElementById('lightbox-scene-title').textContent = localized(...scene.title);
    document.getElementById('lightbox-scene-meta').textContent = localized(...scene.meta);
    document.getElementById('lightbox-scene-description').textContent = localized(...scene.description);
    dialog.querySelector('.lightbox-scene-note').textContent = localized(...scene.note);
    dialog.querySelectorAll('.lightbox-scene-copy,.lightbox-scene-note').forEach(el => {el.hidden = false;});
    dialog.querySelector('.lightbox-view-controls').hidden = scene.images.length < 2;
    const thumbnails = dialog.querySelector('.scene-thumbnails');
    thumbnails.replaceChildren();
    scene.images.forEach((image, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-label', localized(...image.caption));
      button.setAttribute('aria-current', String(i === sceneImageIndex));
      const thumb = document.createElement('img');
      thumb.src = image.poster || image.src; thumb.alt = '';
      button.append(thumb);
      button.addEventListener('click', () => {
        sceneImageIndex = i; showSceneImage();
        thumbnails.children[i]?.focus({preventScroll:true});
      });
      thumbnails.append(button);
    });
  }
  function openScene(key, trigger) {
    if (!dialog || !scenes[key]) return;
    activeScene = key; sceneImageIndex = 0;
    showSceneImage(); beginDialog(trigger);
    dialog.scrollTop = 0;
  }
  function moveSceneImage(delta) {
    if (!activeScene) return;
    const count = scenes[activeScene].images.length;
    sceneImageIndex = (sceneImageIndex + delta + count) % count;
    showSceneImage();
  }
  all('.zoom').forEach(button => button.addEventListener('click', () => openImage(button.querySelector('img'), button)));
  all('.scene-detail').forEach(button => button.addEventListener('click', () => openScene(button.dataset.scene, button)));
  document.querySelector('.expand-hero')?.addEventListener('click', e => openScene(selectedView, e.currentTarget));
  if (dialog) {
    dialog.querySelector('.lightbox-close').addEventListener('click', () => dialog.close());
    dialog.querySelector('.scene-previous')?.addEventListener('click', () => moveSceneImage(-1));
    dialog.querySelector('.scene-next')?.addEventListener('click', () => moveSceneImage(1));
    dialog.addEventListener('keydown', e => {
      if (!activeScene || !['ArrowLeft','ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      const wasThumb = document.activeElement?.parentElement?.classList.contains('scene-thumbnails');
      moveSceneImage(e.key === 'ArrowLeft' ? -1 : 1);
      if (wasThumb) dialog.querySelector('.scene-thumbnails').children[sceneImageIndex]?.focus({preventScroll:true});
    });
    dialog.addEventListener('click', e => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
    });
    dialog.addEventListener('close', () => {
      const lbVid = dialog.querySelector('#lightbox-video');
      if (lbVid) { lbVid.pause(); lbVid.hidden = true; }
      document.body.style.overflow = oldOverflow;
      opener?.focus();
      activeScene = null;
    });
  }

  all('.terminal').forEach(panel => {
    const code = panel.querySelector('pre code');
    const status = panel.querySelector('.copy-status');
    panel.querySelector('.copy-command').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent);
        status.textContent = code.id === 'bibtex'
          ? localized('BibTeX copied.', 'BibTeX 已复制。')
          : localized('Commands copied.', '命令已复制。');
      } catch {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = localized('Text selected. Use your browser’s Copy command.', '文本已选中，请使用浏览器的复制操作。');
      }
    });
    document.addEventListener('momainf:language', () => { status.textContent = ''; });
  });

  // Deep links reveal their command group before positioning it in view.
  function revealHashGroup() {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches('details')) {
      target.open = true;
      requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
    }
  }
  window.addEventListener('hashchange', revealHashGroup);
  revealHashGroup();

  if ('IntersectionObserver' in window) {
    const links = all('.links a[href^="#"]');
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(link => link.classList.toggle('active', link.hash === '#'+entry.target.id));
      });
    }, {rootMargin:'-15% 0px -65% 0px'});
    links.forEach(link => {const section=document.getElementById(link.hash.slice(1));if(section)observer.observe(section);});
  }
})();
