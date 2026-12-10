(function (global) {
  'use strict';

  const THREE = global.THREE;
  if (!THREE) {
    console.error('[SlideEngine3D] THREE is not loaded.');
    return;
  }

  global.SLIDE_WORLDS = global.SLIDE_WORLDS || {};

  // =========================================================================
  // 1. SHARED GLSL NOISE & UTILITY SNIPPETS
  // =========================================================================
  const NOISE_GLSL = `
    float hash31(vec3 p) {
      p = fract(p * 0.1031);
      p += dot(p, p.yzx + 33.33);
      return fract((p.x + p.y) * p.z);
    }
    float vnoise(vec3 p) {
      vec3 i = floor(p);
      vec3 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x),
            mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
        mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x),
            mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y),
        f.z
      );
    }
    float fbm3(vec3 p) {
      float v = 0.0;
      float a = 0.5;
      for (int i = 0; i < 4; i++) {
        v += a * vnoise(p);
        p = p * 2.03 + vec3(13.1, 7.7, 5.3);
        a *= 0.5;
      }
      return v;
    }
  `;

  // =========================================================================
  // 2. PROCEDURAL TEXTURES & GARGANTUA 3D RELIEF ENGINE
  // =========================================================================
  const _texCache = {};

  function loadSlideTexture(key, opts) {
    const cacheKey = key + (opts && opts.repeat ? '_rep' : '');
    if (_texCache[cacheKey]) return _texCache[cacheKey];
    const uri = global.SLIDE_TEXTURES && global.SLIDE_TEXTURES[key];
    const tex = new THREE.Texture();
    tex.colorSpace = THREE.NoColorSpace; // Keep raw sRGB values so shaders convert pow(c, 2.2) cleanly
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    if (opts && opts.repeat) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
    } else {
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    }
    if (uri) {
      const img = new Image();
      img.onload = function () {
        tex.image = img;
        tex.needsUpdate = true;
      };
      img.src = uri;
    }
    _texCache[cacheKey] = tex;
    return tex;
  }

  function createGlowTexture(inner, mid, outer) {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, inner || 'rgba(255,255,255,1)');
    g.addColorStop(0.28, mid || 'rgba(255,220,160,0.65)');
    g.addColorStop(0.65, outer || 'rgba(255,140,60,0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  }

  function createTaijiTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const cx = 256, cy = 256, r = 210;
    ctx.clearRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(91, 209, 178, 0.92)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 26, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(243, 196, 116, 0.78)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const trigrams = [
      [1,1,1], [0,1,1], [1,0,1], [0,0,1],
      [1,1,0], [0,1,0], [1,0,0], [0,0,0]
    ];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx + Math.cos(ang) * (r + 4), cy + Math.sin(ang) * (r + 4));
      ctx.rotate(ang + Math.PI * 0.5);
      ctx.fillStyle = 'rgba(91, 209, 178, 0.88)';
      for (let b = 0; b < 3; b++) {
        const yy = -8 + b * 7;
        if (trigrams[i][b]) {
          ctx.fillRect(-16, yy, 32, 3.5);
        } else {
          ctx.fillRect(-16, yy, 13, 3.5);
          ctx.fillRect(3, yy, 13, 3.5);
        }
      }
      ctx.restore();
    }

    const innerR = r - 18;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(12, 26, 26, 0.88)';
    ctx.fillRect(cx - innerR, cy - innerR, innerR * 2, innerR * 2);

    ctx.fillStyle = 'rgba(91, 209, 178, 0.88)';
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.arc(cx, cy + innerR * 0.5, innerR * 0.5, Math.PI * 0.5, -Math.PI * 0.5, true);
    ctx.arc(cx, cy - innerR * 0.5, innerR * 0.5, Math.PI * 0.5, -Math.PI * 0.5, false);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(12, 26, 26, 0.94)';
    ctx.beginPath();
    ctx.arc(cx, cy - innerR * 0.5, innerR * 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(243, 196, 116, 0.96)';
    ctx.beginPath();
    ctx.arc(cx, cy + innerR * 0.5, innerR * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(91, 209, 178, 0.92)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.stroke();

    return new THREE.CanvasTexture(c);
  }

  function createTextTexture(text, opts) {
    const o = Object.assign({
      width: 512,
      height: 128,
      font: '600 42px "STXingkai", "华文行楷", "STKaiti", serif',
      color: '#F5EFE4',
      bg: 'rgba(12, 16, 24, 0.72)',
      border: 'rgba(255, 130, 105, 0.75)',
      glow: 'rgba(255, 100, 70, 0.5)'
    }, opts || {});
    const c = document.createElement('canvas');
    c.width = o.width;
    c.height = o.height;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, o.width, o.height);

    if (o.bg) {
      ctx.fillStyle = o.bg;
      ctx.beginPath();
      ctx.roundRect(8, 12, o.width - 16, o.height - 24, 18);
      ctx.fill();
    }
    if (o.border) {
      ctx.strokeStyle = o.border;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(8, 12, o.width - 16, o.height - 24, 18);
      ctx.stroke();
    }

    ctx.font = o.font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (o.glow) {
      ctx.shadowColor = o.glow;
      ctx.shadowBlur = 16;
    }
    ctx.fillStyle = o.color;
    ctx.fillText(text, o.width * 0.5, o.height * 0.5 + 2);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createCalligraphyReliefTexture(text) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 1024, 512);
    ctx.font = '320px "STXingkai", "华文行楷", "STKaiti", "KaiTi", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(255, 185, 95, 0.85)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = 'rgba(255, 224, 168, 0.96)';
    ctx.fillText(text, 512, 260);
    return new THREE.CanvasTexture(c);
  }

  function createPlanetTexture(style) {
    const W = 1024, H = 512;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = H;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    const d = img.data;

    const bc = document.createElement('canvas');
    bc.width = W;
    bc.height = H;
    const bctx = bc.getContext('2d');
    const bimg = bctx.createImageData(W, H);
    const bd = bimg.data;

    const h2 = (x, y) => {
      const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      return s - Math.floor(s);
    };
    const vn = (x, y) => {
      const ix = Math.floor(x), iy = Math.floor(y);
      const fx = x - ix, fy = y - iy;
      const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
      const a = h2(ix, iy), b = h2(ix + 1, iy), e = h2(ix, iy + 1), f = h2(ix + 1, iy + 1);
      return a * (1 - u) * (1 - v) + b * u * (1 - v) + e * (1 - u) * v + f * u * v;
    };
    const fbm = (x, y) => {
      let val = 0, amp = 0.5, freq = 1;
      for (let i = 0; i < 6; i++) {
        val += amp * vn(x * freq, y * freq);
        freq *= 2.04;
        amp *= 0.5;
      }
      return val;
    };

    for (let y = 0; y < H; y++) {
      const v = y / (H - 1);
      const lat = Math.abs(v - 0.5) * 2;
      for (let x = 0; x < W; x++) {
        const u = x / W;
        const seam = Math.sin(u * Math.PI * 2);
        const seamC = Math.cos(u * Math.PI * 2);
        const n1 = fbm(seam * 3.4 + 8.0, v * 6.4 + seamC * 1.5);
        const n2 = fbm(seam * 8.5 + 14.0, v * 16.0 + n1 * 2.8);
        const n3 = fbm(seam * 22.0 + 3.0, v * 36.0 + n2 * 2.2);
        let r = 128, g = 128, b = 128, bump = n2 * 0.6 + n3 * 0.4;

        if (style === 'volcanic') {
          const crack = Math.max(0, 1 - Math.abs(n2 - 0.52) * 16);
          const crater = Math.pow(Math.max(0, 1 - Math.abs(n3 - 0.48) * 12), 2.0);
          r = 38 + n1 * 48 + crack * 225;
          g = 22 + n1 * 22 + crack * 120;
          b = 18 + n1 * 16 + crack * 24;
          bump = n1 * 0.5 + crater * 0.45 - crack * 0.35;
        } else if (style === 'earth') {
          if (lat > 0.86 - n1 * 0.1) {
            r = 238; g = 245; b = 250; bump = 0.72 + n3 * 0.2;
          } else if (n1 > 0.505) {
            const elev = (n1 - 0.505) * 2.05;
            const ridge = Math.pow(elev, 1.35) * n3;
            r = 42 + elev * 102 + ridge * 65;
            g = 112 + elev * 54 + ridge * 48;
            b = 60 + elev * 36 + ridge * 28;
            bump = 0.52 + elev * 0.32 + ridge * 0.25;
          } else {
            const depth = n1 / 0.505;
            r = 12 + depth * 28;
            g = 62 + depth * 82;
            b = 128 + depth * 94;
            bump = 0.15;
          }
        } else if (style === 'mars') {
          if (lat > 0.90) {
            r = 236; g = 226; b = 216; bump = 0.75;
          } else {
            const canyon = Math.max(0, 1 - Math.abs(n2 - 0.48) * 14);
            r = 148 + n1 * 82 + n3 * 24 - canyon * 38;
            g = 62 + n1 * 48 + n3 * 16 - canyon * 20;
            b = 36 + n1 * 24 - canyon * 12;
            bump = n1 * 0.55 + n3 * 0.35 - canyon * 0.4;
          }
        } else if (style === 'jupiter') {
          const eddy = Math.sin(u * Math.PI * 12 + n2 * 6.0) * 0.04;
          const band = Math.sin((v + eddy) * 32 + n1 * 5.6 + n2 * 1.8) * 0.5 + 0.5;
          const spot = Math.exp(-((u - 0.62) * (u - 0.62) * 38 + (v - 0.62) * (v - 0.62) * 125));
          r = 154 + band * 80 + spot * 62;
          g = 108 + band * 70 - spot * 16;
          b = 74 + band * 48 - spot * 24;
          bump = band * 0.6 + n3 * 0.25;
        } else if (style === 'saturn') {
          const band = Math.sin(v * 38 + n1 * 3.4 + n2 * 1.1) * 0.5 + 0.5;
          r = 188 + band * 54 + n3 * 14;
          g = 160 + band * 48 + n3 * 12;
          b = 104 + band * 34;
          bump = band * 0.45 + n3 * 0.2;
        } else {
          const band = Math.sin(v * 24 + n1 * 4.5 + n2 * 1.4) * 0.5 + 0.5;
          r = 34 + band * 44 + n3 * 18;
          g = 94 + band * 70 + n3 * 22;
          b = 180 + band * 64 + n3 * 16;
          bump = band * 0.5 + n3 * 0.25;
        }
        const idx = (y * W + x) * 4;
        d[idx] = Math.min(255, Math.max(0, r));
        d[idx + 1] = Math.min(255, Math.max(0, g));
        d[idx + 2] = Math.min(255, Math.max(0, b));
        d[idx + 3] = 255;

        const bv = Math.min(255, Math.max(0, Math.round(bump * 255)));
        bd[idx] = bv;
        bd[idx + 1] = bv;
        bd[idx + 2] = bv;
        bd[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    bctx.putImageData(bimg, 0, 0);

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;

    const bumpMap = new THREE.CanvasTexture(bc);
    bumpMap.wrapS = THREE.RepeatWrapping;

    return { map, bumpMap };
  }

  function createHighResShipTexture() {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 1024;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 1024, 1024);

    // Richly shaded fallback tall sailing ship on pure #FFFFFF
    ctx.save();
    // Hull silhouette & timber planks
    const hullGrad = ctx.createLinearGradient(160, 640, 860, 790);
    hullGrad.addColorStop(0, '#2a160c');
    hullGrad.addColorStop(0.5, '#4b2a17');
    hullGrad.addColorStop(1, '#311a0e');
    ctx.fillStyle = hullGrad;
    ctx.beginPath();
    ctx.moveTo(180, 675);
    ctx.quadraticCurveTo(220, 775, 360, 785);
    ctx.lineTo(720, 780);
    ctx.quadraticCurveTo(845, 750, 880, 650);
    ctx.lineTo(740, 675);
    ctx.lineTo(250, 665);
    ctx.closePath();
    ctx.fill();

    // Golden hull trim & gunports
    ctx.strokeStyle = '#d4a24e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(205, 695);
    ctx.quadraticCurveTo(520, 725, 855, 672);
    ctx.stroke();

    // Bowsprit & 3 masts
    ctx.strokeStyle = '#331d10';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(815, 675); ctx.lineTo(975, 560);
    ctx.stroke();

    const masts = [
      { x: 320, top: 260, bot: 670, sails: [[280, 420, 110], [435, 610, 145]] },
      { x: 525, top: 170, bot: 675, sails: [[195, 365, 130], [385, 595, 175]] },
      { x: 710, top: 230, bot: 672, sails: [[250, 405, 115], [425, 600, 150]] }
    ];
    masts.forEach(m => {
      ctx.strokeStyle = '#2d190e';
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.moveTo(m.x, m.bot); ctx.lineTo(m.x, m.top); ctx.stroke();

      m.sails.forEach(([y1, y2, w]) => {
        const sg = ctx.createLinearGradient(m.x - w, y1, m.x + w, y2);
        sg.addColorStop(0, '#f5ebd8');
        sg.addColorStop(0.5, '#e2d0b4');
        sg.addColorStop(1, '#baa07c');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(m.x - w * 0.72, y1);
        ctx.quadraticCurveTo(m.x + w * 0.2, y1 - 8, m.x + w * 0.85, y1 + 10);
        ctx.quadraticCurveTo(m.x + w * 1.15, (y1 + y2) * 0.5, m.x + w * 0.82, y2);
        ctx.quadraticCurveTo(m.x + w * 0.1, y2 - 14, m.x - w * 0.78, y2 - 6);
        ctx.quadraticCurveTo(m.x - w * 0.4, (y1 + y2) * 0.5, m.x - w * 0.72, y1);
        ctx.fill();
        ctx.strokeStyle = 'rgba(110,80,50,0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();
      });
    });

    // Rigging cables
    ctx.strokeStyle = 'rgba(55, 38, 26, 0.75)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(525, 175); ctx.lineTo(970, 560);
    ctx.moveTo(525, 175); ctx.lineTo(190, 675);
    ctx.moveTo(320, 265); ctx.lineTo(185, 675);
    ctx.moveTo(710, 235); ctx.lineTo(970, 560);
    ctx.stroke();
    ctx.restore();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.NoColorSpace;
    return tex;
  }

  function createCloudTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 512, 256);
    for (let i = 0; i < 220; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 256;
      const rx = 24 + Math.random() * 68;
      const ry = 6 + Math.random() * 18;
      const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
      g.addColorStop(0, 'rgba(255,255,255,0.28)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    return tex;
  }

  function createDetailedWoodTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#382012';
    ctx.fillRect(0, 0, 512, 512);
    const plankH = 32;
    for (let py = 0; py < 512; py += plankH) {
      const shade = ((py / plankH) % 3) * 8 - 8;
      ctx.fillStyle = `rgb(${58 + shade}, ${34 + Math.floor(shade * 0.6)}, ${20 + Math.floor(shade * 0.4)})`;
      ctx.fillRect(0, py + 2, 512, plankH - 3);
      for (let x = 0; x < 512; x += 3) {
        const w = Math.sin(x * 0.04 + py * 0.2) * 0.5 + 0.5;
        ctx.fillStyle = `rgba(18, 9, 4, ${0.18 + w * 0.16})`;
        ctx.fillRect(x, py + 2, 3, plankH - 3);
      }
      ctx.fillStyle = '#160b05';
      ctx.fillRect(0, py, 512, 2.5);
      // Plank join + brass/iron rivets
      const joinX = ((py * 7) % 380) + 64;
      ctx.fillRect(joinX, py, 2, plankH);
      ctx.fillStyle = 'rgba(155, 130, 96, 0.55)';
      ctx.fillRect(joinX - 6, py + 7, 3, 3);
      ctx.fillRect(joinX - 6, py + plankH - 10, 3, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createDetailedSailTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#f3ebd8');
    g.addColorStop(0.55, '#dfd0b5');
    g.addColorStop(1, '#bca584');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    // Horizontal stitched canvas panels
    for (let y = 48; y < 512; y += 56) {
      ctx.strokeStyle = 'rgba(92, 68, 42, 0.34)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let x = 64; x < 512; x += 64) {
      ctx.strokeStyle = 'rgba(92, 68, 42, 0.14)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }
    // Traditional vermilion seal crest on sail
    ctx.strokeStyle = 'rgba(184, 53, 34, 0.72)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 236, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(184, 53, 34, 0.72)';
    ctx.font = '72px "STXingkai", "华文行楷", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('克己', 256, 240);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createDoorPanelTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    // Rich dark vermilion-lacquered / rosewood classical palace door
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, '#5a1e16');
    g.addColorStop(0.5, '#46150f');
    g.addColorStop(1, '#310d09');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);

    // Recessed gold-trimmed classical Chinese door panels
    const rects = [
      [34, 28, 444, 150],
      [34, 200, 444, 190],
      [34, 412, 444, 72]
    ];
    rects.forEach(([rx, ry, rw, rh]) => {
      ctx.fillStyle = 'rgba(20, 6, 4, 0.42)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeStyle = 'rgba(243, 196, 116, 0.78)';
      ctx.lineWidth = 4;
      ctx.strokeRect(rx + 6, ry + 6, rw - 12, rh - 12);
    });

    // Golden lattice pattern in upper panel
    ctx.strokeStyle = 'rgba(243, 196, 116, 0.42)';
    ctx.lineWidth = 2;
    for (let x = 60; x < 460; x += 38) {
      ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, 166); ctx.stroke();
    }
    for (let y = 60; y < 160; y += 34) {
      ctx.beginPath(); ctx.moveTo(46, y); ctx.lineTo(466, y); ctx.stroke();
    }

    // Ornate golden studs & brass ring knocker
    ctx.fillStyle = '#e8be6b';
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        ctx.beginPath();
        ctx.arc(84 + col * 86, 232 + row * 58, 9, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#f6d488';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(256, 315, 34, 0, Math.PI * 2);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createCarvedStoneTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#eae2d2';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 24; i++) {
      ctx.strokeStyle = `rgba(170, 152, 126, ${0.10 + (i % 4) * 0.05})`;
      ctx.lineWidth = 1.5 + (i % 3);
      ctx.beginPath();
      let y = (i / 24) * 512;
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 16) {
        y += Math.sin(x * 0.04 + i * 1.1) * 7;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(218, 174, 96, 0.45)';
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, 484, 484);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function createStarField(count, rMin, rMax, palette) {
    const colors = (palette || ['#FFF8EC', '#FFD7A0', '#9ED8FF', '#F3C474']).map(c => new THREE.Color(c));
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = rMin + Math.pow(Math.random(), 0.72) * (rMax - rMin);
      pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      pos[i * 3 + 1] = r * Math.cos(phi);
      pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = colors[i % colors.length];
      const bright = 0.65 + Math.random() * 1.15;
      col[i * 3] = c.r * bright;
      col[i * 3 + 1] = c.g * bright;
      col[i * 3 + 2] = c.b * bright;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
      size: 1.45,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      map: createGlowTexture('rgba(255,255,255,1)', 'rgba(255,240,210,0.55)', 'rgba(255,200,150,0)')
    });
    return new THREE.Points(geo, mat);
  }

  function createInkCutoutTexture(kind) {
    const key = '_inkCutout_' + kind;
    if (_texCache[key]) return _texCache[key];

    const c = document.createElement('canvas');
    if (kind === 'fgCliffLeft') {
      c.width = 512; c.height = 1024;
    } else if (kind === 'mapleLeaf' || kind === 'blossomPetal') {
      c.width = 128; c.height = 128;
    } else {
      c.width = 1024; c.height = 512;
    }
    const ctx = c.getContext('2d');
    const W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);

    if (kind === 'mountainPeak') {
      const drawRidge = (pts, topCol, botCol, cunStrength) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(pts[0][0], H);
        pts.forEach(([px, py]) => ctx.lineTo(px, py));
        ctx.lineTo(pts[pts.length - 1][0], H);
        ctx.closePath();
        const g = ctx.createLinearGradient(0, 40, 0, H * 0.94);
        g.addColorStop(0, topCol);
        g.addColorStop(0.55, botCol);
        g.addColorStop(1, 'rgba(224, 218, 204, 0)');
        ctx.fillStyle = g;
        ctx.fill();

        // Dry-brush cunfa ridges
        ctx.clip();
        for (let k = 0; k < 28; k++) {
          const bx = W * (0.14 + (k / 28) * 0.72);
          const by = H * (0.24 + Math.sin(k * 2.1) * 0.14);
          ctx.strokeStyle = `rgba(22, 20, 18, ${cunStrength * (0.25 + (k % 3) * 0.14)})`;
          ctx.lineWidth = 1.5 + (k % 4);
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(bx - 18 + (k % 5) * 8, by + 65, bx - 32 + (k % 7) * 9, by + 135);
          ctx.stroke();
        }
        ctx.restore();
      };

      const ridgeBack = [];
      for (let i = 0; i <= 32; i++) {
        const u = i / 32;
        const crest = Math.sin(u * Math.PI) * (0.52 + 0.18 * Math.sin(u * 13.0) + 0.08 * Math.cos(u * 29.0));
        ridgeBack.push([u * W, H * (0.94 - crest * 0.72)]);
      }
      drawRidge(ridgeBack, 'rgba(58, 56, 52, 0.72)', 'rgba(110, 108, 100, 0.36)', 0.25);

      const ridgeMain = [];
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const peak1 = Math.exp(-Math.pow((u - 0.44) * 3.8, 2)) * 0.78;
        const peak2 = Math.exp(-Math.pow((u - 0.68) * 5.2, 2)) * 0.56;
        const peak3 = Math.exp(-Math.pow((u - 0.24) * 5.5, 2)) * 0.42;
        const crag = 0.045 * Math.sin(u * 38.0) + 0.025 * Math.cos(u * 71.0);
        const hNorm = Math.max(0.02, peak1 + peak2 + peak3 + crag * Math.sin(u * Math.PI));
        ridgeMain.push([u * W, H * (0.95 - hNorm)]);
      }
      drawRidge(ridgeMain, 'rgba(22, 21, 19, 0.96)', 'rgba(52, 50, 46, 0.62)', 0.55);

      // Soft mist mask on left, right & base
      ctx.globalCompositeOperation = 'destination-in';
      const maskH = ctx.createLinearGradient(0, 0, W, 0);
      maskH.addColorStop(0, 'rgba(0,0,0,0)');
      maskH.addColorStop(0.14, 'rgba(0,0,0,1)');
      maskH.addColorStop(0.86, 'rgba(0,0,0,1)');
      maskH.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = maskH;
      ctx.fillRect(0, 0, W, H);
      const maskV = ctx.createLinearGradient(0, 0, 0, H);
      maskV.addColorStop(0, 'rgba(0,0,0,1)');
      maskV.addColorStop(0.76, 'rgba(0,0,0,0.85)');
      maskV.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = maskV;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    } else if (kind === 'fgCliffLeft') {
      // Craggy left framing cliff anchored at x = 0
      const cliffGrad = ctx.createLinearGradient(0, 0, W * 0.85, H);
      cliffGrad.addColorStop(0, '#141311');
      cliffGrad.addColorStop(0.55, '#25221e');
      cliffGrad.addColorStop(1, '#3d3832');
      ctx.fillStyle = cliffGrad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W * 0.68, 0);
      for (let i = 0; i <= 28; i++) {
        const v = i / 28;
        const jut = 0.52 - v * 0.24 + Math.sin(v * 11.0) * 0.14 + Math.cos(v * 23.0) * 0.06;
        ctx.lineTo(W * Math.max(0.10, jut), v * H);
      }
      ctx.lineTo(0, H);
      ctx.closePath();
      ctx.fill();

      // Silhouetted bamboo & mossy rock strokes from ledge
      ctx.strokeStyle = 'rgba(18, 17, 15, 0.92)';
      for (let b = 0; b < 3; b++) {
        const sx = W * (0.28 + b * 0.11);
        const sy = H * (0.48 + b * 0.09);
        ctx.lineWidth = 4 - b * 0.8;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + 65 + b * 18, sy - 160, sx + 125 + b * 24, sy - 330);
        ctx.stroke();
        // Ink bamboo leaf clusters
        for (let l = 0; l < 6; l++) {
          const lx = sx + 55 + l * 15 + b * 8;
          const ly = sy - 140 - l * 32;
          for (let a = -1; a <= 1; a++) {
            ctx.save();
            ctx.translate(lx, ly);
            ctx.rotate(0.45 + a * 0.34);
            ctx.fillStyle = 'rgba(20, 19, 17, 0.88)';
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.quadraticCurveTo(22, -6, 48, 2);
            ctx.quadraticCurveTo(22, 7, 0, 0);
            ctx.fill();
            ctx.restore();
          }
        }
      }
      ctx.globalCompositeOperation = 'destination-in';
      const fadeV = ctx.createLinearGradient(0, 0, 0, H);
      fadeV.addColorStop(0, 'rgba(0,0,0,0.92)');
      fadeV.addColorStop(0.80, 'rgba(0,0,0,0.92)');
      fadeV.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fadeV;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
    } else if (kind === 'fgPineRight') {
      // Gnarled Chinese ink pine bough sweeping in from right edge
      ctx.lineCap = 'round';
      const drawBough = (x0, y0, x1, y1, cx1, cy1, w0, w1) => {
        const steps = 28;
        for (let i = 0; i < steps; i++) {
          const t0 = i / steps, t1 = (i + 1) / steps;
          const px0 = (1 - t0) * (1 - t0) * x0 + 2 * (1 - t0) * t0 * cx1 + t0 * t0 * x1;
          const py0 = (1 - t0) * (1 - t0) * y0 + 2 * (1 - t0) * t0 * cy1 + t0 * t0 * y1;
          const px1 = (1 - t1) * (1 - t1) * x0 + 2 * (1 - t1) * t1 * cx1 + t1 * t1 * x1;
          const py1 = (1 - t1) * (1 - t1) * y0 + 2 * (1 - t1) * t1 * cy1 + t1 * t1 * y1;
          ctx.strokeStyle = i % 3 === 0 ? '#1b1916' : '#2a2621';
          ctx.lineWidth = w0 + (w1 - w0) * t0;
          ctx.beginPath();
          ctx.moveTo(px0, py0);
          ctx.lineTo(px1, py1);
          ctx.stroke();
        }
      };
      drawBough(W * 1.02, H * 0.24, W * 0.22, H * 0.56, W * 0.62, H * 0.08, 42, 10);
      drawBough(W * 0.72, H * 0.24, W * 0.44, H * 0.16, W * 0.58, H * 0.12, 20, 6);
      drawBough(W * 0.56, H * 0.34, W * 0.34, H * 0.72, W * 0.42, H * 0.56, 16, 5);

      const drawNeedleFan = (cx, cy, rad, count, tint) => {
        ctx.save();
        ctx.translate(cx, cy);
        for (let i = 0; i < count; i++) {
          const ang = -Math.PI * 0.92 + (i / (count - 1)) * Math.PI * 0.84;
          const len = rad * (0.72 + ((i * 7) % 5) * 0.07);
          ctx.strokeStyle = tint;
          ctx.lineWidth = 2.0;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang) * len, Math.sin(ang) * len);
          ctx.stroke();
        }
        ctx.restore();
      };
      const fans = [
        [W * 0.23, H * 0.54, 72], [W * 0.33, H * 0.43, 86], [W * 0.45, H * 0.18, 76],
        [W * 0.58, H * 0.22, 92], [W * 0.74, H * 0.19, 88], [W * 0.36, H * 0.69, 68],
        [W * 0.49, H * 0.47, 78], [W * 0.86, H * 0.28, 84]
      ];
      fans.forEach(([fx, fy, fr], idx) => {
        drawNeedleFan(fx, fy, fr, 22, idx % 2 === 0 ? 'rgba(20, 26, 22, 0.94)' : 'rgba(30, 38, 32, 0.86)');
        drawNeedleFan(fx + 6, fy + 8, fr * 0.68, 14, 'rgba(18, 22, 18, 0.92)');
      });
    } else if (kind === 'mapleLeaf') {
      ctx.save();
      ctx.translate(64, 68);
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
      grad.addColorStop(0, '#f0713c');
      grad.addColorStop(0.55, '#c83b24');
      grad.addColorStop(1, '#7a190e');
      ctx.fillStyle = grad;
      ctx.beginPath();
      const lobes = [
        [0, -52], [11, -22], [38, -32], [20, -6], [48, 8],
        [16, 18], [26, 36], [4, 24], [0, 50], [-4, 24],
        [-26, 36], [-16, 18], [-48, 8], [-20, -6], [-38, -32], [-11, -22]
      ];
      ctx.moveTo(0, -52);
      lobes.forEach(([lx, ly]) => ctx.lineTo(lx, ly));
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(72, 14, 8, 0.58)';
      ctx.lineWidth = 1.6;
      [[0, -44], [30, -24], [38, 6], [-30, -24], [-38, 6]].forEach(([vx, vy]) => {
        ctx.beginPath();
        ctx.moveTo(0, 12);
        ctx.lineTo(vx, vy);
        ctx.stroke();
      });
      ctx.restore();
    } else if (kind === 'blossomBranchLeft' || kind === 'blossomBranchRight') {
      const isRight = kind === 'blossomBranchRight';
      ctx.save();
      if (isRight) {
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
      }
      ctx.lineCap = 'round';
      const drawTwig = (x0, y0, x1, y1, cx1, cy1, w0, w1) => {
        const steps = 26;
        for (let i = 0; i < steps; i++) {
          const t0 = i / steps, t1 = (i + 1) / steps;
          const px0 = (1 - t0) * (1 - t0) * x0 + 2 * (1 - t0) * t0 * cx1 + t0 * t0 * x1;
          const py0 = (1 - t0) * (1 - t0) * y0 + 2 * (1 - t0) * t0 * cy1 + t0 * t0 * y1;
          const px1 = (1 - t1) * (1 - t1) * x0 + 2 * (1 - t1) * t1 * cx1 + t1 * t1 * x1;
          const py1 = (1 - t1) * (1 - t1) * y0 + 2 * (1 - t1) * t1 * cy1 + t1 * t1 * y1;
          ctx.strokeStyle = i % 3 === 0 ? '#231d19' : '#352b24';
          ctx.lineWidth = w0 + (w1 - w0) * t0;
          ctx.beginPath();
          ctx.moveTo(px0, py0);
          ctx.lineTo(px1, py1);
          ctx.stroke();
        }
      };
      // Graceful asymmetrical branch sweeping from x = 0 -> 0.78
      drawTwig(-16, H * 0.34, W * 0.78, H * 0.44, W * 0.36, H * 0.14, 34, 6);
      drawTwig(W * 0.24, H * 0.24, W * 0.56, H * 0.12, W * 0.42, H * 0.15, 16, 4);
      drawTwig(W * 0.38, H * 0.25, W * 0.68, H * 0.70, W * 0.52, H * 0.48, 15, 4);
      drawTwig(W * 0.16, H * 0.28, W * 0.34, H * 0.66, W * 0.24, H * 0.52, 13, 3.5);

      const drawLeaf = (lx, ly, ang, len) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(ang);
        const lg = ctx.createLinearGradient(0, 0, len, 0);
        lg.addColorStop(0, '#2a4a3a');
        lg.addColorStop(1, '#587d5f');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(len * 0.45, -len * 0.24, len, 0);
        ctx.quadraticCurveTo(len * 0.45, len * 0.24, 0, 0);
        ctx.fill();
        ctx.restore();
      };
      [
        [W * 0.22, H * 0.22, -0.6, 52], [W * 0.34, H * 0.20, 0.3, 46],
        [W * 0.48, H * 0.15, -0.4, 48], [W * 0.56, H * 0.35, 0.7, 54],
        [W * 0.64, H * 0.46, -0.3, 44], [W * 0.28, H * 0.54, 0.8, 50],
        [W * 0.60, H * 0.64, 0.4, 42]
      ].forEach(([lx, ly, ang, len]) => drawLeaf(lx, ly, ang, len));

      const drawBlossom = (bx, by, rad, petals, ivoryTone) => {
        ctx.save();
        ctx.translate(bx, by);
        for (let p = 0; p < petals; p++) {
          const a = (p / petals) * Math.PI * 2 + (bx * 0.03);
          ctx.save();
          ctx.rotate(a);
          const pg = ctx.createRadialGradient(0, rad * 0.32, rad * 0.08, 0, rad * 0.52, rad * 0.78);
          if (ivoryTone) {
            pg.addColorStop(0, '#f29aa8');
            pg.addColorStop(0.45, '#ffe5e9');
            pg.addColorStop(1, '#fff9f2');
          } else {
            pg.addColorStop(0, '#cc3d57');
            pg.addColorStop(0.55, '#f27d8e');
            pg.addColorStop(1, '#ffd9df');
          }
          ctx.fillStyle = pg;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(-rad * 0.48, rad * 0.36, -rad * 0.44, rad * 0.96, 0, rad);
          ctx.bezierCurveTo(rad * 0.44, rad * 0.96, rad * 0.48, rad * 0.36, 0, 0);
          ctx.fill();
          ctx.restore();
        }
        // Golden stamens
        for (let s = 0; s < 9; s++) {
          const sa = (s / 9) * Math.PI * 2;
          const sr = rad * (0.18 + (s % 2) * 0.08);
          ctx.strokeStyle = 'rgba(243, 196, 116, 0.9)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(sa) * sr, Math.sin(sa) * sr);
          ctx.stroke();
          ctx.fillStyle = '#f3c474';
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * sr, Math.sin(sa) * sr, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      };

      const flowers = isRight ? [
        [W * 0.24, H * 0.25, 34, 6, true], [W * 0.37, H * 0.19, 30, 5, false],
        [W * 0.50, H * 0.14, 28, 6, true], [W * 0.46, H * 0.30, 38, 6, false],
        [W * 0.60, H * 0.38, 32, 5, true], [W * 0.72, H * 0.43, 27, 5, false],
        [W * 0.32, H * 0.56, 29, 5, false], [W * 0.55, H * 0.54, 33, 6, true],
        [W * 0.65, H * 0.66, 26, 5, false], [W * 0.18, H * 0.38, 31, 5, true],
        [W * 0.42, H * 0.44, 24, 5, true], [W * 0.76, H * 0.49, 21, 5, true]
      ] : [
        [W * 0.22, H * 0.24, 34, 5, false], [W * 0.34, H * 0.20, 30, 5, true],
        [W * 0.46, H * 0.16, 28, 5, false], [W * 0.55, H * 0.13, 24, 5, true],
        [W * 0.42, H * 0.32, 36, 6, true], [W * 0.58, H * 0.36, 31, 5, false],
        [W * 0.71, H * 0.41, 27, 5, true], [W * 0.77, H * 0.46, 21, 5, false],
        [W * 0.30, H * 0.58, 28, 5, true], [W * 0.52, H * 0.53, 30, 5, false],
        [W * 0.66, H * 0.67, 25, 5, true], [W * 0.15, H * 0.39, 31, 5, true]
      ];
      flowers.forEach(([fx, fy, fr, fp, iv]) => drawBlossom(fx, fy, fr, fp, iv));
      ctx.restore();
    } else if (kind === 'blossomPetal') {
      ctx.save();
      ctx.translate(64, 64);
      const grad = ctx.createRadialGradient(0, 18, 4, 0, -4, 48);
      grad.addColorStop(0, '#e86f88');
      grad.addColorStop(0.55, '#f7b2bf');
      grad.addColorStop(1, '#fff3f5');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 44);
      ctx.bezierCurveTo(-36, 20, -42, -28, -12, -44);
      ctx.quadraticCurveTo(0, -34, 12, -44);
      ctx.bezierCurveTo(42, -28, 36, 20, 0, 44);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(205, 86, 112, 0.28)';
      ctx.lineWidth = 1.2;
      [[0, -28], [-16, -22], [16, -22]].forEach(([vx, vy]) => {
        ctx.beginPath();
        ctx.moveTo(0, 32);
        ctx.quadraticCurveTo(vx * 0.4, 4, vx, vy);
        ctx.stroke();
      });
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    _texCache[key] = tex;
    return tex;
  }

  function createWetStoneFloorTexture() {
    if (_texCache._wetStoneFloor) return _texCache._wetStoneFloor;
    const S = 512;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');

    const bc = document.createElement('canvas');
    bc.width = S; bc.height = S;
    const bctx = bc.getContext('2d');

    ctx.fillStyle = '#0d1016';
    ctx.fillRect(0, 0, S, S);
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, 0, S, S);

    const cols = 4, rows = 4;
    const cw = S / cols, ch = S / rows;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (cw * 0.5);
      for (let col = -1; col <= cols; col++) {
        const x = col * cw + offset;
        const y = r * ch;
        const tone = 24 + ((r * 7 + col * 13) % 16);
        const blueTint = ((r + col) % 3) * 3;
        ctx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 11 + blueTint})`;
        ctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);

        const bVal = 175 + ((r * 11 + col * 19) % 45);
        bctx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
        bctx.fillRect(x + 3, y + 3, cw - 6, ch - 6);

        // Subtle moisture & grain streaks
        for (let s = 0; s < 5; s++) {
          const sx = x + 10 + ((s * 29 + r * 17) % Math.max(10, cw - 20));
          const sy = y + 10 + ((s * 23 + col * 13) % Math.max(10, ch - 20));
          ctx.fillStyle = 'rgba(130, 155, 190, 0.045)';
          ctx.fillRect(sx, sy, 26, 8);
        }
      }
    }

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = THREE.RepeatWrapping;
    map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(4, 6);

    const bumpMap = new THREE.CanvasTexture(bc);
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(4, 6);

    const res = { map, bumpMap };
    _texCache._wetStoneFloor = res;
    return res;
  }

  function createCarvedSteleTexture() {
    if (_texCache._carvedStele) return _texCache._carvedStele;
    const S = 1024;
    const c = document.createElement('canvas');
    c.width = S; c.height = S;
    const ctx = c.getContext('2d');

    const bc = document.createElement('canvas');
    bc.width = S; bc.height = S;
    const bctx = bc.getContext('2d');

    // Deep dark ink-jade stone slab (no brick grid)
    const sg = ctx.createLinearGradient(0, 0, 0, S);
    sg.addColorStop(0, '#171a21');
    sg.addColorStop(0.5, '#13161c');
    sg.addColorStop(1, '#101217');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, S, S);

    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, S, S);

    // Subtle organic slate grain & mineral flecks
    for (let i = 0; i < 420; i++) {
      const gx = (i * 173) % S;
      const gy = (i * 293) % S;
      const gw = 18 + (i % 5) * 14;
      const gh = 3 + (i % 3) * 2;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 48, 58, 0.16)' : 'rgba(8, 10, 14, 0.22)';
      ctx.fillRect(gx, gy, gw, gh);
      bctx.fillStyle = i % 2 === 0 ? 'rgba(155,155,155,0.22)' : 'rgba(95,95,95,0.22)';
      bctx.fillRect(gx, gy, gw, gh);
    }

    // Ornate double-lined classical Chinese fretwork border (回纹/云雷纹边框)
    const pad1 = 44, pad2 = 66;
    ctx.strokeStyle = 'rgba(218, 174, 102, 0.42)';
    ctx.lineWidth = 4;
    ctx.strokeRect(pad1, pad1, S - pad1 * 2, S - pad1 * 2);
    ctx.lineWidth = 2;
    ctx.strokeRect(pad2, pad2, S - pad2 * 2, S - pad2 * 2);

    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 6;
    bctx.strokeRect(pad1, pad1, S - pad1 * 2, S - pad1 * 2);
    bctx.lineWidth = 3;
    bctx.strokeRect(pad2, pad2, S - pad2 * 2, S - pad2 * 2);

    // Classical corner cloud-fret spirals
    const corners = [
      [pad1, pad1, 1, 1], [S - pad1, pad1, -1, 1],
      [pad1, S - pad1, 1, -1], [S - pad1, S - pad1, -1, -1]
    ];
    corners.forEach(([cx, cy, sx, sy]) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.strokeStyle = 'rgba(218, 174, 102, 0.48)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, 48); ctx.lineTo(48, 48); ctx.lineTo(48, 0);
      ctx.moveTo(14, 34); ctx.lineTo(34, 34); ctx.lineTo(34, 14);
      ctx.stroke();
      ctx.restore();
    });

    // Faint carved classical seal-script watermarks along upper/lower margins
    ctx.fillStyle = 'rgba(218, 174, 102, 0.14)';
    ctx.font = '32px "STLiti", "华文隶书", "KaiTi", serif';
    ctx.textAlign = 'center';
    ctx.fillText('君 子 慎 其 独 也', S * 0.5, 114);
    ctx.fillText('心 有 所 畏 · 行 有 所 止', S * 0.5, S - 92);

    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(bc);
    const res = { map, bumpMap };
    _texCache._carvedStele = res;
    return res;
  }

  /**
   * Gargantua-Grade High-Res 3D Sculpted Artwork Relief:
   * - 200x112 real 3D height displacement
   * - Steep Parallax Occlusion Mapping (POM) in fragment shader
   * - Sobel normal estimation for physical 3D specular / lantern / spotlight shading
   * - Linear HDR radiance conversion (pow(rgb, 2.2) * uHdrGain)
   * - Localized optical shader animation modes (0=relief, 1=inkWaterfall, 2=gongbiSilk,
   *   3=fireHeat, 4=stormOceanDawn, 5=audioWaveCalm, 6=cloudPortal)
   */
  function createGargantuaRelief(tex, width, height, opts) {
    const o = Object.assign({
      segX: 200,
      segY: 112,
      depth: 7.5,
      pomScale: 0.036,
      invertDepth: false,
      curveZ: 2.8,
      hdrGain: 1.0,
      opacity: 1.0,
      animMode: 0,
      tint: new THREE.Color(0xffffff),
      fogColor: new THREE.Color(0xf4efe4),
      fogStrength: 0.0,
      edgeFade: 0.0,
      portalMask: 0.0,
      overlayTex: null
    }, opts || {});

    const geo = new THREE.PlaneGeometry(width, height, o.segX, o.segY);
    const mat = new THREE.ShaderMaterial({
      transparent: o.opacity < 0.999 || o.edgeFade > 0.001 || o.portalMask > 0.001,
      depthWrite: !(o.opacity < 0.999 || o.portalMask > 0.001),
      side: THREE.DoubleSide,
      uniforms: {
        uTex: { value: tex },
        uOverlayTex: { value: o.overlayTex },
        uHasOverlay: { value: o.overlayTex ? 1.0 : 0.0 },
        uDepth: { value: o.depth },
        uPom: { value: o.pomScale },
        uInvert: { value: o.invertDepth ? 1.0 : 0.0 },
        uCurve: { value: o.curveZ },
        uHdrGain: { value: o.hdrGain },
        uTime: { value: 0 },
        uState: { value: 0 },
        uFlash: { value: 0 },
        uOpacity: { value: o.opacity },
        uAnimMode: { value: o.animMode },
        uTint: { value: o.tint },
        uFogColor: { value: o.fogColor },
        uFogStrength: { value: o.fogStrength },
        uEdgeFade: { value: o.edgeFade },
        uPortalMask: { value: o.portalMask },
        uSpotUv: { value: new THREE.Vector2(0.5, 0.5) },
        uSpotStrength: { value: 0.0 },
        uMouse: { value: new THREE.Vector2(0.0, 0.0) }
      },
      vertexShader: `
        uniform sampler2D uTex;
        uniform float uDepth;
        uniform float uInvert;
        uniform float uCurve;
        uniform float uTime;
        uniform float uState;
        uniform float uAnimMode;
        varying vec2 vUv;
        varying float vDisp;
        varying vec3 vWorldPos;
        varying vec3 vViewVec;

        float sampleSmoothLum(vec2 uv) {
          vec2 offX = vec2(0.012, 0.0);
          vec2 offY = vec2(0.0, 0.012);
          vec3 w = vec3(0.299, 0.587, 0.114);
          float l0 = dot(texture2D(uTex, uv).rgb, w);
          float l1 = dot(texture2D(uTex, clamp(uv - offX, 0.002, 0.998)).rgb, w);
          float l2 = dot(texture2D(uTex, clamp(uv + offX, 0.002, 0.998)).rgb, w);
          float l3 = dot(texture2D(uTex, clamp(uv - offY, 0.002, 0.998)).rgb, w);
          float l4 = dot(texture2D(uTex, clamp(uv + offY, 0.002, 0.998)).rgb, w);
          return l0 * 0.36 + (l1 + l2 + l3 + l4) * 0.16;
        }

        void main() {
          vUv = uv;
          float lum = sampleSmoothLum(uv);
          float d = mix(lum, 1.0 - lum, uInvert);
          float xN = (uv.x - 0.5) * 2.0;
          vec3 pos = position;

          pos.z += d * uDepth + (xN * xN) * uCurve;

          // Localized physical 3D vertex motion by scene mode
          if (uAnimMode > 0.5 && uAnimMode < 1.5) {
            // Mode 1: Ink mountain breath + river wave near bottom (vUv.y < 0.42)
            float river = smoothstep(0.45, 0.12, uv.y);
            pos.z += sin(uv.x * 16.0 + uTime * 1.6) * 0.35 * river;
            pos.z += sin(uv.x * 5.0 + uTime * 0.45) * 0.14 * d;
          } else if (uAnimMode > 1.5 && uAnimMode < 2.5) {
            // Mode 2: Whole-painting unified gentle silk scroll breeze
            pos.z += sin(uv.x * 4.5 + uTime * 1.15) * 0.42 + cos(uv.y * 3.2 - uTime * 0.85) * 0.24;
            pos.y += sin(uv.x * 3.0 + uTime * 0.9) * 0.12;
          } else if (uAnimMode > 3.5 && uAnimMode < 4.5) {
            // Mode 4: Storm ocean Gerstner heave (vUv.y < 0.48), damped as uState -> 1
            float sea = smoothstep(0.50, 0.18, uv.y);
            float amp = 1.0 - uState * 0.68;
            float w = sin(uv.x * 12.0 + uTime * 2.8) * 0.65
                    + cos(uv.y * 18.0 - uTime * 2.3) * 0.45
                    + sin((uv.x + uv.y) * 22.0 + uTime * 3.6) * 0.25;
            pos.z += w * sea * amp;
            pos.y += w * 0.18 * sea * amp;
          } else if (uAnimMode > 4.5 && uAnimMode < 5.5) {
            // Mode 5: Audio wave oscillation damped to calm water mirror (uState -> 1)
            float chaos = 1.0 - uState;
            float wave = sin(uv.x * 24.0 + uTime * 7.5) * 1.15 * chaos
                       + cos(uv.x * 11.0 - uTime * 4.2) * 0.65 * chaos;
            pos.z += wave * (0.25 + d * 0.95);
            pos.y += sin(uv.x * 18.0 + uTime * 6.0) * 0.38 * chaos * d;
          }

          vDisp = d;
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          vViewVec = normalize(cameraPosition - wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform sampler2D uOverlayTex;
        uniform float uHasOverlay;
        uniform float uPom;
        uniform float uInvert;
        uniform float uHdrGain;
        uniform float uTime;
        uniform float uState;
        uniform float uFlash;
        uniform float uOpacity;
        uniform float uAnimMode;
        uniform vec3 uTint;
        uniform vec3 uFogColor;
        uniform float uFogStrength;
        uniform float uEdgeFade;
        uniform float uPortalMask;
        uniform vec2 uSpotUv;
        uniform float uSpotStrength;
        uniform vec2 uMouse;

        varying vec2 vUv;
        varying float vDisp;
        varying vec3 vWorldPos;
        varying vec3 vViewVec;

        float sampleHeight(vec2 uv) {
          vec3 c = texture2D(uTex, clamp(uv, 0.002, 0.998)).rgb;
          float lum = dot(c, vec3(0.299, 0.587, 0.114));
          return mix(lum, 1.0 - lum, uInvert);
        }

        void main() {
          vec2 uv = vUv;

          // Steep Parallax Occlusion Mapping (POM) for true 3D micro-relief depth
          vec2 pDir = vViewVec.xy * uPom;
          const int STEPS = 10;
          float layerDepth = 1.0 / float(STEPS);
          float curLayer = 0.0;
          vec2 dUv = pDir * layerDepth;
          vec2 curUv = uv;
          float curH = 1.0 - sampleHeight(curUv);
          for (int i = 0; i < STEPS; i++) {
            if (curLayer >= curH) break;
            curUv -= dUv;
            curH = 1.0 - sampleHeight(curUv);
            curLayer += layerDepth;
          }
          vec2 prevUv = curUv + dUv;
          float afterD = curH - curLayer;
          float beforeD = (1.0 - sampleHeight(prevUv)) - (curLayer - layerDepth);
          float weight = afterD / max(0.0001, afterD - beforeD);
          uv = mix(curUv, prevUv, clamp(weight, 0.0, 1.0));

          // Localized UV distortion by scene mode
          if (uAnimMode > 0.5 && uAnimMode < 1.5) {
            // Water ripples at bottom & twin waterfall flow
            float riverMask = smoothstep(0.42, 0.12, uv.y);
            uv.x += sin(uv.y * 55.0 - uTime * 2.2) * 0.0028 * riverMask;
            uv.y += cos(uv.x * 38.0 + uTime * 1.6) * 0.0014 * riverMask;
          } else if (uAnimMode > 1.5 && uAnimMode < 2.5) {
            // Mode 2: Coherent whole-painting organic breeze (the entire image breathes & sways together)
            uv.x += sin(uv.y * 3.8 + uTime * 1.15) * 0.0028;
            uv.y += cos(uv.x * 3.2 - uTime * 0.95) * 0.0020;
          } else if (uAnimMode > 2.5 && uAnimMode < 3.5) {
            // Turbulent heat-haze around center flame
            float heat = exp(-length(uv - 0.5) * 3.6);
            uv.x += sin(uv.y * 32.0 - uTime * 6.5) * 0.011 * heat * (0.7 + uState * 0.8);
            uv.y += cos(uv.x * 26.0 - uTime * 5.2) * 0.007 * heat;
          } else if (uAnimMode > 3.5 && uAnimMode < 4.5) {
            // Storm sea ripple
            float seaMask = smoothstep(0.46, 0.22, uv.y);
            float stormAmp = mix(1.0, 0.30, uState);
            uv.x += sin(uv.y * 42.0 + uTime * 3.2) * 0.005 * seaMask * stormAmp;
            uv.y += cos(uv.x * 26.0 - uTime * 2.6) * 0.003 * seaMask * stormAmp;
          } else if (uAnimMode > 4.5 && uAnimMode < 5.5) {
            // Audio wave jitter vs calm water ripple
            float chaos = 1.0 - uState;
            uv.y = mix(uv.y, (uv.y - 0.5) * 2.0 + 0.5, uState * 0.52);
            uv.y += sin(uv.x * 34.0 + uTime * 9.0) * 0.014 * chaos;
            uv.y += sin(uv.x * 16.0 - uTime * 1.8) * 0.003 * uState;
          }

          vec2 cUv = clamp(uv, 0.002, 0.998);
          vec3 srgbTex;
          if (uAnimMode > 4.5 && uAnimMode < 5.5) {
            float split = 0.008 * (1.0 - uState) * (0.65 + 0.35 * sin(uTime * 11.0));
            srgbTex.r = texture2D(uTex, clamp(cUv + vec2(split, 0.0), 0.002, 0.998)).r;
            srgbTex.g = texture2D(uTex, cUv).g;
            srgbTex.b = texture2D(uTex, clamp(cUv - vec2(split, 0.0), 0.002, 0.998)).b;
          } else {
            srgbTex = texture2D(uTex, cUv).rgb;
          }

          // Convert sRGB painting into linear HDR physical radiance
          vec3 col = pow(max(srgbTex, 0.0), vec3(2.2)) * uHdrGain * uTint;

          // Sobel 3D surface normal estimation for dynamic relief lighting
          float eps = 0.0022;
          float hL = sampleHeight(cUv - vec2(eps, 0.0));
          float hR = sampleHeight(cUv + vec2(eps, 0.0));
          float hD = sampleHeight(cUv - vec2(0.0, eps));
          float hU = sampleHeight(cUv + vec2(0.0, eps));
          vec3 N = normalize(vec3((hL - hR) * 2.8, (hD - hU) * 2.8, 1.0));
          vec3 L = normalize(vec3(uMouse.x * 0.8 + 0.3, -uMouse.y * 0.6 + 0.5, 0.85));
          float diff = 0.82 + 0.34 * max(0.0, dot(N, L));
          col *= diff;

          // Scene-specific HDR optical enhancements
          if (uAnimMode > 1.5 && uAnimMode < 2.5 && uSpotStrength > 0.01) {
            // Gongbi silk gallery spotlight
            float sp = smoothstep(0.58, 0.10, length(cUv - uSpotUv));
            col *= mix(0.68, 1.28, sp * uSpotStrength);
          } else if (uAnimMode > 2.5 && uAnimMode < 3.5) {
            // Dark Fire + cursor lantern + carved calligraphy reveal
            col *= mix(0.95, 1.85, uState);
            vec2 mUv = vec2(uMouse.x * 0.5 + 0.5, -uMouse.y * 0.5 + 0.5);
            float lantern = exp(-length(cUv - mUv) * 3.8);
            col += vec3(0.42, 0.20, 0.06) * lantern;
            if (uHasOverlay > 0.5) {
              vec4 ov = texture2D(uOverlayTex, cUv);
              float rev = clamp(0.18 + uState * 0.35 + lantern * 0.85, 0.0, 1.0);
              col += pow(ov.rgb, vec3(2.2)) * ov.a * rev * 1.45;
            }
          } else if (uAnimMode > 3.5 && uAnimMode < 4.5) {
            // Storm lightning + Golden Dawn breakout
            col += vec3(0.65, 0.82, 1.25) * uFlash * smoothstep(0.35, 0.9, cUv.y);
            float dawnGlow = exp(-length(cUv - vec2(0.26, 0.56)) * 2.3) * uState;
            col = mix(col, col * vec3(1.32, 1.08, 0.78) + vec3(1.6, 0.88, 0.26) * dawnGlow, uState * 0.88);
          } else if (uAnimMode > 4.5 && uAnimMode < 5.5) {
            // Audio wave morphing to calm jade mirror water
            float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
            vec3 calmTint = vec3(lum * 0.32, lum * 1.15, lum * 1.02);
            col = mix(col, calmTint, uState * 0.82);
          } else if (uAnimMode > 5.5 && uAnimMode < 6.5) {
            // Cloud Doors golden sunbeam radiance
            float beam = exp(-length(cUv - vec2(0.55, 0.56)) * 2.2);
            col += vec3(1.5, 1.15, 0.65) * (0.12 + uFlash * 0.55) * beam;
          }

          // Fog & atmospheric depth
          float fog = smoothstep(0.0, 1.0, (1.0 - vDisp) * uFogStrength);
          col = mix(col, pow(uFogColor, vec3(2.2)), fog * 0.52);

          float alpha = uOpacity;
          if (uEdgeFade > 0.001) {
            float fx = smoothstep(0.0, uEdgeFade, vUv.x) * smoothstep(1.0, 1.0 - uEdgeFade, vUv.x);
            float fy = smoothstep(0.0, uEdgeFade, vUv.y) * smoothstep(1.0, 1.0 - uEdgeFade, vUv.y);
            alpha *= fx * fy;
          }
          if (uPortalMask > 0.001) {
            // Cut open central archway in foreground depth layers so camera flies cleanly through!
            float dx = (vUv.x - 0.5) * 1.85;
            float dy = (vUv.y - 0.44) * 1.35;
            float archHole = smoothstep(uPortalMask * 0.65, uPortalMask, length(vec2(dx, dy)));
            alpha *= archHole;
          }

          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    return new THREE.Mesh(geo, mat);
  }

  // =========================================================================
  // 3. GARGANTUA-STYLE HDR BLOOM + ANAMORPHIC STREAK + IMAX ACES COMPOSITE
  // =========================================================================
  let renderer = null;
  let canvasEl = null;
  let width = 1280, height = 720, dpr = 1;
  let rtScene = null, rtBloomA = null, rtBloomB = null, rtStreakA = null, rtStreakB = null;
  let postScene = null, postCam = null, postQuad = null;
  let brightMat = null, blurMat = null, streakMat = null, compMat = null;

  function makeRT(w, h, useHalf) {
    return new THREE.WebGLRenderTarget(Math.max(1, w), Math.max(1, h), {
      type: useHalf ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false
    });
  }

  function initPost(useHalf) {
    const quadGeo = new THREE.PlaneGeometry(2, 2);
    postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    postScene = new THREE.Scene();

    const fullVS = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `;

    brightMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        uThreshold: { value: 0.75 }
      },
      vertexShader: fullVS,
      fragmentShader: `
        uniform sampler2D tScene;
        uniform float uThreshold;
        varying vec2 vUv;
        void main() {
          vec3 c = texture2D(tScene, vUv).rgb;
          float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float w = smoothstep(uThreshold - 0.14, uThreshold + 0.34, lum);
          gl_FragColor = vec4(c * w, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false
    });

    blurMat = new THREE.ShaderMaterial({
      uniforms: {
        tSrc: { value: null },
        uDir: { value: new THREE.Vector2(1, 0) },
        uTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) }
      },
      vertexShader: fullVS,
      fragmentShader: `
        uniform sampler2D tSrc;
        uniform vec2 uDir;
        uniform vec2 uTexel;
        varying vec2 vUv;
        void main() {
          vec2 stepUv = uDir * uTexel * 1.45;
          vec3 sum = texture2D(tSrc, vUv).rgb * 0.227027;
          sum += texture2D(tSrc, vUv + stepUv * 1.3846).rgb * 0.1945946;
          sum += texture2D(tSrc, vUv - stepUv * 1.3846).rgb * 0.1945946;
          sum += texture2D(tSrc, vUv + stepUv * 3.2308).rgb * 0.1216216;
          sum += texture2D(tSrc, vUv - stepUv * 3.2308).rgb * 0.1216216;
          sum += texture2D(tSrc, vUv + stepUv * 5.0769).rgb * 0.0702703;
          sum += texture2D(tSrc, vUv - stepUv * 5.0769).rgb * 0.0702703;
          gl_FragColor = vec4(sum, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false
    });

    streakMat = new THREE.ShaderMaterial({
      uniforms: {
        tSrc: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 256, 1 / 256) },
        uStep: { value: 2.0 }
      },
      vertexShader: fullVS,
      fragmentShader: `
        uniform sampler2D tSrc;
        uniform vec2 uTexel;
        uniform float uStep;
        varying vec2 vUv;
        void main() {
          vec3 sum = vec3(0.0);
          float norm = 0.0;
          for (int i = -4; i <= 4; i++) {
            float fi = float(i);
            float w = exp(-abs(fi) * 0.34);
            sum += texture2D(tSrc, vUv + vec2(fi * uTexel.x * uStep, 0.0)).rgb * w;
            norm += w;
          }
          gl_FragColor = vec4(sum / norm, 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false
    });

    compMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        tStreak: { value: null },
        uBloomStrength: { value: 0.45 },
        uStreakStrength: { value: 0.22 },
        uStreakTint: { value: new THREE.Color(1.02, 0.88, 0.72) },
        uExposure: { value: 1.04 },
        uVignette: { value: 0.38 },
        uFlash: { value: 0.0 },
        uShock: { value: 0.0 },
        uCaAmt: { value: 0.0012 },
        uTime: { value: 0.0 },
        uLightMode: { value: 0.0 }
      },
      vertexShader: fullVS,
      fragmentShader: `
        uniform sampler2D tScene;
        uniform sampler2D tBloom;
        uniform sampler2D tStreak;
        uniform float uBloomStrength;
        uniform float uStreakStrength;
        uniform vec3 uStreakTint;
        uniform float uExposure;
        uniform float uVignette;
        uniform float uFlash;
        uniform float uShock;
        uniform float uCaAmt;
        uniform float uTime;
        uniform float uLightMode;
        varying vec2 vUv;

        vec3 aces(vec3 x) {
          const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        float grain(vec2 uv, float t) {
          vec3 p3 = fract(vec3(uv.xyx * 860.0) * 0.1031 + fract(t * 7.31));
          p3 += dot(p3, p3.yzx + 33.33);
          return fract((p3.x + p3.y) * p3.z) - 0.5;
        }

        void main() {
          vec2 p = vUv - 0.5;
          float r2 = dot(p, p);

          // Optical IMAX chromatic edge dispersion
          float ca = uCaAmt + uShock * 0.0085 + uFlash * 0.0022;
          vec2 caOff = p * ca;
          vec3 sceneCol;
          sceneCol.r = texture2D(tScene, vUv + caOff).r;
          sceneCol.g = texture2D(tScene, vUv).g;
          sceneCol.b = texture2D(tScene, vUv - caOff).b;

          vec3 bloomCol = texture2D(tBloom, vUv).rgb;
          vec3 streakCol = texture2D(tStreak, vUv).rgb;

          float bBoost = 1.0 + uFlash * 0.35;
          vec3 col = sceneCol
            + bloomCol * (0.44 * uBloomStrength * bBoost)
            + streakCol * uStreakTint * (0.22 * uStreakStrength * bBoost);

          col += vec3(1.0, 0.90, 0.72) * (uFlash * 0.40);
          col *= uExposure;

          // ACES Filmic tone mapping
          vec3 film = aces(col);
          // Preserve crisp luminous Xuan paper highlights in light worlds
          vec3 lightPaper = clamp(mix(film, pow(max(col * 0.98, 0.0), vec3(0.92)), 0.55) * 1.04, 0.0, 1.0);
          col = mix(film, lightPaper, uLightMode * 0.78);

          // Optical IMAX vignette (heavily attenuated in light mode since CSS already vignettes)
          float vigAmt = mix(uVignette, uVignette * 0.22, uLightMode);
          col *= clamp(1.0 - r2 * vigAmt, 0.58, 1.0);

          // Linear -> sRGB gamma + subtle film grain
          col = pow(max(col, 0.0), vec3(1.0 / 2.2)) + grain(vUv, uTime) * 0.0065;
          gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        }
      `,
      depthTest: false,
      depthWrite: false
    });

    postQuad = new THREE.Mesh(quadGeo, compMat);
    postScene.add(postQuad);
    allocRTs(useHalf);
  }

  let _useHalfFloat = true;
  function allocRTs(useHalf) {
    _useHalfFloat = useHalf;
    const pw = Math.max(2, Math.floor(width * dpr));
    const ph = Math.max(2, Math.floor(height * dpr));
    const bw = Math.max(2, Math.floor(pw * 0.5));
    const bh = Math.max(2, Math.floor(ph * 0.5));
    const sw = Math.max(2, Math.floor(pw * 0.25));
    const sh = Math.max(2, Math.floor(ph * 0.25));

    [rtScene, rtBloomA, rtBloomB, rtStreakA, rtStreakB].forEach(rt => {
      if (rt) rt.dispose();
    });

    rtScene = makeRT(pw, ph, useHalf);
    rtBloomA = makeRT(bw, bh, useHalf);
    rtBloomB = makeRT(bw, bh, useHalf);
    rtStreakA = makeRT(sw, sh, useHalf);
    rtStreakB = makeRT(sw, sh, useHalf);
  }

  // =========================================================================
  // 4. WORLD MANAGER, INTERACTIVE ORBIT RIG & RENDER LOOP
  // =========================================================================
  const worldInstances = {};
  let currentWorldIdx = 0;
  let lastState = {};
  const rig = {
    orbitYaw: 0,
    orbitPitch: 0,
    tOrbitYaw: 0,
    tOrbitPitch: 0,
    nx: 0,
    ny: 0,
    dragging: false,
    lastX: 0,
    lastY: 0,
    flash: 0,
    shock: 0,
    worldTime: 0
  };

  function getOrBuildWorld(idx) {
    if (idx < 1 || idx > 10) return null;
    if (worldInstances[idx]) return worldInstances[idx];
    const factory = global.SLIDE_WORLDS[idx];
    if (typeof factory !== 'function') return null;
    const inst = factory(THREE, helpers);
    worldInstances[idx] = inst;
    return inst;
  }

  function resize(w, h, ratio) {
    width = Math.max(1, w || window.innerWidth);
    height = Math.max(1, h || window.innerHeight);
    dpr = Math.min(ratio || window.devicePixelRatio || 1, 2);
    if (!renderer) return;
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    allocRTs(_useHalfFloat);
    Object.keys(worldInstances).forEach(k => {
      const wObj = worldInstances[k];
      if (wObj && wObj.camera) {
        wObj.camera.aspect = width / height;
        wObj.camera.updateProjectionMatrix();
      }
    });
  }

  function bindOrbitControls() {
    window.addEventListener('pointerdown', e => {
      if (currentWorldIdx === 0) return;
      if (e.target && e.target.closest('button, .w3-node, .scale-pill, .cadence-item, .w1-ch, .hud-tl, .edge-rail, #atlasModal')) return;
      rig.dragging = true;
      rig.lastX = e.clientX;
      rig.lastY = e.clientY;
    });

    window.addEventListener('pointermove', e => {
      rig.nx = (e.clientX / Math.max(1, width) - 0.5) * 2;
      rig.ny = (e.clientY / Math.max(1, height) - 0.5) * 2;
      if (rig.dragging) {
        const dx = e.clientX - rig.lastX;
        const dy = e.clientY - rig.lastY;
        rig.lastX = e.clientX;
        rig.lastY = e.clientY;
        rig.tOrbitYaw = Math.max(-0.52, Math.min(0.52, rig.tOrbitYaw - dx * 0.0045));
        rig.tOrbitPitch = Math.max(-0.34, Math.min(0.34, rig.tOrbitPitch - dy * 0.0035));
      }
    });

    window.addEventListener('pointerup', () => {
      rig.dragging = false;
    });

    window.addEventListener('dblclick', e => {
      if (e.target && e.target.closest('button, .w3-node, .scale-pill, .cadence-item, .w1-ch, .hud-tl, .edge-rail, #atlasModal')) return;
      rig.tOrbitYaw = 0;
      rig.tOrbitPitch = 0;
    });
  }

  function init(canvas) {
    canvasEl = canvas;
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    renderer = new THREE.WebGLRenderer({
      canvas: canvasEl,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.autoClear = true;

    const glCtx = renderer.getContext();
    const hasHalfFloat = renderer.capabilities.isWebGL2 &&
      !!(glCtx.getExtension('EXT_color_buffer_half_float') || glCtx.getExtension('EXT_color_buffer_float'));

    initPost(hasHalfFloat);
    bindOrbitControls();
    getOrBuildWorld(1);
  }

  function setWorld(idx, state) {
    const prev = currentWorldIdx;
    currentWorldIdx = idx;
    if (state) lastState = state;
    if (prev !== idx) {
      rig.tOrbitYaw = 0;
      rig.tOrbitPitch = 0;
      rig.shock = 0.35;
      rig.worldTime = 0;
    }
    const targetIdx = Math.max(1, idx);
    const wObj = getOrBuildWorld(targetIdx);
    if (wObj) {
      wObj.camera.aspect = width / height;
      wObj.camera.updateProjectionMatrix();
      if (wObj.onEnter) wObj.onEnter(lastState, rig);
    }
    if (targetIdx < 10) {
      setTimeout(() => getOrBuildWorld(targetIdx + 1), 120);
    }
  }

  function updateState(state) {
    lastState = state || lastState;
    if (state && state.flash) {
      rig.flash = Math.max(rig.flash, state.flash);
      rig.shock = Math.max(rig.shock, state.flash * 0.8);
    } else {
      rig.shock = Math.max(rig.shock, 0.25);
    }
  }

  function render(dt, t) {
    if (!renderer || !rtScene) return;

    rig.orbitYaw += (rig.tOrbitYaw - rig.orbitYaw) * 0.08;
    rig.orbitPitch += (rig.tOrbitPitch - rig.orbitPitch) * 0.08;
    rig.flash *= 0.91;
    rig.shock *= 0.89;
    rig.worldTime += dt;

    const activeIdx = Math.max(1, currentWorldIdx);
    const wObj = getOrBuildWorld(activeIdx);
    if (!wObj) return;

    if (wObj.update) {
      wObj.update(dt, t, lastState, rig);
    }

    const post = wObj.post || {};

    // Pass 1: Render 3D scene into rtScene
    renderer.setRenderTarget(rtScene);
    renderer.clear();
    renderer.render(wObj.scene, wObj.camera);

    // Pass 2: Bright extract -> rtBloomA
    brightMat.uniforms.tScene.value = rtScene.texture;
    brightMat.uniforms.uThreshold.value = post.threshold !== undefined ? post.threshold : 0.72;
    postQuad.material = brightMat;
    renderer.setRenderTarget(rtBloomA);
    renderer.render(postScene, postCam);

    // Pass 3: 2-iteration separable Gaussian bloom
    const bloomTexel = new THREE.Vector2(1 / rtBloomA.width, 1 / rtBloomA.height);
    blurMat.uniforms.uTexel.value.copy(bloomTexel);
    for (let i = 0; i < 2; i++) {
      blurMat.uniforms.tSrc.value = rtBloomA.texture;
      blurMat.uniforms.uDir.value.set(1, 0);
      postQuad.material = blurMat;
      renderer.setRenderTarget(rtBloomB);
      renderer.render(postScene, postCam);

      blurMat.uniforms.tSrc.value = rtBloomB.texture;
      blurMat.uniforms.uDir.value.set(0, 1);
      renderer.setRenderTarget(rtBloomA);
      renderer.render(postScene, postCam);
    }

    // Pass 4: Horizontal anamorphic light streak
    const streakTexel = new THREE.Vector2(1 / rtStreakA.width, 1 / rtStreakA.height);
    streakMat.uniforms.uTexel.value.copy(streakTexel);

    streakMat.uniforms.tSrc.value = rtBloomA.texture;
    streakMat.uniforms.uStep.value = 2.0;
    postQuad.material = streakMat;
    renderer.setRenderTarget(rtStreakA);
    renderer.render(postScene, postCam);

    streakMat.uniforms.tSrc.value = rtStreakA.texture;
    streakMat.uniforms.uStep.value = 5.5;
    renderer.setRenderTarget(rtStreakB);
    renderer.render(postScene, postCam);

    streakMat.uniforms.tSrc.value = rtStreakB.texture;
    streakMat.uniforms.uStep.value = 11.0;
    renderer.setRenderTarget(rtStreakA);
    renderer.render(postScene, postCam);

    // Pass 5: Gargantua IMAX Composite to screen
    compMat.uniforms.tScene.value = rtScene.texture;
    compMat.uniforms.tBloom.value = rtBloomA.texture;
    compMat.uniforms.tStreak.value = rtStreakA.texture;
    compMat.uniforms.uBloomStrength.value = post.bloom !== undefined ? post.bloom : 0.45;
    compMat.uniforms.uStreakStrength.value = post.streak !== undefined ? post.streak : 0.20;
    if (post.streakTint) compMat.uniforms.uStreakTint.value.copy(post.streakTint);
    else compMat.uniforms.uStreakTint.value.set(1.02, 0.88, 0.72);
    compMat.uniforms.uExposure.value = post.exposure !== undefined ? post.exposure : 1.04;
    compMat.uniforms.uVignette.value = post.vignette !== undefined ? post.vignette : 0.36;
    compMat.uniforms.uCaAmt.value = post.caAmt !== undefined ? post.caAmt : 0.0012;
    compMat.uniforms.uFlash.value = rig.flash;
    compMat.uniforms.uShock.value = rig.shock;
    compMat.uniforms.uTime.value = t;
    compMat.uniforms.uLightMode.value = post.lightMode ? 1.0 : 0.0;

    postQuad.material = compMat;
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }

  const helpers = {
    NOISE_GLSL,
    loadSlideTexture,
    createGlowTexture,
    createTaijiTexture,
    createTextTexture,
    createCalligraphyReliefTexture,
    createPlanetTexture,
    createHighResShipTexture,
    createCloudTexture,
    createDetailedWoodTexture,
    createDetailedSailTexture,
    createDoorPanelTexture,
    createCarvedStoneTexture,
    createCarvedSteleTexture,
    createInkCutoutTexture,
    createWetStoneFloorTexture,
    createStarField,
    createGargantuaRelief,
    createImageRelief: createGargantuaRelief
  };

  global.SlideEngine3D = {
    init,
    resize,
    setWorld,
    updateState,
    render,
    helpers
  };
})(window);
