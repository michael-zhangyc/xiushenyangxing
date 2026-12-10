(function (global) {
  'use strict';

  const W = global.SLIDE_WORLDS = global.SLIDE_WORLDS || {};

  // =========================================================================
  // WORLD 6: 声音的波形图跳动的样子 — 1920px Audio-Wave HDR Relief, Ribbons & Zen Mirror Ripples
  // =========================================================================
  W[6] = function (THREE, H) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x04060d);

    const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.2, 220);
    camera.position.set(0, 0.8, 25);

    const waveTex = H.loadSlideTexture('audioWave');
    const waveRelief = H.createGargantuaRelief(waveTex, 48, 27, {
      segX: 200,
      segY: 112,
      depth: 6.4,
      pomScale: 0.042,
      curveZ: 2.2,
      hdrGain: 1.55,
      animMode: 5
    });
    waveRelief.position.set(0, 0, -2.5);
    scene.add(waveRelief);

    const ribbonCount = 7;
    const segs = 140;
    const ribbons = [];
    const colChaosA = new THREE.Color(2.5, 0.45, 0.85);
    const colChaosB = new THREE.Color(0.55, 1.85, 2.5);
    const colCalm = new THREE.Color(0.38, 1.75, 1.48);

    for (let r = 0; r < ribbonCount; r++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segs + 1) * 3), 3));
      const mat = new THREE.LineBasicMaterial({
        color: r % 2 === 0 ? colChaosA.clone() : colChaosB.clone(),
        transparent: true,
        opacity: 0.88,
        blending: THREE.AdditiveBlending
      });
      const line = new THREE.Line(geo, mat);
      line.position.z = 2.0 + r * 1.1;
      scene.add(line);
      ribbons.push({ geo, mat, idx: r });
    }

    const zenMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uCalm: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uCalm;
        varying vec2 vUv;
        void main() {
          vec2 p = (vUv - 0.5) * vec2(1.8, 1.0);
          float r = length(p);
          float ring = exp(-pow(fract(r * 4.5 - uTime * 0.25) - 0.5, 2.0) * 38.0) * exp(-r * 2.4);
          vec3 col = vec3(0.45, 1.85, 1.55) * ring * uCalm;
          gl_FragColor = vec4(col, ring * uCalm * 0.9);
        }
      `
    });
    const zenPlane = new THREE.Mesh(new THREE.PlaneGeometry(54, 30), zenMat);
    zenPlane.rotation.x = -Math.PI * 0.36;
    zenPlane.position.set(0, -3.5, 5.5);
    scene.add(zenPlane);

    const pCount = 500;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 42;
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 18;
      pPos[i * 3 + 2] = 1.5 + Math.random() * 11;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const spMat = new THREE.PointsMaterial({
      size: 0.36,
      color: 0x72f2d4,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      map: H.createGlowTexture('rgba(255,255,255,1)', 'rgba(130,245,220,0.65)', 'rgba(60,180,170,0)')
    });
    scene.add(new THREE.Points(pGeo, spMat));

    let calm = 0;

    return {
      scene,
      camera,
      post: { threshold: 0.62, bloom: 0.66, streak: 0.38, streakTint: new THREE.Color(0.45, 0.96, 0.88), exposure: 1.04, vignette: 0.32, caAmt: 0.0012 },
      update(dt, t, state, rig) {
        const isCalm = !!(state && state.waveCalm);
        calm += ((isCalm ? 1 : 0) - calm) * 0.045;

        const u = waveRelief.material.uniforms;
        u.uTime.value = t;
        u.uState.value = calm;
        u.uMouse.value.set(rig.nx, rig.ny);
        zenMat.uniforms.uTime.value = t;
        zenMat.uniforms.uCalm.value = calm;

        const speed = 1.0 + (1.0 - calm) * 5.0;
        ribbons.forEach(rb => {
          const arr = rb.geo.attributes.position.array;
          for (let i = 0; i <= segs; i++) {
            const k = i / segs;
            const x = (k - 0.5) * 40;
            const env = Math.sin(k * Math.PI);
            const chaosY = (Math.sin(x * 0.72 + t * speed + rb.idx) * 2.2
                          + Math.sin(x * 1.95 - t * speed * 1.35) * 1.05) * env;
            const calmY = Math.sin(x * 0.38 - t * 1.4 + rb.idx * 0.5) * 0.22 * env;
            arr[i * 3] = x;
            arr[i * 3 + 1] = THREE.MathUtils.lerp(chaosY, calmY, calm) - 0.5;
            arr[i * 3 + 2] = 0;
          }
          rb.geo.attributes.position.needsUpdate = true;
          rb.mat.color.copy(rb.idx % 2 === 0 ? colChaosA : colChaosB).lerp(colCalm, calm);
        });

        const zDist = 25 - calm * 2.2;
        const tx = rig.orbitYaw * 7 + rig.nx * 1.6;
        const ty = 0.8 + rig.orbitPitch * 4 - rig.ny * 1.0;
        camera.position.lerp(new THREE.Vector3(tx, ty, zDist), 0.07);
        camera.lookAt(0, 0, 0);
      }
    };
  };

  // =========================================================================
  // WORLD 7: 叁·践责星海 — Multi-Colored Pulsating/Beating Luminous Orb, Jets & 4 Scale Rings
  // =========================================================================
  W[7] = function (THREE, H) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x010207);

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 380);
    camera.position.set(0, 5.5, 16);

    const galTex = H.loadSlideTexture('galaxyRef');
    const bgGal = H.createGargantuaRelief(galTex, 140, 78, {
      segX: 64,
      segY: 36,
      depth: 5.0,
      curveZ: 9.0,
      hdrGain: 0.52,
      opacity: 0.72,
      edgeFade: 0.16
    });
    bgGal.position.set(0, 0, -64);
    scene.add(bgGal);

    const stars = H.createStarField(2800, 70, 210, ['#FFF8EC', '#F3C474', '#72C8FF', '#C49BFF', '#FF7AB8']);
    scene.add(stars);

    const galUniforms = {
      uTime: { value: 0 },
      uActiveScale: { value: 0 },
      uBeat: { value: 1.0 }
    };

    // Multi-colored Rhythmic Beating Central Plasma Orb + Volumetric Jets
    const orbJetMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: galUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform float uTime;
        uniform float uBeat;
        varying vec3 vWorldPos;

        vec3 palette(float t) {
          vec3 a = vec3(0.55, 0.50, 0.58);
          vec3 b = vec3(0.55, 0.50, 0.45);
          vec3 c = vec3(1.0, 1.0, 1.0);
          vec3 d = vec3(0.00, 0.33, 0.67);
          return a + b * cos(6.28318 * (c * t + d));
        }

        void main() {
          vec3 ro = cameraPosition;
          vec3 rd = normalize(vWorldPos - cameraPosition);
          vec3 pos = ro;
          vec3 accum = vec3(0.0);
          float alpha = 0.0;

          float b = length(cross(ro, rd));
          float pulseR = b / uBeat;
          float innerHot = exp(-pulseR * 2.4) * 2.4;
          float outerGlow = exp(-pulseR * 0.78) * 1.85;

          // Multi-color swirling cosmic orb core + jets
          for (int i = 0; i < 40; i++) {
            float t = float(i) * 0.65 + 2.0;
            pos = ro + rd * t;
            float r = length(pos);
            if (r < 3.2 * uBeat) {
              float n = fbm3(pos * 0.9 + vec3(uTime * 0.35, -uTime * 0.28, uTime * 0.2));
              vec3 hue = palette(n * 1.4 + uTime * 0.14 + pos.y * 0.15) * 3.2;
              float shell = exp(-pow(r / (1.8 * uBeat), 2.0)) * (0.45 + 0.55 * n);
              accum += (1.0 - alpha) * hue * shell * 0.32;
              alpha += (1.0 - alpha) * shell * 0.28;
            }
            float rCyl = length(pos.xz);
            float yAbs = abs(pos.y);
            float jetCone = 0.25 + yAbs * 0.14;
            if (yAbs > 1.0 && yAbs < 19.0 && rCyl < jetCone * 2.2) {
              float radial = exp(-pow(rCyl / jetCone, 2.0) * 2.8);
              float n = fbm3(vec3(pos.x * 1.3, pos.y * 0.45 - sign(pos.y) * uTime * 2.4, pos.z * 1.3));
              float fadeY = smoothstep(1.0, 2.8, yAbs) * smoothstep(19.0, 5.0, yAbs);
              vec3 jetCol = mix(vec3(0.75, 2.0, 3.0), vec3(2.8, 1.3, 2.4), yAbs / 19.0) * (0.85 + 0.3 * uBeat);
              float stepA = radial * fadeY * n * 0.26;
              accum += (1.0 - alpha) * jetCol * stepA;
              alpha += (1.0 - alpha) * stepA;
            }
          }

          vec3 rainbowRim = palette(atan(rd.y, rd.x) * 0.16 + uTime * 0.18) * outerGlow * 2.2;
          vec3 coreWhite = vec3(3.2, 2.8, 2.5) * innerHot * (0.75 + 0.25 * uBeat);
          vec3 col = coreWhite + rainbowRim + accum;
          gl_FragColor = vec4(col, clamp(outerGlow + alpha, 0.0, 1.0));
        }
      `
    });
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(95, 28, 28), orbJetMat));

    // 4 Concentric Luminous Scale Rings + Outward Beat Pulse Wave
    const ringPlaneMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: galUniforms,
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime;
        uniform float uActiveScale;
        uniform float uBeat;
        varying vec2 vUv;

        float ringGlow(float r, float targetR, float w) {
          return exp(-pow((r - targetR) / w, 2.0));
        }

        void main() {
          vec2 p = (vUv - 0.5) * 50.0;
          float r = length(p);
          float ang = atan(p.y, p.x);

          float radii[4];
          radii[0] = 5.4; radii[1] = 9.4; radii[2] = 14.2; radii[3] = 19.8;
          vec3 cols[4];
          cols[0] = vec3(2.8, 2.0, 0.95);
          cols[1] = vec3(0.65, 2.3, 1.85);
          cols[2] = vec3(0.75, 1.75, 2.9);
          cols[3] = vec3(2.15, 0.95, 2.8);

          vec3 sum = vec3(0.0);
          float aSum = 0.0;
          for (int i = 0; i < 4; i++) {
            float fi = float(i);
            float isSel = 1.0 - clamp(abs(fi - uActiveScale), 0.0, 1.0);
            float pulse = 0.72 + 0.35 * sin(ang * 2.0 - uTime * (1.2 - fi * 0.2) + fi) + 0.2 * (uBeat - 1.0);
            float g = ringGlow(r, radii[i], mix(0.18, 0.34, isSel));
            float boost = mix(0.38, 1.45, isSel) * pulse;
            sum += cols[i] * g * boost;
            aSum += g * boost;
          }
          // Outward colorful beat ripple
          float waveR = fract(uTime * 0.42) * 23.0;
          float wave = exp(-pow((r - waveR) * 1.4, 2.0)) * (1.0 - waveR / 23.0);
          sum += vec3(1.6, 1.1, 2.4) * wave * 0.75;
          gl_FragColor = vec4(sum, clamp(aSum + wave, 0.0, 1.0));
        }
      `
    });
    const ringsPlane = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), ringPlaneMat);
    ringsPlane.rotation.x = -Math.PI * 0.44;
    ringsPlane.rotation.y = 0.14;
    scene.add(ringsPlane);

    const gCount = 5000;
    const gPos = new Float32Array(gCount * 3);
    const gCol = new Float32Array(gCount * 3);
    const cInner = new THREE.Color(2.6, 1.9, 1.2);
    const cMid = new THREE.Color(1.0, 2.0, 2.4);
    const cOuter = new THREE.Color(2.0, 0.85, 2.4);
    const tmp = new THREE.Color();
    for (let i = 0; i < gCount; i++) {
      const tNorm = Math.pow(Math.random(), 0.75);
      const r = 2.4 + tNorm * 23.0;
      const arm = (i % 4) * (Math.PI * 0.5);
      const spin = r * 0.34;
      const scatter = (Math.random() - 0.5) * (0.6 + r * 0.08);
      const ang = arm + spin + scatter;
      gPos[i * 3] = Math.cos(ang) * r;
      gPos[i * 3 + 1] = (Math.random() - 0.5) * (1.3 - tNorm * 0.7);
      gPos[i * 3 + 2] = Math.sin(ang) * r;
      if (tNorm < 0.4) tmp.copy(cInner).lerp(cMid, tNorm / 0.4);
      else tmp.copy(cMid).lerp(cOuter, (tNorm - 0.4) / 0.6);
      gCol[i * 3] = tmp.r;
      gCol[i * 3 + 1] = tmp.g;
      gCol[i * 3 + 2] = tmp.b;
    }
    const gGeo = new THREE.BufferGeometry();
    gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
    gGeo.setAttribute('color', new THREE.BufferAttribute(gCol, 3));
    const galaxyPoints = new THREE.Points(gGeo, new THREE.PointsMaterial({
      size: 0.54,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      map: H.createGlowTexture('rgba(255,255,255,1)', 'rgba(255,235,200,0.65)', 'rgba(180,210,255,0)')
    }));
    scene.add(galaxyPoints);

    const scaleDists = [
      { dist: 14.5, y: 4.5 },
      { dist: 23.0, y: 8.5 },
      { dist: 33.5, y: 13.5 },
      { dist: 45.0, y: 19.0 }
    ];
    let smoothScale = 0;

    return {
      scene,
      camera,
      post: { threshold: 0.58, bloom: 0.76, streak: 0.44, streakTint: new THREE.Color(0.95, 0.82, 1.12), exposure: 1.04, vignette: 0.34, caAmt: 0.0014 },
      update(dt, t, state, rig) {
        const activeScale = (state && typeof state.galScaleIdx === 'number') ? state.galScaleIdx : 0;
        smoothScale += (activeScale - smoothScale) * 0.08;

        // Rhythmic multi-harmonic heartbeat pulsation
        const beat = 1.0 + 0.22 * Math.pow(Math.sin(t * 2.2), 4.0) + 0.08 * Math.sin(t * 4.4);
        galUniforms.uTime.value = t;
        galUniforms.uActiveScale.value = smoothScale;
        galUniforms.uBeat.value = beat;
        bgGal.material.uniforms.uTime.value = t;
        stars.rotation.y = t * 0.01;
        galaxyPoints.rotation.y = t * 0.05;

        const sc = scaleDists[activeScale] || scaleDists[0];
        const yaw = rig.orbitYaw + rig.nx * 0.18;
        const pitch = rig.orbitPitch - rig.ny * 0.12;
        camera.position.lerp(new THREE.Vector3(Math.sin(yaw) * sc.dist, sc.y + pitch * 14, Math.cos(yaw) * sc.dist), 0.06);
        camera.lookAt(0, 0, 0);
      }
    };
  };

  // =========================================================================
  // WORLD 8: 叁·慎言冻时 — 真 3D 呼啸竹简风暴、三维青玉浑天太极阵与“子弹时间”环绕镜头
  // =========================================================================
  W[8] = function (THREE, H) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090b10);
    scene.fog = new THREE.FogExp2(0x090b10, 0.012);

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 240);
    const entryStart = new THREE.Vector3(5.5, 2.8, 15.0);
    camera.position.copy(entryStart);

    // Classical Chinese Ancient Ink-Wash Landscape Backdrop pushed deeper (Z = -44)
    const inkTex = H.loadSlideTexture('inkMountain');
    const inkSchTex = H.loadSlideTexture('inkScholar');
    const ancientMat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTexA: { value: inkTex },
        uTexB: { value: inkSchTex },
        uTime: { value: 0 },
        uFreeze: { value: 0 }
      },
      vertexShader: `
        uniform sampler2D uTexA;
        uniform float uTime;
        uniform float uFreeze;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 c = texture2D(uTexA, uv).rgb;
          float ink = 1.0 - dot(c, vec3(0.299, 0.587, 0.114));
          vec3 p = position;
          p.z += ink * 7.5 + (uv.x - 0.5) * (uv.x - 0.5) * 6.0;
          p.z += sin(uv.x * 6.0 + uTime * (1.2 - uFreeze * 0.8)) * 0.22;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform sampler2D uTexA;
        uniform sampler2D uTexB;
        uniform float uTime;
        uniform float uFreeze;
        varying vec2 vUv;
        void main() {
          vec2 drift = vec2(uTime * 0.012 * (1.0 - uFreeze), 0.0);
          vec3 cA = texture2D(uTexA, clamp(vUv, 0.002, 0.998)).rgb;
          vec3 cB = texture2D(uTexB, clamp(vUv, 0.002, 0.998)).rgb;
          float ink = dot(mix(cA, cB, 0.35), vec3(0.299, 0.587, 0.114));
          float clouds = fbm3(vec3(vUv * 4.5 + drift, uTime * 0.04));

          vec3 stormInk = mix(vec3(0.04, 0.05, 0.08), vec3(0.24, 0.25, 0.32), ink)
                        + vec3(0.16, 0.07, 0.06) * clouds * (1.0 - uFreeze);
          vec3 jadeInk  = mix(vec3(0.05, 0.14, 0.13), vec3(0.32, 0.56, 0.50), ink)
                        + vec3(0.08, 0.22, 0.18) * clouds;
          vec3 col = mix(stormInk, jadeInk, uFreeze);

          float fade = smoothstep(0.0, 0.15, vUv.y) * smoothstep(1.0, 0.82, vUv.y);
          gl_FragColor = vec4(col, fade * 0.92);
        }
      `
    });
    const ancientBg = new THREE.Mesh(new THREE.PlaneGeometry(115, 64, 128, 72), ancientMat);
    ancientBg.position.set(0, 3.5, -44);
    scene.add(ancientBg);

    // Mid-depth 3D Storm Cloud Layers (Z = -22, -10) for foreground-to-background depth separation
    const stormMistMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 }, uFreeze: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform float uTime; uniform float uFreeze; varying vec2 vUv;
        void main() {
          float n = fbm3(vec3(vUv * vec2(3.4, 2.0) + vec2(uTime * 0.05 * (1.0 - uFreeze), 0.0), uTime * 0.04));
          float mask = smoothstep(0.54, 0.12, length(vUv - 0.5));
          vec3 sCol = vec3(0.18, 0.12, 0.14);
          vec3 jCol = vec3(0.14, 0.34, 0.30);
          gl_FragColor = vec4(mix(sCol, jCol, uFreeze), smoothstep(0.32, 0.78, n) * mask * 0.36);
        }
      `
    });
    [-22, -10].forEach((mz, idx) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(58, 22), stormMistMat);
      m.position.set(idx === 0 ? -6 : 6, -1.5 + idx * 1.4, mz);
      scene.add(m);
    });

    // Classical Ink-Water Mirror Floor extending beneath camera (Y = -6.8)
    const inkWaterUniforms = { uTime: { value: 0 }, uFreeze: { value: 0 } };
    const inkWater = new THREE.Mesh(
      new THREE.PlaneGeometry(150, 150, 1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        uniforms: inkWaterUniforms,
        vertexShader: `
          varying vec3 vPosW;
          void main() {
            vec4 wp = modelMatrix * vec4(position, 1.0);
            vPosW = wp.xyz;
            gl_Position = projectionMatrix * viewMatrix * wp;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uFreeze;
          varying vec3 vPosW;
          void main() {
            float r = length(vPosW.xz);
            float ang = atan(vPosW.z, vPosW.x);
            float rip = exp(-pow(fract(r * 0.18 - uTime * 0.25 * (1.0 - uFreeze * 0.7)) - 0.5, 2.0) * 32.0);
            float oct = exp(-pow(fract(r * 0.12) - 0.5, 2.0) * 60.0) * 0.45
                      + smoothstep(0.992, 0.999, abs(cos(ang * 4.0))) * 0.35;
            vec3 stormWater = vec3(0.22, 0.20, 0.26) * rip + vec3(0.45, 0.16, 0.14) * oct;
            vec3 jadeWater  = vec3(0.28, 0.88, 0.74) * rip + vec3(0.35, 0.95, 0.78) * oct;
            vec3 col = mix(stormWater, jadeWater, uFreeze);
            float dist = smoothstep(56.0, 5.0, r);
            gl_FragColor = vec4(col, dist * 0.62);
          }
        `
      })
    );
    inkWater.rotation.x = -Math.PI * 0.5;
    inkWater.position.y = -6.8;
    scene.add(inkWater);

    // 28 True 3D Perspective-Tilted Rumor Plaques ("3D 实体流言牌" — NOT flat Sprites!)
    const rumorTexts = [
      '“听说隔壁院出大事了！”', '“快转发！不然删了！”', '“先骂了再说！”', '“肯定是他干的”',
      '“绝对真实，内部消息”', '“大家一起去冲评论区”', '“晒一下我的顶配生活”', '“曝光他个人信息！”',
      '“未经核实但看着像真的”', '“这届大学生太浮躁了”', '“速看！全校疯传”', '“别问，跟风就对了”'
    ];
    const plaqueTexPool = rumorTexts.map(txt => H.createTextTexture(txt, {
      width: 560, height: 112,
      font: '400 34px "STKaiti", "华文楷体", serif',
      color: '#FCE4D8',
      bg: 'rgba(20, 14, 14, 0.88)',
      border: 'rgba(205, 88, 68, 0.88)',
      glow: 'rgba(205, 88, 68, 0.55)'
    }));

    const plaqueGeo = new THREE.BoxGeometry(6.6, 1.28, 0.16);
    const strikeGeo = new THREE.BoxGeometry(7.2, 0.11, 0.22);
    const edgeStormCol = new THREE.Color(0xc2432f);
    const edgeFreezeCol = new THREE.Color(0x45b89a);
    const rumorCards = [];

    for (let i = 0; i < 28; i++) {
      const tex = plaqueTexPool[i % plaqueTexPool.length];
      const faceMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.94 });
      const edgeMat = new THREE.MeshBasicMaterial({ color: edgeStormCol.clone(), transparent: true, opacity: 0.92 });
      const mesh = new THREE.Mesh(plaqueGeo, [edgeMat, edgeMat, edgeMat, edgeMat, faceMat, faceMat]);

      const ang = (i / 28) * Math.PI * 2 * 2.4 + Math.random() * 0.4;
      const rad = 4.8 + (i % 5) * 2.4 + Math.random() * 1.4;
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad * 0.54 + 0.4;
      const z = -52 + (i / 28) * 70;
      mesh.position.set(x, y, z);

      const baseRotY = -Math.atan2(x, 18) * 0.65 + (Math.random() - 0.5) * 0.35;
      const baseRotX = (y * 0.04) + (Math.random() - 0.5) * 0.38;
      const baseRotZ = (Math.random() - 0.5) * 0.28;
      mesh.rotation.set(baseRotX, baseRotY, baseRotZ);

      const strikeMat = new THREE.MeshBasicMaterial({ color: 0x6fffe0, transparent: true, opacity: 0.0 });
      const strike = new THREE.Mesh(strikeGeo, strikeMat);
      strike.rotation.z = 0.11;
      mesh.add(strike);

      scene.add(mesh);
      rumorCards.push({
        mesh, faceMat, edgeMat, strikeMat,
        baseRotX, baseRotY, baseRotZ,
        wobblePhase: Math.random() * Math.PI * 2,
        tumbleSpeed: 1.4 + Math.random() * 1.6,
        speed: 6.2 + Math.random() * 6.4
      });
    }

    // True 3D Multi-Axis Gyroscopic Jade Armillary Sphere ("三维立体交叉青玉浑天太极阵")
    const taijiGroup = new THREE.Group();
    taijiGroup.position.set(0, 0.5, -2.0);

    const ring1Mat = new THREE.MeshBasicMaterial({ color: 0x5bd1b2, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const ring2Mat = new THREE.MeshBasicMaterial({ color: 0xf3c474, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const ring3Mat = new THREE.MeshBasicMaterial({ color: 0x9efce6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.11, 16, 96), ring1Mat);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(5.6, 0.09, 16, 96), ring2Mat);
    const ring3 = new THREE.Mesh(new THREE.TorusGeometry(4.7, 0.08, 16, 96), ring3Mat);
    ring1.rotation.x = 0.42;
    ring2.rotation.y = 0.78;
    ring3.rotation.set(-0.62, 0.52, 0.35);

    const taijiWheel = new THREE.Mesh(
      new THREE.PlaneGeometry(7.8, 7.8),
      new THREE.MeshBasicMaterial({
        map: H.createTaijiTexture(),
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );

    const shockMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 }, uFreeze: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime; uniform float uFreeze; varying vec2 vUv;
        void main() {
          float r = length(vUv - 0.5) * 2.0;
          float wave = exp(-pow((r - 0.72) * 14.0, 2.0));
          float pulse = 0.75 + 0.25 * sin(uTime * 3.0);
          gl_FragColor = vec4(vec3(0.45, 2.25, 1.85) * wave * pulse * uFreeze, wave * uFreeze);
        }
      `
    });
    const shockPlaneXY = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), shockMat);
    const shockPlaneXZ = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), shockMat);
    shockPlaneXZ.rotation.x = Math.PI * 0.5;

    const mantraTex = H.createTextTexture('先核实 · 再判断 · 理性发声', {
      width: 680, height: 120,
      font: '400 44px "STXingkai", "华文行楷", serif',
      color: '#A7FBE3',
      bg: 'rgba(8, 22, 22, 0.86)',
      border: 'rgba(91, 209, 178, 0.92)',
      glow: 'rgba(91, 209, 178, 0.8)'
    });
    const mantraSp = new THREE.Sprite(new THREE.SpriteMaterial({ map: mantraTex, transparent: true, opacity: 0.0, depthWrite: false }));
    mantraSp.scale.set(10.5, 1.85, 1);
    mantraSp.position.set(0, 0, 1.8);

    taijiGroup.add(ring1, ring2, ring3, taijiWheel, shockPlaneXY, shockPlaneXZ, mantraSp);
    scene.add(taijiGroup);

    let freezeAnim = 0;
    let bulletPhase = 0;
    const camDesired = new THREE.Vector3();

    return {
      scene,
      camera,
      post: { threshold: 0.65, bloom: 0.54, streak: 0.28, streakTint: new THREE.Color(0.42, 0.94, 0.80), exposure: 1.04, vignette: 0.34, caAmt: 0.0010 },
      onEnter() {
        camera.position.copy(entryStart);
      },
      update(dt, t, state, rig) {
        const frozen = !!(state && state.bulletFrozen);
        freezeAnim += ((frozen ? 1 : 0) - freezeAnim) * 0.06;
        if (frozen) bulletPhase += dt * 0.72;

        ancientMat.uniforms.uTime.value = t;
        ancientMat.uniforms.uFreeze.value = freezeAnim;
        stormMistMat.uniforms.uTime.value = t;
        stormMistMat.uniforms.uFreeze.value = freezeAnim;
        inkWaterUniforms.uTime.value = t;
        inkWaterUniforms.uFreeze.value = freezeAnim;
        shockMat.uniforms.uTime.value = t;
        shockMat.uniforms.uFreeze.value = freezeAnim;

        const moveFactor = Math.max(0, 1.0 - freezeAnim * 1.15);
        rumorCards.forEach(rc => {
          rc.mesh.position.z += dt * rc.speed * moveFactor;
          if (rc.mesh.position.z > 18) {
            rc.mesh.position.z = -52;
            const ang = Math.random() * Math.PI * 2;
            const rad = 4.8 + Math.random() * 11.2;
            rc.mesh.position.x = Math.cos(ang) * rad;
            rc.mesh.position.y = Math.sin(ang) * rad * 0.54 + 0.4;
            rc.baseRotY = -Math.atan2(rc.mesh.position.x, 18) * 0.65 + (Math.random() - 0.5) * 0.35;
          }

          if (moveFactor > 0.001) {
            rc.wobblePhase += dt * rc.tumbleSpeed * moveFactor;
          }
          rc.mesh.rotation.set(
            rc.baseRotX + Math.sin(rc.wobblePhase) * 0.16,
            rc.baseRotY + Math.cos(rc.wobblePhase * 0.8) * 0.20,
            rc.baseRotZ + Math.sin(rc.wobblePhase * 1.1) * 0.12
          );

          const distEye = Math.hypot(rc.mesh.position.x, rc.mesh.position.y - 0.5);
          const clearCenter = frozen ? Math.min(1, Math.max(0.24, distEye / 7.5)) : 1.0;
          rc.faceMat.opacity = (1.0 - freezeAnim * 0.36) * clearCenter;
          rc.edgeMat.opacity = (0.92 - freezeAnim * 0.30) * clearCenter;
          rc.edgeMat.color.copy(edgeStormCol).lerp(edgeFreezeCol, freezeAnim);
          rc.strikeMat.opacity = freezeAnim * 0.94 * clearCenter;
        });

        // 3D Gyroscopic Armillary Rotation
        ring1Mat.opacity = freezeAnim * 0.88;
        ring2Mat.opacity = freezeAnim * 0.82;
        ring3Mat.opacity = freezeAnim * 0.78;
        ring1.rotation.x = 0.42 + t * 0.38;
        ring1.rotation.y = t * 0.22;
        ring2.rotation.y = 0.78 - t * 0.44;
        ring2.rotation.z = t * 0.18;
        ring3.rotation.x = -0.62 + t * 0.31;
        ring3.rotation.z = 0.35 - t * 0.48;

        taijiWheel.material.opacity = freezeAnim * 0.88;
        taijiWheel.rotation.z = t * 0.30;
        taijiWheel.rotation.y = Math.sin(t * 0.5) * 0.28;
        mantraSp.material.opacity = freezeAnim;

        // Cinematic Entry + Storm Sway vs. Matrix Bullet-Time Wide 3D Orbit
        const enterP = Math.min(1, rig.worldTime / 1.8);
        const enterEase = 1 - Math.pow(1 - enterP, 3);

        const bulletYaw = Math.sin(bulletPhase) * 0.52; // ±30° sweep around suspended plaques
        const orbitYaw = bulletYaw * freezeAnim + rig.orbitYaw * 0.9 + rig.nx * 0.20;
        const orbitPitch = rig.orbitPitch * 0.7 - rig.ny * 0.12;
        const radius = 24.5;

        const baseX = Math.sin(orbitYaw) * radius + Math.sin(t * 0.75) * 2.8 * (1.0 - freezeAnim);
        const baseY = 1.2 + Math.sin(bulletPhase * 0.7) * 2.4 * freezeAnim
                          + Math.cos(t * 0.55) * 1.1 * (1.0 - freezeAnim)
                          + orbitPitch * 11.0;
        const baseZ = -2.0 + Math.cos(orbitYaw) * radius;

        camDesired.set(
          THREE.MathUtils.lerp(entryStart.x, baseX, enterEase),
          THREE.MathUtils.lerp(entryStart.y, baseY, enterEase),
          THREE.MathUtils.lerp(entryStart.z, baseZ, enterEase)
        );
        camera.position.lerp(camDesired, enterP < 1 ? 0.14 : 0.07);
        camera.lookAt(0, 0.5, -2.0);
      }
    };
  };

  // =========================================================================
  // WORLD 9: 肆·知行长廊 — 中式书院飞檐朱漆牌坊门、鎏金匾额、宫灯穿云与 S 型仰视穿门运镜
  // =========================================================================
  W[9] = function (THREE, H) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xebe2d0);
    scene.fog = new THREE.FogExp2(0xebe2d0, 0.011);

    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.2, 240);
    const entryStart = new THREE.Vector3(-4.8, 0.9, 25.5);
    camera.position.copy(entryStart);

    scene.add(new THREE.AmbientLight(0xfff5e4, 1.25));
    const sun = new THREE.DirectionalLight(0xffdfb0, 1.9);
    sun.position.set(16, 26, -35);
    scene.add(sun);

    const doorBgTex = H.loadSlideTexture('cloudDoors');
    const bgSky = H.createGargantuaRelief(doorBgTex, 145, 82, {
      segX: 64,
      segY: 36,
      depth: 4.0,
      hdrGain: 1.18,
      animMode: 6,
      fogColor: new THREE.Color(0xefe6d4),
      fogStrength: 0.18
    });
    bgSky.position.set(0, 14, -105);
    scene.add(bgSky);

    // Carved Marble-Stone Staircase + Continuous Sloped Handrails Ascending along -Z
    const stoneMat = new THREE.MeshStandardMaterial({
      map: H.createCarvedStoneTexture(),
      roughness: 0.45,
      metalness: 0.08
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xe6b85c,
      roughness: 0.28,
      metalness: 0.72,
      emissive: 0x614210,
      emissiveIntensity: 0.25
    });
    const redPillarMat = new THREE.MeshStandardMaterial({ color: 0x731d16, roughness: 0.32, metalness: 0.12 });
    const roofTileMat = new THREE.MeshStandardMaterial({ color: 0x232730, roughness: 0.38, metalness: 0.22 });
    const lanternSilkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.45, 0.68, 0.24) });
    const railSlope = Math.atan2(0.44, 3.0);

    for (let i = 0; i < 26; i++) {
      const z = 12 - i * 3.0;
      const y = -3.4 + i * 0.44;
      const step = new THREE.Mesh(new THREE.BoxGeometry(8.8, 0.55, 2.9), stoneMat);
      step.position.set(0, y, z);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.10, 0.16), goldMat);
      trim.position.set(0, y + 0.26, z + 1.42);
      const postL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.42), stoneMat);
      postL.position.set(-4.5, y + 0.75, z);
      const postR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.42), stoneMat);
      postR.position.set(4.5, y + 0.75, z);
      scene.add(step, trim, postL, postR);

      if (i < 25) {
        [-4.5, 4.5].forEach(rx => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 3.15), stoneMat);
          rail.position.set(rx, y + 1.56, z - 1.5);
          rail.rotation.x = railSlope;
          scene.add(rail);
        });
      }
    }

    // 5 Chinese Flying-Eave Academy Gateways with Inscribed Plaques & Hanging Lanterns
    const realDoorTex = (global.SLIDE_TEXTURES && global.SLIDE_TEXTURES.realDoor)
      ? H.loadSlideTexture('realDoor').clone()
      : H.createDoorPanelTexture();
    realDoorTex.colorSpace = THREE.SRGBColorSpace;
    realDoorTex.needsUpdate = true;
    const doorLeafMat = new THREE.MeshStandardMaterial({
      map: realDoorTex,
      bumpMap: realDoorTex,
      bumpScale: 0.09,
      roughness: 0.44,
      metalness: 0.16
    });
    const portalGlowMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          vec2 p = vUv - 0.5;
          float r = length(p);
          float swirl = sin(r * 16.0 - uTime * 2.8 + atan(p.y, p.x) * 2.0) * 0.5 + 0.5;
          float mask = smoothstep(0.62, 0.08, r);
          vec3 col = mix(vec3(1.2, 0.85, 0.42), vec3(2.8, 2.3, 1.5), swirl);
          gl_FragColor = vec4(col, mask * (0.42 + 0.26 * swirl));
        }
      `
    });

    function makeSplitDoorGeo(w, h, d, uMin, uMax) {
      const geo = new THREE.BoxGeometry(w, h, d);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setX(i, uMin + uv.getX(i) * (uMax - uMin));
      }
      uv.needsUpdate = true;
      return geo;
    }

    const gateTitles = ['每日一省', '每周一改', '每月一行', '持恒践行', '知行致远'];
    const doorways = [];

    for (let p = 0; p < 5; p++) {
      const z = 2 - p * 16;
      const y = -1.8 + p * 2.35;
      const dg = new THREE.Group();
      dg.position.set(0, y, z);

      // Vermilion-lacquered timber pillars on carved white marble drum bases
      [-4.15, 4.15].forEach(px => {
        const plinth1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 1.5), stoneMat);
        plinth1.position.set(px, 0.18, 0);
        const drumBase = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, 0.55, 16), stoneMat);
        drumBase.position.set(px, 0.62, 0);
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.53, 8.4, 24), redPillarMat);
        pillar.position.set(px, 5.0, 0);
        const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.07, 10, 24), goldMat);
        neckRing.rotation.x = Math.PI * 0.5;
        neckRing.position.set(px, 8.95, 0);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.45, 1.35), goldMat);
        cap.position.set(px, 9.35, 0);
        dg.add(plinth1, drumBase, pillar, neckRing, cap);
      });

      // Golden Dougong (斗拱) brackets + Vermilion Architrave + Double-Tiered Chinese Flying-Eave Roof
      [-3.6, -1.8, 0, 1.8, 3.6].forEach(dx => {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.52, 1.65), goldMat);
        bracket.position.set(dx, 9.48, 0);
        dg.add(bracket);
      });

      const beamMain = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.0, 1.45), redPillarMat);
      beamMain.position.set(0, 10.1, 0);
      const eaveLow = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.50, 3.3), roofTileMat);
      eaveLow.position.set(0, 11.1, 0);
      const eaveHigh = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.65, 2.1), roofTileMat);
      eaveHigh.position.set(0, 11.6, 0);
      const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.28, 0.36), goldMat);
      ridgeBeam.position.set(0, 12.05, 0);
      dg.add(beamMain, eaveLow, eaveHigh, ridgeBeam);

      [-5.7, 5.7].forEach(fx => {
        const chiwen = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.64, 6), goldMat);
        chiwen.position.set(fx, 12.3, 0);
        dg.add(chiwen);
      });

      // 4 Sculpted Upturned Flying-Eave Corners (飞檐翘角)
      [[-6.4, 1.1, -1, 1], [6.4, 1.1, 1, 1], [-6.4, -1.1, -1, -1], [6.4, -1.1, 1, -1]].forEach(([ex, ez, sx, sz]) => {
        const spur = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.24, 0.72), roofTileMat);
        spur.position.set(ex, 11.65, ez);
        spur.rotation.z = sx * 0.30;
        spur.rotation.y = sx * sz * -0.18;
        dg.add(spur);
      });

      // 3D Inscribed Golden-Bordered Plaque ("匾额")
      const pTex = H.createTextTexture(gateTitles[p], {
        width: 480, height: 132,
        font: '400 54px "STXingkai", "华文行楷", serif',
        color: '#FFE3A3',
        bg: '#161210',
        border: '#F3C474',
        glow: 'rgba(243, 196, 116, 0.55)'
      });
      const pFaceMat = new THREE.MeshBasicMaterial({ map: pTex });
      const plaque = new THREE.Mesh(
        new THREE.BoxGeometry(4.6, 1.25, 0.22),
        [goldMat, goldMat, goldMat, goldMat, pFaceMat, goldMat]
      );
      plaque.position.set(0, 10.35, 0.92);
      dg.add(plaque);

      // 2 Swaying Red-Gold Academy Lanterns under Outer Eaves
      const lanterns = [];
      [-5.4, 5.4].forEach(lx => {
        const lPivot = new THREE.Group();
        lPivot.position.set(lx, 10.85, 0.5);
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), goldMat);
        cord.position.y = -0.36;
        const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.22, 6), goldMat);
        lCap.position.y = -0.78;
        const lBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.64, 6), lanternSilkMat);
        lBody.position.y = -1.18;
        const lTassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 0.36, 6), redPillarMat);
        lTassel.position.y = -1.68;
        lPivot.add(cord, lCap, lBody, lTassel);
        dg.add(lPivot);
        lanterns.push(lPivot);
      });

      // Hinged Left & Right Physical 3D Door Leaves mapped with realDoor halves
      const leafGeoL = makeSplitDoorGeo(3.55, 8.9, 0.26, 0.0, 0.496);
      leafGeoL.translate(1.775, 4.45, 0);
      const pivotL = new THREE.Group();
      pivotL.position.set(-3.55, 0.2, 0);
      pivotL.add(new THREE.Mesh(leafGeoL, doorLeafMat));

      const leafGeoR = makeSplitDoorGeo(3.55, 8.9, 0.26, 0.504, 1.0);
      leafGeoR.translate(-1.775, 4.45, 0);
      const pivotR = new THREE.Group();
      pivotR.position.set(3.55, 0.2, 0);
      pivotR.add(new THREE.Mesh(leafGeoR, doorLeafMat));

      const portal = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 9.0), portalGlowMat);
      portal.position.set(0, 4.6, -0.35);

      dg.add(pivotL, pivotR, portal);
      scene.add(dg);
      doorways.push({ group: dg, pivotL, pivotR, lanterns, z, idx: p, curAng: 0.12 });
    }

    // Soft Volumetric Flanking Clouds + Foreground Crossing Cloud Wisps
    const cloudMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        ${H.NOISE_GLSL}
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float n = fbm3(vec3(vUv * 3.2 + vec2(uTime * 0.04, 0.0), 1.0));
          float mask = smoothstep(0.55, 0.1, length(vUv - 0.5));
          gl_FragColor = vec4(vec3(0.98, 0.95, 0.88), smoothstep(0.28, 0.72, n) * mask * 0.55);
        }
      `
    });
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const cp = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), cloudMat);
      cp.position.set(side * (10.5 + (i % 3) * 2.5), -1.0 + i * 0.7, 6 - i * 5.0);
      scene.add(cp);
    }
    for (let c = 0; c < 6; c++) {
      const side = c % 2 === 0 ? -1 : 1;
      const wisp = new THREE.Mesh(new THREE.PlaneGeometry(12, 6.5), cloudMat);
      wisp.position.set(side * 3.8, 1.2 + c * 1.5, 8 - c * 12);
      scene.add(wisp);
    }

    // 800 Ascending Golden Dust Motes
    const dCount = 800;
    const dPos = new Float32Array(dCount * 3);
    for (let i = 0; i < dCount; i++) {
      dPos[i * 3] = (Math.random() - 0.5) * 26;
      dPos[i * 3 + 1] = -3 + Math.random() * 22;
      dPos[i * 3 + 2] = 14 - Math.random() * 84;
    }
    const dGeo = new THREE.BufferGeometry();
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    scene.add(new THREE.Points(dGeo, new THREE.PointsMaterial({
      size: 0.40,
      color: 0xffdf9a,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      map: H.createGlowTexture('rgba(255,252,235,1)', 'rgba(255,220,145,0.6)', 'rgba(255,180,90,0)')
    })));

    // S-Curve Weaving Perspective Stops with Upward Heroic Gaze
    const stops = [
      { pos: new THREE.Vector3(1.55, 2.0, 17.5),   look: new THREE.Vector3(-0.4, 4.2, -24) },
      { pos: new THREE.Vector3(-1.65, 4.3, -1.5),  look: new THREE.Vector3(0.4, 6.8, -44) },
      { pos: new THREE.Vector3(1.50, 6.9, -19.5),  look: new THREE.Vector3(-0.3, 9.5, -62) },
      { pos: new THREE.Vector3(-0.65, 10.0, -38.5), look: new THREE.Vector3(0.0, 12.6, -84) }
    ];
    const camPos = new THREE.Vector3().copy(entryStart);
    const camLook = new THREE.Vector3().copy(stops[0].look);
    const camDesired = new THREE.Vector3();

    return {
      scene,
      camera,
      post: { threshold: 0.78, bloom: 0.46, streak: 0.28, streakTint: new THREE.Color(1.04, 0.88, 0.58), exposure: 1.03, vignette: 0.20, caAmt: 0.0010, lightMode: true },
      onEnter() {
        camPos.copy(entryStart);
        camera.position.copy(entryStart);
      },
      update(dt, t, state, rig) {
        portalGlowMat.uniforms.uTime.value = t;
        cloudMat.uniforms.uTime.value = t;
        bgSky.material.uniforms.uTime.value = t;
        bgSky.material.uniforms.uFlash.value = rig.flash;

        const step = (state && typeof state.corrStep === 'number') ? state.corrStep : 0;

        // Physically swing open the 3D double doors + sway academy lanterns
        doorways.forEach(dw => {
          const dist = Math.abs(camPos.z - dw.z);
          const targetAng = (dw.idx <= step || dist < 14) ? 1.38 : 0.16;
          dw.curAng += (targetAng - dw.curAng) * 0.06;
          dw.pivotL.rotation.y = -dw.curAng;
          dw.pivotR.rotation.y = dw.curAng;
          dw.lanterns.forEach((lp, li) => {
            lp.rotation.z = Math.sin(t * 1.4 + dw.idx + li * 0.7) * 0.08;
          });
        });

        const arr = dGeo.attributes.position.array;
        for (let i = 0; i < dCount; i++) {
          arr[i * 3 + 1] += 0.45 * dt;
          if (arr[i * 3 + 1] > 19) arr[i * 3 + 1] = -3;
        }
        dGeo.attributes.position.needsUpdate = true;

        const stop = stops[step] || stops[0];
        const enterP = Math.min(1, rig.worldTime / 2.2);
        const enterEase = 1 - Math.pow(1 - enterP, 3);
        const autoX = Math.sin(t * 0.42) * 1.55;
        const autoY = Math.cos(t * 0.30) * 0.48;

        const targetX = stop.pos.x + autoX + rig.orbitYaw * 4.5 + rig.nx * 1.4;
        const targetY = stop.pos.y + autoY + rig.orbitPitch * 3.0 - rig.ny * 0.8;
        const targetZ = stop.pos.z;

        camDesired.set(
          THREE.MathUtils.lerp(entryStart.x, targetX, enterEase),
          THREE.MathUtils.lerp(entryStart.y, targetY, enterEase),
          THREE.MathUtils.lerp(entryStart.z, targetZ, enterEase)
        );
        camPos.lerp(camDesired, enterP < 1 ? 0.11 : 0.055);
        camLook.lerp(stop.look, 0.055);
        camera.position.copy(camPos);
        camera.lookAt(camLook);
      }
    };
  };

  // =========================================================================
  // WORLD 10: 水墨山水画，和之前那个不一样 — 1920px 3D Sculpted Scholar River Relief & Warm Mist
  // =========================================================================
  W[10] = function (THREE, H) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xefe8d8);

    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.3, 220);
    camera.position.set(0, 0.4, 25);

    const schTex = H.loadSlideTexture('inkScholar');
    const relief = H.createGargantuaRelief(schTex, 48, 27, {
      segX: 200,
      segY: 112,
      depth: 7.4,
      pomScale: 0.044,
      invertDepth: true,
      curveZ: 2.2,
      hdrGain: 1.08,
      animMode: 1,
      fogColor: new THREE.Color(0xf4efe4),
      fogStrength: 0.22
    });
    relief.position.set(0, 0, -2.5);
    scene.add(relief);

    const sunMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float g = exp(-length(vUv - vec2(0.66, 0.62)) * 2.8);
          float pulse = 0.85 + 0.15 * sin(uTime * 0.8);
          gl_FragColor = vec4(vec3(1.15, 0.82, 0.44) * g * pulse * 0.32, g * 0.45);
        }
      `
    });
    const sunPlane = new THREE.Mesh(new THREE.PlaneGeometry(50, 28), sunMat);
    sunPlane.position.set(0, 0, 3.5);
    scene.add(sunPlane);

    const mCount = 350;
    const mPos = new Float32Array(mCount * 3);
    for (let i = 0; i < mCount; i++) {
      mPos[i * 3] = (Math.random() - 0.5) * 44;
      mPos[i * 3 + 1] = (Math.random() - 0.5) * 24;
      mPos[i * 3 + 2] = 1.5 + Math.random() * 13;
    }
    const mGeo = new THREE.BufferGeometry();
    mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
    scene.add(new THREE.Points(mGeo, new THREE.PointsMaterial({
      size: 0.38,
      color: 0xd99b52,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      map: H.createGlowTexture('rgba(255,245,215,1)', 'rgba(230,175,95,0.5)', 'rgba(180,120,60,0)')
    })));

    return {
      scene,
      camera,
      post: { threshold: 0.86, bloom: 0.28, streak: 0.14, streakTint: new THREE.Color(1.0, 0.84, 0.56), exposure: 1.02, vignette: 0.22, caAmt: 0.0008, lightMode: true },
      update(dt, t, state, rig) {
        const u = relief.material.uniforms;
        u.uTime.value = t;
        u.uMouse.value.set(rig.nx, rig.ny);
        sunMat.uniforms.uTime.value = t;

        const arr = mGeo.attributes.position.array;
        for (let i = 0; i < mCount; i++) {
          arr[i * 3] -= 0.35 * dt;
          arr[i * 3 + 1] += Math.sin(t + i) * 0.12 * dt;
          if (arr[i * 3] < -23) arr[i * 3] = 23;
        }
        mGeo.attributes.position.needsUpdate = true;

        const tx = rig.orbitYaw * 7.0 + rig.nx * 1.5;
        const ty = 0.4 + rig.orbitPitch * 4.0 - rig.ny * 0.9;
        camera.position.lerp(new THREE.Vector3(tx, ty, 25), 0.07);
        camera.lookAt(rig.nx * 0.5, -rig.ny * 0.35, 0);
      }
    };
  };
})(window);
