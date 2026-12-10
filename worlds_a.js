(function (global) {
  'use strict';

  const W = global.SLIDE_WORLDS = global.SLIDE_WORLDS || {};

  // =========================================================================
  // WORLD 1: 山水水墨风 — 真·五层水墨山水立体剧场（多层遮挡 + 3D 水面倒影 + 乌篷孤舟 + 3D 翻飞红枫）
  // =========================================================================
  W[1] = function (THREE, H) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1eadb);
    scene.fog = new THREE.FogExp2(0xf1eadb, 0.0065);

    const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.3, 240);
    const entryStart = new THREE.Vector3(9.5, -2.4, 32.5);
    camera.position.copy(entryStart);

    // Warm sunlit lighting for 3D boat & sculptural depth
    scene.add(new THREE.HemisphereLight(0xfff7ea, 0x4b4338, 1.35));
    const keyLight = new THREE.DirectionalLight(0xfff0d6, 1.45);
    keyLight.position.set(14, 18, 16);
    scene.add(keyLight);

    // Layer 1 (Z = -13.5): Grand Distant Waterfall & Mountain Relief
    const inkTex = H.loadSlideTexture('inkMountain');
    const relief = H.createGargantuaRelief(inkTex, 70, 39.5, {
      segX: 200,
      segY: 112,
      depth: 7.5,
      pomScale: 0.038,
      invertDepth: true,
      curveZ: 4.8,
      hdrGain: 1.06,
      animMode: 1,
      fogColor: new THREE.Color(0xf4efe4),
      fogStrength: 0.20
    });
    relief.position.set(0, 1.6, -13.5);
    relief.renderOrder = 0;
    scene.add(relief);

    // Layer 2 (Z = -6.2 & -2.2): Separated Mid-Distant Curved 3D Mountain Cutouts
    const peakTex = H.createInkCutoutTexture('mountainPeak');
    function makeCurvedPeak(w, h, bend) {
      const geo = new THREE.PlaneGeometry(w, h, 32, 16);
      const pos = geo.attributes.position;
      const uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) {
        pos.setZ(i, pos.getZ(i) + Math.sin(uv.getX(i) * Math.PI) * bend);
      }
      geo.computeVertexNormals();
      return geo;
    }
    const midPeakL = new THREE.Mesh(
      makeCurvedPeak(28, 15, 1.8),
      new THREE.MeshBasicMaterial({ map: peakTex, transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide })
    );
    midPeakL.position.set(-14.5, -2.2, -6.2);
    midPeakL.renderOrder = 1;
    scene.add(midPeakL);

    const midPeakR = new THREE.Mesh(
      makeCurvedPeak(28, 15, 2.0),
      new THREE.MeshBasicMaterial({ map: peakTex, transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide })
    );
    midPeakR.scale.x = -1;
    midPeakR.position.set(15.2, -3.0, -2.2);
    midPeakR.renderOrder = 2;
    scene.add(midPeakR);

    // Layer 3 (Y = -6.6, Z = -15..+22): True 3D Receding Reflective Ink-River Surface
    function evalRiverH(x, z, t) {
      return Math.sin(x * 0.55 + t * 1.5) * 0.12 + Math.cos(z * 0.70 - t * 1.2) * 0.09;
    }
    const riverGeo = new THREE.PlaneGeometry(88, 40, 96, 64);
    riverGeo.rotateX(-Math.PI * 0.5);
    const riverMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTex: { value: inkTex },
        uTime: { value: 0 }
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec3 p = position;
          float h = sin(p.x * 0.55 + uTime * 1.5) * 0.12 + cos(p.z * 0.70 - uTime * 1.2) * 0.09;
          p.y += h;
          float dhdx = cos(p.x * 0.55 + uTime * 1.5) * 0.55 * 0.12;
          float dhdz = -sin(p.z * 0.70 - uTime * 1.2) * 0.70 * 0.09;
          vNormalW = normalize(vec3(-dhdx, 1.0, -dhdz));
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec3 vNormalW;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fres = pow(1.0 - max(0.0, dot(N, V)), 2.6);

          vec2 reflUv = vec2(
            clamp(vWorldPos.x / 68.0 + 0.5 + N.x * 0.22, 0.02, 0.98),
            clamp(0.45 - (vWorldPos.z + 13.5) / 42.0 + N.z * 0.16, 0.05, 0.75)
          );
          vec3 refl = pow(max(texture2D(uTex, reflUv).rgb, 0.0), vec3(2.2)) * 0.95;
          vec3 baseWater = vec3(0.76, 0.80, 0.77);
          vec3 col = mix(baseWater, refl, 0.42 + fres * 0.50);

          float ripple = smoothstep(0.62, 0.98, sin(vWorldPos.z * 2.5 - uTime * 1.6 + vWorldPos.x * 0.35) * 0.5 + 0.5);
          col += vec3(0.14, 0.13, 0.11) * ripple * 0.32;

          float alpha = smoothstep(-14.5, -7.5, vWorldPos.z) * smoothstep(22.0, 11.0, vWorldPos.z) * 0.88;
          gl_FragColor = vec4(col, alpha);
        }
      `
    });
    const riverPlane = new THREE.Mesh(riverGeo, riverMat);
    riverPlane.position.set(0, -6.6, 3.5);
    riverPlane.renderOrder = 3;
    scene.add(riverPlane);

    // Layer 4 (Z = +3.2): True 3D Solitary Chinese Wooden Skiff ("乌篷孤舟")
    const skiff = new THREE.Group();
    const hullMat = new THREE.MeshStandardMaterial({ color: 0x241f1a, roughness: 0.72, metalness: 0.06 });
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x3b3127, roughness: 0.82 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x5c4a38, roughness: 0.88, side: THREE.DoubleSide });
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0x1a1714, roughness: 0.65 });

    const skiffHullGeo = new THREE.CylinderGeometry(0.46, 0.32, 4.0, 20, 12);
    skiffHullGeo.rotateZ(Math.PI * 0.5);
    const shPos = skiffHullGeo.attributes.position;
    for (let i = 0; i < shPos.count; i++) {
      const x = shPos.getX(i);
      let y = shPos.getY(i);
      let z = shPos.getZ(i);
      const taper = Math.sqrt(Math.max(0.025, 1 - Math.pow(x / 2.08, 2)));
      z *= 0.88 * taper;
      y = y > 0 ? y * 0.24 : y * 0.86;
      y += Math.pow(x / 1.98, 2) * 0.44;
      shPos.setXYZ(i, x, y, z);
    }
    skiffHullGeo.computeVertexNormals();
    const skiffHull = new THREE.Mesh(skiffHullGeo, hullMat);
    skiffHull.position.y = 0.08;
    skiffHull.renderOrder = 4;

    const skiffDeck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.06, 0.56), deckMat);
    skiffDeck.position.set(0, 0.16, 0);
    skiffDeck.renderOrder = 4;

    const canopyGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.42, 18, 1, true, 0, Math.PI);
    canopyGeo.rotateZ(Math.PI * 0.5);
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.position.set(-0.12, 0.16, 0);
    canopy.renderOrder = 4;

    for (let r = -1; r <= 1; r++) {
      const rib = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.022, 8, 18, Math.PI), bambooMat);
      rib.rotation.y = Math.PI * 0.5;
      rib.position.set(-0.12 + r * 0.64, 0.16, 0);
      rib.renderOrder = 4;
      skiff.add(rib);
    }

    const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 3.1, 8), bambooMat);
    oar.rotation.z = Math.PI * 0.34;
    oar.rotation.x = 0.24;
    oar.position.set(-1.65, 0.02, 0.34);
    oar.renderOrder = 4;

    const bowLantern = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 10),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.45, 0.65) })
    );
    bowLantern.position.set(1.42, 0.48, 0);
    bowLantern.renderOrder = 4;

    const boatShadow = new THREE.Mesh(
      new THREE.CircleGeometry(1.75, 24),
      new THREE.MeshBasicMaterial({ color: 0x161412, transparent: true, opacity: 0.28, depthWrite: false })
    );
    boatShadow.rotation.x = -Math.PI * 0.5;
    boatShadow.scale.set(1.25, 0.42, 1);
    boatShadow.position.set(0, -0.18, 0);
    boatShadow.renderOrder = 3;

    skiff.add(skiffHull, skiffDeck, canopy, oar, bowLantern, boatShadow);
    skiff.position.set(4.2, -6.35, 3.2);
    skiff.rotation.y = -0.34;
    scene.add(skiff);

    // Multi-Depth Volumetric FBM Mist Planes weaving behind & in front of peaks and boat
    const mistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float n = fbm3(vec3(vUv * vec2(3.6, 1.8) + vec2(uTime * 0.04, 0.0), uTime * 0.03));
          float mask = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x)
                     * smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
          float alpha = smoothstep(0.32, 0.78, n) * mask * 0.30;
          gl_FragColor = vec4(vec3(0.95, 0.92, 0.86), alpha);
        }
      `
    });
    [-8.5, -3.8, 1.2, 6.4].forEach((mz, i) => {
      const mPlane = new THREE.Mesh(new THREE.PlaneGeometry(48, 12), mistMat);
      mPlane.position.set((i % 2 === 0 ? -1 : 1) * 5.0, -3.6 + i * 0.8, mz);
      mPlane.renderOrder = 5;
      scene.add(mPlane);
    });

    // Layer 5 (Z = +10.5 .. +19.5): Near-Camera Framing Cliff, Pine Bough & 150 3D Tumbling Maple Leaves
    const fgCliff = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 21),
      new THREE.MeshBasicMaterial({ map: H.createInkCutoutTexture('fgCliffLeft'), transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    fgCliff.position.set(-15.5, -1.8, 10.5);
    fgCliff.rotation.y = 0.22;
    fgCliff.renderOrder = 8;
    scene.add(fgCliff);

    const fgPine = new THREE.Mesh(
      new THREE.PlaneGeometry(15, 8.5),
      new THREE.MeshBasicMaterial({ map: H.createInkCutoutTexture('fgPineRight'), transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    fgPine.position.set(13.8, 5.8, 11.8);
    fgPine.rotation.y = -0.24;
    fgPine.renderOrder = 9;
    scene.add(fgPine);

    // 150 Curved True 3D Tumbling Maple Leaves via InstancedMesh
    const leafCount = 150;
    const leafGeo = new THREE.PlaneGeometry(0.62, 0.62, 2, 2);
    const lPos = leafGeo.attributes.position;
    const lUv = leafGeo.attributes.uv;
    for (let i = 0; i < lPos.count; i++) {
      const lx = lUv.getX(i), ly = lUv.getY(i);
      lPos.setZ(i, Math.sin(lx * Math.PI) * 0.12 - Math.abs(ly - 0.5) * 0.14);
    }
    leafGeo.computeVertexNormals();
    const leafMat = new THREE.MeshBasicMaterial({
      map: H.createInkCutoutTexture('mapleLeaf'),
      alphaTest: 0.22,
      side: THREE.DoubleSide
    });
    const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafCount);
    leafMesh.renderOrder = 10;

    const leafData = [];
    const leafDummy = new THREE.Object3D();
    const leafPalette = [new THREE.Color(0xffffff), new THREE.Color(0xffc99e), new THREE.Color(0xe67a63)];
    for (let i = 0; i < leafCount; i++) {
      const nearCam = i < 38; // ~25% right near camera lens for dramatic foreground fly-bys
      const z = nearCam ? (14.0 + Math.random() * 5.5) : (-3.0 + Math.random() * 17.0);
      leafData.push({
        x: (Math.random() - 0.5) * 44,
        y: (Math.random() - 0.5) * 22 + 2,
        z,
        vx: -(0.75 + Math.random() * 1.15),
        vy: -(0.55 + Math.random() * 0.75),
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 2.4,
        vry: (Math.random() - 0.5) * 2.6,
        vrz: (Math.random() - 0.5) * 2.0,
        sc: 0.65 + Math.random() * 0.75
      });
      leafMesh.setColorAt(i, leafPalette[i % leafPalette.length]);
    }
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
    scene.add(leafMesh);

    const camDesired = new THREE.Vector3();
    const camLook = new THREE.Vector3();

    return {
      scene,
      camera,
      post: { threshold: 0.88, bloom: 0.24, streak: 0.10, exposure: 1.02, vignette: 0.22, caAmt: 0.0008, lightMode: true },
      onEnter() {
        camera.position.copy(entryStart);
      },
      update(dt, t, state, rig) {
        const u = relief.material.uniforms;
        u.uTime.value = t;
        u.uMouse.value.set(rig.nx, rig.ny);
        riverMat.uniforms.uTime.value = t;
        mistMat.uniforms.uTime.value = t;

        // 3D river buoyancy on solitary wooden skiff
        const bx = 4.2 + Math.sin(t * 0.18) * 0.55;
        const bz = 3.2 + Math.cos(t * 0.14) * 0.35;
        const hC = evalRiverH(bx, bz, t);
        const hBow = evalRiverH(bx + 1.5, bz - 0.5, t);
        const hStern = evalRiverH(bx - 1.5, bz + 0.5, t);
        const hPort = evalRiverH(bx - 0.3, bz - 0.5, t);
        const hStbd = evalRiverH(bx + 0.3, bz + 0.5, t);
        skiff.position.set(bx, -6.42 + hC, bz);
        skiff.rotation.z = Math.atan2(hBow - hStern, 3.2) * 0.75;
        skiff.rotation.x = Math.atan2(hPort - hStbd, 1.1) * 0.55;

        // Update 150 3D tumbling maple leaves
        for (let i = 0; i < leafCount; i++) {
          const d = leafData[i];
          d.x += (d.vx + Math.sin(t * 1.1 + i) * 0.32) * dt;
          d.y += d.vy * dt;
          d.rx += d.vrx * dt;
          d.ry += d.vry * dt;
          d.rz += d.vrz * dt;
          if (d.x < -23) d.x = 23;
          if (d.y < -10) { d.y = 13; d.x = (Math.random() - 0.3) * 44; }
          leafDummy.position.set(d.x, d.y, d.z);
          leafDummy.rotation.set(d.rx, d.ry, d.rz);
          leafDummy.scale.setScalar(d.sc);
          leafDummy.updateMatrix();
          leafMesh.setMatrixAt(i, leafDummy.matrix);
        }
        leafMesh.instanceMatrix.needsUpdate = true;

        // Cinematic Entry Dolly (0..2.4s) + Continuous Figure-8 Orbit
        const enterP = Math.min(1, rig.worldTime / 2.4);
        const enterEase = 1 - Math.pow(1 - enterP, 3);
        const autoX = Math.sin(t * 0.42) * 3.9;
        const autoY = Math.sin(t * 0.27) * 1.25;
        const autoZ = Math.cos(t * 0.31) * 1.8;

        const baseX = autoX + rig.orbitYaw * 8.0 + rig.nx * 2.2;
        const baseY = 0.4 + autoY + rig.orbitPitch * 4.5 - rig.ny * 1.1;
        const baseZ = 23.5 + autoZ;

        camDesired.set(
          THREE.MathUtils.lerp(entryStart.x, baseX, enterEase),
          THREE.MathUtils.lerp(entryStart.y, baseY, enterEase),
          THREE.MathUtils.lerp(entryStart.z, baseZ, enterEase)
        );
        camera.position.lerp(camDesired, enterP < 1 ? 0.14 : 0.075);
        camLook.set(rig.nx * 0.8 + autoX * 0.12, -0.6 - rig.ny * 0.5, -3.5);
        camera.lookAt(camLook);
      }
    };
  };

  // =========================================================================
  // WORLD 2: 壹·溯本求源 — 3D 东方浑天仪金环、星云黄道盘、立体轨道管与俯冲穿梭运镜
  // =========================================================================
  W[2] = function (THREE, H) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x010207);

    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.2, 420);
    const entryStart = new THREE.Vector3(22, 25, 48);
    camera.position.copy(entryStart);

    const hubbleTex = H.loadSlideTexture('hubbleAtlas');
    const hubbleDome = new THREE.Mesh(
      new THREE.SphereGeometry(195, 64, 48),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: { uTex: { value: hubbleTex } },
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uTex;
          varying vec3 vDir;

          // Exact gnomonic tangent-plane projection of real JWST / Hubble 3x2 telescope atlas
          vec3 sampleAstroTile(vec3 rd, vec3 center, vec3 upRef, float fov, vec2 tileIdx) {
            vec3 f = normalize(center);
            vec3 r = normalize(cross(f, upRef));
            vec3 u = cross(r, f);
            float d = dot(rd, f);
            if (d <= 0.15) return vec3(0.0);
            vec2 p = vec2(dot(rd, r), dot(rd, u)) / (d * fov);
            if (abs(p.x) > 0.98 || abs(p.y) > 0.98) return vec3(0.0);
            vec2 uvLocal = p * 0.5 + 0.5;
            uvLocal.y = 1.0 - uvLocal.y;
            uvLocal = mix(vec2(0.015), vec2(0.985), uvLocal);
            vec2 atlasUv = (tileIdx + uvLocal) / vec2(3.0, 2.0);
            vec3 srgb = texture2D(uTex, atlasUv).rgb;
            vec3 hdr = pow(max(srgb, 0.0), vec3(2.2));
            float mask = smoothstep(0.98, 0.55, length(p));
            return hdr * mask;
          }

          void main() {
            vec3 rd = normalize(vDir);
            vec3 col = vec3(0.004, 0.006, 0.014);
            // 6 Real NASA/ESA Hubble & JWST sectors surrounding the solar system
            col += sampleAstroTile(rd, vec3(-0.38, 0.24, -0.89), vec3(0,1,0), 0.34, vec2(0.0, 0.0)) * 0.95;
            col += sampleAstroTile(rd, vec3(0.42, 0.22, -0.88), vec3(0,1,0), 0.36, vec2(1.0, 0.0)) * 0.95;
            col += sampleAstroTile(rd, vec3(0.86, 0.12, -0.49), vec3(0,1,0), 0.42, vec2(2.0, 0.0)) * 0.90;
            col += sampleAstroTile(rd, vec3(0.56, -0.28, 0.78), vec3(0,1,0), 0.36, vec2(0.0, 1.0)) * 0.90;
            col += sampleAstroTile(rd, vec3(-0.84, 0.14, 0.52), vec3(0,1,0), 0.38, vec2(1.0, 1.0)) * 0.92;
            col += sampleAstroTile(rd, vec3(-0.22, 0.68, 0.70), vec3(0,1,0), 0.36, vec2(2.0, 1.0)) * 0.95;
            gl_FragColor = vec4(col * 0.72, 1.0);
          }
        `
      })
    );
    scene.add(hubbleDome);

    const stars = H.createStarField(2800, 75, 185, ['#FFF8EC', '#FFD6A0', '#8FD0FF', '#C49BFF']);
    scene.add(stars);

    // 48 Bright Hero Stars with 6-point JWST Hexagonal Diffraction Spikes
    const heroCount = 48;
    const hPos = new Float32Array(heroCount * 3);
    const hCol = new Float32Array(heroCount * 3);
    const hPal = [new THREE.Color(2.4, 2.2, 2.0), new THREE.Color(1.6, 2.1, 2.8), new THREE.Color(2.6, 1.8, 1.1)];
    for (let i = 0; i < heroCount; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.acos(2 * Math.random() - 1);
      const r = 135 + Math.random() * 30;
      hPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
      hPos[i * 3 + 1] = r * Math.cos(ph);
      hPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
      const hc = hPal[i % hPal.length];
      hCol[i * 3] = hc.r; hCol[i * 3 + 1] = hc.g; hCol[i * 3 + 2] = hc.b;
    }
    const hGeo = new THREE.BufferGeometry();
    hGeo.setAttribute('position', new THREE.BufferAttribute(hPos, 3));
    hGeo.setAttribute('color', new THREE.BufferAttribute(hCol, 3));
    const jwstStars = new THREE.Points(hGeo, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      vertexShader: `
        varying vec3 vCol;
        void main() {
          vCol = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = 1800.0 / max(10.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying vec3 vCol;
        void main() {
          vec2 p = (gl_PointCoord - 0.5) * 2.0;
          float r = length(p);
          float core = exp(-r * 9.0);
          float sp1 = exp(-abs(p.y) * 26.0) * exp(-abs(p.x) * 3.5);
          float sp2 = exp(-abs(p.y * 0.866 - p.x * 0.5) * 26.0) * exp(-r * 3.5);
          float sp3 = exp(-abs(p.y * 0.866 + p.x * 0.5) * 26.0) * exp(-r * 3.5);
          float intensity = core + (sp1 + sp2 + sp3) * 0.52;
          gl_FragColor = vec4(vCol * intensity, clamp(intensity, 0.0, 1.0) * smoothstep(1.0, 0.2, r));
        }
      `
    }));
    scene.add(jwstStars);

    const sys = new THREE.Group();
    scene.add(sys);

    // High-Detail Blazing Central Star ("修身"): Convective Granulation + Sunspots + Volumetric Corona
    const sunMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec3 vView;
        void main() {
          vPos = position;
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vPos;
        varying vec3 vView;
        void main() {
          vec3 p = normalize(vPos);
          float g1 = fbm3(p * 3.8 + vec3(uTime * 0.14, -uTime * 0.11, uTime * 0.08));
          float g2 = fbm3(p * 11.5 - vec3(uTime * 0.24, uTime * 0.18, 0.0));
          float sunspot = smoothstep(0.24, 0.42, g1);
          float gran = smoothstep(0.25, 0.85, g1 * 0.6 + g2 * 0.45);
          float limb = max(0.0, dot(normalize(vNormal), normalize(vView)));
          float fres = pow(1.0 - limb, 2.4);

          vec3 spotCol = vec3(0.72, 0.16, 0.02);
          vec3 plasmaCol = mix(vec3(1.45, 0.48, 0.06), vec3(3.2, 2.15, 1.05), gran);
          vec3 col = mix(spotCol, plasmaCol, sunspot) * (0.68 + 0.42 * limb);
          col += vec3(3.4, 2.2, 1.1) * fres * 0.85;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const sunCore = new THREE.Mesh(new THREE.SphereGeometry(3.6, 96, 96), sunMat);
    sys.add(sunCore);

    // Volumetric Corona + Solar Prominence Halo
    const coronaMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.BackSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec3 vN;
        varying vec3 vV;
        varying vec3 vP;
        void main() {
          vP = position;
          vN = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform float uTime;
        varying vec3 vN;
        varying vec3 vV;
        varying vec3 vP;
        void main() {
          float rim = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 2.2);
          float wisps = 0.72 + 0.38 * fbm3(normalize(vP) * 4.5 + uTime * 0.25);
          gl_FragColor = vec4(vec3(2.4, 1.15, 0.36) * rim * wisps, rim * 0.92);
        }
      `
    });
    sys.add(new THREE.Mesh(new THREE.SphereGeometry(5.1, 64, 64), coronaMat));

    const sunLight = new THREE.PointLight(0xffe0b2, 130, 180, 1.0);
    const fillLight = new THREE.AmbientLight(0x2b3955, 0.95);
    scene.add(sunLight, fillLight);

    // 3 Massive Intersecting 3D Bronze-Gold & Jade Armillary Rings ("三维东方浑天仪立体环")
    const armillaryGroup = new THREE.Group();
    const goldRingMat = new THREE.MeshStandardMaterial({
      color: 0xe8be6b, metalness: 0.84, roughness: 0.24,
      emissive: 0x5c3e10, emissiveIntensity: 0.38
    });
    const jadeRingMat = new THREE.MeshStandardMaterial({
      color: 0x5bd1b2, metalness: 0.58, roughness: 0.30,
      emissive: 0x164a3e, emissiveIntensity: 0.45
    });

    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.12, 16, 120), goldRingMat);
    ringInner.rotation.set(0.48, 0.20, 0.15);

    const midRingGroup = new THREE.Group();
    midRingGroup.add(new THREE.Mesh(new THREE.TorusGeometry(8.8, 0.14, 16, 140), jadeRingMat));
    const tickGeo = new THREE.BoxGeometry(0.14, 0.32, 0.14);
    for (let tIdx = 0; tIdx < 24; tIdx++) {
      const a = (tIdx / 24) * Math.PI * 2;
      const tick = new THREE.Mesh(tickGeo, goldRingMat);
      tick.position.set(Math.cos(a) * 8.8, Math.sin(a) * 8.8, 0);
      tick.rotation.z = a;
      midRingGroup.add(tick);
    }
    midRingGroup.rotation.set(-0.35, 0.0, 0.42);

    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(21.5, 0.18, 16, 180), goldRingMat);
    ringOuter.rotation.set(0.26, 0.40, -0.22);

    armillaryGroup.add(ringInner, midRingGroup, ringOuter);
    sys.add(armillaryGroup);

    // Volumetric Ecliptic Dust Disc along the orbital plane
    const eclipticMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * 68.0;
          float r = length(p);
          float ang = atan(p.y, p.x);
          float spiral = sin(ang * 2.0 - r * 0.28 + uTime * 0.18) * 0.5 + 0.5;
          float n = fbm3(vec3(p * 0.10 + vec2(uTime * 0.03), 1.0));
          float ringFade = smoothstep(5.0, 9.5, r) * smoothstep(32.5, 16.0, r);
          vec3 col = mix(vec3(0.22, 0.85, 0.72), vec3(1.15, 0.82, 0.36), spiral);
          float alpha = ringFade * (0.35 + 0.65 * n) * (0.45 + 0.55 * spiral) * 0.26;
          gl_FragColor = vec4(col * alpha, alpha);
        }
      `
    });
    const eclipticDisc = new THREE.Mesh(new THREE.PlaneGeometry(68, 68), eclipticMat);
    eclipticDisc.rotation.x = -Math.PI * 0.5;
    sys.add(eclipticDisc);

    // Helper: Fresnel Atmospheric Rim Halo around planets
    function makeAtmosphereHalo(radius, colorHex, intensity) {
      const c = new THREE.Color(colorHex);
      return new THREE.Mesh(
        new THREE.SphereGeometry(radius * 1.14, 40, 40),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.BackSide,
          uniforms: { uCol: { value: c }, uInt: { value: intensity || 1.2 } },
          vertexShader: `
            varying vec3 vN; varying vec3 vV;
            void main() {
              vN = normalize(normalMatrix * normal);
              vec4 mv = modelViewMatrix * vec4(position, 1.0);
              vV = normalize(-mv.xyz);
              gl_Position = projectionMatrix * mv;
            }
          `,
          fragmentShader: `
            uniform vec3 uCol; uniform float uInt;
            varying vec3 vN; varying vec3 vV;
            void main() {
              float rim = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), 3.0);
              gl_FragColor = vec4(uCol * rim * uInt, rim * 0.85);
            }
          `
        })
      );
    }

    const cloudTex = H.createCloudTexture();

    // 6 Ultra-Detailed Orbiting 3D Planets ("克己", scaled 1.22x with 3D Torus Orbit Tubes)
    const planetDefs = [
      { r: 7.4,  sz: 0.56, style: 'volcanic', spd: 0.90, tiltX: 0.14, tiltZ: 0.07, atmo: 0xff6b30, emissive: 0x3b1204 },
      { r: 10.6, sz: 0.88, style: 'earth',    spd: 0.62, tiltX: -0.09, tiltZ: 0.12, atmo: 0x5bd1ff, clouds: true, moon: true },
      { r: 13.8, sz: 0.68, style: 'mars',     spd: 0.45, tiltX: 0.08, tiltZ: -0.10, atmo: 0xe87a48 },
      { r: 18.4, sz: 1.65, style: 'jupiter',  spd: 0.28, tiltX: -0.14, tiltZ: 0.06, atmo: 0xf0c892, moons: 3 },
      { r: 24.2, sz: 1.42, style: 'saturn',   spd: 0.19, tiltX: 0.11, tiltZ: -0.13, atmo: 0xf7d89c, saturnRing: true, moon: true },
      { r: 29.6, sz: 1.05, style: 'neptune',  spd: 0.13, tiltX: -0.07, tiltZ: 0.16, atmo: 0x6ea8ff, iceRing: true }
    ];

    const orbitGroups = [];
    planetDefs.forEach((pd, idx) => {
      const pSz = pd.sz * 1.22;
      const og = new THREE.Group();
      og.rotation.set(pd.tiltX, 0, pd.tiltZ);

      // True 3D Torus Orbit Tube (replaces 1px LineLoop)
      const track = new THREE.Mesh(
        new THREE.TorusGeometry(pd.r, 0.045, 10, 160),
        new THREE.MeshBasicMaterial({
          color: idx % 2 === 0 ? 0x5bd1b2 : 0xf3c474,
          transparent: true,
          opacity: 0.36,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        })
      );
      track.rotation.x = Math.PI * 0.5;
      og.add(track);

      const pHolder = new THREE.Group();
      const pTexSet = H.createPlanetTexture(pd.style);
      const pMesh = new THREE.Mesh(
        new THREE.SphereGeometry(pSz, 72, 72),
        new THREE.MeshStandardMaterial({
          map: pTexSet.map,
          bumpMap: pTexSet.bumpMap,
          bumpScale: 0.065,
          roughness: pd.style === 'earth' ? 0.52 : 0.70,
          metalness: 0.08,
          emissive: pd.emissive || 0x000000,
          emissiveIntensity: pd.emissive ? 0.65 : 0.0
        })
      );
      pHolder.add(pMesh);
      pHolder.add(makeAtmosphereHalo(pSz, pd.atmo, 1.35));

      let cloudSphere = null;
      if (pd.clouds) {
        cloudSphere = new THREE.Mesh(
          new THREE.SphereGeometry(pSz * 1.03, 44, 44),
          new THREE.MeshStandardMaterial({ map: cloudTex, transparent: true, opacity: 0.85, depthWrite: false })
        );
        pHolder.add(cloudSphere);
      }

      if (pd.saturnRing) {
        const ringMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: { uTime: { value: 0 } },
          vertexShader: `varying vec2 vUv; varying vec3 vPos; void main() { vUv = uv; vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `
            varying vec3 vPos;
            void main() {
              float r = length(vPos.xy);
              float u = clamp((r - 2.257) / 2.379, 0.0, 1.0);
              float bands = 0.6 + 0.4 * sin(u * 65.0) + 0.25 * cos(u * 130.0);
              float cassini = 1.0 - exp(-pow((u - 0.62) * 18.0, 2.0)) * 0.88;
              float edge = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.88, u);
              vec3 col = mix(vec3(0.75, 0.64, 0.48), vec3(1.15, 0.98, 0.76), bands * 0.5 + 0.4);
              gl_FragColor = vec4(col, edge * cassini * 0.86);
            }
          `
        });
        const satRing = new THREE.Mesh(new THREE.RingGeometry(1.85 * 1.22, 3.8 * 1.22, 96), ringMat);
        satRing.rotation.x = Math.PI * 0.42;
        pHolder.add(satRing);
      }

      if (pd.iceRing) {
        const iceR = new THREE.Mesh(
          new THREE.RingGeometry(pSz * 1.45, pSz * 1.95, 72),
          new THREE.MeshBasicMaterial({ color: 0x8cc2ff, side: THREE.DoubleSide, transparent: true, opacity: 0.34 })
        );
        iceR.rotation.x = Math.PI * 0.46;
        pHolder.add(iceR);
      }

      const moons = [];
      const mCnt = pd.moons || (pd.moon ? 1 : 0);
      for (let m = 0; m < mCnt; m++) {
        const moon = new THREE.Mesh(
          new THREE.SphereGeometry((0.16 + m * 0.04) * 1.22, 20, 20),
          new THREE.MeshStandardMaterial({ color: m === 0 ? 0xe4dfd4 : 0xc2d8ee, roughness: 0.8 })
        );
        pHolder.add(moon);
        moons.push({ mesh: moon, dist: pSz * (1.85 + m * 0.75), spd: 1.8 - m * 0.55, phase: m * 2.1 });
      }

      og.add(pHolder);
      sys.add(og);
      orbitGroups.push({ holder: pHolder, mesh: pMesh, cloudSphere, moons, r: pd.r, spd: pd.spd, phase: idx * 1.25 });
    });

    // 1600 Glittering Asteroid Belt Particles between Mars & Jupiter
    const aCount = 1600;
    const aPos = new Float32Array(aCount * 3);
    const aCol = new Float32Array(aCount * 3);
    for (let i = 0; i < aCount; i++) {
      const r = 15.8 + (Math.random() - 0.5) * 1.6;
      const ang = Math.random() * Math.PI * 2;
      aPos[i * 3] = Math.cos(ang) * r;
      aPos[i * 3 + 1] = (Math.random() - 0.5) * 0.75;
      aPos[i * 3 + 2] = Math.sin(ang) * r;
      const b = 0.55 + Math.random() * 0.65;
      aCol[i * 3] = 0.9 * b;
      aCol[i * 3 + 1] = 0.82 * b;
      aCol[i * 3 + 2] = 0.72 * b;
    }
    const aGeo = new THREE.BufferGeometry();
    aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3));
    aGeo.setAttribute('color', new THREE.BufferAttribute(aCol, 3));
    const beltPoints = new THREE.Points(aGeo, new THREE.PointsMaterial({
      size: 0.24,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      map: H.createGlowTexture('rgba(255,250,240,1)', 'rgba(210,190,160,0.6)', 'rgba(120,100,80,0)')
    }));
    sys.add(beltPoints);

    let curDist = 34.5;
    let curY = 12.0;
    const smoothLook = new THREE.Vector3(0, 0, 0);
    const targetLook = new THREE.Vector3(0, 0, 0);
    const camDesired = new THREE.Vector3();

    return {
      scene,
      camera,
      post: { threshold: 0.66, bloom: 0.62, streak: 0.34, streakTint: new THREE.Color(1.02, 0.76, 0.40), exposure: 1.04, vignette: 0.30, caAmt: 0.0012 },
      onEnter() {
        camera.position.copy(entryStart);
      },
      update(dt, t, state, rig) {
        sunMat.uniforms.uTime.value = t;
        coronaMat.uniforms.uTime.value = t;
        eclipticMat.uniforms.uTime.value = t;
        stars.rotation.y = t * 0.01;
        jwstStars.rotation.y = t * 0.01;
        hubbleDome.rotation.y = t * 0.004;
        beltPoints.rotation.y = t * 0.08;

        // Independent 3D gyroscopic armillary rotation
        ringInner.rotation.y = t * 0.28;
        midRingGroup.rotation.z = -t * 0.18;
        ringOuter.rotation.y = t * 0.09;
        ringOuter.rotation.x = 0.26 + Math.sin(t * 0.14) * 0.08;

        orbitGroups.forEach(o => {
          const ang = o.phase + t * o.spd;
          o.holder.position.set(Math.cos(ang) * o.r, 0, Math.sin(ang) * o.r);
          o.mesh.rotation.y = t * 0.45;
          if (o.cloudSphere) o.cloudSphere.rotation.y = t * 0.58;
          o.moons.forEach(m => {
            const ma = m.phase + t * m.spd;
            m.mesh.position.set(Math.cos(ma) * m.dist, Math.sin(ma * 0.5) * 0.15, Math.sin(ma) * m.dist);
          });
        });

        const focus = (state && state.orbFocus) || 'both';
        let targetDist = 34.5, targetY = 12.0;
        targetLook.set(0, 0, 0);
        if (focus === 'xiu') {
          targetDist = 12.4; targetY = 2.2;
          targetLook.set(0, 0.4, 0);
        } else if (focus === 'ke') {
          targetDist = 46.0; targetY = 19.5;
          targetLook.set(0, -0.5, 0);
        }

        curDist += (targetDist - curDist) * 0.055;
        curY += (targetY - curY) * 0.055;
        smoothLook.lerp(targetLook, 0.06);

        const enterP = Math.min(1, rig.worldTime / 2.2);
        const enterEase = 1 - Math.pow(1 - enterP, 3);
        const autoYaw = t * 0.13;
        const autoPitch = Math.sin(t * 0.26) * 0.12;
        const yaw = autoYaw + rig.orbitYaw * 1.3 + rig.nx * 0.22;
        const pitch = Math.max(-0.35, Math.min(0.55, autoPitch + rig.orbitPitch - rig.ny * 0.14));

        const baseX = Math.sin(yaw) * curDist;
        const baseY = curY + pitch * 16.0;
        const baseZ = Math.cos(yaw) * curDist;

        camDesired.set(
          THREE.MathUtils.lerp(entryStart.x, baseX, enterEase),
          THREE.MathUtils.lerp(entryStart.y, baseY, enterEase),
          THREE.MathUtils.lerp(entryStart.z, baseZ, enterEase)
        );
        camera.position.lerp(camDesired, enterP < 1 ? 0.12 : 0.07);
        camera.lookAt(smoothLook);
      }
    };
  };

  // =========================================================================
  // WORLD 3: 贰·明德生花 — 多层工笔花鸟画廊剧场 + 前景探出花枝 + 160 片 3D 翻飞花瓣
  // =========================================================================
  W[3] = function (THREE, H) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf2ead9);
    scene.fog = new THREE.FogExp2(0xf2ead9, 0.007);

    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.3, 220);
    const entryStart = new THREE.Vector3(7.5, 2.2, 24.5);
    camera.position.copy(entryStart);

    // Layer 1 (Z = -4.5): Curved 3D Gongbi Flowers & Birds Relief Scroll
    const gongbiTex = H.loadSlideTexture('gongbi');
    const scrollRelief = H.createGargantuaRelief(gongbiTex, 54, 30.4, {
      segX: 200,
      segY: 112,
      depth: 5.8,
      pomScale: 0.040,
      curveZ: 4.0,
      hdrGain: 1.06,
      animMode: 2,
      fogColor: new THREE.Color(0xf2ead9),
      fogStrength: 0.10
    });
    scrollRelief.position.set(0, 0.6, -4.5);
    scrollRelief.material.uniforms.uSpotStrength.value = 0.92;
    scrollRelief.renderOrder = 1;
    scene.add(scrollRelief);

    // Layer 2 (Y = -8.4, Z = -10..+18): 3D Reflective Gallery Silk-Water / Lacquer Table Plane
    const galleryFloor = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 32, 32, 16),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uTex: { value: gongbiTex }, uTime: { value: 0 } },
        vertexShader: `
          varying vec3 vWorldPos;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vWorldPos = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform sampler2D uTex;
          uniform float uTime;
          varying vec3 vWorldPos;
          void main() {
            vec3 V = normalize(cameraPosition - vWorldPos);
            float fres = pow(1.0 - max(0.0, V.y), 2.2);
            vec2 rUv = vec2(
              clamp(vWorldPos.x / 54.0 + 0.5 + sin(vWorldPos.z * 1.4 + uTime * 0.9) * 0.008, 0.02, 0.98),
              clamp(0.42 - (vWorldPos.z + 4.5) / 36.0, 0.04, 0.78)
            );
            vec3 refl = pow(max(texture2D(uTex, rUv).rgb, 0.0), vec3(2.2)) * 0.92;
            vec3 lacquer = vec3(0.88, 0.84, 0.77);
            vec3 col = mix(lacquer, refl, 0.34 + fres * 0.44);
            float alpha = smoothstep(-12.5, -5.0, vWorldPos.z) * smoothstep(18.0, 9.0, vWorldPos.z)
                        * smoothstep(37.0, 22.0, abs(vWorldPos.x)) * 0.84;
            gl_FragColor = vec4(col, alpha);
          }
        `
      })
    );
    galleryFloor.rotation.x = -Math.PI * 0.5;
    galleryFloor.position.set(0, -8.4, 3.0);
    galleryFloor.renderOrder = 2;
    scene.add(galleryFloor);

    // Layer 3 (Z = -1.5 & +3.5): Mid-Depth Drifting Silk Mist Planes
    const silkMistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float n = fbm3(vec3(vUv * vec2(3.4, 1.8) + vec2(uTime * 0.035, 0.0), uTime * 0.025));
          float mask = smoothstep(0.0, 0.3, vUv.x) * smoothstep(1.0, 0.7, vUv.x)
                     * smoothstep(0.0, 0.4, vUv.y) * smoothstep(1.0, 0.35, vUv.y);
          gl_FragColor = vec4(vec3(0.96, 0.93, 0.87), smoothstep(0.35, 0.80, n) * mask * 0.24);
        }
      `
    });
    [-1.5, 3.5].forEach((mz, idx) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(46, 13), silkMistMat);
      m.position.set(idx === 0 ? -4.5 : 4.5, -4.8 + idx * 1.6, mz);
      m.renderOrder = 3;
      scene.add(m);
    });

    // Layer 4 (Z = +8.2 & +7.2): Near-Camera Framing Gongbi Blossoming Branches
    const branchL = new THREE.Mesh(
      new THREE.PlaneGeometry(14.5, 7.4),
      new THREE.MeshBasicMaterial({ map: H.createInkCutoutTexture('blossomBranchLeft'), transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    branchL.position.set(-11.2, 5.4, 8.2);
    branchL.rotation.y = 0.24;
    branchL.renderOrder = 7;
    scene.add(branchL);

    const branchR = new THREE.Mesh(
      new THREE.PlaneGeometry(14.0, 7.2),
      new THREE.MeshBasicMaterial({ map: H.createInkCutoutTexture('blossomBranchRight'), transparent: true, depthWrite: false, side: THREE.DoubleSide })
    );
    branchR.position.set(11.6, -4.6, 7.2);
    branchR.rotation.y = -0.22;
    branchR.renderOrder = 8;
    scene.add(branchR);

    // Layer 5 (Z = -2.5 .. +15.5): 160 Curved True 3D Tumbling Blossom Petals (InstancedMesh)
    const petalCount = 160;
    const petalGeo = new THREE.PlaneGeometry(0.54, 0.54, 2, 2);
    const pPosAttr = petalGeo.attributes.position;
    const pUvAttr = petalGeo.attributes.uv;
    for (let i = 0; i < pPosAttr.count; i++) {
      const lx = pUvAttr.getX(i), ly = pUvAttr.getY(i);
      pPosAttr.setZ(i, Math.sin(lx * Math.PI) * 0.11 - Math.abs(ly - 0.5) * 0.12);
    }
    petalGeo.computeVertexNormals();
    const petalMesh = new THREE.InstancedMesh(
      petalGeo,
      new THREE.MeshBasicMaterial({
        map: H.createInkCutoutTexture('blossomPetal'),
        alphaTest: 0.20,
        side: THREE.DoubleSide
      }),
      petalCount
    );
    petalMesh.renderOrder = 9;

    const petalData = [];
    const petalDummy = new THREE.Object3D();
    const petalPalette = [new THREE.Color(0xffffff), new THREE.Color(0xffd6e0), new THREE.Color(0xfff0e6)];
    for (let i = 0; i < petalCount; i++) {
      const nearLens = i < 36;
      const z = nearLens ? (10.5 + Math.random() * 5.0) : (-2.5 + Math.random() * 13.0);
      petalData.push({
        x: (Math.random() - 0.5) * 42,
        y: (Math.random() - 0.5) * 22 + 1,
        z,
        vx: -(0.55 + Math.random() * 0.85),
        vy: -(0.38 + Math.random() * 0.55),
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 2.2,
        vry: (Math.random() - 0.5) * 2.4,
        vrz: (Math.random() - 0.5) * 1.8,
        sc: 0.65 + Math.random() * 0.72
      });
      petalMesh.setColorAt(i, petalPalette[i % petalPalette.length]);
    }
    if (petalMesh.instanceColor) petalMesh.instanceColor.needsUpdate = true;
    scene.add(petalMesh);

    const foci = [
      { pos: new THREE.Vector3(-6.8, -2.6, 16.2), look: new THREE.Vector3(-7.6, -3.4, -4.2), uv: [0.30, 0.28] },
      { pos: new THREE.Vector3(4.2, 0.2, 15.8),   look: new THREE.Vector3(4.8, -0.5, -4.2),  uv: [0.62, 0.44] },
      { pos: new THREE.Vector3(-0.6, -3.2, 16.0), look: new THREE.Vector3(-1.4, -3.8, -4.2), uv: [0.46, 0.25] },
      { pos: new THREE.Vector3(5.6, 3.8, 17.0),   look: new THREE.Vector3(6.2, 4.0, -4.2),   uv: [0.66, 0.72] }
    ];
    const camPos = new THREE.Vector3().copy(entryStart);
    const camLook = new THREE.Vector3().copy(foci[0].look);
    const spotUv = new THREE.Vector2(foci[0].uv[0], foci[0].uv[1]);
    const camDesired = new THREE.Vector3();
    let lastIdx = 0;
    let arcPull = 0;

    return {
      scene,
      camera,
      post: { threshold: 0.84, bloom: 0.30, streak: 0.12, exposure: 1.02, vignette: 0.22, caAmt: 0.0008, lightMode: true },
      onEnter() {
        camPos.copy(entryStart);
        camera.position.copy(entryStart);
        arcPull = 0;
      },
      update(dt, t, state, rig) {
        const u = scrollRelief.material.uniforms;
        u.uTime.value = t;
        u.uMouse.value.set(rig.nx, rig.ny);
        galleryFloor.material.uniforms.uTime.value = t;
        silkMistMat.uniforms.uTime.value = t;

        // Gentle spring breeze sway on foreground blossoming branches
        branchL.rotation.z = Math.sin(t * 0.90) * 0.025;
        branchR.rotation.z = Math.cos(t * 0.85) * 0.022;

        const idx = (state && typeof state.mingdeIdx === 'number') ? state.mingdeIdx : 0;
        if (idx !== lastIdx) {
          arcPull = 3.6;
          lastIdx = idx;
        }
        arcPull *= 0.93;

        const tg = foci[idx] || foci[0];
        spotUv.lerp(new THREE.Vector2(tg.uv[0], tg.uv[1]), 0.07);
        u.uSpotUv.value.copy(spotUv);

        for (let i = 0; i < petalCount; i++) {
          const d = petalData[i];
          d.x += (d.vx + Math.sin(t * 1.15 + i) * 0.28) * dt;
          d.y += d.vy * dt;
          d.rx += d.vrx * dt;
          d.ry += d.vry * dt;
          d.rz += d.vrz * dt;
          if (d.x < -22) d.x = 22;
          if (d.y < -10) { d.y = 12; d.x = (Math.random() - 0.3) * 42; }
          petalDummy.position.set(d.x, d.y, d.z);
          petalDummy.rotation.set(d.rx, d.ry, d.rz);
          petalDummy.scale.setScalar(d.sc);
          petalDummy.updateMatrix();
          petalMesh.setMatrixAt(i, petalDummy.matrix);
        }
        petalMesh.instanceMatrix.needsUpdate = true;

        // Cinematic Entry + Parabolic Arc Virtue Transitions + Continuous 3D Parallax Sway
        const enterP = Math.min(1, rig.worldTime / 2.2);
        const enterEase = 1 - Math.pow(1 - enterP, 3);
        const autoX = Math.sin(t * 0.44) * 2.1;
        const autoY = Math.cos(t * 0.31) * 0.82;
        const autoZ = Math.sin(t * 0.27) * 1.1;

        const targetX = tg.pos.x + autoX + rig.orbitYaw * 6.5 + rig.nx * 1.5;
        const targetY = tg.pos.y + autoY + rig.orbitPitch * 4.0 - rig.ny * 0.9;
        const targetZ = tg.pos.z + autoZ + arcPull;

        camDesired.set(
          THREE.MathUtils.lerp(entryStart.x, targetX, enterEase),
          THREE.MathUtils.lerp(entryStart.y, targetY, enterEase),
          THREE.MathUtils.lerp(entryStart.z, targetZ, enterEase)
        );
        camPos.lerp(camDesired, enterP < 1 ? 0.12 : 0.065);
        camLook.lerp(tg.look, 0.065);
        camera.position.copy(camPos);
        camera.lookAt(camLook);
      }
    };
  };

  // =========================================================================
  // WORLD 4: 贰·慎独暗室（精修版）— 木格扇暗壁、墨玉挑檐石碑、六角宫灯、莲花青铜豆灯与无缝体积心火
  // =========================================================================
  W[4] = function (THREE, H) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x030408);
    scene.fog = new THREE.FogExp2(0x030408, 0.019);

    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.2, 220);
    const entryStart = new THREE.Vector3(7.2, -1.2, 26.5);
    camera.position.copy(entryStart);

    // Contrasting Light Systems: External Supervision vs. Inner Heart-Fire & Cursor Candle
    const hemiLight = new THREE.HemisphereLight(0x6d84a8, 0x12151e, 1.15);
    const outerSpotL = new THREE.PointLight(0xbfd4ff, 30, 38, 1.35);
    outerSpotL.position.set(-6.8, 5.5, 4);
    const outerSpotR = new THREE.PointLight(0xbfd4ff, 30, 38, 1.35);
    outerSpotR.position.set(6.8, 5.5, 4);
    const heartLight = new THREE.PointLight(0xff7b24, 58, 44, 1.2);
    heartLight.position.set(0, -1.8, 1.8);
    const candleLight = new THREE.PointLight(0xffbe66, 26, 26, 1.35);
    candleLight.position.set(0, 1.0, 3.6);
    scene.add(hemiLight, outerSpotL, outerSpotR, heartLight, candleLight);

    // Distant Deep Chamber Relief Backdrop (dims when outer lights extinguish)
    const sparkTex = H.loadSlideTexture('fireSpark');
    const chamberBg = H.createGargantuaRelief(sparkTex, 68, 38, {
      segX: 80,
      segY: 45,
      depth: 4.5,
      curveZ: 2.5,
      hdrGain: 0.42,
      opacity: 0.34,
      edgeFade: 0.16
    });
    chamberBg.position.set(0, 1.2, -25);
    scene.add(chamberBg);

    // Reflective Wet Bluestone Floor (Y = -5.4) + Overhead Timber Beams (Y = +9.2)
    const stoneFloor = H.createWetStoneFloorTexture();
    const floorMat = new THREE.MeshStandardMaterial({
      map: stoneFloor.map,
      bumpMap: stoneFloor.bumpMap,
      bumpScale: 0.06,
      roughness: 0.25,
      metalness: 0.20
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 68), floorMat);
    floor.rotation.x = -Math.PI * 0.5;
    floor.position.set(0, -5.4, -8);
    scene.add(floor);

    const timberMat = new THREE.MeshStandardMaterial({ color: 0x1a110e, roughness: 0.52, metalness: 0.12 });
    [6, -2, -10, -18].forEach(bz => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(24, 0.65, 0.85), timberMat);
      beam.position.set(0, 9.2, bz);
      scene.add(beam);
    });

    // Enclosed Classical Study Timber Lattice Screens (X = ±11.6 & Rear Z = -20.5)
    const latticeVGeo = new THREE.BoxGeometry(0.14, 14.2, 0.22);
    const latticeHGeo = new THREE.BoxGeometry(0.14, 0.18, 7.2);
    [-11.6, 11.6].forEach(wx => {
      for (let b = 0; b < 4; b++) {
        const bz = 5.5 - b * 7.5;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 14.6, 0.42), timberMat);
        post.position.set(wx, 1.9, bz + 3.75);
        scene.add(post);
        for (let m = -2; m <= 2; m++) {
          const mullion = new THREE.Mesh(latticeVGeo, timberMat);
          mullion.position.set(wx, 1.9, bz + m * 1.35);
          scene.add(mullion);
        }
        [-3.0, 0.8, 4.6, 7.8].forEach(ry => {
          const rail = new THREE.Mesh(latticeHGeo, timberMat);
          rail.position.set(wx, ry, bz);
          scene.add(rail);
        });
      }
    });
    // Rear lattice screen behind stele
    const rearRailGeo = new THREE.BoxGeometry(23.2, 0.24, 0.16);
    [-3.2, 1.4, 5.8, 8.6].forEach(ry => {
      const rRail = new THREE.Mesh(rearRailGeo, timberMat);
      rRail.position.set(0, ry, -20.5);
      scene.add(rRail);
    });
    for (let rx = -10; rx <= 10; rx += 2.5) {
      const rPost = new THREE.Mesh(new THREE.BoxGeometry(0.24, 14.4, 0.20), timberMat);
      rPost.position.set(rx, 1.8, -20.5);
      scene.add(rPost);
    }

    // 8 Receding 3D Lacquered Colonnade Pillars + Hexagonal Classical Palace Lanterns
    const colMat = new THREE.MeshStandardMaterial({ color: 0x2a1412, roughness: 0.34, metalness: 0.14 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x262a32, roughness: 0.46, metalness: 0.16 });
    const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xab7c3c, metalness: 0.82, roughness: 0.26 });
    const tasselMat = new THREE.MeshStandardMaterial({ color: 0x8c2419, roughness: 0.65 });
    const glowTex = H.createGlowTexture('rgba(255,244,215,1)', 'rgba(255,190,95,0.55)', 'rgba(180,85,20,0)');
    const lanternMats = [];
    const lanternGlowMats = [];

    [7, -1, -9, -17].forEach(pz => {
      [-7.8, 7.8].forEach(px => {
        const pg = new THREE.Group();
        pg.position.set(px, -5.4, pz);

        const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.65, 1.65), plinthMat);
        plinth.position.y = 0.32;
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.58, 14.2, 24), colMat);
        col.position.y = 7.7;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.55, 1.45), bronzeMat);
        cap.position.y = 14.55;

        const dir = px < 0 ? 1 : -1;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.10, 0.10), bronzeMat);
        arm.position.set(dir * 0.95, 10.65, 0);
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6), bronzeMat);
        cord.position.set(dir * 1.45, 10.35, 0);

        // Hexagonal Classical Palace Lantern (六角宫灯)
        const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.26, 6), bronzeMat);
        lCap.position.set(dir * 1.45, 10.01, 0);
        const lRimTop = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.08, 6), timberMat);
        lRimTop.position.set(dir * 1.45, 9.84, 0);
        const lCoreMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.95, 0.88, 0.72) });
        lanternMats.push(lCoreMat);
        const lanternBody = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.26, 0.72, 6), lCoreMat);
        lanternBody.position.set(dir * 1.45, 9.46, 0);
        const lRimBot = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.08, 6), timberMat);
        lRimBot.position.set(dir * 1.45, 9.08, 0);
        const lTassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.35, 6), tasselMat);
        lTassel.position.set(dir * 1.45, 8.86, 0);

        const lGlowMat = new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffd599,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false
        });
        lanternGlowMats.push(lGlowMat);
        const lGlow = new THREE.Sprite(lGlowMat);
        lGlow.scale.set(2.8, 2.8, 1);
        lGlow.position.set(dir * 1.45, 9.46, 0);

        pg.add(plinth, col, cap, arm, cord, lCap, lRimTop, lanternBody, lRimBot, lTassel, lGlow);
        scene.add(pg);
      });
    });

    // Museum-Grade Dark-Jade Carved Stele + Overhanging Flying-Eave Cap ("墨玉雕纹石碑 + 碑额挑檐")
    const steleTex = H.createCarvedSteleTexture();
    const steleMat = new THREE.MeshStandardMaterial({
      map: steleTex.map,
      bumpMap: steleTex.bumpMap,
      bumpScale: 0.04,
      roughness: 0.44,
      metalness: 0.16
    });
    const roofTileMat = new THREE.MeshStandardMaterial({ color: 0x1b1e26, roughness: 0.42, metalness: 0.22 });

    const steleGroup = new THREE.Group();
    const base1 = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.90, 2.8), plinthMat);
    base1.position.set(0, -4.95, -4.2);
    const base2 = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.75, 2.2), plinthMat);
    base2.position.set(0, -4.15, -4.2);
    const base3 = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.45, 1.75), bronzeMat);
    base3.position.set(0, -3.55, -4.2);

    const monolith = new THREE.Mesh(new THREE.BoxGeometry(10.0, 10.4, 1.25), steleMat);
    monolith.position.set(0, 1.8, -4.2);

    // Engaged side pilasters flanking the stele
    [-5.15, 5.15].forEach(sx => {
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.45, 10.6, 1.48), colMat);
      pilaster.position.set(sx, 1.8, -4.2);
      steleGroup.add(pilaster);
    });

    // Classical Chinese Double-Eave Stele Roof (碑额飞檐)
    const lintelLow = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.72, 1.75), plinthMat);
    lintelLow.position.set(0, 7.36, -4.2);
    const eaveLower = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.46, 3.2), roofTileMat);
    eaveLower.position.set(0, 7.90, -4.2);
    const eaveUpper = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.64, 2.1), roofTileMat);
    eaveUpper.position.set(0, 8.36, -4.2);
    const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.28, 0.36), bronzeMat);
    ridgeBeam.position.set(0, 8.78, -4.2);
    [-5.8, 5.8].forEach(fx => {
      const finial = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.62, 6), bronzeMat);
      finial.position.set(fx, 9.02, -4.2);
      steleGroup.add(finial);
    });
    // 4 Upturned Flying-Eave Corner Spurs
    [[-6.7, -2.85, -1, 1], [6.7, -2.85, 1, 1], [-6.7, -5.55, -1, -1], [6.7, -5.55, 1, -1]].forEach(([ex, ez, sx, sz]) => {
      const spur = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.24, 0.72), roofTileMat);
      spur.position.set(ex, 8.02, ez);
      spur.rotation.z = sx * 0.28;
      spur.rotation.y = sx * sz * -0.18;
      steleGroup.add(spur);
    });
    steleGroup.add(base1, base2, base3, monolith, lintelLow, eaveLower, eaveUpper, ridgeBeam);
    scene.add(steleGroup);

    const calTex = H.createCalligraphyReliefTexture('慎独');
    const calMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTex: { value: calTex },
        uTime: { value: 0 },
        uSurge: { value: 0 },
        uMouse: { value: new THREE.Vector2(0, 0) }
      },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uTime;
        uniform float uSurge;
        uniform vec2 uMouse;
        varying vec2 vUv;
        void main() {
          vec4 tx = texture2D(uTex, vUv);
          vec2 mUv = vec2(uMouse.x * 0.5 + 0.5, -uMouse.y * 0.5 + 0.5);
          float lantern = exp(-length(vUv - mUv) * 2.8);
          float fireGlow = smoothstep(0.0, 0.9, 1.0 - vUv.y) * (0.62 + 0.14 * sin(uTime * 6.0));
          float bright = 0.30 + lantern * 1.35 + fireGlow * (0.45 + uSurge * 1.25);
          vec3 col = pow(max(tx.rgb, 0.0), vec3(2.2)) * bright * vec3(1.52, 1.12, 0.68);
          gl_FragColor = vec4(col, tx.a);
        }
      `
    });
    const shenduPlaque = new THREE.Mesh(new THREE.PlaneGeometry(11.0, 5.5), calMat);
    shenduPlaque.position.set(0, 2.35, -3.52);
    shenduPlaque.renderOrder = 2;
    scene.add(shenduPlaque);

    // Sculpted LatheGeometry Bronze Lotus Censer ("青铜莲花灯盏", Z = +1.8)
    const brazier = new THREE.Group();
    brazier.position.set(0, -5.4, 1.8);
    const lathePts = [
      [0.0, 0.0], [1.65, 0.0], [1.55, 0.22], [1.22, 0.38],
      [0.58, 0.52], [0.42, 0.85], [0.52, 1.15], [0.36, 1.55],
      [0.48, 1.92], [1.05, 2.25], [1.58, 2.58], [1.72, 2.74],
      [1.56, 2.80], [1.38, 2.66], [0.0, 2.48]
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const censerMesh = new THREE.Mesh(new THREE.LatheGeometry(lathePts, 36), bronzeMat);
    brazier.add(censerMesh);

    [-1, 1].forEach(side => {
      const ear = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.055, 10, 20, Math.PI * 1.1), bronzeMat);
      ear.position.set(side * 1.48, 2.38, 0);
      ear.rotation.z = side > 0 ? -Math.PI * 0.55 : Math.PI * 0.55;
      brazier.add(ear);
    });

    const emberDisc = new THREE.Mesh(
      new THREE.CircleGeometry(1.48, 28),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(2.9, 1.15, 0.24) })
    );
    emberDisc.rotation.x = -Math.PI * 0.5;
    emberDisc.position.y = 2.64;
    brazier.add(emberDisc);

    const floorGlowMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      color: new THREE.Color(1.8, 0.85, 0.32),
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const floorGlow = new THREE.Mesh(new THREE.CircleGeometry(4.8, 32), floorGlowMat);
    floorGlow.rotation.x = -Math.PI * 0.5;
    floorGlow.position.y = 0.03;
    brazier.add(floorGlow);
    scene.add(brazier);

    // Seamless Camera-Facing Procedural Volumetric Multi-Tongue Heart-Fire (ZERO X-seam!)
    const fireCoreMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTex: { value: sparkTex },
        uTime: { value: 0 },
        uSurge: { value: 0 }
      },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform sampler2D uTex;
        uniform float uTime;
        uniform float uSurge;
        varying vec2 vUv;
        void main() {
          vec2 p = vec2((vUv.x - 0.5) * 2.0, vUv.y);
          float h = clamp((p.y - 0.06) / 0.86, 0.0, 1.0);
          float n1 = fbm3(vec3(p.x * 3.2, p.y * 2.4 - uTime * 3.8, uTime * 0.9));
          float n2 = fbm3(vec3(p.x * 6.5 + 4.0, p.y * 4.8 - uTime * 5.2, uTime * 1.4));

          float sway = (n1 - 0.5) * (0.28 + h * 0.38);
          float width = mix(0.62, 0.06, pow(h, 0.85)) * (0.78 + 0.45 * n2);
          float body = smoothstep(width, width * 0.12, abs(p.x - sway));
          float baseFade = smoothstep(0.03, 0.18, p.y) * smoothstep(0.96, 0.42, p.y);
          float tongue = body * baseFade * (0.55 + 0.65 * n1);

          vec2 sUv = clamp(vUv + vec2(sway * 0.14, -uTime * 0.08), 0.02, 0.98);
          vec3 texSpark = pow(max(texture2D(uTex, sUv).rgb, 0.0), vec3(2.2));

          float innerCore = smoothstep(width * 0.48, 0.0, abs(p.x - sway * 0.65)) * smoothstep(0.55, 0.14, p.y) * baseFade;
          vec3 flameCol = mix(vec3(2.4, 0.62, 0.08), vec3(3.6, 2.35, 0.95), clamp(innerCore * 1.4 + (1.0 - h) * 0.35, 0.0, 1.0));
          vec3 col = (flameCol * tongue + texSpark * tongue * 1.2) * (1.0 + uSurge * 0.85);
          gl_FragColor = vec4(col, clamp(tongue * 1.15, 0.0, 1.0));
        }
      `
    });
    const heartFireMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.8), fireCoreMat);
    heartFireMesh.position.set(0, -0.35, 1.8);
    heartFireMesh.renderOrder = 4;
    scene.add(heartFireMesh);

    const fireAuraSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(1.4, 0.55, 0.12),
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    fireAuraSprite.scale.set(9.5, 7.5, 1);
    fireAuraSprite.position.set(0, -1.1, 1.8);
    fireAuraSprite.renderOrder = 3;
    scene.add(fireAuraSprite);

    // Visible 3D Cursor Candle Wisp ("执烛夜行微火")
    const candleSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(2.2, 1.4, 0.55),
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }));
    candleSprite.scale.set(1.35, 1.35, 1);
    candleSprite.position.set(0, 1.0, 3.6);
    candleSprite.renderOrder = 6;
    scene.add(candleSprite);

    // 1800 HDR Spiraling 3D Sparks rising around Brazier & Hall
    const sCount = 1800;
    const sSeed = new Float32Array(sCount * 3);
    const sPos = new Float32Array(sCount * 3);
    for (let i = 0; i < sCount; i++) {
      sPos[i * 3] = 0;
      sPos[i * 3 + 1] = -2.8;
      sPos[i * 3 + 2] = 1.8;
      sSeed[i * 3] = Math.random();
      sSeed[i * 3 + 1] = 0.5 + Math.random() * 1.9;
      sSeed[i * 3 + 2] = 2.2 + Math.random() * 7.8;
    }
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    sGeo.setAttribute('aSeed', new THREE.BufferAttribute(sSeed, 3));
    const sUniforms = {
      uTime: { value: 0 },
      uSurge: { value: 0 },
      uTex: { value: H.createGlowTexture('rgba(255,255,235,1)', 'rgba(255,155,48,0.75)', 'rgba(200,45,5,0)') }
    };
    const sparks = new THREE.Points(sGeo, new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: sUniforms,
      vertexShader: `
        attribute vec3 aSeed;
        uniform float uTime;
        uniform float uSurge;
        varying float vLife;
        void main() {
          float life = fract(aSeed.x + uTime * aSeed.y * (0.12 + uSurge * 0.08));
          vLife = life;
          float ang = life * 6.5 + aSeed.x * 36.0;
          float r = mix(0.45, aSeed.z, pow(life, 0.65)) * (1.0 + uSurge * 0.25);
          vec3 p = vec3(cos(ang) * r, -2.8 + life * 13.5, 1.8 + sin(ang) * r * 0.55);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (22.0 + 30.0 * (1.0 - life)) / max(1.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex;
        uniform float uSurge;
        varying float vLife;
        void main() {
          vec4 g = texture2D(uTex, gl_PointCoord);
          float alpha = sin(vLife * 3.14159);
          vec3 col = mix(vec3(3.1, 1.5, 0.42), vec3(1.8, 0.45, 0.10), vLife) * (1.0 + uSurge * 0.55);
          gl_FragColor = vec4(col * g.rgb, g.a * alpha * 0.90);
        }
      `
    }));
    sparks.renderOrder = 5;
    scene.add(sparks);

    let surge = 0;
    const lColOn = new THREE.Color(0.95, 0.88, 0.72);
    const lColOff = new THREE.Color(0.06, 0.06, 0.08);
    const camDesired = new THREE.Vector3();

    return {
      scene,
      camera,
      post: { threshold: 0.60, bloom: 0.70, streak: 0.40, streakTint: new THREE.Color(1.04, 0.62, 0.28), exposure: 1.02, vignette: 0.36, caAmt: 0.0014 },
      onEnter() {
        camera.position.copy(entryStart);
      },
      update(dt, t, state, rig) {
        const dark = !!(state && state.darkUnsupervised);
        surge += ((dark ? 1 : 0) - surge) * 0.06;

        // Dim External Supervision Lights -> Surge Inner Heart-Fire & Cursor Candlelight
        const extAmt = 1.0 - surge;
        hemiLight.intensity = 1.15 * extAmt + 0.10;
        outerSpotL.intensity = 30.0 * extAmt;
        outerSpotR.intensity = 30.0 * extAmt;
        lanternMats.forEach(m => m.color.copy(lColOn).lerp(lColOff, surge));
        lanternGlowMats.forEach(m => { m.opacity = 0.55 * extAmt; });

        const flicker = 1.0 + Math.sin(t * 11.0) * 0.12 + Math.cos(t * 17.0) * 0.08;
        heartLight.intensity = THREE.MathUtils.lerp(58, 120, surge) * flicker;
        floorGlowMat.opacity = 0.35 + surge * 0.35;
        fireAuraSprite.material.opacity = (0.42 + surge * 0.30) * flicker;

        const cx = rig.nx * 9.5;
        const cy = -rig.ny * 5.5 + 1.0;
        candleLight.position.set(cx, cy, 3.6);
        candleLight.intensity = THREE.MathUtils.lerp(26, 38, surge) * (0.94 + 0.06 * Math.sin(t * 14.0));
        candleSprite.position.set(cx, cy, 3.6);
        const cScale = 1.35 * (0.92 + 0.10 * Math.sin(t * 14.0));
        candleSprite.scale.set(cScale, cScale, 1);

        chamberBg.material.uniforms.uTime.value = t;
        chamberBg.material.uniforms.uHdrGain.value = THREE.MathUtils.lerp(0.42, 0.05, surge);

        calMat.uniforms.uTime.value = t;
        calMat.uniforms.uSurge.value = surge;
        calMat.uniforms.uMouse.value.set(rig.nx, rig.ny);

        fireCoreMat.uniforms.uTime.value = t;
        fireCoreMat.uniforms.uSurge.value = surge;
        sUniforms.uTime.value = t;
        sUniforms.uSurge.value = surge;

        // Cylindrical Y-axis billboard for seamless volumetric flame
        heartFireMesh.lookAt(camera.position.x, heartFireMesh.position.y, camera.position.z);

        // Cinematic Entry Dolly + Continuous 3D Hall Orbit
        const enterP = Math.min(1, rig.worldTime / 2.2);
        const enterEase = 1 - Math.pow(1 - enterP, 3);
        const autoX = Math.sin(t * 0.35) * 4.4;
        const autoY = Math.cos(t * 0.24) * 0.95;
        const autoZ = Math.cos(t * 0.35) * 1.5;

        const baseX = autoX + rig.orbitYaw * 9.0 + rig.nx * 1.8;
        const baseY = -0.2 + autoY + rig.orbitPitch * 4.2 - rig.ny * 0.9;
        const baseZ = 21.0 - surge * 3.2 + autoZ;

        camDesired.set(
          THREE.MathUtils.lerp(entryStart.x, baseX, enterEase),
          THREE.MathUtils.lerp(entryStart.y, baseY, enterEase),
          THREE.MathUtils.lerp(entryStart.z, baseZ, enterEase)
        );
        camera.position.lerp(camDesired, enterP < 1 ? 0.14 : 0.075);
        camera.lookAt(0, 0.2, -2.2);
      }
    };
  };

  // =========================================================================
  // WORLD 5: 叁·律己破框 — 东方“克己”朱印大帆、3D 破浪尾迹、金色冲框光轨与绕船破晓运镜
  // =========================================================================
  W[5] = function (THREE, H) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070e18);
    scene.fog = new THREE.FogExp2(0x09121e, 0.011);

    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.3, 280);
    const entryStart = new THREE.Vector3(18.5, 1.8, 27.5);
    camera.position.copy(entryStart);

    const amb = new THREE.HemisphereLight(0x6c8eb5, 0x0b121c, 0.95);
    const moonLight = new THREE.DirectionalLight(0xbcd6ff, 1.55);
    moonLight.position.set(-15, 22, -18);
    const dawnLight = new THREE.DirectionalLight(0xffb860, 0.0);
    dawnLight.position.set(-28, 12, -55);
    scene.add(amb, moonLight, dawnLight);

    // Earliest dramatic 1920px stormShip painted sea & storm clouds relief
    const shipBgTex = H.loadSlideTexture('stormShip');
    const skyBackdrop = H.createGargantuaRelief(shipBgTex, 78, 44, {
      segX: 200,
      segY: 112,
      depth: 7.4,
      pomScale: 0.042,
      curveZ: 2.8,
      hdrGain: 1.24,
      animMode: 4,
      edgeFade: 0.08
    });
    skyBackdrop.position.set(0, 4.5, -26);
    scene.add(skyBackdrop);

    // Rising HDR Golden Dawn Sun + God-Rays behind horizon
    const dawnMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uCalm: { value: 0 }, uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uCalm; uniform float uTime; varying vec2 vUv;
        void main() {
          vec2 d = vUv - vec2(0.5, 0.42);
          float r = length(d);
          float sun = exp(-r * 6.5);
          float rays = 0.68 + 0.32 * sin(atan(d.y, d.x) * 12.0 + uTime * 0.5);
          float halo = exp(-r * 2.2) * rays;
          vec3 col = vec3(3.4, 2.2, 0.9) * sun + vec3(1.8, 0.95, 0.38) * halo * 0.72;
          gl_FragColor = vec4(col * uCalm, clamp((sun + halo) * uCalm, 0.0, 1.0));
        }
      `
    });
    const dawnSun = new THREE.Mesh(new THREE.PlaneGeometry(58, 42), dawnMat);
    dawnSun.position.set(-14, -1, -20);
    scene.add(dawnSun);

    // 4-Wave Gerstner Ocean Height Helper (CPU matches GPU for real-time ship buoyancy)
    function evalOceanHeight(x, z, t, calm) {
      const amp = 1.0 - calm * 0.62;
      return Math.sin(x * 0.16 + z * 0.11 + t * 2.1) * 1.15 * amp
           + Math.sin(x * -0.11 + z * 0.21 + t * 1.75) * 0.75 * amp
           + Math.cos(x * 0.29 - z * 0.18 + t * 2.8) * 0.42 * amp
           + Math.sin(x * 0.42 + z * 0.36 - t * 3.4) * 0.22 * amp;
    }

    const oceanUniforms = {
      uTex: { value: shipBgTex },
      uTime: { value: 0 },
      uCalm: { value: 0 },
      uLightning: { value: 0 },
      uSunDir: { value: new THREE.Vector3(-0.35, 0.22, -0.9).normalize() }
    };
    const oceanGeo = new THREE.PlaneGeometry(140, 85, 128, 96);
    oceanGeo.rotateX(-Math.PI * 0.5);
    const ocean = new THREE.Mesh(oceanGeo, new THREE.ShaderMaterial({
      transparent: true,
      uniforms: oceanUniforms,
      vertexShader: `
        uniform float uTime; uniform float uCalm;
        varying vec3 vWorldPos; varying float vCrest; varying vec3 vNormalW; varying vec2 vUv;
        float waveH(vec2 p, float t, float amp) {
          return sin(p.x * 0.16 + p.y * 0.11 + t * 2.1) * 1.15 * amp
               + sin(p.x * -0.11 + p.y * 0.21 + t * 1.75) * 0.75 * amp
               + cos(p.x * 0.29 - p.y * 0.18 + t * 2.8) * 0.42 * amp
               + sin(p.x * 0.42 + p.y * 0.36 - t * 3.4) * 0.22 * amp;
        }
        void main() {
          vUv = uv;
          vec3 p = position;
          float amp = 1.0 - uCalm * 0.62;
          float h = waveH(p.xz, uTime, amp);
          float hx = waveH(p.xz + vec2(0.4, 0.0), uTime, amp);
          float hz = waveH(p.xz + vec2(0.0, 0.4), uTime, amp);
          p.y += h;
          vCrest = h / max(0.3, 2.2 * amp);
          vNormalW = normalize(vec3(h - hx, 0.4, h - hz));
          vec4 wp = modelMatrix * vec4(p, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform sampler2D uTex; uniform float uTime; uniform float uCalm; uniform float uLightning; uniform vec3 uSunDir;
        varying vec3 vWorldPos; varying float vCrest; varying vec3 vNormalW; varying vec2 vUv;
        void main() {
          vec3 N = normalize(vNormalW);
          vec3 V = normalize(cameraPosition - vWorldPos);
          float fres = pow(1.0 - max(0.0, dot(N, V)), 3.0);

          vec2 seaUv = vec2(fract(vUv.x * 2.4 + uTime * 0.012), 0.04 + fract(vUv.y * 1.8) * 0.26);
          vec3 paintedSea = pow(max(texture2D(uTex, seaUv).rgb, 0.0), vec3(2.2)) * 0.72;

          vec3 deep = mix(vec3(0.03, 0.08, 0.14), paintedSea, 0.58);
          vec3 sky = mix(vec3(0.18, 0.28, 0.42) + vec3(0.55, 0.70, 0.95) * uLightning, vec3(0.95, 0.68, 0.34), uCalm);
          vec3 col = mix(deep, sky, fres * 0.78);
          float foam = smoothstep(0.42, 0.92, vCrest);
          col = mix(col, vec3(0.88, 0.93, 0.98), foam * (0.58 - uCalm * 0.28));

          vec3 H = normalize(uSunDir + V);
          float spec = pow(max(0.0, dot(N, H)), 64.0);
          col += vec3(3.0, 1.9, 0.88) * spec * uCalm * 1.45;

          float alpha = smoothstep(46.0, 14.0, abs(vWorldPos.z)) * smoothstep(68.0, 22.0, abs(vWorldPos.x));
          gl_FragColor = vec4(col, alpha * 0.92);
        }
      `
    }));
    ocean.position.set(0, -1.5, -2);
    scene.add(ocean);

    // True 3D Sculpted Sailing Ship with Eastern "克己" Vermilion Seal Main Sail
    const ship = new THREE.Group();
    const rawShipTex = (global.SLIDE_TEXTURES && global.SLIDE_TEXTURES.realShip)
      ? H.loadSlideTexture('realShip')
      : H.createHighResShipTexture();
    const srgbShipTex = rawShipTex.clone();
    srgbShipTex.colorSpace = THREE.SRGBColorSpace;
    srgbShipTex.needsUpdate = true;

    const kejiSailTex = H.createDetailedSailTexture();
    kejiSailTex.colorSpace = THREE.NoColorSpace; // Raw sRGB for shader pow(..., 2.2)

    function remapGeoUV(geo, u0, u1, v0, v1) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
      }
      uv.needsUpdate = true;
      return geo;
    }

    const hullMat = new THREE.MeshStandardMaterial({
      map: srgbShipTex,
      bumpMap: srgbShipTex,
      bumpScale: 0.09,
      roughness: 0.58,
      metalness: 0.10
    });
    const darkTimberMat = new THREE.MeshStandardMaterial({
      map: srgbShipTex,
      color: 0x6b4b35,
      roughness: 0.72
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xe2b254, metalness: 0.78, roughness: 0.28 });

    const hullGeo = new THREE.CylinderGeometry(1.58, 0.86, 8.8, 32, 16);
    hullGeo.rotateZ(Math.PI * 0.5);
    const hPos = hullGeo.attributes.position;
    for (let i = 0; i < hPos.count; i++) {
      const x = hPos.getX(i);
      let y = hPos.getY(i);
      let z = hPos.getZ(i);
      const bow = Math.max(0, 1 - Math.pow(x / 4.6, 2));
      z *= 0.78 * Math.sqrt(bow + 0.04);
      y = y > 0 ? y * 0.30 : y * 1.14;
      y += Math.pow(x / 4.4, 2) * 0.78;
      hPos.setXYZ(i, x, y, z);
    }
    hullGeo.computeVertexNormals();
    remapGeoUV(hullGeo, 0.26, 0.66, 0.12, 0.24);
    const hull = new THREE.Mesh(hullGeo, hullMat);
    hull.position.y = 0.65;
    ship.add(hull);

    const deckGeo = remapGeoUV(new THREE.BoxGeometry(7.2, 0.16, 1.9), 0.30, 0.62, 0.14, 0.20);
    const deck = new THREE.Mesh(deckGeo, darkTimberMat);
    deck.position.set(0, 1.05, 0);
    ship.add(deck);

    const cabinGeo = remapGeoUV(new THREE.BoxGeometry(2.35, 1.05, 1.82), 0.16, 0.24, 0.21, 0.30);
    const cabin = new THREE.Mesh(cabinGeo, hullMat);
    cabin.position.set(-2.55, 1.48, 0);
    const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 1.7, 0.75) });
    for (let w = -1; w <= 1; w++) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34), winMat);
      win.rotation.y = -Math.PI * 0.5;
      win.position.set(-3.73, 1.52, w * 0.48);
      ship.add(win);
    }
    const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.13, 3.9, 10), darkTimberMat);
    bowsprit.rotation.z = -Math.PI * 0.36;
    bowsprit.position.set(5.2, 2.1, 0);
    const keelFin = new THREE.Mesh(new THREE.BoxGeometry(0.35, 1.1, 0.22), darkTimberMat);
    keelFin.position.set(-4.35, 0.45, 0);
    ship.add(cabin, bowsprit, keelFin);

    // Eastern "克己" Vermilion-Seal Sails with Bamboo Battens
    const sailUniforms = {
      uTime: { value: 0 },
      uWind: { value: 1.0 },
      uCalm: { value: 0 },
      uLightning: { value: 0 },
      uTex: { value: rawShipTex },
      uKejiTex: { value: kejiSailTex }
    };
    function makeSailMat(isMain) {
      return new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: {
          uTime: sailUniforms.uTime,
          uWind: sailUniforms.uWind,
          uCalm: sailUniforms.uCalm,
          uLightning: sailUniforms.uLightning,
          uTex: sailUniforms.uTex,
          uKejiTex: sailUniforms.uKejiTex,
          uIsMain: { value: isMain ? 1.0 : 0.0 }
        },
        vertexShader: `
          uniform float uTime; uniform float uWind;
          varying vec2 vUv; varying float vShade;
          void main() {
            vUv = uv;
            vec3 p = position;
            float billow = sin(uv.y * 3.14159) * (0.55 + 0.35 * sin(uv.x * 3.14159));
            float flutter = sin(uv.y * 14.0 - uTime * (6.0 + 4.0 * uWind) + uv.x * 6.0) * 0.09 * uWind;
            p.x += billow * (0.80 + uWind * 0.35) + flutter;
            vShade = 0.76 + billow * 0.36;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uTex; uniform sampler2D uKejiTex;
          uniform float uCalm; uniform float uLightning; uniform float uIsMain;
          varying vec2 vUv; varying float vShade;
          void main() {
            vec2 sUv = vec2(0.395 + vUv.x * 0.105, 0.505 + vUv.y * 0.215);
            vec3 baseC = pow(max(texture2D(uTex, sUv).rgb, 0.0), vec3(2.2));
            vec3 kejiC = pow(max(texture2D(uKejiTex, vUv).rgb, 0.0), vec3(2.2));
            float batten = 0.88 + 0.12 * sin(vUv.y * 22.0);
            vec3 c = mix(baseC, kejiC, uIsMain * 0.88) * vShade * batten;
            vec3 env = mix(vec3(0.70, 0.80, 0.98) * (0.80 + uLightning * 1.25), vec3(1.42, 1.06, 0.72), uCalm);
            gl_FragColor = vec4(c * env, 1.0);
          }
        `
      });
    }
    const sailMatMain = makeSailMat(true);
    const sailMatSub = makeSailMat(false);

    const mastSpecs = [
      { x: 1.95, h: 5.7, sails: [{ y: 3.4, w: 2.35, sh: 2.1, main: false }, { y: 5.35, w: 1.55, sh: 1.4, main: false }] },
      { x: -0.3, h: 6.8, sails: [{ y: 3.9, w: 2.85, sh: 2.4, main: true },  { y: 6.05, w: 1.9,  sh: 1.6, main: false }] },
      { x: -2.6, h: 4.9, sails: [{ y: 3.3, w: 2.05, sh: 1.7, main: false }] }
    ];
    mastSpecs.forEach((m, idx) => {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.125, m.h, 12), darkTimberMat);
      mast.position.set(m.x, 1.0 + m.h * 0.5, 0);
      ship.add(mast);
      const nest = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.25, 0.28, 12), darkTimberMat);
      nest.position.set(m.x, 1.0 + m.h * 0.72, 0);
      ship.add(nest);
      m.sails.forEach(s => {
        const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, s.w * 1.12, 8), darkTimberMat);
        yard.rotation.x = Math.PI * 0.5;
        yard.position.set(m.x + 0.08, s.y + s.sh * 0.5, 0);
        ship.add(yard);
        const sailMesh = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.sh, 18, 18), s.main ? sailMatMain : sailMatSub);
        sailMesh.rotation.y = Math.PI * 0.5;
        sailMesh.position.set(m.x + 0.1, s.y, 0);
        ship.add(sailMesh);
      });
      if (idx === 1) {
        const pennant = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.28, 8, 2), new THREE.MeshBasicMaterial({ color: 0xd94832, side: THREE.DoubleSide }));
        pennant.position.set(m.x - 0.58, 1.0 + m.h - 0.15, 0);
        ship.add(pennant);
      }
    });

    const jibGeo = new THREE.BufferGeometry();
    jibGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([
      1.95, 6.2, 0,
      6.4, 2.75, 0,
      2.3, 2.4, 0
    ]), 3));
    jibGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0.5, 1, 1, 0, 0, 0]), 2));
    jibGeo.computeVertexNormals();
    ship.add(new THREE.Mesh(jibGeo, sailMatSub));

    const rigPts = [
      new THREE.Vector3(1.95, 6.5, 0), new THREE.Vector3(6.8, 2.9, 0),
      new THREE.Vector3(-0.3, 7.6, 0), new THREE.Vector3(1.95, 6.5, 0),
      new THREE.Vector3(-0.3, 7.6, 0), new THREE.Vector3(-2.6, 5.7, 0),
      new THREE.Vector3(-2.6, 5.7, 0), new THREE.Vector3(-4.0, 1.75, 0),
      new THREE.Vector3(1.95, 5.1, 0), new THREE.Vector3(1.95, 1.4, 0.9),
      new THREE.Vector3(1.95, 5.1, 0), new THREE.Vector3(1.95, 1.4, -0.9),
      new THREE.Vector3(-0.3, 5.9, 0), new THREE.Vector3(-0.3, 1.4, 1.05),
      new THREE.Vector3(-0.3, 5.9, 0), new THREE.Vector3(-0.3, 1.4, -1.05)
    ];
    ship.add(new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(rigPts),
      new THREE.LineBasicMaterial({ color: 0x3b3128, transparent: true, opacity: 0.78 })
    ));
    const bowLantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), winMat);
    bowLantern.position.set(4.35, 2.05, 0);
    const figurehead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), brassMat);
    figurehead.position.set(4.35, 1.45, 0);
    ship.add(bowLantern, figurehead);

    // 3D V-Shaped Bow Foam Wake attached to waterline
    const wakeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uCalm: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform float uTime; uniform float uCalm; varying vec2 vUv;
        void main() {
          float u = 1.0 - vUv.x;
          float dCenter = abs(vUv.y - 0.5);
          float armDist = abs(dCenter - u * 0.42);
          float arm = exp(-pow(armDist / (0.045 + u * 0.06), 2.0));
          float n = fbm3(vec3(vUv * vec2(8.0, 5.0) - vec2(uTime * 1.4, 0.0), uTime * 0.5));
          float fade = smoothstep(0.0, 0.14, vUv.x) * smoothstep(1.0, 0.72, vUv.x) * smoothstep(0.5, 0.12, dCenter);
          float a = arm * (0.45 + 0.75 * n) * fade * (0.55 + uCalm * 0.38);
          vec3 col = mix(vec3(0.82, 0.94, 1.08), vec3(1.45, 1.16, 0.76), uCalm * 0.65);
          gl_FragColor = vec4(col * a, clamp(a, 0.0, 1.0));
        }
      `
    });
    const wakeMesh = new THREE.Mesh(new THREE.PlaneGeometry(14, 7, 24, 12), wakeMat);
    wakeMesh.rotation.x = -Math.PI * 0.5;
    wakeMesh.position.set(-1.6, 0.22, 0);
    ship.add(wakeMesh);

    // Stern 3D Procrastination Anchor & Chain
    const anchorGroup = new THREE.Group();
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x4b5460, metalness: 0.85, roughness: 0.35 });
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 5.5, 8), ironMat);
    chain.position.y = -2.75;
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.12, 1.6, 10), ironMat);
    shank.position.y = -5.8;
    const fluke = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.11, 10, 20, Math.PI), ironMat);
    fluke.position.y = -6.0;
    fluke.rotation.z = Math.PI;
    anchorGroup.add(chain, shank, fluke);
    anchorGroup.position.set(-4.35, 1.35, 0);
    ship.add(anchorGroup);
    scene.add(ship);

    // True 3D Golden Breakout Ribbon ("3D 破框金色航迹光带") soaring from Ship to Golden Dawn
    const ribbonCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-10.0, -1.2, 2.0),
      new THREE.Vector3(-3.0, 0.2, 0.8),
      new THREE.Vector3(3.0, 1.8, -1.0),
      new THREE.Vector3(9.0, 5.4, -6.5),
      new THREE.Vector3(16.0, 11.5, -14.0)
    ]);
    function makeRibbonMat(coreBoost) {
      return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uReveal: { value: 0 }, uBoost: { value: coreBoost } },
        vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `
          uniform float uTime; uniform float uReveal; uniform float uBoost;
          varying vec2 vUv;
          void main() {
            float edge = uReveal * 1.15 - 0.05;
            float vis = smoothstep(edge + 0.08, edge - 0.10, vUv.x) * smoothstep(0.0, 0.15, uReveal);
            float flow = 0.65 + 0.35 * sin(vUv.x * 28.0 - uTime * 5.2);
            float tip = exp(-pow((vUv.x - uReveal) * 14.0, 2.0)) * 1.4;
            vec3 col = (vec3(2.8, 1.85, 0.68) * flow + vec3(3.4, 2.6, 1.5) * tip) * uBoost;
            gl_FragColor = vec4(col * vis, clamp(vis * uBoost, 0.0, 1.0));
          }
        `
      });
    }
    const ribbonMatCore = makeRibbonMat(1.0);
    const ribbonMatHalo = makeRibbonMat(0.38);
    const ribbonCore = new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 72, 0.22, 12, false), ribbonMatCore);
    const ribbonHalo = new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 72, 0.58, 12, false), ribbonMatHalo);
    scene.add(ribbonCore, ribbonHalo);

    // 600 Wind-Driven Rain / Sea-Spray Streaks (including near-lens droplets)
    const rCount = 600;
    const rPos = new Float32Array(rCount * 3);
    for (let i = 0; i < rCount; i++) {
      rPos[i * 3] = (Math.random() - 0.5) * 44;
      rPos[i * 3 + 1] = Math.random() * 24 - 2;
      rPos[i * 3 + 2] = i < 120 ? (10 + Math.random() * 14) : ((Math.random() - 0.5) * 32);
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    const rainMat = new THREE.PointsMaterial({
      size: 0.34,
      color: 0xb8d4f4,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      map: H.createGlowTexture('rgba(220,240,255,1)', 'rgba(150,195,245,0.45)', 'rgba(100,150,210,0)')
    });
    scene.add(new THREE.Points(rGeo, rainMat));

    let calmAnim = 0;
    let anchorDrop = 0;
    const camDesired = new THREE.Vector3();
    const camLook = new THREE.Vector3();

    return {
      scene,
      camera,
      post: { threshold: 0.66, bloom: 0.58, streak: 0.32, streakTint: new THREE.Color(1.02, 0.78, 0.46), exposure: 1.05, vignette: 0.30, caAmt: 0.0012 },
      onEnter() {
        camera.position.copy(entryStart);
      },
      update(dt, t, state, rig) {
        const snapped = !!(state && state.anchorSnapped);
        calmAnim += ((snapped ? 1 : 0) - calmAnim) * 0.04;
        anchorDrop += ((snapped ? 16.0 : 0) - anchorDrop) * 0.05;

        const lightning = (1.0 - calmAnim) * Math.pow(Math.max(0, Math.sin(t * 1.9) * Math.sin(t * 7.3)), 18.0);
        oceanUniforms.uTime.value = t;
        oceanUniforms.uCalm.value = calmAnim;
        oceanUniforms.uLightning.value = lightning;

        sailUniforms.uTime.value = t;
        sailUniforms.uWind.value = 1.0 - calmAnim * 0.42;
        sailUniforms.uCalm.value = calmAnim;
        sailUniforms.uLightning.value = lightning;

        wakeMat.uniforms.uTime.value = t;
        wakeMat.uniforms.uCalm.value = calmAnim;
        ribbonMatCore.uniforms.uTime.value = t;
        ribbonMatCore.uniforms.uReveal.value = calmAnim;
        ribbonMatHalo.uniforms.uTime.value = t;
        ribbonMatHalo.uniforms.uReveal.value = calmAnim;

        skyBackdrop.material.uniforms.uTime.value = t;
        skyBackdrop.material.uniforms.uState.value = calmAnim;
        skyBackdrop.material.uniforms.uFlash.value = lightning;
        skyBackdrop.material.uniforms.uMouse.value.set(rig.nx, rig.ny);

        const stormBg = new THREE.Color(0x070e18);
        const dawnBg = new THREE.Color(0x3a2a24);
        scene.background.copy(stormBg).lerp(dawnBg, calmAnim);
        scene.fog.color.copy(scene.background);
        dawnLight.intensity = calmAnim * 3.8;
        moonLight.intensity = (1 - calmAnim * 0.7) * (1.55 + lightning * 4.5);

        dawnMat.uniforms.uCalm.value = calmAnim;
        dawnMat.uniforms.uTime.value = t;
        dawnSun.position.y = -1 + calmAnim * 10;

        rainMat.opacity = 0.42 * (1 - calmAnim * 0.85);
        const rArr = rGeo.attributes.position.array;
        for (let i = 0; i < rCount; i++) {
          rArr[i * 3] -= 10.0 * dt;
          rArr[i * 3 + 1] -= 14.0 * dt;
          if (rArr[i * 3] < -22) rArr[i * 3] = 22;
          if (rArr[i * 3 + 1] < -2) rArr[i * 3 + 1] = 22;
        }
        rGeo.attributes.position.needsUpdate = true;

        // Real-time 3D Wave Buoyancy (pitch, roll, heave!)
        const shipX = calmAnim * 2.5;
        const hC = evalOceanHeight(shipX, 0, t, calmAnim) - 1.5;
        const hBow = evalOceanHeight(shipX + 3.4, 0, t, calmAnim) - 1.5;
        const hStern = evalOceanHeight(shipX - 3.4, 0, t, calmAnim) - 1.5;
        const hPort = evalOceanHeight(shipX, -1.3, t, calmAnim) - 1.5;
        const hStbd = evalOceanHeight(shipX, 1.3, t, calmAnim) - 1.5;

        ship.position.set(shipX, hC - 0.15, 0);
        ship.rotation.z = Math.atan2(hBow - hStern, 6.8) * 0.90;
        ship.rotation.x = Math.atan2(hPort - hStbd, 2.6) * 0.70;

        anchorGroup.position.y = 1.35 - anchorDrop;
        anchorGroup.rotation.z = anchorDrop * 0.08;

        // Dynamic Storm-to-Dawn Heroic Arc Camera Choreography
        const enterP = Math.min(1, rig.worldTime / 2.2);
        const enterEase = 1 - Math.pow(1 - enterP, 3);

        const stormX = 10.5 + Math.sin(t * 0.52) * 3.4;
        const stormY = 3.2 + Math.cos(t * 0.68) * 0.85;
        const stormZ = 20.5 + Math.cos(t * 0.42) * 1.8;

        const dawnX = -3.8 + Math.sin(t * 0.35) * 3.6;
        const dawnY = 5.4 + Math.cos(t * 0.28) * 0.7;
        const dawnZ = 18.2;

        const baseX = THREE.MathUtils.lerp(stormX, dawnX, calmAnim) + rig.orbitYaw * 7.5 + rig.nx * 2.0;
        const baseY = THREE.MathUtils.lerp(stormY, dawnY, calmAnim) + rig.orbitPitch * 4.0 - rig.ny * 1.0;
        const baseZ = THREE.MathUtils.lerp(stormZ, dawnZ, calmAnim);

        camDesired.set(
          THREE.MathUtils.lerp(entryStart.x, baseX, enterEase),
          THREE.MathUtils.lerp(entryStart.y, baseY, enterEase),
          THREE.MathUtils.lerp(entryStart.z, baseZ, enterEase)
        );
        camera.position.lerp(camDesired, enterP < 1 ? 0.13 : 0.07);
        camLook.set(
          THREE.MathUtils.lerp(shipX, shipX - 2.0, calmAnim),
          THREE.MathUtils.lerp(1.8, 3.2, calmAnim),
          THREE.MathUtils.lerp(-4.0, -8.5, calmAnim)
        );
        camera.lookAt(camLook);
      }
    };
  };
})(window);
