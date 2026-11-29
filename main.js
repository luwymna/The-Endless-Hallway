(function () {
  const NEED = 10, MAX_LIVES = 3;
  const W = 4, H = 3;
  const SEG = 3, N = 14, L = SEG * N;   // hallway is built from N segments of SEG metres
  const SPEED = 3.2;
  const START_Z = -1.5;
  const BACK_Z = -0.3;                  // reaching this while facing the start = turned back
  let endZ = -L + 0.6;                  // reaching this while facing the end = kept walking (per hallway, can recede)
  const FIG_H = 1.8;                    // ghost height in metres
  const segZ = i => -(i + 0.5) * SEG;   // centre of segment i

  // ---- ghost (The Wrapper V2 FBX), used only for the jump scare ----
  const GHOST_DIR = 'assets/character/TheWrapper V2/';
  const GHOST_FBX = 'MonsterPSX.fbx', GHOST_TEX = 'MonsterPSX_Diffuse.png';

  // ---- textures (Kenney Retro Textures: Liminal) ----
  const TEX_DIR = 'assets/kenney_retro-textures-liminal_1.0/PNG/';
  // key: [file, repeatX, repeatY]
  const NOISE = 'assets/SBS - Noise Texture Pack - 128x128/128x128/';
  const TEX_DEF = {
    wall:        ['wall_yellow.png',            SEG / (H / 2), 1],   // beige wall, 64x128 so 2 tiles per 3m segment
    wall_red:    ['carpet_red_fluff.png',       2, 2],               // pack has no red wall; red carpet reads as bright red
    wall_grey:   ['wall_concrete.png',          SEG / (H / 2), 1],
    floor:       ['pool_tiles.png',             W, SEG],             // 1m tiles
    floor_concrete: ['wall_concrete.png',       W / 2, SEG / 2],
    ceiling:     ['ceiling_medium.png',         W, SEG],
    light_on:    ['ceiling_medium_light_on.png',  1, 1],
    light_off:   ['ceiling_medium_light_off.png', 1, 1],
    door:        ['door_wood.png',              1, 1],
    door_boards: ['door_wood_boarded.png',      1, 1],
    door_exit:   ['door_emergency_exit.png',    1, 1],
    door_elevator: ['door_elevator.png',        1, 1],
    // themed zones (office / school / hospital); hotel keeps the original keys above
    o_wall:  ['wall_blue.png',                 SEG / (H / 2), 1],
    o_wall2: ['wall_blue_stripes.png',         SEG / (H / 2), 1],
    o_wall3: ['wall_blue_panel.png',           SEG / (H / 2), 1],
    o_floor: ['carpet_green_detail.png',       W, SEG],
    o_floor2:['carpet_red.png',                W, SEG],
    o_ceil:  ['ceiling_large.png',             W, SEG],
    o_door:  ['door_wood_light.png',           1, 1],
    o_lon:   ['ceiling_large_light_on.png',    1, 1],
    o_loff:  ['ceiling_large_light_off.png',   1, 1],
    s_wall:  ['wall_yellow_pattern.png',       SEG / (H / 2), 1],
    s_wall2: ['wall_yellow_pattern_damaged.png', SEG / (H / 2), 1],
    s_wall3: ['wall_blue_stripes_damaged.png', SEG / (H / 2), 1],
    s_floor: ['pool_tiles_line.png',           W, SEG],
    s_floor2:['pool_tiles_line_broken.png',    W, SEG],
    s_ceil:  ['ceiling_small.png',             W, SEG],
    s_door:  ['door_wood_ornate.png',          1, 1],
    s_lon:   ['ceiling_small_light_on.png',    1, 1],
    s_loff:  ['ceiling_small_light_off.png',   1, 1],
    h_wall:  ['pool_wall.png',                 SEG / (H / 2), 1, 0xbfe3d0],
    h_wall2: ['pool_wall_dirt.png',            SEG / (H / 2), 1, 0xbfe3d0],
    h_wall3: ['pool_wall_uneven_dirt.png',     SEG / (H / 2), 1, 0xbfe3d0],
    h_floor: ['pool_tiles_medium.png',         W, SEG, 0xa8cdb8],
    h_floor2:['pool_tiles_medium_broken.png',  W, SEG, 0xa8cdb8],
    h_ceil:  ['ceiling_medium.png',            W, SEG, 0xc8e6d6],
    h_door:  ['door_wood_light.png',           1, 1, 0xa8d0c0],
    h_lon:   ['ceiling_medium_light_on.png',   1, 1, 0xd8ffe8],
    h_loff:  ['ceiling_medium_light_off.png',  1, 1, 0xd8ffe8],
    // second hallway: Screaming Brain Studios noise pack, tinted (optional 4th value)
    n_wall:      [NOISE + 'Cracks/Cracks_03-128x128.png',     1, 1, 0xb98f7a],
    n_wall_b:    [NOISE + 'Cracks/Cracks_01-128x128.png',     1, 1, 0x7a9bb9],
    n_wall_c:    [NOISE + 'Cracks/Cracks_07-128x128.png',     1, 1, 0x86a37a],
    n_floor:     [NOISE + 'Craters/Craters_05-128x128.png',   W / 2, SEG / 2, 0x8a8f86],
    n_ceiling:   [NOISE + 'Grainy/Grainy_04-128x128.png',     W / 2, SEG / 2, 0x6a6a72]
  };

  // ---- renderer / scene ----
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.autoClear = false;          // main pass and jump scare pass are cleared by hand
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.Fog(0x000000, 6, 30);
  const camera = new THREE.PerspectiveCamera(70, 1, 0.2, 80);
  camera.position.set(0, 1.6, START_Z);

  // Values an anomaly may change at runtime. resetRuntime() puts every one back before the next hallway.
  const FOV0 = 70, FOG_NEAR0 = 6, FOG_FAR0 = 30;
  const RT = { fov: FOV0, speed: 1, bob: 1, step: 1, stepDelay: 0 };
  const PARAMS = new URLSearchParams(location.search);
  const DEBUG = ['debug', 'anomaly', 'zone', 'test'].some(k => PARAMS.has(k));

  // ---- retro post pass: low-res render target -> VHS shader (aberration, grain, scanlines, vignette, dither) ----
  const PSX_H = 480;
  const rt = new THREE.WebGLRenderTarget(854, PSX_H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  rt.texture.encoding = THREE.sRGBEncoding;
  rt.depthTexture = new THREE.DepthTexture(854, PSX_H);   // 24-bit depth: the default 16-bit buffer z-fights thin wall decals at range
  rt.depthTexture.type = THREE.UnsignedIntType;
  const post = {
    u: { tex: { value: rt.texture }, time: { value: 0 }, res: { value: new THREE.Vector2(854, PSX_H) }, fx: { value: 1 }, dread: { value: 0 }, warp: { value: 0 } }
  };
  const postMat = new THREE.ShaderMaterial({
    uniforms: post.u, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: [
      'uniform sampler2D tex; uniform float time; uniform vec2 res; uniform float fx; uniform float dread; uniform float warp; varying vec2 vUv;',
      'float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }',
      'void main(){',
      '  vec2 c = vUv - 0.5;',
      '  float d = dot(c, c);',
      '  vec2 uv = 0.5 + c * (1.0 - warp * d * 0.8);',
      '  vec2 off = c * d * 0.02 * fx;',
      '  vec3 col = vec3(texture2D(tex, uv + off).r, texture2D(tex, uv).g, texture2D(tex, uv - off).b);',
      '  col *= 1.0 - 0.07 * fx * (0.5 + 0.5 * sin(vUv.y * res.y * 3.14159));',
      '  col += (hash(floor(vUv * res)) - 0.5) * 0.045 * fx;',
      '  col *= 1.0 - smoothstep(0.12, 0.62, d * 1.6) * 0.6 * fx;',
      '  col *= 1.0 - dread * smoothstep(0.04, 0.45, d * 1.6) * 0.8;',
      '  col.r += dread * 0.05;',
      '  float b = mod(floor(vUv.x * res.x), 4.0) + mod(floor(vUv.y * res.y), 4.0) * 4.0;',
      '  float bayer = fract(b * 0.4375 + 0.0625 * mod(b, 3.0)) - 0.5;',
      '  col = mix(col, floor(col * 63.0 + 0.5 + bayer * 0.6) / 63.0, fx);',
      '  gl_FragColor = vec4(col, 1.0);',
      '}'
    ].join('\n')
  });
  const postScene = new THREE.Scene();
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
  postQuad.frustumCulled = false;
  postScene.add(postQuad);

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    const rh = PSX_H, rw = Math.max(2, Math.round(PSX_H * window.innerWidth / window.innerHeight));
    rt.setSize(rw, rh);
    post.u.res.value.set(rw, rh);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  const ambient = new THREE.AmbientLight(0xffffff, 0.7);
  scene.add(ambient);
  scene.add(camera);   // camera is in the scene so the jump scare sprite can be parented to it

  // ---- audio (Web Audio API) ----
  const AUDIO_DIR = 'assets/audio/';
  const SOUND_FILES = {
    turnaround: 'turnaround.wav', fail: 'fail.wav',
    intro: 'intro.mp3', jumpscare1: 'jumpscare1.wav', jumpscare2: 'jumpscare2.mp3', success: 'success.wav',
    knock: 'knock.wav', whisper: 'whisper.wav', static: 'static.mp3', ring: 'ringing.wav',
    ding: 'ding.mp3', heartbeat: 'heartbeat.wav', muffled: 'muffled.wav'
  };
  const Audio3 = (function () {
    const AC = window.AudioContext || window.webkitAudioContext;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(ctx.destination);
    const buffers = {};
    let introSrc = null, menuSrc = null, menuGain = null, menuWanted = false;
    function startMenu() {
      if (menuSrc || !buffers.muffled) return;
      menuSrc = ctx.createBufferSource(); menuGain = ctx.createGain();
      menuSrc.buffer = buffers.muffled; menuSrc.loop = true;
      menuGain.gain.value = 0; menuGain.gain.setTargetAtTime(0.6, ctx.currentTime, 0.8);
      menuSrc.connect(menuGain).connect(master); menuSrc.start();
    }
    function stopMenu() {
      menuWanted = false;
      if (!menuSrc) return;
      const src = menuSrc, g = menuGain; menuSrc = null; menuGain = null;
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      setTimeout(() => { try { src.stop(); } catch (e) {} }, 1200);
    }

    // Missing or undecodable files are skipped, so the game still runs without audio.
    Object.keys(SOUND_FILES).forEach(name => {
      fetch(AUDIO_DIR + SOUND_FILES[name])
        .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(data => ctx.decodeAudioData(data))
        .then(buf => { buffers[name] = buf; if (name === 'muffled' && menuWanted) startMenu(); })
        .catch(err => console.warn('Audio not loaded:', name, err));
    });

    function play(name, opts) {
      opts = opts || {};
      const buf = buffers[name];
      if (!buf) return null;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = !!opts.loop;
      src.playbackRate.value = opts.rate || 1;
      const g = ctx.createGain();
      g.gain.value = opts.volume === undefined ? 1 : opts.volume;
      src.connect(g).connect(master);
      src.start();
      return src;
    }

    // ---- positional audio: one PannerNode per source, reused for its whole life ----
    const positional = new Set();
    function setPannerPos(pan, x, y, z) {
      if (pan.positionX) { pan.positionX.value = x; pan.positionY.value = y; pan.positionZ.value = z; }
      else pan.setPosition(x, y, z);
    }

    // opts: { x, y, z, loop, volume, rate }. Returns a handle, or null if the file is not loaded.
    function playAt(name, opts) {
      opts = opts || {};
      const buf = buffers[name];
      if (!buf) return null;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = !!opts.loop;
      src.playbackRate.value = opts.rate || 1;
      const g = ctx.createGain();
      g.gain.value = opts.volume === undefined ? 1 : opts.volume;
      const pan = ctx.createPanner();
      pan.panningModel = 'HRTF';
      pan.distanceModel = 'inverse';
      pan.refDistance = 2;
      pan.rolloffFactor = 1.5;
      setPannerPos(pan, opts.x || 0, opts.y || 0, opts.z || 0);
      src.connect(g); g.connect(pan); pan.connect(master);
      const h = {
        playing: true,
        stop() {
          if (!h.playing) return;
          h.playing = false;
          positional.delete(h);
          try { src.stop(); } catch (e) {}
          try { g.disconnect(); pan.disconnect(); } catch (e) {}
        },
        setPosition(x, y, z) { setPannerPos(pan, x, y, z); },
        setVolume(v) { g.gain.setTargetAtTime(v, ctx.currentTime, 0.04); }
      };
      src.onended = h.stop;
      positional.add(h);
      src.start();
      return h;
    }

    function stopAllAnomalyAudio() { Array.from(positional).forEach(h => h.stop()); }

    // ---- procedural sounds (no files): short oscillator / filtered-noise events ----
    let noiseBuf = null;
    function noiseBuffer() {
      if (!noiseBuf) {
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      return noiseBuf;
    }
    // routes a node to master, through a panner when o.x is given
    function route(node, o) {
      if (o.x === undefined) { node.connect(master); return null; }
      const pan = ctx.createPanner();
      pan.panningModel = 'HRTF'; pan.distanceModel = 'inverse'; pan.refDistance = 2; pan.rolloffFactor = 1.5;
      setPannerPos(pan, o.x, o.y || 0, o.z || 0);
      node.connect(pan); pan.connect(master);
      return pan;
    }
    // o: { f, f2, dur, vol, type, at, attack, x,y,z }. Returns a handle with stop().
    function tone(o) {
      const t0 = ctx.currentTime + (o.at || 0), dur = o.dur || 0.2;
      const osc = ctx.createOscillator(); osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(o.f, t0);
      if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol || 0.2), t0 + (o.attack || 0.01));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      const pan = route(g, o);
      osc.start(t0); osc.stop(t0 + dur + 0.05);
      osc.onended = () => { try { g.disconnect(); if (pan) pan.disconnect(); } catch (e) {} };
      return { stop() { try { osc.stop(); } catch (e) {} } };
    }
    // o: { dur, vol, f, f2, q, filter ('bandpass'|'lowpass'), at, attack, x,y,z }
    function noise(o) {
      const t0 = ctx.currentTime + (o.at || 0), dur = o.dur || 0.3;
      const src = ctx.createBufferSource(); src.buffer = noiseBuffer(); src.loop = true;
      const fl = ctx.createBiquadFilter(); fl.type = o.filter || 'bandpass';
      fl.frequency.setValueAtTime(o.f || 800, t0);
      if (o.f2) fl.frequency.exponentialRampToValueAtTime(o.f2, t0 + dur);
      fl.Q.value = o.q || 1;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.vol || 0.2), t0 + (o.attack || 0.02));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(fl); fl.connect(g);
      const pan = route(g, o);
      src.start(t0); src.stop(t0 + dur + 0.05);
      src.onended = () => { try { g.disconnect(); fl.disconnect(); if (pan) pan.disconnect(); } catch (e) {} };
    }
    // Continuous muffled chord through a lowpass, positioned at (x,y,z). Handle works with stopAllAnomalyAudio.
    function drone(o) {
      const t0 = ctx.currentTime;
      const g = ctx.createGain(); g.gain.value = 0;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = o.cutoff || 380; lp.Q.value = 0.7;
      const oscs = (o.freqs || [220, 261.6, 329.6]).map((f, i) => {
        const os = ctx.createOscillator(); os.type = i % 2 ? 'triangle' : 'sawtooth';
        os.frequency.value = f; os.detune.value = (i - 1) * 7;
        os.connect(lp); os.start(t0); return os;
      });
      const lfo = ctx.createOscillator(), lg = ctx.createGain();   // slow wobble so it sounds like a tape
      lfo.frequency.value = 0.35; lg.gain.value = 9; lfo.connect(lg);
      oscs.forEach(os => lg.connect(os.detune)); lfo.start(t0);
      lp.connect(g);
      const pan = route(g, o);
      const h = {
        playing: true,
        stop() {
          if (!h.playing) return; h.playing = false; positional.delete(h);
          oscs.forEach(os => { try { os.stop(); } catch (e) {} }); try { lfo.stop(); } catch (e) {}
          try { g.disconnect(); lp.disconnect(); if (pan) pan.disconnect(); } catch (e) {}
        },
        setPosition(x, y, z) { if (pan) setPannerPos(pan, x, y, z); },
        setVolume(v) { g.gain.setTargetAtTime(v, ctx.currentTime, 0.1); }
      };
      positional.add(h);
      return h;
    }
    function ding() {
      if (buffers.ding) { play('ding', { volume: 0.9 }); return; }
      tone({ f: 1318, dur: 1.4, vol: 0.14, attack: 0.005 }); tone({ f: 1976, dur: 1.0, vol: 0.05, attack: 0.005 });
    }
    // looping file with live volume/rate control; null if the file did not load
    function loop(name, volume) {
      const buf = buffers[name];
      if (!buf) return null;
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = buf; src.loop = true; g.gain.value = volume || 0;
      src.connect(g).connect(master); src.start();
      return {
        set(v, rate) { g.gain.setTargetAtTime(v, ctx.currentTime, 0.12); src.playbackRate.setTargetAtTime(rate, ctx.currentTime, 0.12); },
        stop() { g.gain.setTargetAtTime(0, ctx.currentTime, 0.08); try { src.stop(ctx.currentTime + 0.4); } catch (e) {} }
      };
    }
    function heartbeat(vol) {
      tone({ f: 62, f2: 38, dur: 0.16, vol: vol, attack: 0.012 });
      tone({ f: 56, f2: 36, dur: 0.14, vol: vol * 0.7, attack: 0.012, at: 0.19 });
    }

    // Follows the camera's world position and orientation, so it tracks the S turn-around too.
    const lp = new THREE.Vector3(), lf = new THREE.Vector3(), lu = new THREE.Vector3();
    function updateListener(cam) {
      cam.updateMatrixWorld(true);
      cam.getWorldPosition(lp);
      cam.getWorldDirection(lf);
      lu.set(0, 1, 0).applyQuaternion(cam.quaternion);
      const l = ctx.listener;
      if (l.positionX) {
        l.positionX.value = lp.x; l.positionY.value = lp.y; l.positionZ.value = lp.z;
        l.forwardX.value = lf.x; l.forwardY.value = lf.y; l.forwardZ.value = lf.z;
        l.upX.value = lu.x; l.upY.value = lu.y; l.upZ.value = lu.z;
      } else {
        l.setPosition(lp.x, lp.y, lp.z);
        l.setOrientation(lf.x, lf.y, lf.z, lu.x, lu.y, lu.z);
      }
    }

    return {
      playAt, stopAllAnomalyAudio, updateListener, tone, noise, heartbeat, loop, ding, drone, noiseBuffer, has(n) { return !!buffers[n]; },
      get ctx() { return ctx; }, get master() { return master; }, route,
      setMaster(v) { master.gain.value = v; },
      suspend() { if (ctx.state === 'running') ctx.suspend(); },
      resume() { if (ctx.state === 'suspended') ctx.resume(); },
      // browsers only allow audio after a user gesture; call from a click/keydown
      unlock() { if (ctx.state === 'suspended') ctx.resume(); },
      play,
      playMenu() { menuWanted = true; startMenu(); },
      stopMenu,
      playIntro() {
        this.stopIntro();
        introSrc = play('intro', { loop: false, volume: 0.5 });
      },
      stopIntro() { if (introSrc) { try { introSrc.stop(); } catch (e) {} introSrc = null; } }
    };
  })();

  // Footsteps: one looping element that plays while W is held.
  const footstepSound = new Audio(AUDIO_DIR + 'footstep.wav');
  footstepSound.loop = true;
  footstepSound.volume = 0.5;
  footstepSound.preload = 'auto';

  let walking = false, stepTimer = 0;
  function playSteps() {
    footstepSound.playbackRate = RT.step;
    const p = footstepSound.play();
    if (p && p.catch) p.catch(err => console.warn('Footsteps blocked:', err));
  }
  function startWalking() {
    if (walking) return;
    walking = true;
    if (RT.stepDelay > 0) stepTimer = setTimeout(() => { stepTimer = 0; if (walking) playSteps(); }, RT.stepDelay * 1000);
    else playSteps();
  }
  function stopWalking() {
    if (!walking) return;
    walking = false;
    if (stepTimer) { clearTimeout(stepTimer); stepTimer = 0; }
    footstepSound.pause();
    footstepSound.currentTime = 0;
  }

  // ---- jump scare: the 3D Wrapper lunges at the camera + screen shake ----
  // Drawn in its own scene after the hallway (depth cleared) so walls can never clip it.
  const scareScene = new THREE.Scene();
  const scareRoot = new THREE.Group();     // follows the camera every frame
  scareRoot.visible = false;
  scareScene.add(scareRoot);
  const scareBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(12, 12),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0 })
  );
  scareBackdrop.position.z = -3;
  scareRoot.add(scareBackdrop);
  const scareHolder = new THREE.Group();   // the Wrapper model is added here once loaded
  scareRoot.add(scareHolder);
  const SCARE_SCALE = 1.15;                // ghost is FIG_H tall; this makes it ~2m

  const scare = { t: 0, dur: 0, power: 0, style: 'lunge', side: 0 };
  const SCARE_DURATION = 1.5;
  const SCARE_STYLES = ['lunge', 'rise', 'strobe'];

  // Real scare: a random style, always SCARE_DURATION long (the game pause is timed from it).
  function triggerJumpScare() {
    scare.t = 0;
    scare.dur = SCARE_DURATION;
    scare.power = save.photo ? 0.03 : 0.2;
    const styles = save.photo ? ['lunge', 'rise'] : SCARE_STYLES;
    scare.style = styles[Math.floor(Math.random() * styles.length)];
    scare.side = (Math.random() < 0.5 ? -1 : 1) * 0.35;
    scareRoot.visible = true;
    if (save.photo) Audio3.play('jumpscare1', { volume: 0.35 });
    else Audio3.play('jumpscare2');
  }

  // Fake-out: a short, quiet flash of the Wrapper off to the side. Costs nothing.
  function triggerFakeOut() {
    if (scare.t < scare.dur) return;
    scare.t = 0;
    scare.dur = 0.35;
    scare.power = save.photo ? 0.01 : 0.04;
    scare.style = 'fake';
    scare.side = (Math.random() < 0.5 ? -1 : 1) * 0.6;
    scareRoot.visible = true;
    Audio3.play('jumpscare1', { volume: save.photo ? 0.12 : 0.25 });
  }

  // Returns the camera shake offset for this frame and animates the wrapper.
  function updateJumpScare(dt) {
    if (scare.t >= scare.dur) { scareRoot.visible = false; return null; }
    scare.t += dt;
    const k = Math.min(1, scare.t / scare.dur);
    const slam = save.photo ? Math.min(1, scare.t / 0.6) : Math.min(1, scare.t / 0.12);
    let dist = save.photo ? 2.8 - 0.8 * slam - 0.2 * k : 2.6 - 1.5 * slam - 0.3 * k;
    let fade = k < 0.8 ? (save.photo ? Math.min(1, scare.t / 0.3) : 1) : 1 - (k - 0.8) / 0.2;
    let sx = 0, rise = 0;
    if (scare.style === 'rise') {
      const riseDur = save.photo ? 0.6 : 0.35;
      rise = (1 - Math.min(1, scare.t / riseDur)) * -FIG_H * SCARE_SCALE;
      sx = scare.side * 0.4;
    }
    else if (scare.style === 'strobe') {
      if (!save.photo) fade *= Math.sin(scare.t * 38) > -0.15 ? 1 : 0;
      sx = scare.side * (save.photo ? 0.4 : Math.sin(scare.t * 9));
    }
    else if (scare.style === 'fake') { dist = 3.4; fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; sx = scare.side * 1.5; }
    const halfH = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const full = FIG_H * SCARE_SCALE;
    scareHolder.scale.setScalar(SCARE_SCALE);
    scareHolder.position.set(sx, scare.style === 'fake' ? -camera.position.y : 0.7 * halfH - full + rise, -dist);
    scareHolder.rotation.y = save.photo ? 0 : Math.sin(scare.t * 35) * 0.12;
    scareHolder.traverse(o => { if (o.isMesh) o.material.opacity = fade; });
    scareBackdrop.material.opacity = (scare.style === 'fake' ? 0.25 : (save.photo ? 0.45 : 0.9)) * fade;
    scareRoot.position.copy(camera.position);
    scareRoot.quaternion.copy(camera.quaternion);
    const s = scare.power * (1 - k * 0.6);
    if (save.photo) return { x: (Math.random() - 0.5) * s * 0.3, y: (Math.random() - 0.5) * s * 0.3, r: 0 };
    return { x: (Math.random() - 0.5) * s, y: (Math.random() - 0.5) * s, r: (Math.random() - 0.5) * s * 0.6 };
  }

  // PS1 look: snap clip-space vertices to a coarse grid so edges wobble as the camera moves.
  function psxSnap(mat) {
    mat.onBeforeCompile = sh => {
      sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n  vec2 snapRes = vec2(427.0, 240.0);\n  gl_Position.xy = floor(gl_Position.xy / gl_Position.w * snapRes + 0.5) / snapRes * gl_Position.w;');
    };
  }

  // Load every texture once; materials and geometries are shared across all hallways.
  const loader = new THREE.TextureLoader();
  const MAT = {};
  let pending = Object.keys(TEX_DEF).length + 4, loadFailed = false;   // +3 ghost model instances, +1 flashlight
  const startBtn = document.getElementById('startBtn');
  function oneDone() {
    if (--pending > 0) return;
    if (loadFailed) {
      startBtn.textContent = 'TEXTURES FAILED';
      document.getElementById('msg').innerHTML =
        'Could not load the textures. Textures cannot load from a file:// page.<br>Run <b>python -m http.server</b> in this folder and open <b>http://localhost:8000</b>.';
    } else {
      startBtn.disabled = false;
      startBtn.textContent = 'ENTER THE HALLWAY';
    }
  }
  for (const key in TEX_DEF) {
    const [file, rx, ry, tint] = TEX_DEF[key];
    const t = loader.load(file.indexOf('/') < 0 ? TEX_DIR + file : file, oneDone, undefined, () => { loadFailed = true; oneDone(); });
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx, ry);
    t.magFilter = THREE.NearestFilter;      // keep the pixel-art look
    t.encoding = THREE.sRGBEncoding;
    MAT[key] = new THREE.MeshLambertMaterial({ map: t, color: tint === undefined ? 0xffffff : tint });
    psxSnap(MAT[key]);
  }

  // ---- themed zones: texture aliases, lighting, fog. MAT_ZONES[zone][key] falls back to the shared MAT[key]. ----
  const ZONES = [
    { name: 'hotel', title: 'HOTEL', fog: 0x000000, tint: 0xffffff, lamp: 0xfff1c9, numbers: true, map: {} },
    { name: 'office', title: 'OFFICE', fog: 0x02060c, tint: 0xdce8ff, lamp: 0xe4efff, clock: true,
      map: { wall: 'o_wall', wall_red: 'o_wall2', wall_grey: 'o_wall3', floor: 'o_floor', floor_concrete: 'o_floor2', ceiling: 'o_ceil', door: 'o_door', light_on: 'o_lon', light_off: 'o_loff' } },
    { name: 'school', title: 'SCHOOL', fog: 0x070500, tint: 0xfff0cc, lamp: 0xfff2d2,
      map: { wall: 's_wall', wall_red: 's_wall2', wall_grey: 's_wall3', floor: 's_floor', floor_concrete: 's_floor2', ceiling: 's_ceil', door: 's_door', light_on: 's_lon', light_off: 's_loff' } },
    { name: 'hospital', title: 'HOSPITAL', fog: 0x010a05, tint: 0xd2f4e0, lamp: 0xdcffea, exitSign: true,
      map: { wall: 'h_wall', wall_red: 'h_wall2', wall_grey: 'h_wall3', floor: 'h_floor', floor_concrete: 'h_floor2', ceiling: 'h_ceil', door: 'h_door', light_on: 'h_lon', light_off: 'h_loff' } }
  ];
  const ZONE_BY = {}, MAT_ZONES = {};
  ZONES.forEach(z => {
    ZONE_BY[z.name] = z;
    MAT_ZONES[z.name] = Object.assign({}, MAT);
    Object.keys(z.map).forEach(k => { MAT_ZONES[z.name][k] = MAT[z.map[k]]; });
  });
  const ZONE_FORCED = ZONE_BY[(PARAMS.get('zone') || '').toLowerCase()] || null;
  const ZONE_ROUNDS = 5;
  let zoneCur = ZONE_FORCED || ZONES[0];
  const zoneFor = n => ZONE_FORCED || ZONES[Math.floor(n / ZONE_ROUNDS) % ZONES.length];

  // Loads the ghost FBX twice: one instance for the jump scare overlay, one for the hallway figure.
  const fbxLoader = new THREE.FBXLoader();
  const ghostUrl = f => encodeURI(GHOST_DIR + f);
  const ghostFail = () => { loadFailed = true; oneDone(); };
  let figureModel = null;

  // Flashlight: DolphinTorch model held low-right, child of the camera, plus a SpotLight (toggle with F).
  const torch = new THREE.Group();
  const beam = new THREE.SpotLight(0xfff2d0, 0, 22, 0.42, 0.55, 1.2);
  beam.position.set(0.18, -0.15, -0.2);
  beam.target.position.set(0.05, -0.1, -5);
  torch.add(beam, beam.target);
  camera.add(torch);
  let torchOn = false;
  function setTorch(on) {
    torchOn = on;
    if (on && typeof run !== 'undefined' && gameState === 'PLAYING') run.torch = true;
    beam.intensity = on ? 3.5 : 0;
  }
  fbxLoader.load('assets/DolphinTorch.fbx', model => {
    try {
      const mat = new THREE.MeshBasicMaterial({ color: 0x3c4046 });
      model.traverse(o => { if (o.isMesh) { o.material = mat; o.frustumCulled = false; } });
      model.scale.setScalar(0.55);
      model.position.set(0.24, -0.22, -0.5);
      model.rotation.set(0.05, Math.PI, 0);   // lens faces away from the player
      torch.add(model);
    } catch (e) { console.error('torch prep failed', e); }
    oneDone();
  }, undefined, () => oneDone());   // torch is optional: a missing model must not block the game

  loader.load(ghostUrl(GHOST_TEX), tex => {
    tex.encoding = THREE.sRGBEncoding;
    tex.magFilter = THREE.NearestFilter;
    const load = (transparent, onReady) => fbxLoader.load(ghostUrl(GHOST_FBX), model => {
      try {
        const mat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, transparent });
        model.traverse(o => { if (o.isMesh) { o.material = mat; o.frustumCulled = false; } });
        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const c = box.getCenter(new THREE.Vector3());
        const sc = FIG_H / size.y;
        model.scale.setScalar(sc);
        model.position.set(-c.x * sc, -box.min.y * sc, -c.z * sc);
        onReady(model);
      } catch (e) { console.error('ghost prep failed', e); loadFailed = true; }
      oneDone();
    }, undefined, ghostFail);
    load(true, m => scareHolder.add(m));
    load(false, m => { figureModel = new THREE.Group(); figureModel.add(m); });
    load(false, m => { stalk.group.add(m); });
  }, undefined, () => { ghostFail(); ghostFail(); ghostFail(); });

  const GEO = {
    wall:  new THREE.BoxGeometry(SEG, H, 0.2),
    floor: new THREE.BoxGeometry(W, 0.2, SEG),
    door:  new THREE.BoxGeometry(0.1, 2.2, 1.1),
    end:   new THREE.PlaneGeometry(W, H),
    rod:   new THREE.BoxGeometry(0.04, 0.5, 0.04),
    lampBody: new THREE.BoxGeometry(0.9, 0.12, 0.9)
  };
  const BLACK = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const END_MATS = {
    door: new THREE.MeshBasicMaterial({ map: MAT.door.map, color: 0x4a4a4a }),
    elevator: new THREE.MeshBasicMaterial({ map: MAT.door_elevator.map, color: 0x606060 }),
    glow: new THREE.MeshBasicMaterial({ color: 0x8fa890 }),
    frame: new THREE.MeshBasicMaterial({ color: 0x050608 }),
    window: new THREE.MeshBasicMaterial({ color: 0x1d3566 })
  };
  const END_GEO = { door: new THREE.PlaneGeometry(1.1, 2.2), elevator: new THREE.PlaneGeometry(1.5, 2.2), strip: new THREE.PlaneGeometry(1.5, 0.08), win: new THREE.PlaneGeometry(1.5, 1.0), winFrame: new THREE.PlaneGeometry(1.7, 1.2) };

  // Fixed layout: 5 ceiling lights and 8 doors
  const LIGHT_SEGS = [1, 4, 7, 10, 13];
  const lights = LIGHT_SEGS.map(i => {
    const pl = new THREE.PointLight(0xfff1c9, 1.1, 14);
    pl.position.set(0, H - 0.3, segZ(i));
    scene.add(pl);
    return pl;
  });
  // door slots: side -1 = left wall, +1 = right wall
  const DOOR_SLOTS = [2, 5, 8, 11].map(i => ({ side: -1, z: segZ(i) }))
    .concat([3, 6, 9, 12].map(i => ({ side: 1, z: segZ(i) })));
  const BASE_DOORS = DOOR_SLOTS.length;   // slots after this one are normally empty
  DOOR_SLOTS.push({ side: -1, z: segZ(12) }, { side: 1, z: segZ(1) }, { side: -1, z: segZ(9) });

  // ---- hallway building from a config ----
  // cfg = { walls:[{l,r}...], floorMissing:Set, lights:'on'|'off'|'flicker', doors:[texKey|null ...] }
  const THEMES = {
    hotel: { wall: 'wall', floor: 'floor', ceiling: 'ceiling', mixed: ['wall', 'wall_red', 'wall_grey'] },
    noise: { wall: 'n_wall', floor: 'n_floor', ceiling: 'n_ceiling', mixed: ['n_wall', 'n_wall_b', 'n_wall_c'] }
  };
  function normalConfig(theme) {
    const t = THEMES[theme || 'hotel'];
    return {
      theme: t,
      walls: Array.from({ length: N }, () => ({ l: t.wall, r: t.wall })),
      floorMissing: new Set(),
      lights: 'on',
      doors: DOOR_SLOTS.map((_, k) => k < BASE_DOORS ? 'door' : null),
      lampOff: new Set(),                       // segment indices of ceiling lamps that are dead
      floorTex: Array.from({ length: N }, () => null),
      ceilingMissing: new Set(),
      tilt: false,
      figure: false,
      audio: null,
      escape: false,
      // per-hallway geometry, defaults reproduce the original hallway exactly
      width: W, segs: N, visSegs: 0, mats: null,
      ceilH: Array.from({ length: N }, () => H),
      doorScale: DOOR_SLOTS.map(() => null),      // null or { w, h } multipliers
      doorTilt: DOOR_SLOTS.map(() => 0),          // radians, in the wall plane
      doorSides: null,                            // null = DOOR_SLOTS sides, else array of -1/1
      lampTilt: new Map(),                        // segment -> radians
      lampSway: new Set(),                        // segments with a pendulum lamp
      mirror: false,
      zone: zoneCur,
      decor: zoneDecor(zoneCur),
      lockers: 0,
      extraProps: [],
      prop: baseline ? Object.assign({}, baseline) : null,
      endMode: null,                              // null = black end
      tape: null,                                 // tape log id to place on the floor, or null
      state: {}                                   // scratch space owned by the active anomaly
    };
  }

  const pick = arr => arr[Math.floor(Math.random() * arr.length)];

  // One fixed prop per run: same kind, wall and segment in every normal hallway. Spots avoid doors and notes.
  const PROP_SPOTS = [{ seg: 4, side: 1 }, { seg: 7, side: 1 }, { seg: 10, side: 1 }, { seg: 3, side: -1 }, { seg: 6, side: -1 }];
  const BASE_KINDS = ['bench', 'chair', 'plant', 'trash', 'cooler', 'extinguisher', 'cabinet'];
  const FACING_KINDS = ['bench', 'chair', 'cooler', 'cabinet'];   // kinds where front/back is obvious
  let baseline = null;
  function rollBaseline() { baseline = Object.assign({ kind: pick(BASE_KINDS), ry: 0 }, pick(PROP_SPOTS)); }

  // ---- floor sign: one canvas texture and material, redrawn each round ----
  let floorNo = 0;
  let isInverted = false;
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 320; signCanvas.height = 128;
  const signTex = new THREE.CanvasTexture(signCanvas);
  signTex.encoding = THREE.sRGBEncoding;
  const signMat = new THREE.MeshBasicMaterial({ map: signTex });
  const signGeo = new THREE.PlaneGeometry(1.25, 0.5);
  function drawSign() {
    const g = signCanvas.getContext('2d');
    if (isInverted) {
      g.fillStyle = '#f0f0f0'; g.fillRect(0, 0, 320, 128);
      g.strokeStyle = '#8a0000'; g.lineWidth = 8; g.strokeRect(6, 6, 308, 116);
      g.strokeStyle = '#c41a1a'; g.lineWidth = 2; g.strokeRect(12, 12, 296, 104);
      let px = 46;
      do { g.font = 'bold ' + px + 'px HomeVideo, monospace'; } while (g.measureText('INVERTED').width > 280 && --px > 20);
      g.fillStyle = '#8a0000';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('INVERTED', 160, 64);
    } else {
      g.fillStyle = '#0c0c0c'; g.fillRect(0, 0, 320, 128);
      g.strokeStyle = '#d8d8d8'; g.lineWidth = 6; g.strokeRect(6, 6, 308, 116);
      g.fillStyle = '#e8e8e8'; g.font = '56px HomeVideo, monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('FLOOR ' + floorNo, 160, 68);
    }
    signTex.needsUpdate = true;
  }
  drawSign();
  if (document.fonts && document.fonts.load) {
    document.fonts.load('56px HomeVideo').then(drawSign);
    document.fonts.load('bold 46px HomeVideo').then(drawSign);
  }

  const EXIT_MAT = (function () {
    const c = document.createElement('canvas'); c.width = 256; c.height = 192;
    const g = c.getContext('2d');
    g.fillStyle = '#031a0b'; g.fillRect(0, 0, 256, 192);
    g.fillStyle = '#7dffa0'; g.font = '64px HomeVideo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('EXIT', 128, 96);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    return new THREE.MeshBasicMaterial({ map: t });
  })();

  // ---- wall notes: a few shared scribble materials, 1-2 are stuck on the walls each round ----
  const NOTES = [
    'IF IT FEELS|WRONG, TURN BACK', "DON'T TRUST|THE LIGHTS", 'I COUNTED 7 FLOORS|WE GO DOWN',
    'IT WAITS AT|THE END', 'THE DOORS ARE|NEVER THE SAME', "DON'T ANSWER|THE KNOCKING",
    'IT WHISPERS|WHEN YOU WALK', 'FLOOR 0 IS|THE WAY OUT', 'NORMAL? KEEP WALKING.|WRONG? RUN BACK.', 'I WAS HERE|BEFORE',
    'IF THE SIGN SAYS|INVERTED: FLIP RULES'
  ];
  const noteGeo = new THREE.PlaneGeometry(0.62, 0.42);
  const NOTE_MATS = NOTES.map(txt => {
    const c = document.createElement('canvas');
    c.width = 248; c.height = 168;
    const g = c.getContext('2d');
    g.fillStyle = '#d9cfae'; g.fillRect(0, 0, 248, 168);
    g.fillStyle = 'rgba(90,60,30,.18)'; g.fillRect(0, 0, 248, 10); g.fillRect(0, 158, 248, 10);
    g.fillStyle = '#5a0f0f'; g.font = 'bold 22px "Comic Sans MS", cursive, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = txt.split('|');
    lines.forEach((ln, i) => g.fillText(ln, 124 + (Math.random() - 0.5) * 6, 84 + (i - (lines.length - 1) / 2) * 34));
    g.strokeStyle = '#5a0f0f'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(30, 150); g.lineTo(218, 146 + Math.random() * 8); g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.encoding = THREE.sRGBEncoding;
    tex.magFilter = THREE.NearestFilter;
    return new THREE.MeshLambertMaterial({ map: tex });
  });
  const NOTE_SPOTS = [[1, 2], [1, 5], [1, 8], [1, 11], [-1, 4], [-1, 7], [-1, 10]];   // [side, segment], clear of doors

  // ---- rules poster near the start: index 0 is correct, 1.. each hide one small typo (the "Rules poster typo" anomaly) ----
  const RULES_LINES = ['RULES', '1. IF ANYTHING IS WRONG,', 'TURN BACK.', '2. IF NOTHING IS WRONG,', 'KEEP WALKING.', '3. NEVER RUN.', '4. DO NOT LOOK AT IT.', '5. FLOOR 0 IS THE EXIT.'];
  const RULES_YS = [36, 88, 114, 160, 186, 232, 270, 298];
  const RULES_TYPOS = [['TURN BACK', 'TRUN BACK'], ['KEEP WALKING', 'KEEP WALKNIG'], ['NEVER RUN', 'NEVER RUM'], ['LOOK AT IT', 'LOOK AT TI'],
    ['FLOOR 0', 'FLOOR O'], ['ANYTHING', 'ANYTHIGN'], ['4. DO NOT', '5. DO NOT']];
  const rulesGeo = new THREE.PlaneGeometry(1.0, 1.25);
  const RULES = [null].concat(RULES_TYPOS).map(ty => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 320;
    const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.magFilter = THREE.NearestFilter;
    return { c, ty, tex, mat: new THREE.MeshBasicMaterial({ map: tex, color: 0xc0c0c0 }) };
  });
  function drawRules(r) {
    const g = r.c.getContext('2d');
    g.fillStyle = '#d6cfb8'; g.fillRect(0, 0, 256, 320);
    g.strokeStyle = '#5a0f0f'; g.lineWidth = 4; g.strokeRect(5, 5, 246, 310);
    g.fillStyle = '#4a0c0c'; g.textBaseline = 'middle';
    let px = 20;
    do { g.font = px + 'px HomeVideo, monospace'; } while (RULES_LINES.some(l => g.measureText(l).width > 220) && --px > 8);
    RULES_LINES.forEach((ln, i) => {
      const txt = r.ty ? ln.replace(r.ty[0], r.ty[1]) : ln;
      g.textAlign = i === 0 ? 'center' : 'left';
      g.fillText(txt, i === 0 ? 128 : 18, RULES_YS[i]);
    });
    r.tex.needsUpdate = true;
  }
  RULES.forEach(drawRules);
  if (document.fonts && document.fonts.load) document.fonts.load('20px HomeVideo').then(() => RULES.forEach(drawRules));

  // ---- tape recorder: a collectible on the floor, picked up by walking past it ----
  const tapeMats = { body: new THREE.MeshBasicMaterial({ color: 0x555a62 }), reel: new THREE.MeshBasicMaterial({ color: 0xc4c8ce }), led: new THREE.MeshBasicMaterial({ color: 0xff2a2a }) };
  const tapeGeos = { body: new THREE.BoxGeometry(0.36, 0.1, 0.24), reel: new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10), led: new THREE.BoxGeometry(0.03, 0.02, 0.03) };
  const TAPES = [
    ['TAPE 1', 'Day one. The night manager says the corridor repeats. I laughed. He did not.'],
    ['TAPE 2', 'If a door is wrong, it is wrong. Do not ask why. Turn around and go back.'],
    ['TAPE 3', 'I counted the floors going down. Seven. Then a number that is not a floor.'],
    ['TAPE 4', 'There is a figure at the end sometimes. Do not walk toward it. It only wants you to look.'],
    ['TAPE 5', 'I turned back on a normal hall once. The hall was fine. I was not. It remembers you being afraid.'],
    ['TAPE 6', 'Floor 0 is a door at the end of a plain corridor. I never got that far. If you are hearing this, you might.']
  ];
  function makeTape(id) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(tapeGeos.body, tapeMats.body); b.position.y = 0.05; g.add(b);
    const reels = [-0.08, 0.08].map(x => { const r = new THREE.Mesh(tapeGeos.reel, tapeMats.reel); r.position.set(x, 0.105, 0); g.add(r); return r; });
    const led = new THREE.Mesh(tapeGeos.led, tapeMats.led); led.position.set(0.14, 0.11, 0.09); g.add(led);
    g.userData = { id, reels, led, got: false };
    g.rotation.y = 0.5;
    return g;
  }

  // ---- props: built from shared unit boxes/cylinders, local +z is the front, origin on the floor ----
  const PG = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 10), cone: new THREE.CylinderGeometry(0.1, 0.5, 1, 8) };
  const PM = {};
  [['wood', 0x6b4a2f], ['metal', 0x8a8f96], ['red', 0xb02020], ['green', 0x2d6a35], ['dark', 0x23262b], ['yellow', 0xe0c020],
   ['white', 0xcfd3d6], ['locker', 0x4a6a8a], ['locker2', 0x3d5a78], ['sheet', 0xdde4e0], ['desk', 0x7a5a3c], ['blue', 0x6aa0d0], ['brown', 0x5a3a22], ['steel', 0xb7bcc2], ['teal', 0x3f7f78]].forEach(([k, c]) => {
    PM[k] = new THREE.MeshLambertMaterial({ color: c }); psxSnap(PM[k]);
  });
  // ---- real models: loaded once at startup, normalised (floor at y=0, centred, +z front) and cloned per use ----
  const HOSP = 'assets/PSX_Abandoned_Hospital_Free/', OFC = 'assets/OFFICE/';
  const hospTex = n => HOSP + 'Textures/' + n.replace(/^M_/, 'T_') + '.png';
  const OFFICE_TEX = { office_chair_black: 'office_chair_black.jpg', office_chair_grey: 'office_chair_grey.jpg', desk_1: 'desk_1.jpg', watercooler: 'watercooler.png', couches: 'couches.png', file_cabinet: 'file_cabinet_Small.jpg', clock: 'clock.png' };
  const officeTex = n => OFFICE_TEX[n] ? OFC + 'textures/' + OFFICE_TEX[n] : (/^(couch|armchair|beanbag)/.test(n) ? OFC + 'textures/couches.png' : null);
  // file, h = target height in metres, ry = turn so the front faces +z, tex = material name -> texture url
  const MD = {
    officeChair: { file: OFC + 'chairs/office_chair_black.fbx', h: 0.95, tex: officeTex },
    confChair:   { file: OFC + 'chairs/conference_chair_black.fbx', h: 0.9, tex: officeTex },
    schoolChair: { file: 'assets/HighSchool_Free/FBX/Furniture/SM_School_Chair_Student.fbx', h: 0.82 },
    wheelchair:  { file: HOSP + 'FBX/Props/Medical/MED_Wheelchair.fbx', h: 0.95, tex: hospTex },
    officeDesk:  { file: OFC + 'desks/desk1.fbx', h: 0.76, tex: officeTex },
    schoolDesk:  { file: 'assets/HighSchool_Free/FBX/Furniture/SM_School_Desk_Student.fbx', h: 0.78 },
    stretcher:   { file: HOSP + 'FBX/Props/Medical/MED_Stretcher_A.fbx', h: 0.95, tex: hospTex },
    bin:         { file: HOSP + 'FBX/Props/Misc/PRP_Bin_A.fbx', h: 0.55, tex: hospTex },
    cooler:      { file: OFC + 'extras/water_cooler.fbx', h: 1.15, tex: officeTex },
    couchRed:    { file: OFC + 'couches/couch_red.fbx', h: 0.8, tex: officeTex },
    couchBlue:   { file: OFC + 'couches/couch_blue.fbx', h: 0.8, tex: officeTex },
    fileCab:     { file: OFC + 'file_cabinets/file_cabinet_small.fbx', h: 1.25, tex: officeTex },
    bedside:     { file: HOSP + 'FBX/Props/Medical/MED_BedsideCabinet_A.fbx', h: 0.88, tex: hospTex },
    ivpole:      { file: HOSP + 'FBX/Props/Medical/MED_IVPole_A.fbx', h: 2.0, tex: hospTex },
    clock:       { file: HOSP + 'FBX/Props/Fixtures/FIX_WallClock.fbx', h: 0.62, tex: hospTex, noNorm: true }
  };
  // which model each prop kind uses in each zone; kinds or zones that are missing fall back to the box version
  const KIND_MODEL = {
    chair: { hotel: 'confChair', office: 'officeChair', school: 'schoolChair', hospital: 'wheelchair' },
    desk: { office: 'officeDesk', school: 'schoolDesk' },
    gurney: { hospital: 'stretcher', _: 'stretcher' },
    trash: { _: 'bin' },
    cooler: { _: 'cooler' },
    bench: { hotel: 'couchRed', office: 'couchBlue' },
    cabinet: { office: 'fileCab', hospital: 'bedside' },
    ivpole: { _: 'ivpole' }
  };
  const MODELS = {};   // key -> { obj, half } once loaded
  const modelTexCache = {};
  function modelTexture(url) {
    if (!modelTexCache[url]) {
      const t = loader.load(url, undefined, undefined, () => { t.failed = true; });
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.encoding = THREE.sRGBEncoding;
      modelTexCache[url] = t;
    }
    return modelTexCache[url];
  }
  function prepareModel(def, raw) {
    raw.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = true;
      o.userData.face = [].concat(o.material).some(m => /ClockFace/.test(m.name));
      const old = [].concat(o.material), out = old.map(m => {
        const url = def.tex && def.tex(m.name);
        const nm = new THREE.MeshLambertMaterial({ color: url ? 0xffffff : (m.color ? m.color.getHex() : 0x888888) });
        if (url) nm.map = modelTexture(url);
        psxSnap(nm);
        return nm;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
    });
    const box = new THREE.Box3().setFromObject(raw), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const k = def.h / (def.noNorm ? size.x : size.y);
    const wrap = new THREE.Group(), inner = new THREE.Group();
    raw.scale.setScalar(k);
    raw.position.set(-ctr.x * k, def.noNorm ? -ctr.y * k : -box.min.y * k, -ctr.z * k);
    inner.add(raw); inner.rotation.y = def.ry || 0; wrap.add(inner);
    const b2 = new THREE.Box3().setFromObject(wrap);
    return { obj: wrap, half: Math.max(Math.abs(b2.min.z), b2.max.z) };
  }
  // the FBX files point at texture paths that do not exist; prepareModel swaps in its own materials, so skip those requests
  const propManager = new THREE.LoadingManager();
  propManager.setURLModifier(u => /\.(png|jpe?g|tga)$/i.test(u) ? 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' : u);
  const propLoader = new THREE.FBXLoader(propManager);
  Object.keys(MD).forEach(key => { pending++; propLoader.load(encodeURI(MD[key].file), raw => {
    try { MODELS[key] = prepareModel(MD[key], raw); } catch (e) { console.warn('Model failed:', key, e); }
    oneDone();
  }, undefined, err => { console.warn('Model not loaded:', key, err); oneDone(); }); });
  function modelFor(kind) {
    const m = KIND_MODEL[kind];
    const key = m && (m[zoneCur.name] || m._);
    return key && MODELS[key] || null;
  }

  const PROP_KINDS = {
    bench(g, p) {
      p('box', 'wood', 0, 0.46, 0, 1.5, 0.08, 0.45); p('box', 'wood', 0, 0.74, -0.2, 1.5, 0.4, 0.06);
      p('box', 'dark', -0.65, 0.22, 0, 0.08, 0.44, 0.4); p('box', 'dark', 0.65, 0.22, 0, 0.08, 0.44, 0.4);
    },
    chair(g, p) {
      p('box', 'wood', 0, 0.45, 0, 0.45, 0.06, 0.45); p('box', 'wood', 0, 0.74, -0.2, 0.45, 0.5, 0.05);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => p('box', 'dark', x * 0.19, 0.21, z * 0.19, 0.05, 0.42, 0.05));
    },
    extinguisher(g, p) { p('cyl', 'red', 0, 0.3, 0, 0.18, 0.6, 0.18); p('cyl', 'dark', 0, 0.66, 0, 0.07, 0.12, 0.07); p('box', 'dark', 0.06, 0.68, 0.06, 0.04, 0.04, 0.12); },
    trash(g, p) { p('cyl', 'dark', 0, 0.3, 0, 0.5, 0.6, 0.5); p('cyl', 'metal', 0, 0.61, 0, 0.54, 0.04, 0.54); },
    cooler(g, p) { p('box', 'white', 0, 0.45, 0, 0.36, 0.9, 0.36); p('cyl', 'blue', 0, 1.12, 0, 0.3, 0.42, 0.3); p('box', 'dark', 0, 0.62, 0.19, 0.12, 0.05, 0.03); },
    plant(g, p) { p('cyl', 'brown', 0, 0.16, 0, 0.42, 0.32, 0.42); p('cone', 'green', 0, 0.85, 0, 0.7, 1.0, 0.7); p('cone', 'green', 0.1, 1.3, 0, 0.4, 0.7, 0.4); },
    desk(g, p) {
      p('box', 'desk', 0, 0.74, 0, 1.3, 0.05, 0.62); p('box', 'dark', -0.58, 0.36, 0, 0.05, 0.72, 0.55); p('box', 'dark', 0.58, 0.36, 0, 0.05, 0.72, 0.55);
      p('box', 'dark', 0.1, 0.4, -0.28, 1.0, 0.7, 0.03);
    },
    gurney(g, p) {
      p('box', 'steel', 0, 0.78, 0, 0.72, 0.05, 1.9); p('box', 'sheet', 0, 0.86, 0.05, 0.62, 0.1, 1.55); p('box', 'sheet', 0, 0.93, -0.72, 0.4, 0.08, 0.3);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z]) => p('box', 'steel', x * 0.3, 0.38, z * 0.82, 0.05, 0.76, 0.05));
    },
    cabinet(g, p) {
      p('box', 'wood', 0, 0.5, 0, 0.8, 1.0, 0.4); p('box', 'dark', 0, 0.75, 0.205, 0.7, 0.01, 0.01); p('box', 'dark', 0, 0.35, 0.205, 0.7, 0.01, 0.01); p('box', 'metal', 0, 0.62, 0.21, 0.08, 0.03, 0.02);
    },
    ivpole(g, p) { p('cyl', 'steel', 0, 0.9, 0, 0.03, 1.8, 0.03); p('box', 'steel', 0, 1.82, 0, 0.5, 0.03, 0.03); p('cyl', 'dark', 0, 0.03, 0, 0.5, 0.05, 0.5); p('box', 'white', 0.15, 1.5, 0, 0.12, 0.25, 0.04); },
    wetsign(g, p) {
      const a = p('box', 'yellow', 0, 0.3, 0.08, 0.38, 0.6, 0.025); a.rotation.x = -0.22;
      const b = p('box', 'yellow', 0, 0.3, -0.08, 0.38, 0.6, 0.025); b.rotation.x = 0.22;
    }
  };
  const PROP_HALF = { cabinet: 0.25, ivpole: 0.25, desk: 0.35, gurney: 0.4, bench: 0.3, chair: 0.3, extinguisher: 0.15, trash: 0.3, cooler: 0.25, plant: 0.3, wetsign: 0.25 };
  function makeProp(kind) {
    const g = new THREE.Group();
    g.userData.kind = kind;
    const mdl = modelFor(kind);
    if (mdl) { g.add(mdl.obj.clone()); g.userData.half = mdl.half; return g; }
    const part = (geo, mat, x, y, z, sx, sy, sz) => {
      const m = new THREE.Mesh(PG[geo], PM[mat]);
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); g.add(m); return m;
    };
    PROP_KINDS[kind](g, part);
    return g;
  }
  // side: -1/+1 wall it stands against; ry: extra rotation (0 = back to the wall)
  function placeProp(kind, side, z, ry, inset) {
    const g = makeProp(kind);
    const x = side * (W / 2 - (g.userData.half || PROP_HALF[kind] || 0.3) - (inset || 0.05));
    g.position.set(x, 0, z);
    g.rotation.y = (side < 0 ? Math.PI / 2 : -Math.PI / 2) + (ry || 0);   // local +z faces into the hallway
    hall.add(g);
    if (refs) refs.props.push(g);
    return g;
  }


  // ---- fixed per-zone set dressing: identical in every normal hallway of a zone, spots clear of doors and baseline props ----
  const runnerGeo = new THREE.PlaneGeometry(1.2, SEG), artGeo = new THREE.PlaneGeometry(0.8, 1.1), artWideGeo = new THREE.PlaneGeometry(1.1, 0.75);
  const runnerMat = new THREE.MeshLambertMaterial({ color: 0x6a1a1a, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); psxSnap(runnerMat);
  const runnerEdgeMat = new THREE.MeshLambertMaterial({ color: 0xb08a3a, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); psxSnap(runnerEdgeMat);
  const edgeGeo = new THREE.PlaneGeometry(0.06, SEG);
  const frameMat = new THREE.MeshLambertMaterial({ color: 0x2a1c10 }); psxSnap(frameMat);
  const frameGeoTall = new THREE.BoxGeometry(0.03, 1.2, 0.9), frameGeoWide = new THREE.BoxGeometry(0.03, 0.85, 1.2);
  function paintingMat(a, b, c) {
    const cv = document.createElement('canvas'); cv.width = 48; cv.height = 64;
    const g = cv.getContext('2d');
    g.fillStyle = a; g.fillRect(0, 0, 48, 64);
    g.fillStyle = b; g.fillRect(0, 36, 48, 28);
    g.fillStyle = c; g.beginPath(); g.arc(30, 20, 8, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(8, 40, 10, 24); g.fillRect(20, 46, 8, 18);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.NearestFilter;
    const m = new THREE.MeshBasicMaterial({ map: t, color: 0xb0b0b0 }); return m;
  }
  const PAINTINGS = [paintingMat('#6a7a8a', '#3a4a3a', '#d8c070'), paintingMat('#7a5a4a', '#2a3a4a', '#e0d0b0'), paintingMat('#4a5a6a', '#6a5a3a', '#c06050')];
  const artMat = url => { const t = modelTexture(url); return new THREE.MeshBasicMaterial({ map: t, color: 0xb0b0b0 }); };
  const ART_MATS = {};
  function artFor(zone) {
    if (zone === 'hotel') return { mats: PAINTINGS, spots: [[-1, 0], [1, 13], [-1, 13]], geo: artGeo };
    if (zone === 'office') return { mats: [ART_MATS.chart || (ART_MATS.chart = artMat(OFC + 'textures/whiteboard.png')), ART_MATS.para || (ART_MATS.para = artMat(OFC + 'textures/paradise.png'))], spots: [[-1, 0], [1, 0], [-1, 13]], geo: artWideGeo };
    if (zone === 'school') return { mats: [ART_MATS.chart2 || (ART_MATS.chart2 = artMat(HOSP + 'Textures/T_G_Chart.png')), PAINTINGS[1]], spots: [[-1, 0], [1, 0], [1, 13]], geo: artGeo };
    return { mats: [ART_MATS.anat || (ART_MATS.anat = artMat(HOSP + 'Textures/T_G_Poster_Anatomy.png')), ART_MATS.chart3 || (ART_MATS.chart3 = artMat(HOSP + 'Textures/T_G_Chart.png'))], spots: [[-1, 0], [1, 0], [-1, 13]], geo: artGeo };
  }
  const ZONE_FURNITURE = {
    hotel: [{ kind: 'plant', side: -1, seg: 13 }, { kind: 'bench', side: 1, seg: 13 }],
    office: [{ kind: 'cabinet', side: -1, seg: 13 }, { kind: 'cooler', side: 1, seg: 13 }, { kind: 'plant', side: 1, seg: 0 }],
    school: [{ kind: 'trash', side: 1, seg: 13 }, { kind: 'chair', side: -1, seg: 13 }],
    hospital: [{ kind: 'ivpole', side: -1, seg: 13 }, { kind: 'cabinet', side: 1, seg: 13 }, { kind: 'trash', side: -1, seg: 0 }]
  };
  // ---- zone decor: door number plates (hotel), wall clock (office), exit sign (hospital) ----
  const plateGeo = new THREE.PlaneGeometry(0.34, 0.16), clockGeo = new THREE.CircleGeometry(0.26, 20), signExitGeo = new THREE.PlaneGeometry(0.7, 0.26);
  const NUM_MATS = {};
  for (let n = 100; n <= 125; n++) {
    const c = document.createElement('canvas'); c.width = 68; c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = '#b8a060'; g.fillRect(0, 0, 68, 32); g.strokeStyle = '#3a2c10'; g.lineWidth = 2; g.strokeRect(1, 1, 66, 30);
    g.fillStyle = '#20180a'; g.font = 'bold 22px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 34, 17);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.NearestFilter;
    NUM_MATS[n] = new THREE.MeshBasicMaterial({ map: t, color: 0xb0b0b0 });
  }
  const CLOCK_MATS = [[10, 10], [4, 20]].map(([hh, mm]) => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#e8e8e0'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3; g.stroke();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.fillStyle = '#222'; g.fillRect(32 + Math.sin(a) * 25 - 1, 32 - Math.cos(a) * 25 - 1, 2, 2); }
    const hand = (a, len, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(32, 32); g.lineTo(32 + Math.sin(a) * len, 32 - Math.cos(a) * len); g.stroke(); };
    hand((hh % 12 + mm / 60) * Math.PI / 6, 14, 3); hand(mm * Math.PI / 30, 22, 2);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.NearestFilter;
    return new THREE.MeshBasicMaterial({ map: t, color: 0xb8b8b8 });
  });
  // door order along the hallway, nearest first; numbers go 101..108
  const DOOR_ORDER = DOOR_SLOTS.map((sl, k) => k).slice(0, 8).sort((a, b) => DOOR_SLOTS[b].z - DOOR_SLOTS[a].z);
  const CLOCK_SPOT = { seg: 7, side: -1 };
  const LOCKER_RANGES = { '1': [7, 8], '-1': [6, 7] };
  const lockerGeo = new THREE.BoxGeometry(0.4, 1.9, 0.38);
  function zoneDecor(zone) {
    const d = { numbers: null, clock: null, exitSign: null, rules: 0 };
    if (zone.name === 'hotel') d.numbers = DOOR_ORDER.map((k, i) => 101 + i);
    if (zone.name === 'office') d.clock = 0;
    if (zone.name === 'hospital') d.exitSign = 'on';
    return d;
  }

  let hall = null, figureShown = false, hasFigure = false, tapeObj = null;
  let refs = null;                    // handles into the current hall, for anomalies
  let hallDisposables = [];           // per-hallway clones (textures/materials), freed on the next spawn
  const M = (cfg, key) => (cfg.mats && cfg.mats[key]) || MAT_ZONES[cfg.zone.name][key];
  const ceilAt = (cfg, i) => cfg.ceilH[Math.min(i, cfg.ceilH.length - 1)];
  const sideOf = (cfg, k) => cfg.doorSides ? cfg.doorSides[k] : DOOR_SLOTS[k].side;
  function disposeHall() {
    hallDisposables.forEach(o => o.dispose());
    hallDisposables = [];
  }
  function buildHallway(cfg) {
    if (hall) scene.remove(hall);   // shared geometry/materials are never disposed; per-hallway clones are
    disposeHall();
    hall = new THREE.Group();
    refs = { doors: [], lamps: {}, pivots: {}, ceilings: [], walls: [], floors: [], farEnd: null, nearEnd: null, sign: null, props: [], segs: cfg.segs };
    const NT = cfg.segs, Wd = cfg.width, sx = Wd / W;
    tapeObj = null;
    const add =(geo, mat, x, y, z, ry) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (ry) m.rotation.y = ry;
      hall.add(m);
      return m;
    };

    for (let i = 0; i < NT; i++) {
      const z = segZ(i), ch = ceilAt(cfg, i), ws = ch / H;
      const wl = add(GEO.wall, M(cfg, cfg.walls[Math.min(i, N - 1)].l), -Wd / 2 - 0.1, ch / 2, z, Math.PI / 2);
      const wr = add(GEO.wall, M(cfg, cfg.walls[Math.min(i, N - 1)].r), Wd / 2 + 0.1, ch / 2, z, -Math.PI / 2);
      if (ws !== 1) { wl.scale.y = ws; wr.scale.y = ws; }
      refs.walls[i] = [wl, wr];
      if (!cfg.floorMissing.has(i)) {
        const f = add(GEO.floor, M(cfg, cfg.floorTex[i] || cfg.theme.floor), 0, -0.1, z);
        f.scale.x = sx; refs.floors[i] = f;
      }
      const lit = i < N ? LIGHT_SEGS.includes(i) : i % 3 === 1;
      const swing = cfg.lampSway.has(i);
      const lampOn = lit && cfg.lights !== 'off' && !cfg.lampOff.has(i);
      if (!cfg.ceilingMissing.has(i)) {
        const c = add(GEO.floor, lit && !swing ? (lampOn ? M(cfg, 'light_on') : M(cfg, 'light_off')) : M(cfg, cfg.theme.ceiling), 0, ch + 0.1, z);
        c.scale.x = sx;
        if (lit && !swing) { refs.lamps[i] = c; if (cfg.lampTilt.has(i)) c.rotation.z = cfg.lampTilt.get(i); }
        refs.ceilings[i] = c;
      }
      if (swing) {
        const pv = new THREE.Group();
        pv.position.set(0, ch, z);
        const rod = new THREE.Mesh(GEO.rod, M(cfg, cfg.theme.ceiling)); rod.position.y = -0.25; pv.add(rod);
        const lamp = new THREE.Mesh(GEO.lampBody, lampOn ? M(cfg, 'light_on') : M(cfg, 'light_off')); lamp.position.y = -0.55; pv.add(lamp);
        hall.add(pv);
        refs.pivots[i] = pv;
      }
    }

    DOOR_SLOTS.forEach((slot, k) => {
      const key = cfg.doors[k];
      if (!key) { refs.doors[k] = null; return; }
      const side = sideOf(cfg, k), ds = cfg.doorScale[k] || null;
      const fit = Math.min(1, (ceilAt(cfg, Math.min(NT - 1, Math.floor(-slot.z / SEG))) - 0.1) / 2.2);
      const dh = (ds ? ds.h : 1) * fit, dw = ds ? ds.w : 1;
      const m = add(GEO.door, M(cfg, key), side * (Wd / 2 - 0.05), 1.1 * dh, slot.z);
      if (ds || fit < 1) m.scale.set(1, dh, dw);
      if (cfg.doorTilt[k]) m.rotation.x = cfg.doorTilt[k];
      refs.doors[k] = m;
    });

    const dc = cfg.decor, mir = cfg.mirror ? -1 : 1;
    if (dc && !cfg.escape) {
      if (dc.numbers) DOOR_ORDER.forEach((k, i) => {
        if (!cfg.doors[k]) return;
        const side = sideOf(cfg, k), m = NUM_MATS[dc.numbers[i]];
        if (m) add(plateGeo, m, side * (Wd / 2 - 0.03), Math.min(2.45, ceilAt(cfg, Math.floor(-DOOR_SLOTS[k].z / SEG)) - 0.35), DOOR_SLOTS[k].z, -side * Math.PI / 2);
      });
      if (dc.clock !== null) {
        const cx = CLOCK_SPOT.side * mir * (Wd / 2 - 0.03), cz = segZ(CLOCK_SPOT.seg), cry = -CLOCK_SPOT.side * mir * Math.PI / 2;
        if (MODELS.clock) {
          const cm = MODELS.clock.obj.clone();
          cm.traverse(o => { if (o.isMesh && o.userData.face) o.material = CLOCK_MATS[dc.clock]; });
          cm.position.set(cx, 2.4, cz); cm.rotation.y = cry; hall.add(cm);
        } else add(clockGeo, CLOCK_MATS[dc.clock], cx, 2.4, cz, cry);
      }
      if (dc.exitSign) refs.exitSign = add(signExitGeo, EXIT_MAT, 0, 2.6, -NT * SEG + 0.06);
      add(rulesGeo, RULES[dc.rules || 0].mat, mir * (Wd / 2 - 0.03), 1.65, -3.4, -mir * Math.PI / 2);
    }
    if (cfg.tape !== null && !cfg.escape) {
      tapeObj = makeTape(cfg.tape);
      tapeObj.position.set(-0.8 * mir, 0, segZ(1));
      hall.add(tapeObj);
    }
    if (cfg.lockers) {
      const side = cfg.lockers, [a, b] = LOCKER_RANGES[String(side)];
      const z0 = -a * SEG - 0.2, z1 = -(b + 1) * SEG + 0.2;
      for (let z = z0 - 0.2, i = 0; z > z1; z -= 0.4, i++) add(lockerGeo, i % 2 ? PM.locker2 : PM.locker, side * (Wd / 2 - 0.2), 0.95, z);
    }
    cfg.extraProps.forEach(e => { const g = placeProp(e.kind, e.side, e.z, e.ry || 0, e.inset); if (e.x !== undefined) g.position.x = e.x; });
    if (cfg.prop) placeProp(cfg.prop.kind, cfg.mirror ? -cfg.prop.side : cfg.prop.side, segZ(cfg.prop.seg), cfg.prop.ry);
    if (!cfg.escape) {
      const zn = cfg.zone.name, ln = NT * SEG;
      if (zn === 'hotel') for (let i = 0; i < NT; i++) if (!cfg.floorMissing.has(i)) {
        const r = add(runnerGeo, runnerMat, 0, 0.03, segZ(i)); r.rotation.x = -Math.PI / 2; r.scale.x = Math.min(1, Wd / W);
        [-0.57, 0.57].forEach(ex => { const e = add(edgeGeo, runnerEdgeMat, ex * Math.min(1, Wd / W), 0.034, segZ(i)); e.rotation.x = -Math.PI / 2; });
      }
      const art = artFor(zn);
      art.spots.forEach(([sd0, sg], i) => {
        if (sg >= NT) return;
        const sd = cfg.mirror ? -sd0 : sd0, m = art.mats[i % art.mats.length];
        add(art.geo === artGeo ? frameGeoTall : frameGeoWide, frameMat, sd * (Wd / 2 - 0.015), 1.55, segZ(sg));
        add(art.geo, m, sd * (Wd / 2 - 0.05), 1.55, segZ(sg), -sd * Math.PI / 2);
      });
      if (cfg.width === W) ZONE_FURNITURE[zn].forEach(f => { if (f.seg < NT) placeProp(f.kind, cfg.mirror ? -f.side : f.side, segZ(f.seg), 0); });
    }
    const signSide = cfg.mirror ? 1 : -1;
    refs.sign = add(signGeo, signMat, signSide * (Wd / 2 - 0.03), 1.9, -5.6, -signSide * Math.PI / 2);
    add(signGeo, signMat, -signSide * (Wd / 2 - 0.03), 1.9, -5.6, signSide * Math.PI / 2);
    const NV = cfg.visSegs || NT, endZ0 = -NV * SEG, chEnd = ceilAt(cfg, NV - 1);
    if (!cfg.escape) {
      const n = Math.random() < 0.5 ? 1 : 2;
      const spots = NOTE_SPOTS.slice().sort(() => Math.random() - 0.5).slice(0, n);
      spots.forEach(([side0, seg]) => {
        const side = cfg.mirror ? -side0 : side0;
        const m = add(noteGeo, pick(NOTE_MATS), side * (Wd / 2 - 0.02), 1.15 + Math.random() * 0.7, segZ(seg) + (Math.random() - 0.5) * 0.8, -side * Math.PI / 2);
        m.rotation.z = (Math.random() - 0.5) * 0.25;
      });
    } else {
      add(GEO.end, EXIT_MAT, 0, H / 2, endZ0 + 0.05);
      const exLight = new THREE.PointLight(0x55ff88, 1.4, 14);
      exLight.position.set(0, 1.8, endZ0 + 3);
      hall.add(exLight);
    }
    refs.farEnd = add(GEO.end, BLACK, 0, chEnd / 2, endZ0);
    refs.farEnd.scale.set(sx, chEnd / H, 1);
    if (cfg.endMode === 'door') add(END_GEO.door, END_MATS.door, 0, 1.1, endZ0 + 0.04);
    else if (cfg.endMode === 'elevator') { add(END_GEO.elevator, END_MATS.elevator, 0, 1.1, endZ0 + 0.04); add(END_GEO.strip, END_MATS.glow, 0, 2.3, endZ0 + 0.04); }
    else if (cfg.endMode === 'window') { add(END_GEO.winFrame, END_MATS.frame, 0, 1.6, endZ0 + 0.03); add(END_GEO.win, END_MATS.window, 0, 1.6, endZ0 + 0.04); }
    refs.nearEnd = add(GEO.end, BLACK, 0, H / 2, 0, Math.PI);
    refs.nearEnd.scale.x = sx;
    // the figure lives inside the hall group, so it is removed together with the hallway
    if (figureModel) { if (figureModel.parent) figureModel.parent.remove(figureModel); figureModel.visible = false; }
    hasFigure = !!(cfg.figure && figureModel);
    figureShown = hasFigure;
    endZ = endZ0 + 0.6;
    figZ = -L + 4;
    if (hasFigure) {
      figureModel.position.set(0, 0, figZ);
      figureModel.visible = true;
      hall.add(figureModel);
    }
    scene.add(hall);

    lights.forEach((pl, i) => {
      pl.position.set(0, ceilAt(cfg, LIGHT_SEGS[i]) - 0.3, segZ(LIGHT_SEGS[i]));
      pl.intensity = cfg.lights === 'off' || cfg.lampOff.has(LIGHT_SEGS[i]) ? 0 : 1.1;
    });
    ambient.intensity = cfg.lights === 'off' ? 0.09 : 0.7;
    ambient.color.setHex(cfg.zone.tint);
    lights.forEach(pl => pl.color.setHex(cfg.zone.lamp));
    scene.fog.color.setHex(cfg.zone.fog);
  }

  // ---- anomalies ----
  // Each anomaly is a setup that edits the normal config.
  // difficulty: 1 obvious .. 3 subtle. weight: relative chance of being picked.
  const rand = (a, b) => a + Math.random() * (b - a);
  const doorPos = k => ({ x: DOOR_SLOTS[k].side * (W / 2 - 0.05), z: DOOR_SLOTS[k].z });
  // Per-hallway texture/material clone: the shared ones are never touched. Freed by disposeHall().
  function cloneWallMat(cfg, baseKey, tweak) {
    const id = baseKey + '@glitch';
    const base = MAT_ZONES[cfg.zone.name][baseKey];
    const tex = base.map.clone();
    tex.needsUpdate = true;
    const mat = base.clone();
    mat.map = tex;
    psxSnap(mat);
    if (tweak) tweak(tex);
    cfg.mats = cfg.mats || {};
    cfg.mats[id] = mat;
    hallDisposables.push(tex, mat);
    return { id, tex };
  }
  const glitchSegs = () => { const a = 3 + Math.floor(Math.random() * 3); return [a, a + 4]; };   // a run of ~5 segments
  function glitchWalls(cfg, baseKey, tweak) {
    const g = cloneWallMat(cfg, baseKey, tweak);
    const [a, b] = glitchSegs();
    for (let i = a; i <= b; i++) { cfg.walls[i].l = g.id; cfg.walls[i].r = g.id; }
    cfg.state.glitchTex = g.tex;
    return g;
  }
  const pickDoors = n => {
    const idx = Array.from({ length: BASE_DOORS }, (_, i) => i).sort(() => Math.random() - 0.5);
    return idx.slice(0, n);
  };
  // Return-trip anomalies: the change lands the moment the player turns (dir becomes 1), on things at least
  // 6 m behind them, which the +-75 degree head turn can never bring into view.
  const FOG_TMP = new THREE.Color();
  const BEHIND = 6;
  function creak(x, z) { Audio3.tone({ f: 150, f2: 85, dur: 0.6, type: 'sawtooth', vol: 0.06, attack: 0.08, x, y: 1.2, z }); subtitle('[creak]', 1.6); }
  const RETURN_FX = {
    door(c) {
      const pz = camera.position.z;
      const ks = []; refs.doors.forEach((m, k) => { if (m && m.material !== BLACK && DOOR_SLOTS[k].z < pz - BEHIND) ks.push(k); });
      if (!ks.length) return false;
      const k = pick(ks);
      refs.doors[k].material = BLACK;                    // the door is now an open, dark doorway
      creak(refs.doors[k].position.x, refs.doors[k].position.z); return true;
    },
    prop(c) {
      const pz = camera.position.z, segs = [];
      for (let i = 1; i < N - 1; i++) if (segZ(i) < pz - BEHIND - 1) segs.push(i);
      if (!segs.length) return false;
      const z = segZ(pick(segs)), g = makeProp(pick(['chair', 'wetsign', 'trash']));
      g.position.set(rand(-0.6, 0.6), 0, z); g.rotation.y = rand(0, Math.PI); hall.add(g); refs.props.push(g);
      creak(g.position.x, z); return true;
    },
    light(c) {
      const pz = camera.position.z, ix = [];
      LIGHT_SEGS.forEach((sg, li) => { if (refs.lamps[sg] && lights[li].intensity > 0 && segZ(sg) < pz - BEHIND) ix.push(li); });
      if (!ix.length) return false;
      const li = pick(ix), sg = LIGHT_SEGS[li];
      refs.lamps[sg].material = M(c.cfg, 'light_off'); lights[li].intensity = 0;
      creak(0, segZ(sg)); return true;
    },
    figure(c) {
      if (!figureModel || camera.position.z - figZ < 12) return false;
      figureModel.position.set(0, 0, figZ); figureModel.visible = true; hall.add(figureModel);
      hasFigure = true; figureShown = true; return true;
    }
  };
  function returnTrip(name, difficulty, fx) {
    return { name, difficulty, weight: 1, returnTrip: true,
      apply() {},
      start(c) { c.addTrigger({ dir: 1, fn: () => { if (!RETURN_FX[fx](c)) RETURN_FX.door(c); } }); } };
  }
  const ANOMALIES = [
    { name: 'Corrupted hallway', difficulty: 1, weight: 1,
      apply(cfg) {
        const t = THEMES.noise;
        cfg.theme = t;
        cfg.walls = Array.from({ length: N }, () => ({ l: t.wall, r: t.wall }));
      } },
    { name: 'Lights out', difficulty: 1, weight: 1,
      apply(cfg) { cfg.lights = 'off'; } },
    { name: 'Flickering lights', difficulty: 1, weight: 1,
      apply(cfg) { cfg.lights = 'flicker'; } },
    { name: 'Knocking door', difficulty: 2, weight: 1,
      apply(cfg) {
        const p = doorPos(Math.floor(Math.random() * BASE_DOORS));
        cfg.audio = { type: 'knock', x: p.x, y: 1.1, z: p.z };
      } },
    { name: 'Ghost whisper', difficulty: 3, weight: 1,
      apply(cfg) { cfg.audio = { type: 'whisper' }; } },
    { name: 'Music behind a door', difficulty: 2, weight: 1,
      apply(cfg) {
        const p = doorPos(pick([1, 2, 5, 6]));   // mid-hallway doors, so there is distance to fade over
        cfg.audio = { type: 'music', x: p.x, y: 1.2, z: p.z };
      } },
    { name: 'Phone ringing', difficulty: 2, weight: 1,
      apply(cfg) {
        const p = doorPos(pick([1, 2, 4, 5, 6]));
        cfg.audio = { type: 'phone', x: p.x, y: 1.2, z: p.z, t: 0.5 };
      } },
    { name: 'Radio static', difficulty: 2, weight: 1,
      apply(cfg) {
        cfg.audio = { type: 'static', x: 0, y: H - 0.3, z: segZ(3 + Math.floor(Math.random() * 8)) };
      } },
    { name: 'Wrong lamp', difficulty: 2, weight: 1,
      apply(cfg) { cfg.lampOff.add(pick(LIGHT_SEGS)); } },
    { name: 'Floor swap', difficulty: 2, weight: 1,
      apply(cfg) {
        const segs = [];
        for (let i = 1; i < N - 1; i++) segs.push(i);
        for (let k = 0; k < 1 + Math.floor(Math.random() * 2); k++) cfg.floorTex[segs.splice(Math.floor(Math.random() * segs.length), 1)[0]] = 'floor_concrete';
      } },
    { name: 'Missing ceiling', difficulty: 2, weight: 1,
      apply(cfg) {
        const segs = [];
        for (let i = 2; i < N - 1; i++) if (!LIGHT_SEGS.includes(i)) segs.push(i);
        for (let k = 0; k < 1 + Math.floor(Math.random() * 2); k++) cfg.ceilingMissing.add(segs.splice(Math.floor(Math.random() * segs.length), 1)[0]);
      } },
    { name: 'Extra door', difficulty: 3, weight: 1,
      apply(cfg) { cfg.doors[BASE_DOORS + Math.floor(Math.random() * (DOOR_SLOTS.length - BASE_DOORS))] = 'door'; } },
    { name: 'Camera tilt', difficulty: 3, weight: 1,
      apply(cfg) { cfg.tilt = true; } },
    { name: 'Figure in the dark', difficulty: 3, weight: 1,
      apply(cfg) { cfg.figure = true; } },
    { name: 'Missing floor tiles', difficulty: 1, weight: 1,
      apply(cfg) {
        const segs = [];
        for (let i = 2; i < N - 1; i++) segs.push(i);
        for (let k = 0; k < 2; k++) cfg.floorMissing.add(segs.splice(Math.floor(Math.random() * segs.length), 1)[0]);
      } },
    { name: 'Boarded-up door', difficulty: 2, weight: 1,
      apply(cfg) { cfg.doors[Math.floor(Math.random() * BASE_DOORS)] = 'door_boards'; } },
    { name: 'Emergency exit door', difficulty: 2, weight: 1,
      apply(cfg) { cfg.doors[Math.floor(Math.random() * BASE_DOORS)] = 'door_exit'; } },
    { name: 'Missing door', difficulty: 3, weight: 1,
      apply(cfg) { cfg.doors[Math.floor(Math.random() * BASE_DOORS)] = null; } },
    { name: 'Mixed walls', difficulty: 1, weight: 1,
      apply(cfg) {
        // cycle three textures along both walls, offset per side so it looks chaotic
        const set = cfg.theme.mixed;
        const off = Math.floor(Math.random() * 3);
        for (let i = 0; i < N; i++) {
          cfg.walls[i].l = set[(i + off) % 3];
          cfg.walls[i].r = set[(i + off + 1) % 3];
        }
      } },

    // ---- Part B: geometry (config only) ----
    { name: 'Door size', difficulty: 2, weight: 1,
      apply(cfg) {
        const kind = pick(['tall', 'short', 'wide']);
        const f = kind === 'tall' ? { w: 1, h: 1.3 } : kind === 'short' ? { w: 1, h: 0.68 } : { w: 1.7, h: 1 };
        pickDoors(1 + Math.floor(Math.random() * 3)).forEach(k => { cfg.doorScale[k] = f; });
      } },
    { name: 'Crooked doors', difficulty: 2, weight: 1,
      apply(cfg) {
        pickDoors(1 + Math.floor(Math.random() * 3)).forEach(k => { cfg.doorTilt[k] = THREE.MathUtils.degToRad((Math.random() < 0.5 ? -1 : 1) * rand(5, 8)); });
      } },
    { name: 'Crooked lamps', difficulty: 3, weight: 1,
      apply(cfg) {
        LIGHT_SEGS.slice().sort(() => Math.random() - 0.5).slice(0, 2).forEach(i => cfg.lampTilt.set(i, THREE.MathUtils.degToRad((Math.random() < 0.5 ? -1 : 1) * rand(4, 6))));
      } },
    { name: 'Swaying lamp', difficulty: 2, weight: 1,
      apply(cfg) { cfg.lampSway.add(pick([4, 7, 10])); cfg.state.t = 0; },
      update(dt, c) {
        const st = c.cfg.state; st.t += dt;
        c.cfg.lampSway.forEach(i => {
          const a = 0.32 * Math.sin(st.t * 1.7);
          const pv = c.refs.pivots[i];
          if (!pv) return;
          pv.rotation.x = a;
          const li = LIGHT_SEGS.indexOf(i);
          if (li >= 0) lights[li].position.set(0, ceilAt(c.cfg, i) - 0.55 * Math.cos(a), segZ(i) + 0.55 * Math.sin(a));
        });
      } },
    { name: 'Mirrored layout', difficulty: 3, weight: 1,
      available: () => !!learnedSides,
      apply(cfg) {
        cfg.doorSides = learnedSides.map(sd => -sd);
        cfg.mirror = true;
      } },
    { name: 'Upside-down wall', difficulty: 3, weight: 1,
      apply(cfg) { glitchWalls(cfg, cfg.theme.wall, t => { t.center.set(0.5, 0.5); t.rotation = Math.PI; }); } },
    { name: 'Stretched wall', difficulty: 2, weight: 1,
      apply(cfg) { glitchWalls(cfg, cfg.theme.wall, t => { t.repeat.set(t.repeat.x * 0.3, t.repeat.y * 2.2); }); } },
    { name: 'Crawling wall', difficulty: 2, weight: 1,
      apply(cfg) { glitchWalls(cfg, cfg.theme.wall); },
      update(dt, c) { const t = c.cfg.state.glitchTex; if (t) t.offset.x += dt * 0.08; },
      cleanup(c) { if (c.cfg && c.cfg.state.glitchTex) c.cfg.state.glitchTex.dispose(); } },

    // ---- Part D: controls and perception (all values live in RT/camera/fog and are reset by resetRuntime) ----
    { name: 'Speed change', difficulty: 2, weight: 1,
      apply(cfg) { cfg.state.speed = Math.random() < 0.5 ? 0.6 : 1.5; },
      start(c, cfg) { c.RT.speed = cfg.state.speed; } },
    { name: 'Footstep desync', difficulty: 3, weight: 1,
      apply(cfg) { cfg.state.mode = pick(['slow', 'fast', 'late']); },
      start(c, cfg) {
        const m = cfg.state.mode;
        c.RT.step = m === 'slow' ? 0.5 : m === 'fast' ? 2 : 1;
        c.RT.stepDelay = m === 'late' ? 0.45 : 0;
      } },
    // Effects of these three build up from ~7 m to ~19 m and then stay, so they are also visible on the way back.
    { name: 'FOV drift', difficulty: 3, weight: 1,
      apply(cfg) { cfg.state.mode = pick(['zoomIn', 'zoomOut', 'fisheye']); cfg.state.p = 0; },
      update(dt, c) {
        const st = c.cfg.state;
        st.p = Math.max(st.p, Math.max(0, Math.min(1, (-c.z - 7) / 12)));
        const f = st.mode === 'zoomIn' ? FOV0 - 18 * st.p : st.mode === 'zoomOut' ? FOV0 + 18 * st.p : FOV0 + 10 * st.p;
        if (Math.abs(f - c.camera.fov) > 0.05) { c.camera.fov = f; c.camera.updateProjectionMatrix(); }
        post.u.warp.value = st.mode === 'fisheye' ? 3.2 * st.p : 0;
      } },
    { name: 'Head bob change', difficulty: 2, weight: 1,
      apply(cfg) { cfg.state.bob = Math.random() < 0.5 ? 3.2 : 0; cfg.state.p = 0; },
      update(dt, c) {
        const st = c.cfg.state;
        st.p = Math.max(st.p, Math.max(0, Math.min(1, (-c.z - 7) / 8)));
        c.RT.bob = 1 + (st.bob - 1) * st.p;
      } },
    { name: 'Fog shift', difficulty: 2, weight: 1,
      apply(cfg) { cfg.state.mode = pick(['thicken', 'clear']); cfg.state.p = 0; },
      update(dt, c) {
        const st = c.cfg.state, f = c.scene.fog;
        st.p = Math.max(st.p, Math.max(0, Math.min(1, (-c.z - 7) / 10)));
        const p = st.p;
        if (st.mode === 'thicken') {
          f.near = FOG_NEAR0 - 4 * p; f.far = FOG_FAR0 - 17 * p;
          f.color.setRGB(0.16 * p, 0.02 * p, 0.02 * p).lerp(FOG_TMP.setHex(zoneCur.fog), 1 - p);
        } else { f.near = FOG_NEAR0 + 18 * p; f.far = FOG_FAR0 + 32 * p; }   // the fog lifts and the whole hall shows
      } },
    returnTrip('Door opens behind you', 2, 'door'),
    returnTrip('Prop appears behind you', 2, 'prop'),
    returnTrip('Light dies behind you', 2, 'light'),
    returnTrip('Figure far behind you', 3, 'figure'),
    { name: 'Stretching hallway', difficulty: 3, weight: 1,
      apply(cfg) { cfg.segs = N + 8; cfg.visSegs = N; },
      update(dt, c) {
        const f = c.refs.farEnd, want = Math.max(-L - 8 * SEG, Math.min(f.position.z, c.z - 12));   // stays 12 m ahead, up to +24 m
        if (want < f.position.z) { f.position.z = want; c.endZ = want + 0.6; }
      } },
    { name: 'Shrinking ceiling', difficulty: 2, weight: 1,
      apply(cfg) { cfg.ceilH = Array.from({ length: N }, (_, i) => i < 3 ? H : H - 1.1 * Math.min(1, (i - 3) / 9)); } },
    // ---- Part C: props (relative to the run's baseline prop) ----
    { name: 'Prop missing', difficulty: 2, weight: 1,
      available: () => !!baseline,
      apply(cfg) { cfg.prop = null; } },
    { name: 'Prop moved', difficulty: 2, weight: 1,
      available: () => !!baseline,
      apply(cfg) {
        const alt = PROP_SPOTS.filter(sp => sp.seg !== baseline.seg || sp.side !== baseline.side);
        const sp = pick(alt);
        cfg.prop.seg = sp.seg; cfg.prop.side = sp.side;
      } },
    { name: 'Prop swapped', difficulty: 3, weight: 1,
      available: () => !!baseline,
      apply(cfg) { cfg.prop.kind = pick(BASE_KINDS.filter(k => k !== baseline.kind)); } },
    { name: 'Prop facing wrong way', difficulty: 3, weight: 1,
      available: () => !!baseline && FACING_KINDS.indexOf(baseline.kind) >= 0,
      apply(cfg) { cfg.prop.ry = Math.PI; } },
    // ---- Part E: zone-specific anomalies (only picked while that zone is active) ----
    { name: 'Room numbers skip', zone: 'hotel', difficulty: 3, weight: 1.6,
      apply(cfg) {
        const n = cfg.decor.numbers, j = 2 + Math.floor(Math.random() * 5);
        if (Math.random() < 0.5) for (let i = j; i < n.length; i++) n[i] += 1;
        else n[j] = n[j - 1];
      } },
    { name: 'Wrong clock', zone: 'office', difficulty: 2, weight: 1.6, apply(cfg) { cfg.decor.clock = 1; } },
    { name: 'Desk in the hall', zone: 'office', difficulty: 2, weight: 1.6,
      apply(cfg) {
        const z = segZ(10);
        cfg.extraProps.push({ kind: 'desk', side: -1, z, ry: 0 });
        cfg.extraProps.push({ kind: 'chair', side: -1, z, ry: Math.PI, inset: 0.6 });
      } },
    { name: 'Locker row', zone: 'school', difficulty: 2, weight: 1.6,
      apply(cfg) { cfg.lockers = baseline && baseline.side === 1 && baseline.seg >= 7 ? -1 : 1; } },
    { name: 'Classroom desk in the hall', zone: 'school', difficulty: 2, weight: 1.6,
      apply(cfg) { cfg.extraProps.push({ kind: 'desk', side: -1, z: segZ(10), ry: 0 }); } },
    { name: 'Gurney', zone: 'hospital', difficulty: 2, weight: 1.6,
      apply(cfg) { cfg.extraProps.push({ kind: 'gurney', side: -1, z: segZ(8) + 0.1, ry: Math.PI / 2, inset: 0.15 }); } },
    { name: 'Flickering exit sign', zone: 'hospital', difficulty: 2, weight: 1.6,
      apply(cfg) { cfg.decor.exitSign = 'flicker'; cfg.state.t = 0; },
      update(dt, c) {
        const st = c.cfg.state, sg = c.refs.exitSign; if (!sg) return;
        if (save.photo) { sg.visible = true; if (sg.material) sg.material.opacity = 0.35; return; }
        st.t -= dt; if (st.t <= 0) { st.t = 0.05 + Math.random() * 0.35; sg.visible = Math.random() > 0.4; }
      } },
    { name: 'Rules poster typo', difficulty: 3, weight: 1.3, apply(cfg) { cfg.decor.rules = 1 + Math.floor(Math.random() * RULES_TYPOS.length); } },
    { name: 'Lit end door', difficulty: 2, weight: 1, apply(cfg) { cfg.endMode = 'door'; } },
    { name: 'Elevator at the end', difficulty: 2, weight: 1, apply(cfg) { cfg.endMode = 'elevator'; } },
    { name: 'Window at the end', difficulty: 3, weight: 1, apply(cfg) { cfg.endMode = 'window'; } }
  ];

  // ---- audio anomalies: runtime state, driven from the frame loop while PLAYING ----
  let aud = null;
  let fakeT = -1;   // seconds of walking until the next fake-out, or -1 for none this round
  function startAnomalyAudio(a) {
    Audio3.stopAllAnomalyAudio();
    aud = a ? Object.assign({ h: null, t: 0, started: false, vol: -1 }, a) : null;
  }
  let subT = 0, subsOn = true;
  function subtitle(text, dur) {
    if (!subsOn) return;
    const el = document.getElementById('subs');
    el.textContent = text; el.style.display = 'block'; subT = dur || 2;
  }
  function updateAnomalyAudio(dt) {
    if (!aud) return;
    const cx = camera.position.x, cz = camera.position.z;
    if (aud.type === 'knock') {
      if (!aud.started) {
        if (Math.abs(cz - aud.z) <= 15) { aud.started = true; aud.t = rand(3, 6); }   // only once the door is near
      } else {
        aud.t -= dt;
        if (aud.t <= 0) { Audio3.playAt('knock', { x: aud.x, y: aud.y, z: aud.z, volume: 0.9 }); subtitle('[knocking]', 1.8); aud.t = rand(3, 6); }
      }
    } else if (aud.type === 'whisper') {
      if (!aud.started && cz <= -L / 2) { aud.started = true; aud.t = 0.5; aud.waiting = true; }
      if (!aud.started) return;
      const bz = cz - dir * 2;   // 2 m behind the player, recomputed so it stays behind after a turn
      if (aud.h && aud.h.playing) { aud.h.setPosition(cx, 1.6, bz); return; }
      if (!aud.waiting) { aud.waiting = true; aud.t = rand(6, 11); }
      aud.t -= dt;
      if (aud.t <= 0) { aud.waiting = false; aud.h = Audio3.playAt('whisper', { x: cx, y: 1.6, z: bz, volume: 0.35 }); subtitle('[whisper]', 2.5); }
    } else if (aud.type === 'music') {
      if (aud.done) return;
      const d = Math.hypot(cx - aud.x, cz - aud.z);
      if (d > 14) { if (aud.h) aud.vol = -1; if (aud.h && aud.h.playing) { aud.h.stop(); aud.h = null; } return; }   // out of earshot: nothing plays
      if (d < 2) { if (aud.h) aud.h.stop(); aud.h = null; aud.done = true; return; }                                // reached the door: it cuts off
      if (!aud.h || !aud.h.playing) { aud.h = Audio3.drone({ x: aud.x, y: aud.y, z: aud.z }); aud.vol = -1; }
      const v = 0.16 * Math.min(1, (d - 2) / 3) * Math.max(0.25, 1 - d / 16);   // fades to nothing over the last 3 m
      if (Math.abs(v - aud.vol) > 0.004) { aud.vol = v; aud.h.setVolume(v); }
      subtitle('[muffled music]', 0.3);
    } else if (aud.type === 'phone') {
      if (aud.done) return;
      const d = Math.hypot(cx - aud.x, cz - aud.z);
      if (d > 20) return;
      if (d < 1.5) { aud.done = true; return; }
      if ((aud.t -= dt) <= 0) {
        aud.t = aud.file ? 3.2 : 2.6;
        const v = 0.55;
        if (Audio3.has('ring')) aud.h = Audio3.playAt('ring', { x: aud.x, y: aud.y, z: aud.z, volume: v });
        else {   // two-tone double ring, synthesized
          [0, 0.45].forEach(at => { Audio3.tone({ f: 440, dur: 0.38, type: 'square', vol: 0.04, at, x: aud.x, y: aud.y, z: aud.z }); Audio3.tone({ f: 480, dur: 0.38, type: 'square', vol: 0.04, at, x: aud.x, y: aud.y, z: aud.z }); });
        }
        subtitle('[phone ringing]', 2.2);
      }
    } else if (aud.type === 'static') {
      if (!aud.h || !aud.h.playing) {
        aud.h = Audio3.playAt('static', { x: aud.x, y: aud.y, z: aud.z, loop: true, volume: 0 });
        aud.vol = -1;
      }
      if (aud.h) {
        const d = Math.hypot(cx - aud.x, camera.position.y - aud.y, cz - aud.z);
        if (d < 12) subtitle('[radio static]', 0.3);
        const v = d < 1.5 ? 0 : 0.5 * Math.max(0.15, 1 - (d - 1.5) / 25);   // rises when close, cuts out under 1.5 m
        if (Math.abs(v - aud.vol) > 0.01) { aud.vol = v; aud.h.setVolume(v); }
      }
    }
  }

  // ---- zone transition: a small elevator car, built once and parked at z = +30 (the hallway is at negative z) ----
  const ELEV_Z = 30;
  const elev = { group: new THREE.Group(), left: null, right: null, light: new THREE.PointLight(0xfff0d0, 0.9, 7), t: 0, dinged: false, next: null };
  (function () {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.7, 2.4), new THREE.MeshLambertMaterial({ color: 0x4a4d52, side: THREE.BackSide }));
    shell.position.set(0, 1.35, 0);
    const dmat = new THREE.MeshBasicMaterial({ map: MAT.door_elevator.map, color: 0x808080 });
    const dgeo = new THREE.PlaneGeometry(0.6, 2.2);
    elev.left = new THREE.Mesh(dgeo, dmat); elev.right = new THREE.Mesh(dgeo, dmat);
    elev.left.position.set(-0.3, 1.1, -1.19); elev.right.position.set(0.3, 1.1, -1.19);
    const panel = new THREE.Mesh(PG.box, PM.dark); panel.scale.set(0.2, 0.5, 0.04); panel.position.set(1.15, 1.3, -0.4); panel.rotation.y = -Math.PI / 2;
    const dot = new THREE.Mesh(PG.box, END_MATS.glow); dot.scale.set(0.05, 0.05, 0.02); dot.position.set(1.12, 1.4, -0.4); dot.rotation.y = -Math.PI / 2;
    elev.light.position.set(0, 2.4, 0);
    elev.group.add(shell, elev.left, elev.right, panel, dot, elev.light);
    elev.group.position.set(0, 0, ELEV_Z);
    elev.group.visible = false; elev.light.intensity = 0;
    scene.add(elev.group);
  })();
  const zoneCard = document.getElementById('zonecard');

  // ---- anomaly runtime: update/cleanup hooks, triggers, reset ----
  const keys = {};
  const triggers = [];
  // { z, below?:true, dir?, fn }: fires once when the player's z passes z (below = z gets smaller, default).
  // { dir:1, fn }: fires once when the player turns to face that way (after S).
  function addTrigger(t) { t.done = false; triggers.push(t); return t; }
  function updateTriggers() {
    for (let i = 0; i < triggers.length; i++) {
      const t = triggers[i];
      if (t.done) continue;
      let hit;
      if (t.z !== undefined) hit = (t.dir === undefined || t.dir === dir) && (t.below === false ? camera.position.z >= t.z : camera.position.z <= t.z);
      else hit = dir === t.dir;
      if (hit) { t.done = true; t.fn(ctx); }
    }
  }
  const ctx = {
    camera, scene, get dir() { return dir; }, get state() { return gameState; },
    get z() { return camera.position.z; }, get hall() { return hall; }, get cfg() { return curCfg; },
    get refs() { return refs; }, get endZ() { return endZ; }, set endZ(v) { endZ = v; }, keys, RT, addTrigger, hallDisposables: () => hallDisposables
  };
  let curCfg = null, activeAnom = null;
  // ---- idle penalty: stand still too long and a dark figure walks out of the fog ----
  const IDLE_LIMIT = +PARAMS.get('idle') || 6, STALK_SPEED = 1.7, STALK_GIVEUP = 2.5;
  const stalk = { on: false, z: 0, idle: 0, away: 0, hb: 0, group: new THREE.Group(), warned: false };
  stalk.group.visible = false;
  scene.add(stalk.group);
  function hideStalker() {
    stalk.on = false; stalk.idle = 0; stalk.away = 0; stalk.warned = false;
    stalk.group.visible = false;
    post.u.dread.value = 0;
  }
  function spawnStalker() {
    const pz = camera.position.z, ok = z => z > -L + 1.5 && z < -1.5;
    let z = pz + dir * 14;
    if (!ok(z)) z = pz - dir * 14;
    stalk.z = z; stalk.on = true; stalk.away = 0; stalk.hb = 0;
    stalk.group.position.set(0, 0, z);
    stalk.group.rotation.y = pz > z ? 0 : Math.PI;   // faces the player
    stalk.group.visible = true;
    subtitle('[heartbeat]', 2);
  }
  // same outcome as a wrong answer: a life, the jump scare, then a fresh hallway
  function caught() {
    hideStalker();
    lives--;
    triggerJumpScare();
    say('It found you. Keep moving.', '#f87171');
    pauseT = SCARE_DURATION + 0.3; reveal = false;
    updateHud();
    gameState = 'PAUSE';
  }
  function updateStalker(dt) {
    if (escapeMode || PARAMS.has('nostalk')) return;
    const pz = camera.position.z;
    if (!stalk.on) {
      if (keys.w) { stalk.idle = 0; post.u.dread.value = 0; return; }
      stalk.idle += dt;
      post.u.dread.value = Math.max(0, (stalk.idle - (IDLE_LIMIT - 2)) / 2) * 0.25;   // vignette creeps in 2 s before it shows up
      if (stalk.idle >= IDLE_LIMIT) spawnStalker();
      return;
    }
    const dist = Math.abs(stalk.z - pz);
    if (keys.w) {
      stalk.away += dt;                                   // walking again: it backs off, then loses interest
      stalk.z += Math.sign(stalk.z - pz || 1) * 1.2 * dt;
      stalk.z = Math.max(-L + 1, Math.min(-0.5, stalk.z));
      if (stalk.away >= STALK_GIVEUP) { hideStalker(); return; }
    } else {
      stalk.z += Math.sign(pz - stalk.z) * STALK_SPEED * dt;
    }
    stalk.group.position.z = stalk.z;
    stalk.group.rotation.y = pz > stalk.z ? 0 : Math.PI;
    const close = Math.max(0, Math.min(1, 1 - dist / 14));
    post.u.dread.value = 0.25 + 0.65 * close;
    if (!Audio3.has('heartbeat') && (stalk.hb -= dt) <= 0) { stalk.hb = 1.1 - 0.65 * close; Audio3.heartbeat(0.25 + 0.4 * close); }
    if (dist < 1.1) caught();
  }

  // Sanity-linked mix: stress comes from lives lost and the stalker's dread. As it rises the footsteps fade
  // and a heartbeat loop swells and speeds up. At full health in a calm hallway it is silent and steps are normal.
  let stressSm = 0, hbMix = null;
  function stressNow() {
    if (gameState !== 'PLAYING' && gameState !== 'PAUSE') return 0;
    const lost = MAX_LIVES - lives;
    return Math.min(1, lost * 0.22 + post.u.dread.value * 0.9);
  }
  function updateMix(dt) {
    const target = paused ? stressSm : stressNow();
    stressSm += (target - stressSm) * Math.min(1, dt * 1.5);
    footstepSound.volume = Math.max(0, Math.min(1, (save.steps / 100) * (1 - 0.75 * stressSm)));
    if (stressSm > 0.06 && Audio3.has('heartbeat')) {
      if (!hbMix) hbMix = Audio3.loop('heartbeat', 0);
      if (hbMix) hbMix.set(Math.min(1, 1.0 * stressSm), 0.8 + 0.6 * stressSm);
    } else if (hbMix && stressSm <= 0.06) { hbMix.stop(); hbMix = null; }
  }

  function resetRuntime() {
    hideStalker();
    RT.fov = FOV0; RT.speed = 1; RT.bob = 1; RT.step = 1; RT.stepDelay = 0;
    camera.fov = FOV0; camera.updateProjectionMatrix(); post.u.warp.value = 0;
    scene.fog.near = FOG_NEAR0; scene.fog.far = FOG_FAR0; scene.fog.color.setHex(zoneCur.fog);
    footstepSound.playbackRate = 1;
    camera.rotation.z = 0;
    triggers.length = 0;
    lights.forEach((pl, i) => pl.position.set(0, H - 0.3, segZ(LIGHT_SEGS[i])));
  }
  function cleanupAnomaly() {
    if (activeAnom && activeAnom.cleanup) { try { activeAnom.cleanup(ctx); } catch (e) { console.error('cleanup failed', activeAnom.name, e); } }
    activeAnom = null;
    resetRuntime();
    startAnomalyAudio(null);
  }

  // Early rounds favour difficulty 1, later rounds shift to 2 and 3. Never the same anomaly twice in a row.
  let lastAnomaly = null;
  function pickAnomaly() {
    const t = Math.min(1, (anomaliesDone + normalsDone) / (2 * NEED - 1));
    const dw = { 1: 1 - 0.75 * t, 2: 0.5 + 0.5 * (1 - Math.abs(2 * t - 1)), 3: 0.1 + 0.9 * t };
    const pool = ANOMALIES.filter(a => a !== lastAnomaly && (!a.zone || a.zone === zoneCur.name) && (!a.available || a.available()));
    const w = pool.map(a => a.weight * dw[a.difficulty]);
    let r = Math.random() * w.reduce((x, y) => x + y, 0);
    for (let i = 0; i < pool.length; i++) { r -= w[i]; if (r <= 0) return pool[i]; }
    return pool[pool.length - 1];
  }
  const TILT = THREE.MathUtils.degToRad(2.5);

  // debug: ?anomaly=Knocking%20door forces that anomaly every round
  const FORCED = (function () {
    const q = new URLSearchParams(location.search).get('anomaly');
    return q ? ANOMALIES.find(a => a.name.toLowerCase() === q.toLowerCase()) || null : null;
  })();

  // debug helpers: ?anomaly=Name, ?zone=Name, and window.anomalies() in the console
  window.anomalies = function () {
    const rows = ANOMALIES.map(a => ({ name: a.name, difficulty: a.difficulty, zone: a.zone || 'any', weight: a.weight }));
    console.table(rows);
    return rows.map(r => r.name);
  };

  // ---- game state ----
  const $ = id => document.getElementById(id);
  let learnedSides = null;   // door side pattern seen in the first normal hallway
  let escapeMode = false, gameState = 'MENU', lives, normalsDone, anomaliesDone, current, dir, pauseT = 0, walkT = 0, flicker = false, tiltOn = false, tiltCur = 0, reveal = false;
  let roundsSinceInverted = 0, nextInvertedGap = 3;
  window.setInverted = v => { isInverted = !!v; drawSign(); };
  window.isInverted = () => isInverted;

  function say(text, color) { const f = $('feedback'); f.textContent = text; f.style.color = color || '#ddd'; }
  function updateHud() {
    $('lives').textContent = Array.from({ length: MAX_LIVES }, (_, i) => i < lives ? '♥' : '♡').join(' ');
    $('score').textContent = 'Normal ' + normalsDone + '/' + NEED + '   Anomaly ' + anomaliesDone + '/' + NEED;
  }

  // Zone changes every ZONE_ROUNDS finished hallways, through a short elevator ride. Quota and lives are untouched.
  function nextRound() {
    const z = zoneFor(normalsDone + anomaliesDone);
    if (z !== zoneCur && !FORCED) beginZoneTransition(z); else spawn();
  }
  function beginZoneTransition(z) {
    cleanupAnomaly();
    elev.next = z; elev.t = 0; elev.dinged = false;
    elev.left.position.x = -0.3; elev.right.position.x = 0.3;
    elev.group.visible = true; elev.light.intensity = 0.9;
    if (hall) hall.visible = false;
    ambient.intensity = 0.55; ambient.color.setHex(0xffffff);
    scene.fog.color.setHex(0x000000);
    camera.position.set(0, 1.6, ELEV_Z + 0.2); dir = -1; lookYaw = 0; lookPitch = 0;
    zoneCard.textContent = ''; zoneCard.classList.remove('show');
    say('');
    gameState = 'ZONE';
  }
  function updateZoneTransition(dt) {
    elev.t += dt;
    const t = elev.t;
    camera.position.y = 1.6 + Math.sin(t * 40) * 0.006 * (t < 1.4 ? 1 : 0.3);   // faint rumble
    if (t > 1.4 && !elev.dinged) {
      elev.dinged = true; Audio3.ding();
      zoneCard.textContent = elev.next.title; zoneCard.classList.add('show');
      subtitle('[elevator ding]', 1.5);
    }
    if (t > 1.7) { const k = Math.min(1, (t - 1.7) / 1.0); elev.left.position.x = -0.3 - 0.45 * k; elev.right.position.x = 0.3 + 0.45 * k; }
    if (t >= 3.6) endZoneTransition();
  }
  function endZoneTransition() {
    elev.group.visible = false; elev.light.intensity = 0;
    zoneCard.classList.remove('show');
    if (hall) hall.visible = true;
    spawn();
  }

  // current = the anomaly object, or null for a normal hallway
  function spawn() {
    cleanupAnomaly(); fwReset();
    zoneCur = ZONE_FORCED || (FORCED && FORCED.zone ? ZONE_BY[FORCED.zone] : zoneFor(normalsDone + anomaliesDone));
    escapeMode = normalsDone >= NEED && anomaliesDone >= NEED;
    let isAnomaly = !escapeMode && Math.random() < 0.5;
    if (escapeMode) isAnomaly = false;
    else if (normalsDone >= NEED) isAnomaly = true;
    else if (anomaliesDone >= NEED) isAnomaly = false;
    const cfg = normalConfig('hotel');
    cfg.escape = escapeMode;
    const nextTape = TAPES.findIndex((t, i) => save.tapes.indexOf(i) < 0);
    if (!escapeMode && nextTape >= 0 && (PARAMS.has('tape') || (!DEBUG && normalsDone + anomaliesDone >= 1 && Math.random() < 0.3))) cfg.tape = nextTape;
    if (FORCED && anomaliesDone < NEED && !escapeMode) isAnomaly = true;   // debug: always anomalous
    current = isAnomaly ? (FORCED || pickAnomaly()) : null;
    // every run gets at least one perception anomaly (FOV drift, Fog shift or Head bob change), due after run.percAt anomalies
    if (current && !FORCED && !DEBUG && !run.perc && anomaliesDone >= run.percAt) current = ANOMALIES.find(a => a.name === pick(PERCEPTION));
    if (current && PERCEPTION.indexOf(current.name) >= 0) run.perc = true;
    lastAnomaly = current;
    curCfg = cfg;
    if (current) { current.apply(cfg); activeAnom = current; }
    flicker = cfg.lights === 'flicker';
    tiltOn = cfg.tilt; tiltCur = 0; reveal = false;
    const totalRounds = normalsDone + anomaliesDone;
    if (escapeMode) {
      isInverted = false;
    } else if (PARAMS.has('inverted')) {
      isInverted = true;
    } else if (totalRounds >= 2 && roundsSinceInverted >= nextInvertedGap) {
      isInverted = true;
      roundsSinceInverted = 0;
      nextInvertedGap = 3 + Math.floor(Math.random() * 3);
    } else {
      isInverted = false;
      roundsSinceInverted++;
    }
    floorNo = escapeMode ? 0 : 7 - Math.round(totalRounds * 6 / (2 * NEED - 1));   // counts down 7 -> 1, then the exit hallway is floor 0
    drawSign();
    if (cfg.lights === 'off') say('The lights are out. Press F for your flashlight.', '#ddd');
    if (escapeMode) say('Floor 0. The exit is at the far end.', '#7dffa0');
    scene.fog.far = escapeMode ? 60 : FOG_FAR0;
    buildHallway(cfg);
    if (!current && !escapeMode && !learnedSides) learnedSides = DOOR_SLOTS.map((sl, k) => cfg.doors[k] ? sl.side : 0);
    if (current && current.start) current.start(ctx, cfg);
    startAnomalyAudio(cfg.audio);
    fakeT = (anomaliesDone + normalsDone) >= 3 && Math.random() < 0.18 ? rand(3, 7) : -1;
    dir = -1;
    camera.position.set(0, 1.6, START_Z);
    camera.rotation.y = 0;
    lookYaw = 0; lookPitch = 0;
    gameState = 'PLAYING';
  }

  // turnedBack: true if the player went back to the start, false if they reached the far end
  const PERCEPTION = ['FOV drift', 'Fog shift', 'Head bob change'];
  const run = { torch: false, backs: 0, last: null, perc: false, percAt: 3 };
  function resolve(turnedBack) {
    if (turnedBack) run.backs++;
    hideStalker();
    startAnomalyAudio(null);
    if (activeAnom && activeAnom.stop) activeAnom.stop(ctx);
    const hadAnomaly = current !== null;
    const expectedTurnBack = isInverted ? !hadAnomaly : hadAnomaly;
    const correct = turnedBack === expectedTurnBack;
    if (correct) {
      Audio3.play('success');
      if (hadAnomaly) {
        anomaliesDone++;
        say(isInverted ? 'Correct: ' + current.name + ' (Inverted: kept walking).' : 'Correct: ' + current.name + '.', '#4ade80');
        if (!current.blur && save.unlocked.indexOf(current.name) < 0) { save.unlocked.push(current.name); writeSave(); }
      }
      else {
        normalsDone++;
        say(isInverted ? 'Correct: It was normal (Inverted: turned back).' : 'Correct. It was normal.', '#4ade80');
      }
      pauseT = 1.3;
    } else {
      lives--;
      run.last = { missed: hadAnomaly, name: hadAnomaly ? current.name : '', inverted: isInverted };
      triggerJumpScare();
      if (isInverted) {
        say(hadAnomaly ? 'Inverted! You should have kept walking: ' + current.name + '!' : 'Inverted! Normal hallway meant turn back!', '#f87171');
      } else {
        say(hadAnomaly ? 'You missed it: ' + current.name + '!' : 'Nothing was wrong!', '#f87171');
      }
      pauseT = SCARE_DURATION + 0.3;
      if (hadAnomaly) { pauseT = SCARE_DURATION + 2.2; reveal = true; }   // after the scare, leave the anomaly in view
    }
    updateHud();
    gameState = 'PAUSE';
  }

  function showStats() {
    $('stats').textContent = 'Best: ' + save.best + '/' + (2 * NEED) + ' hallways   Anomalies found: ' + save.unlocked.length + '/' + ANOMALIES.filter(a => !a.blur).length + '   Endings: ' + save.endings.filter(x => x !== 'dead').length + '/4   Tapes: ' + save.tapes.length + '/' + TAPES.length + (memLine() ? '   ' + memLine() : '');
  }

  // The ghost speaks according to how the run ended.
  const DEATH_LINES = {
    'Figure in the dark': 'It stood behind you the whole walk. You never looked.',
    'Knocking door': 'Something knocked. You kept walking. It stopped asking politely.',
    'Ghost whisper': 'It whispered and you did not listen.',
    'Phone ringing': 'The phone rang for you. Nobody picked up.',
    'Rules poster typo': 'The rules were wrong, and you read them anyway.',
    'Left behind': 'You looked away. It rearranged the hall while you were gone.',
    'Lights out': 'In the dark you trusted your feet. They led you to it.',
    'Missing floor tiles': 'There was a hole in the floor. You walked over it like it was nothing.'
  };
  function endingFor(win) {
    if (win) {
      const perfect = lives === MAX_LIVES, dark = !run.torch;
      if (perfect) return { id: 'perfect', title: 'PERFECT RUN', msg: 'Twenty hallways. Not one mistake.' + (dark ? ' Not even a flashlight.' : '') + '<br>The green door opens on floor 0.<br>Something behind you almost smiles.' };
      if (dark) return { id: 'nohint', title: 'NO LIGHT', msg: 'You never switched the flashlight on. You came down seven floors by eye alone.<br>The green door opens on floor 0.' };
      return { id: 'escaped', title: 'FLOOR 0', msg: 'You read all 20 hallways and came down from floor 7.<br>The green door opens on floor 0. You are out.' };
    }
    if (run.backs === 0) return { id: 'neverback', title: 'NEVER TURNED BACK', msg: 'You walked to the end of every hallway you were given.<br>Nobody ever told you that you could go back. Nobody had to.' };
    const l = run.last;
    if (l && l.inverted) {
      if (l.missed) return { id: 'dead', title: 'GAME OVER', msg: 'The sign said INVERTED.<br>You spotted ' + l.name.toUpperCase() + ', but instinct made you turn back.<br>When inverted, you must keep walking.' };
      return { id: 'dead', title: 'GAME OVER', msg: 'The sign said INVERTED.<br>The corridor was safe, but you kept walking instead of turning back.<br>When inverted, normal means turn back.' };
    }
    if (l && l.missed) return { id: 'dead', title: 'GAME OVER', msg: 'You missed: ' + l.name.toUpperCase() + '.<br>' + (DEATH_LINES[l.name] || 'It was right there. It watched you walk past.') };
    return { id: 'dead', title: 'GAME OVER', msg: 'There was nothing wrong.<br>You ran from an empty hallway. Now it knows you are afraid.' };
  }

  function endGame(win) {
    gameState = 'OVER';
    save.best = Math.max(save.best, normalsDone + anomaliesDone); save.bestRun = Math.max(save.bestRun, normalsDone + anomaliesDone); writeSave(); showStats(); fwReset();
    cleanupAnomaly();
    document.body.classList.remove('playing');
    $('controls').style.display = 'none';
    Audio3.stopIntro();
    const e = endingFor(win);
    if (save.endings.indexOf(e.id) < 0) { save.endings.push(e.id); writeSave(); showStats(); }
    $('title').textContent = e.title;
    $('msg').innerHTML = e.msg;
    startBtn.textContent = 'PLAY AGAIN';
    $('overlay').classList.remove('hidden');
    Audio3.playMenu();
  }

  function startGame() {
    if (gameState !== 'MENU' && gameState !== 'OVER') return;
    document.body.classList.add('playing');
    lives = MAX_LIVES; normalsDone = +PARAMS.get('round') || 0; anomaliesDone = 0;
    run.torch = false; run.backs = 0; run.last = null; run.perc = false; run.percAt = 2 + Math.floor(Math.random() * 7);
    isInverted = false; roundsSinceInverted = 0; nextInvertedGap = 2 + Math.floor(Math.random() * 3);
    rollBaseline();
    save.plays++; writeSave(); ghostSays();
    Audio3.unlock();
    Audio3.stopMenu();
    Audio3.playIntro();
    $('overlay').classList.add('hidden');
    say('');
    updateHud();
    spawn();
  }

  // touch buttons feed the same key handlers as the keyboard
  const press = (k, down) => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { key: k }));
  function holdButton(id, k) {
    const el = $(id);
    el.addEventListener('pointerdown', e => { e.preventDefault(); press(k, true); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => el.addEventListener(t, () => { if (keys[k]) press(k, false); }));
  }
  holdButton('tWalk', 'w'); holdButton('tTurn', 's'); holdButton('tFlash', 'f');
  let touchLook = null;
  renderer.domElement.addEventListener('touchstart', e => { touchLook = e.touches[0]; }, { passive: true });
  renderer.domElement.addEventListener('touchmove', e => {
    const t = e.touches[0];
    if (!touchLook || gameState !== 'PLAYING' || paused) return;
    lookYaw = Math.max(-LOOK_YAW, Math.min(LOOK_YAW, lookYaw - (t.clientX - touchLook.clientX) * 0.005 * sens));
    lookPitch = Math.max(-LOOK_PITCH, Math.min(LOOK_PITCH, lookPitch - (t.clientY - touchLook.clientY) * 0.005 * sens));
    touchLook = t;
  }, { passive: true });

  // ---- settings (saved) and pause ----
  const SAVE_KEY = 'hallway.save.v1';
  const save = Object.assign({ best: 0, unlocked: [], vol: 80, steps: 50, bright: 100, sens: 100, subs: true, photo: false, plays: 0, bestRun: 0, tapes: [], endings: [] },
    (function () { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } })());
  function writeSave() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }
  function applySettings() {
    Audio3.setMaster(save.vol / 100);
    footstepSound.volume = save.steps / 100;
    Object.assign(renderer.domElement.style, { position: 'fixed', left: '0', top: '0', zIndex: '-1' });
    renderer.domElement.style.filter = 'brightness(' + save.bright / 100 + ')';
    sens = save.sens / 100;
    subsOn = save.subs;
    if (!subsOn) $('subs').style.display = 'none';
    if (save.photo) document.body.classList.add('photosensitive');
    else document.body.classList.remove('photosensitive');
    if (save.photo && flicker && gameState === 'PLAYING') {
      lights.forEach((pl, i) => { pl.intensity = (i % 2 === 0) ? 0.35 : 0.15; });
      ambient.intensity = 0.35;
    }
  }
  [['volMaster', 'vol'], ['volSteps', 'steps'], ['brightness', 'bright'], ['sens', 'sens']].forEach(([id, key]) => {
    const el = $(id);
    el.value = save[key];
    el.addEventListener('input', () => { save[key] = +el.value; applySettings(); writeSave(); });
  });
  $('subsOn').checked = save.subs;
  $('subsOn').addEventListener('change', () => { save.subs = $('subsOn').checked; applySettings(); writeSave(); });
  if ($('photoOn')) {
    $('photoOn').checked = !!save.photo;
    $('photoOn').addEventListener('change', () => { save.photo = $('photoOn').checked; applySettings(); writeSave(); });
  }

  let paused = false, pauseFromMenu = false;
  function openPause(fromMenu) {
    pauseFromMenu = !!fromMenu;
    paused = !fromMenu;
    if (paused) { Audio3.suspend(); footstepSound.pause(); walking = false; }
    $('pause').classList.remove('hidden');
    $('resumeBtn').textContent = fromMenu ? 'BACK' : 'RESUME';
    if (document.exitPointerLock) document.exitPointerLock();
  }
  function closePause() {
    $('pause').classList.add('hidden');
    if (paused) { paused = false; Audio3.resume(); }
  }
  $('settingsBtn').addEventListener('click', () => openPause(true));
  $('resumeBtn').addEventListener('click', closePause);
  window.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || (gameState !== 'PLAYING' && gameState !== 'PAUSE')) return;
    if ($('pause').classList.contains('hidden')) openPause(false); else closePause();
  });

  startBtn.addEventListener('click', startGame);
  // title music: queued now, audible after the first click/key (browsers block autoplay)
  Audio3.playMenu();
  const wakeMenu = () => { if (gameState === 'MENU' || gameState === 'OVER') { Audio3.unlock(); Audio3.playMenu(); } };
  window.addEventListener('pointerdown', wakeMenu);
  window.addEventListener('keydown', wakeMenu);
  window.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (k === 's' && !keys.s && gameState === 'PLAYING' && !paused) {
      dir = -dir;
      lookYaw = 0;
      Audio3.play('turnaround');
    }
    if (k === 'f' && !keys.f && gameState === 'PLAYING' && !paused) setTorch(!torchOn);
    keys[k] = true;
    if (k === 'w' && gameState === 'PLAYING' && !paused) startWalking();
  });
  window.addEventListener('keyup', e => {
    const k = e.key.toLowerCase();
    keys[k] = false;
    if (k === 'w') stopWalking();
  });
  window.addEventListener('blur', () => {
    for (const k in keys) keys[k] = false;
    stopWalking();
  });

  // limited head turn: mouse offsets yaw/pitch on top of the S flip
  camera.rotation.order = 'YXZ';
  const LOOK_YAW = THREE.MathUtils.degToRad(75), LOOK_PITCH = THREE.MathUtils.degToRad(55);
  let lookYaw = 0, lookPitch = 0, sens = 1;
  window.addEventListener('mousemove', e => {
    if (gameState !== 'PLAYING' || paused) return;
    lookYaw = Math.max(-LOOK_YAW, Math.min(LOOK_YAW, lookYaw - e.movementX * 0.0022 * sens));
    lookPitch = Math.max(-LOOK_PITCH, Math.min(LOOK_PITCH, lookPitch - e.movementY * 0.0022 * sens));
  });
  renderer.domElement.addEventListener('click', () => {
    if (gameState === 'PLAYING' && renderer.domElement.requestPointerLock) renderer.domElement.requestPointerLock();
  });

  // ---- fourth wall: harmless, rare, only while playing. Never touches real game state. ----
  const FW = { t: rand(40, 70), hudT: 0, errT: 0, restore: null, blurred: false, blurAt: 0, pendingBlur: false };
  const errEl = $('fakeerr');
  function fwHudGlitch() {
    const kind = Math.random() < 0.5 ? 'score' : 'heart';
    const el = kind === 'score' ? $('score') : $('lives');
    const old = el.textContent;
    if (kind === 'score') el.textContent = 'Normal ' + Math.floor(rand(2, 9)) + '/' + NEED + '   Anomaly ' + Math.floor(rand(2, 9)) + '/' + NEED;
    else el.textContent = Array.from({ length: MAX_LIVES }, (_, i) => i < lives - 1 ? '♥' : '♡').join(' ');
    FW.hudT = 0.5; FW.restore = () => { updateHud(); };
  }
  function fwError() {
    errEl.textContent = pick(['WebGL context lost', 'Connection lost', 'Unexpected error: hallway.exe']);
    errEl.classList.add('show'); FW.errT = 1.0;
  }
  function fwTick(dt) {
    if (FW.hudT > 0 && (FW.hudT -= dt) <= 0) { if (FW.restore) FW.restore(); FW.restore = null; }
    if (FW.errT > 0 && (FW.errT -= dt) <= 0) errEl.classList.remove('show');
    if (DEBUG || gameState !== 'PLAYING' || escapeMode || scare.t < scare.dur) return;
    if ((FW.t -= dt) > 0) return;
    FW.t = rand(55, 110);
    Math.random() < 0.55 ? fwHudGlitch() : fwError();
  }
  function fwReset() {
    if (FW.restore) { FW.restore(); FW.restore = null; }
    FW.hudT = 0; FW.errT = 0; errEl.classList.remove('show');
  }

  // ---- the game remembers: counters in localStorage (writeSave already swallows storage errors) ----
  const memLine = () => {
    const r = [];
    if (save.plays > 1) r.push("You've been here " + save.plays + ' times.');
    if (save.bestRun > 0) r.push('Furthest you got: ' + save.bestRun + ' hallways.');
    return r.join(' ');
  };
  function ghostSays() {
    if (DEBUG || save.plays < 2 || Math.random() > 0.35) return;
    const el = $('ghostsay');
    el.textContent = pick(["You've been here " + save.plays + ' times.', 'Again?', 'I remember you.', 'You always turn back at the same door.']);
    el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 2600);
  }

  // ---- tab blur: coming back changes the current hallway. A free, real anomaly (it counts for judging). ----
  const BLUR_ANOM = { name: 'Left behind', difficulty: 3, weight: 0, blur: true,
    apply() {}, start() {}, stop() {} };
  function applyBlurChange() {
    if (current || escapeMode || gameState !== 'PLAYING' || DEBUG) return;
    const pz = camera.position.z, ix = [];
    LIGHT_SEGS.forEach((sg, li) => { if (refs.lamps[sg] && lights[li].intensity > 0 && Math.abs(segZ(sg) - pz) > 5) ix.push(li); });
    const doors = []; refs.doors.forEach((m, k) => { if (m && m.material !== BLACK && Math.abs(DOOR_SLOTS[k].z - pz) > 5) doors.push(k); });
    if (!ix.length && !doors.length) return;
    if (ix.length && (Math.random() < 0.5 || !doors.length)) { const li = pick(ix); refs.lamps[LIGHT_SEGS[li]].material = M(curCfg, 'light_off'); lights[li].intensity = 0; }
    else refs.doors[pick(doors)].material = BLACK;
    current = BLUR_ANOM; activeAnom = null;
    subtitle('[something changed]', 1.6);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { FW.blurred = gameState === 'PLAYING' && !paused; FW.blurAt = performance.now(); }
    else if (FW.blurred) {
      FW.blurred = false;
      if (performance.now() - FW.blurAt > 4000 && Math.random() < 0.5) setTimeout(applyBlurChange, 600);
    }
  });

  // ---- tape logs: walking over the recorder collects it and plays its text; the menu lists collected tapes ----
  let tapeShowT = 0;
  function updateTape(dt) {
    if (tapeShowT > 0 && (tapeShowT -= dt) <= 0) $('tapeline').classList.remove('show');
    if (!tapeObj || tapeObj.userData.got || gameState !== 'PLAYING') return;
    tapeObj.userData.led.visible = Math.sin(performance.now() / 220) > -0.3;
    if (Math.abs(camera.position.z - tapeObj.position.z) > 0.9) return;
    tapeObj.userData.got = true; tapeObj.visible = false;
    const id = tapeObj.userData.id;
    if (save.tapes.indexOf(id) < 0) { save.tapes.push(id); writeSave(); showStats(); }
    Audio3.play('success', { volume: 0.35, rate: 0.6 });
    const el = $('tapeline');
    el.innerHTML = '<b>' + TAPES[id][0] + '</b><br>' + TAPES[id][1];
    el.classList.add('show'); tapeShowT = 7;
    subtitle('[tape recorder click]', 1.6);
  }
  function openTapes() {
    $('tapelist').innerHTML = TAPES.map((t, i) => save.tapes.indexOf(i) >= 0
      ? '<p><b>' + t[0] + '</b><br>' + t[1] + '</p>' : '<p class="lock"><b>' + t[0] + '</b><br>? ? ?</p>').join('');
    $('tapes').classList.remove('hidden');
  }
  $('tapesBtn').addEventListener('click', openTapes);
  $('tapesClose').addEventListener('click', () => $('tapes').classList.add('hidden'));

  // ---- loop ----
  let last = performance.now(), flickerT = 0;
  function frame(now) {
    const dt = paused ? 0 : Math.min((now - last) / 1000, 0.1);
    last = now;
    fwTick(dt);
    updateTape(dt);
    updateMix(dt);
    if (subT > 0 && (subT -= dt) <= 0) $('subs').style.display = 'none';

    if (flicker && gameState === 'PLAYING') {
      if (save.photo) {
        lights.forEach((pl, i) => { pl.intensity = (i % 2 === 0) ? 0.35 : 0.15; });
        ambient.intensity = 0.35;
      } else {
        flickerT -= dt;
        if (flickerT <= 0) {
          flickerT = 0.04 + Math.random() * 0.18;
          const bright = Math.random() > 0.35;
          lights.forEach((pl, i) => { pl.intensity = bright && (i % 2 === 0 || Math.random() > 0.3) ? 1.1 : 0.05; });
          ambient.intensity = bright ? 0.7 : 0.25;
        }
      }
    }

    // covers W being held across a respawn or pause, where no keydown fires
    if (gameState === 'PLAYING' && keys.w && !paused) startWalking(); else stopWalking();

    if (gameState === 'PLAYING') {
      updateAnomalyAudio(dt);
      updateTriggers();
      if (activeAnom && activeAnom.update) activeAnom.update(dt, ctx);
      updateStalker(dt);
      if (fakeT > 0 && keys.w && (fakeT -= dt) <= 0) { fakeT = -1; triggerFakeOut(); }
      if (figureShown && Math.abs(camera.position.z - figZ) < 8) { figureModel.visible = false; figureShown = false; }
      tiltCur += ((tiltOn && keys.w ? TILT : 0) - tiltCur) * Math.min(1, dt * 3);
    }
    camera.rotation.y = (dir === -1 ? 0 : Math.PI) + lookYaw;
    camera.rotation.x = lookPitch;
    camera.rotation.z = tiltCur;

    if (gameState === 'PLAYING') {
      if (keys.w) {
        camera.position.z += dir * SPEED * RT.speed * dt;
        walkT += dt * 8;
        camera.position.y = 1.6 + Math.sin(walkT) * 0.04 * RT.bob;
        if (escapeMode) {
          if (camera.position.z <= endZ) { escapeMode = false; endGame(true); }
          else if (camera.position.z >= BACK_Z) camera.position.z = BACK_Z;
        }
        else if (dir === -1 && camera.position.z <= endZ) resolve(false);
        else if (dir === 1 && camera.position.z >= BACK_Z) resolve(true);
      }
    } else if (gameState === 'ZONE') {
      updateZoneTransition(dt);
    } else if (gameState === 'PAUSE') {
      pauseT -= dt;
      if (reveal && scare.t >= scare.dur) {
        reveal = false;
        tiltCur = 0;
        if (hasFigure) { figureModel.visible = true; scene.fog.far = 70; }   // show the figure it hid
      }
      if (pauseT <= 0) {
        if (lives <= 0) endGame(false);
        else { say(''); nextRound(); }
      }
    }

    // apply the shake for this frame only, then restore so movement isn't affected
    const shake = updateJumpScare(dt);
    let px, py, rz;
    if (shake) {
      px = camera.position.x; py = camera.position.y; rz = camera.rotation.z;
      camera.position.x += shake.x; camera.position.y += shake.y; camera.rotation.z += shake.r;
    }
    Audio3.updateListener(camera);
    post.u.time.value = (now % 1000) / 1000;
    renderer.setRenderTarget(rt);
    renderer.clear();
    renderer.render(scene, camera);
    if (shake) { renderer.clearDepth(); renderer.render(scareScene, camera); }
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(postScene, postCam);
    if (shake) { camera.position.x = px; camera.position.y = py; camera.rotation.z = rz; }
    requestAnimationFrame(frame);
  }

  // ---- self-check: window.__testAll() or ?test=1 builds every anomaly, simulates frames, cleans up, reports leftovers ----
  window.__testAll = function () {
    const report = [];
    const savedZone = zoneCur, savedBase = baseline; if (!baseline) rollBaseline();
    const savedSides = learnedSides, savedState = gameState, savedDir = dir;
    if (!learnedSides) learnedSides = DOOR_SLOTS.map((sl, k) => k < BASE_DOORS ? sl.side : 0);
    cleanupAnomaly();
    buildHallway(normalConfig());
    const baseKids = scene.children.length, baseHall = hall.children.length;
    gameState = 'PLAYING'; dir = -1;
    ANOMALIES.forEach(a => {
      const row = { name: a.name, ok: true, notes: [] };
      try {
        zoneCur = a.zone ? ZONE_BY[a.zone] : ZONES[report.length % ZONES.length];
        const cfg = normalConfig('hotel');
        curCfg = cfg; a.apply(cfg); activeAnom = a;
        buildHallway(cfg);
        if (a.start) a.start(ctx, cfg);
        for (let f = 0; f < 30; f++) {
          updateTriggers();
          if (a.update) a.update(1 / 30, ctx);
          if (f === 10) { dir = 1; camera.position.z = -10; }
        }
        dir = -1; camera.position.set(0, 1.6, START_Z);
        cleanupAnomaly();
        if (scene.children.length !== baseKids) { row.ok = false; row.notes.push('scene children ' + scene.children.length + ' vs ' + baseKids); }
        const bad = [];
        if (camera.fov !== FOV0 || post.u.warp.value !== 0) bad.push('fov'); if (RT.speed !== 1) bad.push('speed'); if (RT.bob !== 1) bad.push('bob');
        if (footstepSound.playbackRate !== 1) bad.push('stepRate'); if (scene.fog.far !== FOG_FAR0) bad.push('fog');
        if (camera.rotation.z !== 0) bad.push('roll');
        lights.forEach((pl, i) => { if (pl.position.z !== segZ(LIGHT_SEGS[i]) || pl.position.y !== H - 0.3) bad.push('lamp' + i); });
        if (bad.length) { row.ok = false; row.notes.push('not reset: ' + bad.join(',')); }
      } catch (e) { row.ok = false; row.notes.push(String(e && e.stack || e)); }
      report.push(row);
    });
    cleanupAnomaly();
    zoneCur = savedZone;
    gameState = savedState; dir = savedDir; learnedSides = savedSides; baseline = savedBase;
    console.log('[selftest]', report.filter(r => r.ok).length + '/' + report.length + ' anomalies ok');
    report.filter(r => !r.ok).forEach(r => console.error('[selftest] FAIL', r.name, r.notes.join('; ')));
    return report;
  };
  if (PARAMS.has('test')) window.addEventListener('load', () => setTimeout(window.__testAll, 500));

  applySettings();
  showStats();
  buildHallway(normalConfig());
  requestAnimationFrame(frame);
})();
