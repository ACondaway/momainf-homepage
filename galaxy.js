/* MoMaInf Galaxy — hidden overscroll world beneath index.html.
 * Zero document height impact at rest; native scrollbar stays untouched during normal browsing.
 * Features:
 *   - Organic multi-octave fBm blurred black erosion mask on overscroll past footer
 *   - Flowing particle streams assembling white "Welcome to MoMaInf Galaxy..."
 *   - Wider, flatter relativistic tilted Black Hole along the lower horizon (WebGL Schwarzschild geodesic shader + 2D fallback)
 *   - Larger centered original white MoMaInf logo + stroke-ordered handwritten "galaxy" (replays every hover) + larger light-grey slogan:
 *       resting = event-horizon light-devouring flicker; hovered = calm natural breathing + full stroke write animation
 *   - SceneSpec previews orbiting in 3D above the Black Hole across 3 concentric tilted rings;
 *       hovering pauses one scene in a large retro LCD green close-up while the others keep revolving,
 *       unhovering executes a smooth coordinated 3D orbital rendezvous back into formation.
 */
(() => {
  'use strict';

  const root = document.getElementById('momainf-galaxy');
  if (!root) return;

  const blurVeil = root.querySelector('.galaxy-blur-veil');
  const erosionCanvas = root.querySelector('.galaxy-erosion-canvas');
  const stageCanvas = root.querySelector('.galaxy-stage-canvas');
  const bhCanvas = root.querySelector('.galaxy-bh-canvas');
  const bhHitEl = root.querySelector('.galaxy-bh-hit');
  const starsLayer = root.querySelector('.galaxy-stars');
  const coreEl = root.querySelector('.galaxy-core');
  const hwStrokes = [...root.querySelectorAll('.hw-stroke')];
  const hwPen = root.querySelector('.galaxy-hw-pen');

  if (!blurVeil || !erosionCanvas || !stageCanvas || !bhCanvas || !starsLayer || !coreEl) return;

  const erosionCtx = erosionCanvas.getContext('2d', { alpha: true });
  const stageCtx = stageCanvas.getContext('2d', { alpha: true });
  if (!erosionCtx || !stageCtx) return;

  const label = (en, zh) => document.documentElement.dataset.lang === 'zh' ? zh : en;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'MoMaInf Galaxy');
  root.setAttribute('aria-modal', 'true');
  coreEl.setAttribute('role', 'button');
  coreEl.tabIndex = -1;
  starsLayer.inert = true;
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'galaxy-close';
  close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  root.prepend(close);
  const nav = document.createElement('div');
  const inspectIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 19 19 5M6 5h13v13"/></svg>';
  nav.className = 'galaxy-nav';
  nav.hidden = true;
  nav.innerHTML = `
    <button type="button" class="galaxy-prev"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
    <button type="button" class="galaxy-inspect" aria-haspopup="dialog"><span aria-live="polite"></span>${inspectIcon}</button>
    <button type="button" class="galaxy-next"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  root.append(nav);
  const [prev, inspect, next] = nav.querySelectorAll('button');
  const sceneLabel = inspect.querySelector('span');
  let opener = null;

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = reducedMotionQuery.matches;
  const onReducedChange = (e) => { reducedMotion = e.matches; };
  if (reducedMotionQuery.addEventListener) reducedMotionQuery.addEventListener('change', onReducedChange);
  else if (reducedMotionQuery.addListener) reducedMotionQuery.addListener(onReducedChange);

  // Pull-depth stage thresholds
  const TOTAL_PULL_PX = 3400;
  const STAGE_MASK_END = 0.30;
  const STAGE_TITLE_START = 0.30;
  const STAGE_TITLE_FULL = 0.54;
  const STAGE_TITLE_HOLD = 0.62;
  const STAGE_SCATTER_END = 0.88;

  // Low-res organic erosion buffer (upscaled smoothly + CSS blur for velvety irregular fog)
  const EROSION_W = 168;
  const EROSION_H = 104;
  erosionCanvas.width = EROSION_W;
  erosionCanvas.height = EROSION_H;
  const erosionImage = erosionCtx.createImageData(EROSION_W, EROSION_H);

  let vw = window.innerWidth;
  let vh = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Core scroll & lifecycle state
  let targetDepth = 0;
  let currentDepth = 0;
  let rafId = 0;
  let lastFrameTs = 0;
  let isActive = false;
  let isSubmerged = false;
  let isStarsReady = false;
  let assetsInitialized = false;
  let catalogRequested = false;

  // Anti-accidental overscroll guard at footer
  let atBottomSince = 0;
  let wasAtBottom = false;
  let bottomOverscroll = 0;
  let overscrollResetTimer = 0;
  let microSnapTimer = 0;

  // Pointer, Black Hole & Logo hover state
  let pointerX = 0.5;
  let pointerY = 0.5;
  let smoothPtrX = 0.5;
  let smoothPtrY = 0.5;
  let hoverSources = 0; // 1 = logo, 2 = black hole, 4 = focus/pin, 8 = initial reveal
  let revealTimer = 0;
  let bhTargetHover = 0;
  let bhHover = 0;

  // Stroke-order handwriting replay animation state (replays cleanly on EVERY hover!)
  let hwMeta = [];
  let hwTotalDur = 1.65;
  let hwAnimating = false;
  let hwElapsed = 0;

  // 3D Orbital master clock
  let orbitClock = 0;

  // Scene data & dynamic state
  let starData = [];
  let starStates = [];
  let erosionField = null;
  let particles = [];
  let snowSpecks = [];
  let lastSnowRefresh = 0;

  // Math helpers
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0 || 1e-6), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOutCubic = (t) => {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };
  const wrapPI = (a) => {
    let x = (a + Math.PI) % (Math.PI * 2);
    if (x < 0) x += Math.PI * 2;
    return x - Math.PI;
  };

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash2(ix, iy) {
    let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function valueNoise(x, y) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy);
    const b = hash2(ix + 1, iy);
    const c = hash2(ix, iy + 1);
    const d = hash2(ix + 1, iy + 1);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
  }

  function fbm(x, y) {
    let value = 0;
    let amp = 0.52;
    let freq = 1;
    for (let o = 0; o < 4; o++) {
      value += amp * valueNoise(x * freq + o * 13.7, y * freq + o * 7.3);
      freq *= 2.04;
      amp *= 0.49;
    }
    return value;
  }

  // =========================================================================
  // 0. Stroke-Order Handwritten "galaxy" Mask Animator
  // =========================================================================
  function initHandwritingStrokes() {
    if (hwMeta.length || !hwStrokes.length) return;
    const fallbackLens = [806, 701, 282, 96, 112, 831];
    // Measure exact SVG arc lengths (with precomputed fallback for <defs> edge cases)
    const rawLens = hwStrokes.map((path, i) => {
      try {
        const l = path.getTotalLength();
        return l > 20 ? l : (fallbackLens[i] || 200);
      } catch {
        return fallbackLens[i] || 200;
      }
    });
    const sumLen = rawLens.reduce((a, b) => a + b, 0) || 1;
    const writeTime = 1.48; // crisp cursive flow duration
    const penLiftGap = 0.032; // brief authentic pen-lift pause between separate strokes

    let cursorT = 0.04;
    hwMeta = hwStrokes.map((path, i) => {
      const len = rawLens[i];
      const dur = Math.max(0.085, (len / sumLen) * writeTime);
      const start = cursorT;
      cursorT += dur + penLiftGap;
      path.style.strokeDasharray = `${len.toFixed(2)} ${len.toFixed(2)}`;
      path.style.strokeDashoffset = len.toFixed(2);
      return { path, len, start, dur };
    });
    hwTotalDur = cursorT + 0.06;
  }

  function startHandwritingReplay() {
    initHandwritingStrokes();
    if (!hwMeta.length) return;
    if (reducedMotion) {
      for (let i = 0; i < hwMeta.length; i++) {
        hwMeta[i].path.style.strokeDashoffset = '0';
      }
      if (hwPen) hwPen.setAttribute('opacity', '0');
      hwAnimating = false;
      return;
    }
    hwAnimating = true;
    hwElapsed = 0;
    for (let i = 0; i < hwMeta.length; i++) {
      hwMeta[i].path.style.strokeDashoffset = hwMeta[i].len.toFixed(2);
    }
  }

  function hideHandwritingImmediate() {
    initHandwritingStrokes();
    hwAnimating = false;
    for (let i = 0; i < hwMeta.length; i++) {
      hwMeta[i].path.style.strokeDashoffset = hwMeta[i].len.toFixed(2);
    }
    if (hwPen) hwPen.setAttribute('opacity', '0');
  }

  function updateHandwriting(dt) {
    if (!hwAnimating || !hwMeta.length) return;
    hwElapsed += dt;

    let activeTip = null;
    for (let i = 0; i < hwMeta.length; i++) {
      const m = hwMeta[i];
      const local = clamp((hwElapsed - m.start) / m.dur, 0, 1);
      // Slight ease-in-out on each stroke mimics real wrist acceleration & deceleration
      const eased = local < 0.5
        ? 2 * local * local
        : 1 - Math.pow(-2 * local + 2, 2) / 2;
      const offset = m.len * (1 - eased);
      m.path.style.strokeDashoffset = offset.toFixed(2);
      if (local > 0 && local < 1) {
        try {
          activeTip = m.path.getPointAtLength(m.len * eased);
        } catch {}
      }
    }

    if (hwPen) {
      if (activeTip) {
        hwPen.setAttribute('cx', activeTip.x.toFixed(1));
        hwPen.setAttribute('cy', activeTip.y.toFixed(1));
        hwPen.setAttribute('opacity', '0.92');
      } else {
        hwPen.setAttribute('opacity', '0');
      }
    }

    if (hwElapsed >= hwTotalDur) {
      hwAnimating = false;
      if (hwPen) hwPen.setAttribute('opacity', '0');
    }
  }

  // =========================================================================
  // 1. Wider, Flatter Relativistic Tilted Black Hole (WebGL + 2D Fallback)
  // =========================================================================
  let bhGL = null;
  let bhUniforms = null;
  let bh2dCtx = null;
  let bhRendererReady = false;

  const BH_VERT_SRC = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const BH_FRAG_SRC = `
    precision highp float;
    varying vec2 v_uv;
    uniform vec2 u_res;
    uniform float u_time;
    uniform float u_hover;
    uniform float u_vis;

    float hash21(vec2 p) {
      float n = sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123;
      return fract(n);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
        mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float diskFbm(float rr, float phi, float t) {
      float spin = t * (0.28 + 0.16 * u_hover);
      float a1 = phi + 2.2 * log(max(rr, 0.5)) - spin * (2.6 / sqrt(max(rr, 1.0)));
      float a2 = phi * 2.0 + 4.4 * log(max(rr, 0.5)) - spin * (4.1 / sqrt(max(rr, 1.0)));
      vec2 cs1 = vec2(cos(a1), sin(a1));
      vec2 cs2 = vec2(cos(a2), sin(a2));
      float f = 0.52 * vnoise(vec2(rr * 1.4, rr * 0.9) + cs1 * 1.65);
      f += 0.30 * vnoise(vec2(rr * 3.05 + 11.3, rr * 2.0 + 5.7) + cs2 * 2.15);
      f += 0.18 * vnoise(vec2(rr * 6.2 + 23.1, rr * 4.3 + 14.2) + cs1 * 3.6);
      return f;
    }

    void main() {
      // Wide, sleeker, flatter relativistic framing (near-vertical ~12.4 deg edge-on tilt)
      float aspect = u_res.x / max(u_res.y, 1.0);
      vec2 uv = vec2(v_uv.x * aspect * 0.72, v_uv.y * 1.08);

      float inc = 0.216 + 0.012 * u_hover;
      float camDist = 24.5;
      vec3 camPos = vec3(0.0, camDist * sin(inc), camDist * cos(inc));

      vec3 fwd = normalize(-camPos);
      vec3 right = normalize(cross(fwd, vec3(0.0, 1.0, 0.0)));
      vec3 up = cross(right, fwd);

      float fov = 0.50;
      vec3 p = camPos;
      vec3 vel = normalize(fwd + (uv.x * fov) * right + (uv.y * fov) * up);

      vec3 hVec = cross(p, vel);
      float h2 = dot(hVec, hVec);

      vec3 accCol = vec3(0.0);
      float accAlpha = 0.0;
      bool captured = false;
      float minR = 1e5;

      float rIn = 2.40;
      float rOut = 17.8;

      for (int i = 0; i < 82; i++) {
        float r = length(p);
        minR = min(minR, r);
        if (r < 1.04) {
          captured = true;
          break;
        }
        if (r > 40.0 || accAlpha > 0.985) break;

        float dt = clamp(0.090 * r, 0.046, 0.76);
        float r2 = max(r * r, 1e-4);
        float invR5 = 1.0 / (r2 * r2 * max(r, 1e-3));
        vec3 accel = (-1.5 * h2 * invR5) * p;

        vec3 prevP = p;
        vel = normalize(vel + accel * dt);
        p = p + vel * dt;

        if (prevP.y * p.y <= 0.0 && abs(p.y - prevP.y) > 1e-5) {
          float frac = -prevP.y / (p.y - prevP.y);
          vec3 hit = mix(prevP, p, frac);
          float rad = length(hit.xz);
          if (rad >= rIn && rad <= rOut) {
            float phi = atan(hit.z, hit.x);
            float rn = (rad - rIn) / (rOut - rIn);

            float cloud = diskFbm(rad, phi, u_time);
            float streaks = 0.68 + 0.32 * sin(rad * 3.1 + cloud * 5.0 - u_time * 0.35);
            float fil = (0.42 + 0.78 * cloud) * streaks;

            float edgeIn = pow(clamp((rad - rIn) / 0.45, 0.0, 1.0), 0.75);
            float edgeOut = pow(clamp((rOut - rad) / 5.4, 0.0, 1.0), 1.6);
            float env = edgeIn * edgeOut;

            // Relativistic Doppler beaming: left approaching side hotter & brighter
            vec2 tang = vec2(hit.z, -hit.x) / max(rad, 1e-4);
            float doppler = dot(tang, -vel.xz);
            float boost = clamp(1.0 + (0.62 + 0.14 * u_hover) * doppler, 0.42, 2.05);

            vec3 cIn = vec3(0.96, 0.98, 1.00);
            vec3 cIce = vec3(0.72, 0.79, 0.90);
            vec3 cOchre = vec3(0.66, 0.41, 0.14);
            vec3 cOuter = vec3(0.28, 0.12, 0.03);

            vec3 col = mix(cIn, cIce, clamp(rn / 0.32, 0.0, 1.0));
            col = mix(col, cOchre, clamp((rn - 0.26) / 0.32, 0.0, 1.0));
            col = mix(col, cOuter, clamp((rn - 0.54) / 0.46, 0.0, 1.0));

            float hot = pow(clamp(1.0 - rn / 0.38, 0.0, 1.0), 1.45) * clamp(0.48 + 0.78 * doppler, 0.12, 1.5);
            col += hot * vec3(0.75, 0.84, 0.98) * (1.0 + 0.22 * u_hover);

            float intensity = env * (0.48 + 0.75 * fil) * boost * (1.04 + 0.18 * u_hover);
            float da = clamp(env * (0.86 + 0.25 * fil), 0.0, 0.985);

            float rem = 1.0 - accAlpha;
            accCol += col * (intensity * rem);
            accAlpha += da * rem;
          }
        }
      }

      if (!captured) {
        float pr = exp(-pow((minR - 1.50) / 0.068, 2.0));
        vec3 prCol = vec3(0.90, 0.95, 1.0);
        accCol += prCol * (pr * (0.88 + 0.35 * u_hover) * (1.0 - accAlpha * 0.42));
        accAlpha = clamp(accAlpha + pr * 0.72, 0.0, 1.0);
      } else {
        accAlpha = 1.0;
      }

      float edgeFade = (1.0 - smoothstep(0.84, 0.995, abs(v_uv.x))) * (1.0 - smoothstep(0.80, 0.99, abs(v_uv.y)));
      accCol *= edgeFade;
      accAlpha *= edgeFade;

      vec3 rgb = (accCol * (2.51 * accCol + 0.03)) / (accCol * (2.43 * accCol + 0.59) + 0.14);
      rgb = clamp(rgb, 0.0, 1.0);

      float outA = clamp(accAlpha * u_vis, 0.0, 1.0);
      gl_FragColor = vec4(rgb * outA, outA);
    }
  `;

  function initBlackHoleRenderer() {
    if (bhRendererReady) return;
    bhRendererReady = true;

    try {
      const gl = bhCanvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: 'high-performance',
      });
      if (gl) {
        const compile = (type, src) => {
          const sh = gl.createShader(type);
          gl.shaderSource(sh, src);
          gl.compileShader(sh);
          if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
            gl.deleteShader(sh);
            return null;
          }
          return sh;
        };
        const vs = compile(gl.VERTEX_SHADER, BH_VERT_SRC);
        const fs = compile(gl.FRAGMENT_SHADER, BH_FRAG_SRC);
        if (vs && fs) {
          const prog = gl.createProgram();
          gl.attachShader(prog, vs);
          gl.attachShader(prog, fs);
          gl.linkProgram(prog);
          if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
            const loc = gl.getAttribLocation(prog, 'a_pos');
            gl.enableVertexAttribArray(loc);
            gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
            gl.useProgram(prog);

            bhGL = gl;
            bhUniforms = {
              res: gl.getUniformLocation(prog, 'u_res'),
              time: gl.getUniformLocation(prog, 'u_time'),
              hover: gl.getUniformLocation(prog, 'u_hover'),
              vis: gl.getUniformLocation(prog, 'u_vis'),
            };
            resizeBlackHoleCanvas();
            return;
          }
        }
      }
    } catch {}

    bh2dCtx = bhCanvas.getContext('2d', { alpha: true });
    resizeBlackHoleCanvas();
  }

  function resizeBlackHoleCanvas() {
    const rect = bhCanvas.getBoundingClientRect();
    const cssW = rect.width || clamp(vw * 0.78, 600, 1180);
    const cssH = rect.height || cssW * 0.30;
    const scale = bhGL ? Math.min(dpr, 1.0) : dpr;
    const w = Math.max(320, Math.min(960, Math.round(cssW * scale)));
    const h = Math.max(100, Math.min(310, Math.round(cssH * scale)));
    if (bhCanvas.width !== w || bhCanvas.height !== h) {
      bhCanvas.width = w;
      bhCanvas.height = h;
    }
    if (bhGL) {
      bhGL.viewport(0, 0, w, h);
    }
  }

  function renderBlackHole2DFallback(vis) {
    if (!bh2dCtx) return;
    const w = bhCanvas.width;
    const h = bhCanvas.height;
    const cx = w * 0.5;
    const cy = h * 0.56;
    const rx = w * 0.45;
    const ry = h * 0.21;

    bh2dCtx.clearRect(0, 0, w, h);
    bh2dCtx.save();
    bh2dCtx.globalAlpha = vis;

    const archGrad = bh2dCtx.createRadialGradient(cx, cy - ry * 0.35, h * 0.14, cx, cy - ry * 0.12, h * 0.46);
    archGrad.addColorStop(0, 'rgba(235,244,255,0.9)');
    archGrad.addColorStop(0.45, 'rgba(182,126,56,0.68)');
    archGrad.addColorStop(0.78, 'rgba(84,38,10,0.28)');
    archGrad.addColorStop(1, 'rgba(0,0,0,0)');
    bh2dCtx.fillStyle = archGrad;
    bh2dCtx.beginPath();
    bh2dCtx.ellipse(cx, cy - ry * 0.22, rx * 0.34, ry * 1.55, 0, Math.PI, Math.PI * 2);
    bh2dCtx.fill();

    bh2dCtx.save();
    bh2dCtx.translate(cx, cy);
    bh2dCtx.scale(1, ry / rx);
    const diskGrad = bh2dCtx.createRadialGradient(-rx * 0.12, 0, rx * 0.12, 0, 0, rx);
    diskGrad.addColorStop(0, 'rgba(255,255,255,0.98)');
    diskGrad.addColorStop(0.28, 'rgba(198,214,238,0.88)');
    diskGrad.addColorStop(0.60, 'rgba(176,108,36,0.78)');
    diskGrad.addColorStop(0.86, 'rgba(82,34,8,0.42)');
    diskGrad.addColorStop(1, 'rgba(0,0,0,0)');
    bh2dCtx.fillStyle = diskGrad;
    bh2dCtx.beginPath();
    bh2dCtx.arc(0, 0, rx, 0, Math.PI * 2);
    bh2dCtx.fill();
    bh2dCtx.restore();

    bh2dCtx.fillStyle = '#000000';
    bh2dCtx.beginPath();
    bh2dCtx.ellipse(cx, cy - ry * 0.24, rx * 0.125, ry * 0.56, 0, 0, Math.PI * 2);
    bh2dCtx.fill();

    bh2dCtx.strokeStyle = `rgba(235,244,255,${(0.55 + 0.3 * bhHover).toFixed(3)})`;
    bh2dCtx.lineWidth = 1.6;
    bh2dCtx.beginPath();
    bh2dCtx.ellipse(cx, cy - ry * 0.24, rx * 0.13, ry * 0.58, 0, 0, Math.PI * 2);
    bh2dCtx.stroke();
    bh2dCtx.restore();
  }

  function renderBlackHole(vis, timeSec) {
    root.style.setProperty('--g-bh-opacity', vis.toFixed(3));
    if (vis <= 0.004) return;
    if (!bhRendererReady) initBlackHoleRenderer();

    if (bhGL && bhUniforms) {
      bhGL.clearColor(0, 0, 0, 0);
      bhGL.clear(bhGL.COLOR_BUFFER_BIT);
      bhGL.uniform2f(bhUniforms.res, bhCanvas.width, bhCanvas.height);
      bhGL.uniform1f(bhUniforms.time, reducedMotion ? 0 : timeSec);
      bhGL.uniform1f(bhUniforms.hover, bhHover);
      bhGL.uniform1f(bhUniforms.vis, vis);
      bhGL.drawArrays(bhGL.TRIANGLE_STRIP, 0, 4);
    } else {
      renderBlackHole2DFallback(vis);
    }
  }

  // =========================================================================
  // 2. Centered Brand Lockup: Event-Horizon Flicker vs Calm Natural Breathing
  // =========================================================================
  function updateLogoAtmosphere(vis, timeSec) {
    root.style.setProperty('--g-core-opacity', vis.toFixed(3));
    if (vis <= 0.005) return;

    const t = reducedMotion ? 0 : timeSec;

    // Resting: intermittent CRT/photon flicker ("频闪") + event-horizon light-devouring wave from below
    const slowWave = 0.5 + 0.5 * Math.sin(t * 1.45 + Math.sin(t * 0.62) * 1.3);
    const fastA = Math.sin(t * 23.0 + Math.sin(t * 5.7) * 3.2);
    const fastB = Math.sin(t * 41.3 + t * 0.4);
    const burstGate = smoothstep(0.35, 0.92, Math.sin(t * 2.15 + Math.cos(t * 0.85) * 1.6));
    const strobeDip = burstGate * (fastA * 0.24 + (fastB > 0.72 ? -0.26 : fastB < -0.78 ? 0.14 : 0));
    const restAlpha = clamp(0.68 + slowWave * 0.18 + strobeDip * 0.5, 0.54, 0.90);

    const eatWave = 110 + Math.sin(t * 1.25) * 9 + strobeDip * 16;
    const restEatPct = clamp(eatWave, 96, 125);
    const restPullPx = (1 - restAlpha) * 7.0;
    const restBlurPx = clamp((0.52 - restAlpha) * 3.5, 0, 2.0);
    const restGlow = 0.14 + slowWave * 0.14;

    // Hovered: ZERO strobe/flicker — calm, complete lockup with slow natural breathing ("自然地若隐若现")
    const breath = 0.5 + 0.5 * Math.sin(t * 1.32);
    const hoverAlpha = 0.72 + breath * 0.28;
    const hoverEatPct = 138;
    const hoverPullPx = -4 - breath * 2.2;
    const hoverBlurPx = (1 - breath) * 0.3;
    const hoverGlow = 0.26 + breath * 0.28;

    const h = easeInOutCubic(bhHover);
    root.style.setProperty('--g-logo-alpha', lerp(restAlpha, hoverAlpha, h).toFixed(3));
    root.style.setProperty('--g-logo-eat', `${lerp(restEatPct, hoverEatPct, h).toFixed(1)}%`);
    root.style.setProperty('--g-logo-pull', `${lerp(restPullPx, hoverPullPx, h).toFixed(2)}px`);
    root.style.setProperty('--g-logo-blur', `${lerp(restBlurPx, hoverBlurPx, h).toFixed(2)}px`);
    root.style.setProperty('--g-logo-glow', lerp(restGlow, hoverGlow, h).toFixed(3));
  }

  // =========================================================================
  // 3. Stage 1: Organic Multi-Octave fBm Eroding Dark Blur Mask
  // =========================================================================
  function buildErosionAssets() {
    const field = new Float32Array(EROSION_W * EROSION_H);
    let minV = Infinity;
    let maxV = -Infinity;

    for (let gy = 0; gy < EROSION_H; gy++) {
      const v = gy / (EROSION_H - 1);
      for (let gx = 0; gx < EROSION_W; gx++) {
        const u = gx / (EROSION_W - 1);
        const dx = (u - 0.5) * 2;
        const dy = (v - 0.42) * 2;
        const radial = Math.hypot(dx * 0.72, Math.max(0, -dy) * 0.52);
        const edgeBoost = clamp(radial - 0.4, 0, 1) * 0.14;

        const billows = fbm(u * 2.8 + 1.9, v * 2.0 + 0.6) * 0.44;
        const wisps = fbm(u * 6.2 + 9.1, v * 4.6 + 3.4) * 0.16;
        const val = (1 - v) * 0.48 - edgeBoost + billows + wisps;

        const idx = gy * EROSION_W + gx;
        field[idx] = val;
        if (val < minV) minV = val;
        if (val > maxV) maxV = val;
      }
    }

    const span = maxV - minV || 1;
    for (let i = 0; i < field.length; i++) {
      field[i] = (field[i] - minV) / span;
    }
    erosionField = field;

    const mw = 180;
    const mh = 420;
    const mCanvas = document.createElement('canvas');
    mCanvas.width = mw;
    mCanvas.height = mh;
    const mCtx = mCanvas.getContext('2d');
    if (mCtx) {
      const img = mCtx.createImageData(mw, mh);
      const data = img.data;
      for (let y = 0; y < mh; y++) {
        const ny = y / (mh - 1);
        for (let x = 0; x < mw; x++) {
          const nx = x / (mw - 1);
          const edgeCurl = Math.abs(nx - 0.5) * 0.048;
          const wave = (fbm(nx * 3.4 + 2.1, ny * 3.0 + 0.8) - 0.5) * 0.14;
          const threshold = 0.50 - edgeCurl + wave;
          const alpha = smoothstep(threshold - 0.065, threshold + 0.065, ny);
          const off = (y * mw + x) * 4;
          data[off] = 255;
          data[off + 1] = 255;
          data[off + 2] = 255;
          data[off + 3] = Math.round(alpha * 255);
        }
      }
      mCtx.putImageData(img, 0, 0);
      const url = `url("${mCanvas.toDataURL('image/png')}")`;
      blurVeil.style.maskImage = url;
      blurVeil.style.webkitMaskImage = url;
    }
  }

  function renderErosionMask(pMask, timeSec) {
    if (!erosionField) return;
    const data = erosionImage.data;
    const feather = 0.25;
    const front = pMask * (1 + feather * 2.18) - feather;
    const tWave = reducedMotion ? 0 : timeSec * 0.75;
    const breathAmp = pMask > 0.02 && pMask < 0.96 ? 0.024 : 0;

    for (let gy = 0; gy < EROSION_H; gy++) {
      const v = gy / (EROSION_H - 1);
      const rowOff = gy * EROSION_W;
      for (let gx = 0; gx < EROSION_W; gx++) {
        const u = gx / (EROSION_W - 1);
        const idx = rowOff + gx;
        const drift = breathAmp
          ? Math.sin(tWave + u * 5.2 + v * 3.4) * Math.cos(tWave * 0.7 - u * 3.1) * breathAmp
          : 0;
        const threshold = erosionField[idx] + drift;
        const a = smoothstep(threshold - feather, threshold + feather, front);
        const off = idx * 4;
        data[off] = 3;
        data[off + 1] = 4;
        data[off + 2] = 6;
        data[off + 3] = (a * 255 + 0.5) | 0;
      }
    }
    erosionCtx.putImageData(erosionImage, 0, 0);
  }

  // =========================================================================
  // 4. 3D Galaxy Orbiting Above the Black Hole
  // =========================================================================
  function getRingConfig(ringIdx) {
    // Entire 3D galaxy revolves cleanly ABOVE the lower flatter Black Hole (BH at 84% vh,
    // galaxy centered at ~51.5% vh spanning ~35%..68% vh — unobstructed Black Hole arch below & Brand above!)
    const galCy = vh * 0.515;
    const galCx = vw * 0.5 - Math.min(vw * .05, 46);
    const compact = vw < 860;
    const maxOuterRx = Math.max(220, vw * 0.5 - 125);

    if (vw < 640) {
      // Spread rings vertically in portrait and keep their anchors in reach.
      const radius = [0.20, 0.3, 0.397][ringIdx];
      return {
        cx: galCx, cy: galCy, rx: vw * radius,
        rz: Math.min(vh * 0.33, vw * 0.68) * radius / 0.397,
        inclination: 0.50, roll: [0.055, -0.04, 0.027][ringIdx],
        omega: [0.132, 0.096, 0.070][ringIdx],
        baseScale: clamp(vw / 3750, 0.092, 0.145),
      };
    }

    if (ringIdx === 0) {
      return {
        cx: galCx,
        cy: galCy + vh * 0.012,
        rx: clamp(vw * (compact ? 0.24 : 0.23), 150, maxOuterRx * 0.56),
        rz: Math.min(vw * .20, vh * .29, 320),
        inclination: 0.24,
        roll: 0.038,
        omega: 0.132,
        baseScale: compact ? 0.17 : 0.215,
      };
    }
    if (ringIdx === 1) {
      return {
        cx: galCx,
        cy: galCy,
        rx: clamp(vw * (compact ? 0.34 : 0.33), 200, maxOuterRx * 0.80),
        rz: Math.min(vw * (compact ? .29 : .28), vh * .405, 430),
        inclination: 0.28,
        roll: -0.032,
        omega: 0.096,
        baseScale: compact ? 0.16 : 0.20,
      };
    }
    return {
      cx: galCx,
      cy: galCy - vh * 0.008,
      rx: clamp(vw * 0.42, 230, maxOuterRx),
      rz: Math.min(vw * .36, vh * .505, 520),
      inclination: 0.31,
      roll: 0.024,
      omega: 0.070,
      baseScale: compact ? 0.15 : 0.19,
    };
  }

  function projectOrbitSlot(ringIdx, angle, radiusMul = 1.0, yJitter = 0) {
    const cfg = getRingConfig(ringIdx);
    const rx = cfg.rx * radiusMul;
    const rz = cfg.rz * radiusMul;

    const ox = Math.cos(angle) * rx;
    const oz = -Math.sin(angle) * rz;

    const sinI = Math.sin(cfg.inclination);
    const cosI = Math.cos(cfg.inclination);
    const ty = oz * sinI + yJitter * vh * 0.45;
    const tz = oz * cosI;

    const sinR = Math.sin(cfg.roll);
    const cosR = Math.cos(cfg.roll);
    const sx3 = ox * cosR - ty * sinR;
    const sy3 = ox * sinR + ty * cosR;
    const sz3 = tz;

    const focal = Math.max(vw * 1.15, 1120);
    const persp = focal / Math.max(260, focal - sz3);
    const x = cfg.cx + sx3 * persp;
    const y = cfg.cy + sy3 * persp;

    const zNorm = clamp((sz3 / (rz * cosI || 1) + 1) * 0.5, 0, 1);
    const rotY = -Math.cos(angle) * 24 * (0.45 + 0.55 * zNorm);
    const scale = cfg.baseScale * (0.68 + 0.56 * zNorm);

    // Keep top brand sanctuary spotless if a high-jitter outer star kisses its bottom edge
    let topQuiet = 1.0;
    if (y < vh * 0.34 && Math.abs(x - vw * 0.5) < 250) {
      topQuiet = smoothstep(vh * 0.26, vh * 0.35, y);
    }

    const opacity = (0.38 + 0.62 * Math.pow(zNorm, 0.85)) * topQuiet;

    return {
      x,
      y,
      z: sz3,
      zNorm,
      persp,
      scale,
      rotY,
      opacity,
      side: 'right',
    };
  }

  // =========================================================================
  // 5. Stage 2 Particles -> White Title -> Scattering into Stars
  // =========================================================================
  function buildParticles() {
    const off = document.createElement('canvas');
    off.width = vw;
    off.height = vh;
    const ctx = off.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.clearRect(0, 0, vw, vh);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const compact = vw < 640;
    const fontSize = compact
      ? Math.round(clamp(vw * 0.072, 24, 34))
      : Math.round(clamp(vw * 0.043, 28, 64));

    ctx.font = `500 ${fontSize}px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Helvetica, Arial, sans-serif`;
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = compact ? '0.015em' : '0.025em';
    }

    if (compact) {
      ctx.fillText('Welcome to', vw * 0.5, vh * 0.5 - fontSize * 0.72);
      ctx.fillText('MoMaInf Galaxy...', vw * 0.5, vh * 0.5 + fontSize * 0.72);
    } else {
      ctx.fillText('Welcome to MoMaInf Galaxy...', vw * 0.5, vh * 0.5);
    }

    const img = ctx.getImageData(0, 0, vw, vh).data;
    const step = vw >= 1400 ? 3 : vw >= 820 ? 3 : 2;
    const rawPts = [];

    for (let y = 0; y < vh; y += step) {
      for (let x = 0; x < vw; x += step) {
        const alpha = img[(y * vw + x) * 4 + 3];
        if (alpha > 110) rawPts.push({ x, y, a: alpha / 255 });
      }
    }

    const maxParticles = 2300;
    const stride = rawPts.length > maxParticles ? rawPts.length / maxParticles : 1;
    const sampled = [];
    for (let f = 0; f < rawPts.length; f += stride) {
      sampled.push(rawPts[Math.floor(f)]);
    }

    sampled.sort((p, q) => (p.x * 0.9 + p.y * 0.35) - (q.x * 0.9 + q.y * 0.35));

    const rand = mulberry32(20261210);
    const cx = vw * 0.5;
    const cy = vh * 0.5;
    const bhCx = vw * 0.5;
    const bhCy = vh * 0.84;

    const numStreams = 8;
    const streamRoutes = [];
    for (let s = 0; s < numStreams; s++) {
      const side = s % 2 === 0 ? -1 : 1;
      const lane = Math.floor(s / 2);
      const sy = vh * (0.14 + lane * 0.24) + (side > 0 ? 28 : -28);
      const sx = side < 0 ? -vw * 0.08 : vw * 1.08;
      const c1x = cx + side * vw * (0.34 - lane * 0.04);
      const c1y = sy + (lane % 2 === 0 ? -vh * 0.16 : vh * 0.16);
      const c2x = cx + side * vw * 0.12;
      const c2y = cy + (lane - 1.5) * vh * 0.14;
      streamRoutes.push({ sx, sy, c1x, c1y, c2x, c2y });
    }

    const heroPerStar = starData.length ? Math.min(6, Math.floor(sampled.length / (starData.length * 4))) : 0;
    const totalHero = heroPerStar * starData.length;

    particles = sampled.map((pt, i) => {
      const streamIdx = Math.floor((i / sampled.length) * numStreams) % numStreams;
      const posInStream = ((i / sampled.length) * numStreams) % 1;
      const route = streamRoutes[streamIdx];

      const sx = route.sx + (rand() - 0.5) * 44;
      const sy = route.sy + (rand() - 0.5) * 26;
      const c1x = route.c1x + (rand() - 0.5) * 42;
      const c1y = route.c1y + (rand() - 0.5) * 42;
      const c2x = route.c2x + (rand() - 0.5) * 32;
      const c2y = route.c2y + (rand() - 0.5) * 32;

      const formDelay = clamp(posInStream * 0.34 + (streamIdx % 4) * 0.035 + rand() * 0.03, 0, 0.44);

      let kind = 0;
      let starIdx = -1;
      let fx = 0;
      let fy = 0;

      if (i < totalHero && starData.length) {
        kind = 1;
        starIdx = i % starData.length;
        fx = cx;
        fy = vh * 0.56;
      } else {
        let tries = 0;
        do {
          fx = (0.015 + rand() * 0.97) * vw;
          fy = (0.015 + rand() * 0.97) * vh;
          tries++;
        } while (Math.hypot((fx - bhCx) * 0.5, (fy - bhCy) * 1.6) < Math.min(vw, vh) * 0.18 && tries < 8);
      }

      const scatterDelay = clamp((Math.hypot(pt.x - cx, pt.y - cy) / (vw * 0.38)) * 0.18 + rand() * 0.12, 0, 0.30);
      const swirl = (rand() > 0.5 ? 1 : -1) * (0.28 + rand() * 0.55);

      const tintPick = rand();
      const color = tintPick > 0.88
        ? '216,238,255'
        : tintPick > 0.78
          ? '210,255,222'
          : '248,250,255';

      return {
        sx, sy, c1x, c1y, c2x, c2y,
        tx: pt.x, ty: pt.y,
        fx, fy,
        kind,
        starIdx,
        heroJitterX: (rand() - 0.5) * 12,
        heroJitterY: (rand() - 0.5) * 12,
        formDelay,
        scatterDelay,
        swirl,
        size: kind === 1 ? 1.3 + rand() * 0.7 : 0.62 + Math.pow(rand(), 2.2) * 1.3,
        textSize: 1.05 + pt.a * 0.55,
        phase: rand() * Math.PI * 2,
        twinkleRate: 1.0 + rand() * 2.1,
        depthLayer: 0.35 + rand() * 0.85,
        color,
      };
    });
  }

  function cubicBezier(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
  }

  function refreshSnow() {
    const count = Math.round(clamp((vw * vh) / 4400, 180, 360));
    snowSpecks.length = count;
    for (let i = 0; i < count; i++) {
      snowSpecks[i] = {
        x: Math.random() * vw,
        y: Math.random() * vh,
        s: Math.random() > 0.82 ? 1.5 : 1.0,
        a: 0.035 + Math.random() * 0.125,
        lcd: Math.random() > 0.92,
      };
    }
  }

  function drawSnowNoise(ctx, opacity, nowTs) {
    if (opacity <= 0.005) return;
    if (!snowSpecks.length || (!reducedMotion && nowTs - lastSnowRefresh > 66)) {
      refreshSnow();
      lastSnowRefresh = nowTs;
    }
    for (let i = 0; i < snowSpecks.length; i++) {
      const sp = snowSpecks[i];
      ctx.fillStyle = sp.lcd
        ? `rgba(152,255,171,${(sp.a * opacity * 1.15).toFixed(3)})`
        : `rgba(224,230,242,${(sp.a * opacity).toFixed(3)})`;
      ctx.fillRect(sp.x, sp.y, sp.s, sp.s);
    }
  }

  // Draw faint 3D projected tilted orbital tracks above the lower Black Hole + LCD green rendezvous arcs
  function drawOrbitalGuides(ctx, vis) {
    if (vis <= 0.005) return;
    ctx.save();

    for (let rIdx = 0; rIdx < 3; rIdx++) {
      const steps = 120;
      ctx.beginPath();
      for (let k = 0; k <= steps; k++) {
        const ang = (k / steps) * Math.PI * 2;
        const p = projectOrbitSlot(rIdx, ang, 1.0, 0);
        if (k === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.setLineDash(rIdx === 1 ? [2, 9] : [3, 10]);
      ctx.strokeStyle = `rgba(152,255,171,${((rIdx === 0 ? 0.075 : rIdx === 1 ? 0.055 : 0.04) * vis).toFixed(4)})`;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(152,255,171,${(0.095 * vis).toFixed(4)})`;
      ctx.beginPath();
      for (let d = 0; d < 24; d++) {
        const ang = (d / 24) * Math.PI * 2;
        const pA = projectOrbitSlot(rIdx, ang, 0.988, 0);
        const pB = projectOrbitSlot(rIdx, ang, d % 6 === 0 ? 1.018 : 1.006, 0);
        ctx.moveTo(pA.x, pA.y);
        ctx.lineTo(pB.x, pB.y);
      }
      ctx.stroke();
    }

    for (let i = 0; i < starStates.length; i++) {
      const st = starStates[i];
      if (st.mode === 'orbit') continue;
      const slot = st.liveSlot;
      if (!slot) continue;
      const strength = st.mode === 'hovered' ? st.hoverBlend * 0.50 : (1 - st.retU) * 0.38;
      if (strength <= 0.01) continue;

      ctx.fillStyle = `rgba(152,255,171,${(strength * 1.45 * vis).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(slot.x, slot.y, 2.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.setLineDash([2, 6]);
      ctx.strokeStyle = `rgba(152,255,171,${(strength * 0.72 * vis).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(st.curX, st.curY);
      const midX = (st.curX + slot.x) * 0.5;
      const midY = (st.curY + slot.y) * 0.5;
      ctx.quadraticCurveTo(midX, midY - 18, slot.x, slot.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  function drawParticles(ctx, depth, timeSec) {
    if (depth < STAGE_TITLE_START - 0.02 || !particles.length) return;

    const formP = clamp((depth - STAGE_TITLE_START) / (STAGE_TITLE_FULL - STAGE_TITLE_START), 0, 1);
    const scatterP = clamp((depth - STAGE_TITLE_HOLD) / (STAGE_SCATTER_END - STAGE_TITLE_HOLD), 0, 1);
    const titlePresence = formP * (1 - smoothstep(0.0, 0.35, scatterP));

    if (titlePresence > 0.04) {
      const cx = vw * 0.5;
      const cy = vh * 0.5;
      const halo = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.min(vw * 0.42, 420));
      halo.addColorStop(0, `rgba(255,255,255,${(0.055 * titlePresence).toFixed(4)})`);
      halo.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = halo;
      ctx.fillRect(0, cy - 180, vw, 360);
    }

    const cx = vw * 0.5;
    const cy = vh * 0.5;
    const paraX = (smoothPtrX - 0.5) * 10;
    const paraY = (smoothPtrY - 0.5) * 10;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      let x = p.tx;
      let y = p.ty;
      let prevX = x;
      let prevY = y;
      let alpha = 1;
      let radius = p.textSize;
      let showTrail = false;

      if (scatterP <= 0.0001) {
        const localT = clamp((formP - p.formDelay) / (1 - p.formDelay), 0, 1);
        if (localT <= 0.001) continue;
        const e = easeOutCubic(localT);
        x = cubicBezier(p.sx, p.c1x, p.c2x, p.tx, e);
        y = cubicBezier(p.sy, p.c1y, p.c2y, p.ty, e);

        if (localT < 0.96) {
          const ePrev = easeOutCubic(Math.max(0, localT - 0.055));
          prevX = cubicBezier(p.sx, p.c1x, p.c2x, p.tx, ePrev);
          prevY = cubicBezier(p.sy, p.c1y, p.c2y, p.ty, ePrev);
          showTrail = true;
        }

        const fadeIn = smoothstep(0, 0.16, localT);
        const twinkle = reducedMotion ? 1 : 0.86 + 0.14 * Math.sin(timeSec * p.twinkleRate + p.phase);
        alpha = fadeIn * (0.72 + 0.28 * e) * twinkle;
        radius = lerp(0.95, p.textSize, e);
      } else {
        const localS = clamp((scatterP - p.scatterDelay) / (1 - p.scatterDelay), 0, 1);
        const e = easeInOutCubic(localS);

        let destX = p.fx - paraX * p.depthLayer;
        let destY = p.fy - paraY * p.depthLayer;
        if (p.kind === 1 && starStates[p.starIdx]) {
          destX = starStates[p.starIdx].curX + p.heroJitterX * (1 - e);
          destY = starStates[p.starIdx].curY + p.heroJitterY * (1 - e);
        }

        const linX = lerp(p.tx, destX, e);
        const linY = lerp(p.ty, destY, e);
        const swirlAmt = Math.sin(e * Math.PI) * p.swirl;
        const dx = linX - cx;
        const dy = linY - cy;
        const cs = Math.cos(swirlAmt);
        const sn = Math.sin(swirlAmt);
        x = cx + dx * cs - dy * sn;
        y = cy + dx * sn + dy * cs;

        if (localS > 0.02 && localS < 0.94) {
          const ePrev = easeInOutCubic(Math.max(0, localS - 0.05));
          const plx = lerp(p.tx, destX, ePrev);
          const ply = lerp(p.ty, destY, ePrev);
          const pSwirl = Math.sin(ePrev * Math.PI) * p.swirl;
          const pdx = plx - cx;
          const pdy = ply - cy;
          prevX = cx + pdx * Math.cos(pSwirl) - pdy * Math.sin(pSwirl);
          prevY = cy + pdx * Math.sin(pSwirl) + pdy * Math.cos(pSwirl);
          showTrail = true;
        }

        const twinkle = reducedMotion ? 0.85 : 0.52 + 0.48 * Math.sin(timeSec * p.twinkleRate + p.phase);
        const settledAlpha = p.kind === 1
          ? lerp(0.95, 0.0, smoothstep(0.72, 1.0, localS))
          : (0.20 + 0.62 * (p.size / 2)) * twinkle;

        alpha = lerp(0.94, settledAlpha, e);
        radius = lerp(p.textSize, p.size, e);
      }

      if (alpha <= 0.015) continue;

      if (showTrail) {
        ctx.strokeStyle = `rgba(${p.color},${(alpha * 0.36).toFixed(3)})`;
        ctx.lineWidth = Math.max(0.7, radius * 0.78);
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(x, y);
        ctx.stroke();
      }

      ctx.fillStyle = `rgba(${p.color},${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // =========================================================================
  // 6. Per-Star 3D Orbital Engine: Hover Pause + Big LCD Close-Up + Coordinated Return
  // =========================================================================
  function holdScale() {
    return Math.min(1.06, (vw - 60) / 356, (vh - 108) / 324);
  }

  function computeSafeHoldPosition(curX, curY, side) {
    const fullW = 356 * holdScale() + 20;
    const halfH = (324 * holdScale()) * 0.5;
    const margin = 12;
    const hy = clamp(curY, margin + halfH, vh - 76 - halfH);
    // On a short landscape screen the card can reach the close button.
    const rightInset = hy < halfH + 82 && vw > fullW + 120 ? 82 : margin;
    let hx;
    if (side === 'right') {
      hx = clamp(curX, margin + 16, vw - rightInset - fullW);
    } else {
      hx = clamp(curX, margin + fullW, vw - rightInset - 16);
    }
    return { x: hx, y: hy };
  }

  function enterStarHover(idx) {
    const st = starStates[idx];
    if (!st || !isStarsReady || st.mode === 'hovered') return;

    for (let i = 0; i < starStates.length; i++) {
      if (i !== idx && starStates[i].mode === 'hovered') {
        leaveStarHover(i);
      }
    }

    st.mode = 'hovered';
    st.el.dataset.side = st.side;
    st.el.classList.add('is-hovered');

    const hold = computeSafeHoldPosition(st.curX, st.curY, st.side);
    st.holdX = hold.x;
    st.holdY = hold.y;
  }

  function leaveStarHover(idx) {
    const st = starStates[idx];
    if (!st || st.mode !== 'hovered') return;

    st.el.classList.remove('is-hovered');
    st.mode = 'returning';
    st.retElapsed = 0;
    st.retU = 0;

    const cfg = getRingConfig(st.ring);
    const dx = (st.curX - cfg.cx) / (cfg.rx || 1);
    const dy = (st.curY - cfg.cy) / (cfg.rz * Math.sin(cfg.inclination) || 1);
    st.retStartAngle = Math.atan2(-dy, dx);
    const startOrbPt = projectOrbitSlot(st.ring, st.retStartAngle, 1.0 + st.rJitter, st.yJitter);
    st.retOffsetX = st.curX - startOrbPt.x;
    st.retOffsetY = st.curY - startOrbPt.y;
    st.retStartScale = st.curScale;
    st.retStartRotY = st.curRotY;
    st.retStartHover = st.hoverBlend;

    const liveAngle = st.baseAngle + orbitClock * cfg.omega;
    const angDist = Math.abs(wrapPI(liveAngle - st.retStartAngle));
    st.retDuration = clamp(1.0 + angDist * 0.34, 1.05, 1.65);
  }

  function updateOrbitingStars(dt, starsVis) {
    if (!starStates.length) return;

    if (!reducedMotion && starsVis > 0.02) {
      orbitClock += dt;
    }

    let anyHovered = false;
    for (let i = 0; i < starStates.length; i++) {
      if (starStates[i].mode === 'hovered') {
        anyHovered = true;
        break;
      }
    }

    const smoothK = reducedMotion ? 1 : 1 - Math.exp(-9.5 * dt);

    for (let i = 0; i < starStates.length; i++) {
      const st = starStates[i];
      const cfg = getRingConfig(st.ring);
      const liveAngle = st.baseAngle + orbitClock * cfg.omega;
      const liveSlot = projectOrbitSlot(st.ring, liveAngle, 1.0 + st.rJitter, st.yJitter);
      st.liveSlot = liveSlot;

      if (st.mode === 'orbit') {
        st.curX = liveSlot.x;
        st.curY = liveSlot.y;
        st.curZ = liveSlot.z;
        st.curScale = liveSlot.scale;
        st.curRotY = liveSlot.rotY;
        st.curOpacity = liveSlot.opacity;
        st.hoverBlend = 0;
        st.side = liveSlot.side;
      } else if (st.mode === 'hovered') {
        st.curX = lerp(st.curX, st.holdX, smoothK);
        st.curY = lerp(st.curY, st.holdY, smoothK);
        st.curZ = lerp(st.curZ, 600, smoothK);
        st.hoverBlend = lerp(st.hoverBlend, 1, smoothK);
        st.curScale = lerp(st.curScale, holdScale(), smoothK);
        st.curRotY = lerp(st.curRotY, 0, smoothK);
        st.curOpacity = lerp(st.curOpacity, 1.0, smoothK);
      } else if (st.mode === 'returning') {
        st.retElapsed += dt;
        const u = reducedMotion ? 1 : clamp(st.retElapsed / st.retDuration, 0, 1);
        st.retU = u;
        const e = easeInOutCubic(u);

        let dAng = wrapPI(liveAngle - st.retStartAngle);
        if (dAng < -Math.PI * 0.72) dAng += Math.PI * 2;
        const curAng = st.retStartAngle + dAng * e;

        const laneArc = 1.0 + st.rJitter + Math.sin(e * Math.PI) * 0.085;
        const arcPt = projectOrbitSlot(st.ring, curAng, laneArc, st.yJitter);

        const offDecay = 1 - easeOutCubic(u);
        st.curX = arcPt.x + st.retOffsetX * offDecay;
        st.curY = arcPt.y + st.retOffsetY * offDecay;
        st.curZ = arcPt.z;
        st.hoverBlend = st.retStartHover * (1 - easeOutCubic(clamp(u * 1.45, 0, 1)));
        st.curScale = lerp(st.retStartScale, liveSlot.scale, easeOutCubic(u));
        st.curRotY = lerp(st.retStartRotY, liveSlot.rotY, e);
        st.curOpacity = lerp(1.0, liveSlot.opacity, e);

        if (u >= 1.0) {
          st.mode = 'orbit';
          st.hoverBlend = 0;
          st.curX = liveSlot.x;
          st.curY = liveSlot.y;
          st.curZ = liveSlot.z;
          st.curScale = liveSlot.scale;
          st.curRotY = liveSlot.rotY;
          st.curOpacity = liveSlot.opacity;
          st.side = liveSlot.side;
        }
      }

      const normIdx = i / starStates.length;
      const stagger = smoothstep(0.03 + normIdx * 0.36, 0.54 + normIdx * 0.36, starsVis);
      const focusDim = anyHovered && st.mode !== 'hovered' ? 0.56 : 1.0;
      const finalOpacity = clamp(st.curOpacity * stagger * focusDim, 0, 1);

      let zIndex;
      if (st.mode === 'hovered') {
        zIndex = 90;
      } else if (st.mode === 'returning' && st.retU < 0.45) {
        zIndex = 48;
      } else if (st.curZ >= 0) {
        zIndex = 24 + Math.round(clamp(st.curZ / 450, 0, 1) * 18);
      } else {
        zIndex = 6 + Math.round(clamp((st.curZ + 450) / 450, 0, 1) * 7);
      }

      st.el.style.zIndex = String(zIndex);
      st.el.style.opacity = finalOpacity.toFixed(3);
      st.el.style.transform = `translate3d(${st.curX.toFixed(2)}px, ${st.curY.toFixed(2)}px, 0)`;
      st.plateEl.style.transform =
        `perspective(960px) rotateY(${st.curRotY.toFixed(2)}deg) scale(${st.curScale.toFixed(4)})`;
    }
  }

  function updateSelection() {
    const pinned = starStates.find(st => st.pinned);
    sceneLabel.textContent = pinned
      ? label(pinned.item.name, pinned.item.nameZh || pinned.item.name)
      : label(`Explore ${starStates.length} scenes`, `探索 ${starStates.length} 个场景`);
    for (const st of starStates) {
      st.anchor.tabIndex = st === (pinned || starStates[0]) ? 0 : -1;
    }
  }

  function refreshLabels() {
    close.setAttribute('aria-label', label('Close Galaxy', '关闭星系'));
    prev.setAttribute('aria-label', label('Previous scene', '上一场景'));
    next.setAttribute('aria-label', label('Next scene', '下一场景'));
    for (const { anchor, item, title, count } of starStates) {
      const name = label(item.name, item.nameZh || item.name);
      anchor.setAttribute('aria-label', name);
      title.textContent = name;
      if (Number.isFinite(item.objects)) {
        count.textContent = label(`${item.objects} ${item.objects === 1 ? 'object' : 'objects'}`, `${item.objects} 个物体`);
      }
    }
    updateSelection();
  }

  function selectStar(st) {
    for (const other of starStates) {
      if (other.pinned && other !== st) leaveStarHover(other.idx);
      other.pinned = other === st;
    }
    if (st) enterStarHover(st.idx);
    updateSelection();
  }

  function stepScene(direction, viaKeyboard = false) {
    if (!isStarsReady || !starStates.length) return;
    const active = starStates.find(st => st.pinned || st.anchor === document.activeElement);
    const count = starStates.length;
    const idx = active ? (active.idx + direction + count) % count : direction > 0 ? 0 : count - 1;
    const st = starStates[idx];
    selectStar(st);
    if (viaKeyboard || starsLayer.contains(document.activeElement)) st.anchor.focus({ preventScroll: true });
  }

  function inspectStar(st) {
    if (!st || !isStarsReady) return;
    selectStar(st);
    document.dispatchEvent(new CustomEvent('momainf:inspect', { detail: st.item }));
  }

  document.addEventListener('momainf:language', refreshLabels);
  refreshLabels();
  nav.addEventListener('click', e => e.stopPropagation());
  prev.addEventListener('click', () => stepScene(-1));
  next.addEventListener('click', () => stepScene(1));
  inspect.addEventListener('click', () => inspectStar(starStates.find(st => st.pinned) || starStates[0]));

  function renderStarDOM() {
    starsLayer.replaceChildren();
    starStates = starData.map((item, idx) => {
      const node = document.createElement('div');
      node.className = 'galaxy-star';
      node.dataset.side = 'right';

      const anchor = document.createElement('button');
      anchor.type = 'button';
      anchor.className = 'star-anchor';
      anchor.setAttribute('aria-haspopup', 'dialog');
      anchor.innerHTML = '<span class="star-reticle" aria-hidden="true"></span><span class="star-core" aria-hidden="true"></span>';

      const tether = document.createElement('span');
      tether.className = 'star-tether';
      tether.setAttribute('aria-hidden', 'true');

      const plate = document.createElement('div');
      plate.className = 'star-plate';
      plate.setAttribute('aria-hidden', 'true');

      const thumb = document.createElement('div');
      thumb.className = 'star-thumb';
      const img = document.createElement('img');
      img.src = item.image;
      img.alt = item.name;
      img.width = 480;
      img.height = 270;
      img.loading = 'lazy';
      img.decoding = 'async';
      thumb.appendChild(img);

      const plaque = document.createElement('div');
      plaque.className = 'star-plaque';
      plaque.innerHTML = `
        <div class="plaque-meta">
          <span class="plaque-code"><span class="plaque-led"></span>SceneSpec</span>
          <span class="plaque-count"></span>
        </div>
        <div class="plaque-name"></div>
        <div class="plaque-foot"><span class="plaque-id"></span>${inspectIcon}</div>`;
      plaque.querySelector('.plaque-id').textContent = item.specId || item.code;

      plate.append(thumb, plaque);
      node.append(anchor, tether, plate);

      const ring = clamp(Number(item.ring) || 0, 0, 2);
      const baseAngle = ((Number(item.angleDeg) || 0) * Math.PI) / 180;
      const rJitter = Number(item.rJitter) || 0;
      const yJitter = Number(item.yJitter) || 0;
      const initSlot = projectOrbitSlot(ring, baseAngle, 1.0 + rJitter, yJitter);

      const state = {
        idx,
        item,
        anchor,
        title: plaque.querySelector('.plaque-name'),
        count: plaque.querySelector('.plaque-count'),
        el: node,
        plateEl: plate,
        ring,
        baseAngle,
        rJitter,
        yJitter,
        mode: 'orbit',
        pinned: false,
        liveSlot: initSlot,
        curX: initSlot.x,
        curY: initSlot.y,
        curZ: initSlot.z,
        curScale: initSlot.scale,
        curRotY: initSlot.rotY,
        curOpacity: initSlot.opacity,
        side: initSlot.side,
        hoverBlend: 0,
        holdX: initSlot.x,
        holdY: initSlot.y,
        retElapsed: 0,
        retDuration: 1.2,
        retU: 0,
        retStartAngle: baseAngle,
        retOffsetX: 0,
        retOffsetY: 0,
        retStartScale: initSlot.scale,
        retStartRotY: initSlot.rotY,
        retStartHover: 0,
      };

      node.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch' || starStates.some(st => st.pinned)) return;
        enterStarHover(idx);
      });
      node.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'touch') return;
        if (state.pinned) return;
        leaveStarHover(idx);
      });
      node.addEventListener('click', (e) => {
        e.stopPropagation();
        // Click a point to hold its card, a card to open the matching SceneSpec.
        if (plate.contains(e.target) || state.pinned || e.detail === 0) inspectStar(state);
        else selectStar(state);
      });
      anchor.addEventListener('focus', () => {
        if (anchor.matches(':focus-visible')) selectStar(state);
      });
      anchor.addEventListener('blur', () => {
        if (!state.pinned) leaveStarHover(idx);
      });

      starsLayer.appendChild(node);
      return state;
    });
    refreshLabels();
    nav.hidden = !isStarsReady || !starStates.length;
  }

  // Synchronized hover handler across BOTH top Logo lockup AND lower Black Hole hit-zone
  function setHoverBit(bit, on) {
    const prevActive = hoverSources !== 0;
    if (on) hoverSources |= bit;
    else hoverSources &= ~bit;
    const nowActive = hoverSources !== 0;

    if (nowActive !== prevActive) {
      bhTargetHover = nowActive ? 1 : 0;
      coreEl.classList.toggle('is-hovered', nowActive);
      if (nowActive) {
        // Trigger fresh stroke-order handwriting animation on EVERY hover!
        startHandwritingReplay();
      } else {
        // Stop writing & let CSS fade out smoothly; hidden during glitch resting state
        hwAnimating = false;
        if (hwPen) hwPen.setAttribute('opacity', '0');
      }
      kickLoop();
    }
  }

  function resizeStage() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    stageCanvas.width = Math.round(vw * dpr);
    stageCanvas.height = Math.round(vh * dpr);
    stageCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (assetsInitialized) {
      resizeBlackHoleCanvas();
      buildParticles();
      refreshSnow();
      for (const st of starStates) {
        if (st.mode !== 'hovered') continue;
        const hold = computeSafeHoldPosition(st.curX, st.curY, st.side);
        st.holdX = hold.x;
        st.holdY = hold.y;
      }
    }
  }

  function ensureInitialized() {
    if (assetsInitialized) return;
    assetsInitialized = true;
    buildErosionAssets();
    initHandwritingStrokes();
    resizeStage();
    initBlackHoleRenderer();
  }

  // =========================================================================
  // 7. Main Animation Frame Loop (Idle at 0% CPU/GPU during normal browsing)
  // =========================================================================
  function tick(nowTs) {
    rafId = 0;
    const dialog = isActive && document.querySelector('dialog[open]');
    if (dialog) {
      dialog.addEventListener('close', kickLoop, { once: true });
      return;
    }
    const dt = lastFrameTs ? Math.min(0.05, (nowTs - lastFrameTs) / 1000) : 0.016;
    lastFrameTs = nowTs;
    const timeSec = nowTs * 0.001;

    const follow = reducedMotion ? 1 : 1 - Math.exp(-9.5 * dt);
    currentDepth += (targetDepth - currentDepth) * follow;
    if (Math.abs(targetDepth - currentDepth) < 0.0004) currentDepth = targetDepth;

    smoothPtrX += (pointerX - smoothPtrX) * (1 - Math.exp(-8 * dt));
    smoothPtrY += (pointerY - smoothPtrY) * (1 - Math.exp(-8 * dt));
    bhHover += (bhTargetHover - bhHover) * (1 - Math.exp(-6.5 * dt));
    if (Math.abs(bhTargetHover - bhHover) < 0.001) bhHover = bhTargetHover;

    if (currentDepth <= 0.0005 && targetDepth <= 0) {
      currentDepth = 0;
      if (isActive) {
        isActive = false;
        clearTimeout(revealTimer);
        isSubmerged = false;
        isStarsReady = false;
        starsLayer.inert = true;
        nav.hidden = true;
        coreEl.tabIndex = -1;
        hoverSources = 0;
        bhTargetHover = 0;
        bhHover = 0;
        hideHandwritingImmediate();
        coreEl.classList.remove('is-hovered');
        for (let i = 0; i < starStates.length; i++) {
          starStates[i].pinned = false;
          starStates[i].mode = 'orbit';
          starStates[i].el.classList.remove('is-hovered');
          starStates[i].el.style.opacity = '0';
        }
        document.documentElement.classList.remove('galaxy-open');
        if (opener?.isConnected && opener !== document.body) opener.focus({ preventScroll: true });
        else if (root.contains(document.activeElement)) document.activeElement.blur();
        opener = null;
        root.classList.remove('is-active', 'is-submerged', 'is-interactive', 'is-stars-ready');
        root.setAttribute('aria-hidden', 'true');
        stageCtx.clearRect(0, 0, vw, vh);
        root.style.setProperty('--g-bh-opacity', '0');
        root.style.setProperty('--g-core-opacity', '0');
      }
      return;
    }

    if (!isActive) {
      ensureInitialized();
      isActive = true;
      opener = opener || document.activeElement;
      document.documentElement.classList.add('galaxy-open');
      root.classList.add('is-active');
      root.setAttribute('aria-hidden', 'false');
      close.focus({ preventScroll: true });
    }

    // A small incidental overscroll at the footer shouldn't fetch the scene images.
    if (!catalogRequested && targetDepth > STAGE_MASK_END * .5) {
      catalogRequested = true;
      loadCatalog();
    }

    // Stage 1: Organic feathered black blur erosion
    const pMask = clamp(currentDepth / STAGE_MASK_END, 0, 1);
    const nowSubmerged = pMask >= 0.996;
    if (nowSubmerged !== isSubmerged) {
      isSubmerged = nowSubmerged;
      root.classList.toggle('is-submerged', isSubmerged);
    }
    root.classList.toggle('is-interactive', currentDepth > 0.04);

    if (!isSubmerged) {
      const pBlur = clamp(pMask * 1.18, 0, 1);
      root.style.setProperty('--g-blur', `${(easeOutCubic(pBlur) * 20).toFixed(1)}px`);
      root.style.setProperty('--g-blur-opacity', smoothstep(0.0, 0.14, pBlur).toFixed(3));
      root.style.setProperty('--g-bright', `${(1 - easeInOutCubic(pBlur) * 0.72).toFixed(3)}`);
      root.style.setProperty('--g-sat', `${(1 - easeOutCubic(pBlur) * 0.78).toFixed(3)}`);
      root.style.setProperty('--g-mask-pos', `${(easeInOutCubic(pBlur) * 100).toFixed(2)}%`);
      renderErosionMask(pMask, timeSec);
    }

    const bezelVis = smoothstep(STAGE_MASK_END - 0.03, STAGE_MASK_END + 0.06, currentDepth);
    root.style.setProperty('--g-bezel-opacity', bezelVis.toFixed(3));
    const vernierPct = clamp((currentDepth - STAGE_MASK_END) / (1 - STAGE_MASK_END), 0, 1) * 100;
    root.style.setProperty('--g-vernier', `${vernierPct.toFixed(2)}%`);

    stageCtx.clearRect(0, 0, vw, vh);

    if (currentDepth > STAGE_MASK_END - 0.04) {
      const snowVis = smoothstep(STAGE_MASK_END - 0.02, STAGE_MASK_END + 0.06, currentDepth);
      drawSnowNoise(stageCtx, snowVis, nowTs);

      const galaxyVis = smoothstep(STAGE_TITLE_HOLD + 0.06, STAGE_SCATTER_END, currentDepth);
      const starsVis = smoothstep(STAGE_TITLE_HOLD + 0.10, STAGE_SCATTER_END, currentDepth);

      updateOrbitingStars(dt, starsVis);
      drawOrbitalGuides(stageCtx, galaxyVis);
      drawParticles(stageCtx, currentDepth, timeSec);

      const bhVis = smoothstep(STAGE_TITLE_HOLD + 0.08, STAGE_SCATTER_END - 0.02, currentDepth);
      renderBlackHole(bhVis, timeSec);
      updateLogoAtmosphere(bhVis, timeSec);
      updateHandwriting(dt);

      const readyNow = starsVis > 0.72;
      if (readyNow !== isStarsReady) {
        isStarsReady = readyNow;
        root.classList.toggle('is-stars-ready', isStarsReady);
        starsLayer.inert = !isStarsReady;
        coreEl.tabIndex = isStarsReady ? 0 : -1;
        nav.hidden = !isStarsReady || !starStates.length;
        updateSelection();
        clearTimeout(revealTimer);
        if (isStarsReady) {
          // Also introduce the handwriting on touch devices, where there is no hover.
          setHoverBit(8, true);
          if (!reducedMotion) revealTimer = setTimeout(() => setHoverBit(8, false), 3900);
        } else {
          close.focus({ preventScroll: true });
          hoverSources = 0;
          bhTargetHover = 0;
          coreEl.classList.remove('is-hovered');
          hideHandwritingImmediate();
          for (let i = 0; i < starStates.length; i++) {
            starStates[i].pinned = false;
            if (starStates[i].mode === 'hovered') leaveStarHover(i);
          }
        }
      }
    } else {
      root.style.setProperty('--g-bh-opacity', '0');
      root.style.setProperty('--g-core-opacity', '0');
      for (let i = 0; i < starStates.length; i++) {
        starStates[i].el.style.opacity = '0';
      }
      if (isStarsReady) {
        isStarsReady = false;
        root.classList.remove('is-stars-ready');
        close.focus({ preventScroll: true });
        starsLayer.inert = true;
        coreEl.tabIndex = -1;
        nav.hidden = true;
      }
    }

    if (!rafId) rafId = window.requestAnimationFrame(tick);
  }

  function kickLoop() {
    if (!rafId) {
      lastFrameTs = 0;
      rafId = window.requestAnimationFrame(tick);
    }
  }

  // =========================================================================
  // 8. Overscroll Pull-Down Capture (Zero Document Height / Scrollbar Impact)
  // =========================================================================
  function isAtBottom() {
    const doc = document.documentElement;
    const scrollTop = window.scrollY || doc.scrollTop || 0;
    const maxScroll = Math.max(0, doc.scrollHeight - window.innerHeight);
    return maxScroll <= 1 || scrollTop >= maxScroll - 3;
  }

  function trackBottomArrival() {
    const nowBottom = isAtBottom();
    if (nowBottom && !wasAtBottom) {
      atBottomSince = performance.now();
      bottomOverscroll = 0;
    }
    wasAtBottom = nowBottom;
  }

  window.addEventListener('scroll', trackBottomArrival, { passive: true });
  trackBottomArrival();

  function applyPullDelta(deltaPx) {
    ensureInitialized();
    targetDepth = clamp(targetDepth + deltaPx / TOTAL_PULL_PX, 0, 1);
    kickLoop();

    clearTimeout(microSnapTimer);
    if (targetDepth > 0 && targetDepth < 0.025) {
      microSnapTimer = setTimeout(() => {
        if (targetDepth < 0.025) {
          targetDepth = 0;
          kickLoop();
        }
      }, 320);
    }
  }

  function dialogOpen() {
    return Boolean(document.querySelector('dialog[open]'));
  }

  function dismiss() {
    targetDepth = 0;
    currentDepth = 0;
    kickLoop();
  }

  close.addEventListener('click', dismiss);
  document.addEventListener('click', e => {
    const trigger = e.target.closest('[data-open-galaxy]');
    if (!trigger || dialogOpen()) return;
    e.preventDefault();
    opener = trigger;
    ensureInitialized();
    targetDepth = 1;
    kickLoop();
  });

  window.addEventListener('wheel', (e) => {
    if (e.defaultPrevented || dialogOpen()) return;
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 24;
    else if (e.deltaMode === 2) dy *= window.innerHeight;
    dy = clamp(dy, -220, 220);

    if (targetDepth > 0 || currentDepth > 0.0005) {
      e.preventDefault();
      applyPullDelta(dy);
      return;
    }

    if (dy > 0 && isAtBottom()) {
      const settledMs = performance.now() - atBottomSince;
      if (settledMs < 95 && bottomOverscroll < 55) {
        bottomOverscroll += dy;
        clearTimeout(overscrollResetTimer);
        overscrollResetTimer = setTimeout(() => { bottomOverscroll = 0; }, 240);
        return;
      }
      e.preventDefault();
      applyPullDelta(dy);
    }
  }, { passive: false });

  let touchStartY = 0;
  let touchPulling = false;
  window.addEventListener('touchstart', (e) => {
    if (dialogOpen() || e.touches.length !== 1) return;
    touchStartY = e.touches[0].clientY;
    touchPulling = targetDepth > 0 || currentDepth > 0.0005 || isAtBottom();
  }, { passive: true });

  window.addEventListener('touchmove', (e) => {
    if (dialogOpen() || !touchPulling || e.touches.length !== 1) return;
    const y = e.touches[0].clientY;
    const dy = (touchStartY - y) * 1.45;
    touchStartY = y;

    if (targetDepth > 0 || currentDepth > 0.0005) {
      e.preventDefault();
      applyPullDelta(dy);
    } else if (dy > 0 && isAtBottom()) {
      e.preventDefault();
      applyPullDelta(dy);
    }
  }, { passive: false });

  window.addEventListener('touchend', () => { touchPulling = false; }, { passive: true });

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || dialogOpen()) return;
    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (targetDepth > 0 || currentDepth > 0.0005) {
      if (e.key === 'Escape' || e.key === 'Home') {
        e.preventDefault();
        dismiss();
        return;
      }
      if (e.key === 'Tab') {
        const last = !nav.hidden ? next : isStarsReady ? coreEl : close;
        if (!root.contains(document.activeElement) ||
            document.activeElement === (e.shiftKey ? close : last)) {
          e.preventDefault();
          (e.shiftKey ? last : close).focus({ preventScroll: true });
        }
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        stepScene(e.key === 'ArrowLeft' ? -1 : 1, true);
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === coreEl) {
        e.preventDefault();
        startHandwritingReplay();
        return;
      }
      if (e.key === ' ' && tag === 'BUTTON') return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        applyPullDelta(e.key === 'ArrowDown' ? 140 : 380);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        applyPullDelta(e.key === 'ArrowUp' ? -140 : -380);
      }
      return;
    }

    if (isAtBottom() && (e.key === 'ArrowDown' || e.key === 'PageDown')) {
      e.preventDefault();
      applyPullDelta(e.key === 'ArrowDown' ? 140 : 380);
    }
  });

  root.addEventListener('pointermove', (e) => {
    pointerX = clamp(e.clientX / (vw || 1), 0, 1);
    pointerY = clamp(e.clientY / (vh || 1), 0, 1);
  }, { passive: true });

  root.addEventListener('click', () => selectStar(null));

  // Top Logo + Handwriting + Slogan hover listeners
  coreEl.addEventListener('pointerenter', (e) => {
    if (e.pointerType === 'touch') return;
    setHoverBit(1, true);
  });
  coreEl.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    setHoverBit(1, false);
  });
  coreEl.addEventListener('focus', () => setHoverBit(4, true));
  coreEl.addEventListener('blur', () => setHoverBit(4, false));
  coreEl.addEventListener('click', (e) => {
    e.stopPropagation();
    if (hoverSources) startHandwritingReplay();
    else setHoverBit(4, true);
  });

  // Lower Black Hole hover listeners (triggers the exact same complete reveal + handwriting replay!)
  if (bhHitEl) {
    bhHitEl.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'touch') return;
      setHoverBit(2, true);
    });
    bhHitEl.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'touch') return;
      setHoverBit(2, false);
    });
    bhHitEl.addEventListener('click', (e) => {
      e.stopPropagation();
      const pinned = (hoverSources & 4) !== 0;
      setHoverBit(4, !pinned);
    });
  }

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resizeStage();
    }, 120);
  }, { passive: true });

  function loadCatalog() {
    const catalog = window.sceneCatalog || fetch('galaxy-data.json').then(res => res.json());
    catalog
      .then((payload) => {
        if (!payload || !Array.isArray(payload.stars) || !payload.stars.length) throw new Error('Missing scenes');
        starData = payload.stars;
        renderStarDOM();
        buildParticles();
      })
      .catch(() => {
        const status = document.createElement('p');
        status.className = 'galaxy-unavailable';
        status.setAttribute('role', 'status');
        status.textContent = label('Scene previews unavailable.', '暂时无法载入场景预览。');
        root.append(status);
      });
  }

  // Invisible programmatic inspection hook
  window.__momainfGalaxy = {
    getDepth: () => currentDepth,
    setDepth: (d, instant) => {
      const clamped = clamp(Number(d) || 0, 0, 1);
      if (clamped > 0) ensureInitialized();
      targetDepth = clamped;
      if (instant) currentDepth = clamped;
      kickLoop();
    },
    setCoreHover: (on) => {
      setHoverBit(4, Boolean(on));
    },
    hoverStar: (idx) => {
      if (idx >= 0) enterStarHover(idx);
      else for (let i = 0; i < starStates.length; i++) leaveStarHover(i);
    },
  };
})();
