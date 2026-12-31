/**
 * 2027 跨年有声星海来信 · 电影级全套音效 & 真实钢琴 BGM + 宇诺人声混音引擎
 * 1) 真实电影温暖钢琴原声（audio/bgm/piano_warm.mp3 / cinematic_warm.mp3）无缝循环，
 *    加载失败时自动回退 Web Audio 原创星空钢琴/八音盒/竖琴，100% 永不静音；
 * 2) 预解码 9 套专业影视级真实音效 MP3（audio/sfx/*.mp3，iOS/微信全兼容零延迟并发播放），
 *    带 Web Audio 合成兜底：小羊踏星、光门蓄力呼啸、2027 电影冲击低音、双层烟花爆裂、
 *    祝福便签微变调弹出、火漆拆信风铃、孔明灯星铃；
 * 3) 拆开信封后自动播放宇诺亲口录音，同时智能将电影钢琴 BGM 温柔压低（ducking）作衬底，
 *    录音念完后钢琴平滑回升继续伴随。
 */
window.NY2027Audio = (() => {
  'use strict';

  const SFX_FILES = {
    hoof: 'audio/sfx/hoof_sparkle.mp3',
    riser: 'audio/sfx/portal_riser.mp3',
    whoosh: 'audio/sfx/portal_whoosh.mp3',
    impact: 'audio/sfx/warp_impact.mp3',
    boom1: 'audio/sfx/firework_boom1.mp3',
    boom2: 'audio/sfx/firework_boom2.mp3',
    pop: 'audio/sfx/wish_pop.mp3',
    seal: 'audio/sfx/seal_chime.mp3',
    lantern: 'audio/sfx/lantern_bell.mp3'
  };

  // Web Audio 兜底合成曲（仅在真实 MP3 BGM 尚未就绪或离线加载失败时启用）
  const chords = {
    F: [41, 53, 60, 64, 69], E: [40, 52, 59, 62, 67],
    D: [38, 50, 57, 60, 65], C: [36, 48, 55, 59, 64],
    A: [45, 52, 57, 60, 67], G: [43, 50, 55, 59, 64]
  };
  const fallbackProgression = 'FEDCFADGFEDCFAGC';
  const fallbackMelody = [
    [0,69,72,0,76,0,74,72], [71,0,0,67,71,0,74,0],
    [69,0,65,0,0,69,72,74], [76,0,0,0,67,0,0,0],
    [72,0,76,77,0,76,72,0], [0,69,72,0,79,0,76,0],
    [77,0,76,74,0,72,69,0], [71,0,74,0,0,0,67,0]
  ];

  let ctx = null;
  let master = null;
  let synthGain = null;
  let sfxGain = null;
  const sfxBuffers = new Map();
  let sfxLoadingStarted = false;

  // 真实电影钢琴 BGM（HTMLAudioElement，支持平滑音量淡入淡出与 ducking）
  let bgmEl = null;
  let bgmReady = false;
  let bgmTargetVol = 0.44;
  let bgmVolRaf = 0;

  // 兜底合成 BGM 状态
  let synthTimer = null;
  let nextTime = 0;
  let step = 0;

  // 宇诺亲口录音轨道
  let voiceEl = null;
  let voiceAvailable = false;
  let voicePlaying = false;
  let warmupStarted = false, warming = false;

  document.addEventListener('WeixinJSBridgeReady', ensureContext);
  let voiceSrc = '';
  let bgmSrc = 'audio/bgm/piano_warm.mp3';

  let muted = false;
  let bgmPlaying = false;
  let onStateChange = null;
  let lastPopAt = 0;
  let fireworkGain, noiseBuffer;

  const midiToFreq = m => 440 * Math.pow(2, (m - 69) / 12);

  function ensureContext() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.96;
      master.connect(ctx.destination);

      synthGain = ctx.createGain();
      synthGain.gain.value = 0.34;
      synthGain.connect(master);

      sfxGain = ctx.createGain();
      sfxGain.gain.value = 0.85;
      sfxGain.connect(master);
      fireworkGain = ctx.createGain();
      fireworkGain.gain.value = voicePlaying ? 0.28 : 1;
      fireworkGain.connect(sfxGain);
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') {
      ctx.resume().catch(() => {});
    }
    if (!sfxLoadingStarted) {
      sfxLoadingStarted = true;
      preloadSfx();
    }
    return ctx;
  }

  function preloadSfx() {
    if (!ctx) return;
    Object.entries(SFX_FILES).forEach(([key, url]) => {
      fetch(url)
        .then(res => (res.ok ? res.arrayBuffer() : null))
        .then(buf => (buf ? ctx.decodeAudioData(buf.slice(0)) : null))
        .then(decoded => {
          if (decoded) sfxBuffers.set(key, decoded);
        })
        .catch(() => {});
    });
  }

  function playBuffer(key, volume = 0.6, rate = 1.0, dest = sfxGain, when = 0) {
    if (muted || !ctx) return false;
    const buffer = sfxBuffers.get(key);
    if (!buffer) return false;
    try {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.playbackRate.value = rate;
      const g = ctx.createGain();
      g.gain.value = volume;
      src.connect(g);
      g.connect(dest);
      src.start(when);
      return true;
    } catch {
      return false;
    }
  }

  function playTone(freq, time, dur, vol, type, dest) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.04);
  }

  function startSynthFallback() {
    if (!ctx || synthTimer) return;
    step = 0;
    nextTime = ctx.currentTime + 0.05;
    synthTimer = setInterval(() => {
      if (!ctx || !bgmPlaying || bgmReady) return;
      const stepDur = 60 / 72 / 2;
      while (nextTime < ctx.currentTime + 0.22) {
        const bar = Math.floor(step / 8) % fallbackMelody.length;
        const beat = step % 8;
        const notes = chords[fallbackProgression[bar % fallbackProgression.length]] || chords.C;
        if (beat === 0) {
          playTone(midiToFreq(notes[0]), nextTime, stepDur * 7.2, 0.12, 'triangle', synthGain);
          notes.slice(1).forEach((n, idx) => {
            playTone(midiToFreq(n), nextTime + idx * 0.06, stepDur * 6.5, 0.05, 'sine', synthGain);
          });
        }
        const mel = fallbackMelody[bar][beat];
        if (mel > 0) {
          playTone(midiToFreq(mel), nextTime, stepDur * 2.2, 0.11, 'triangle', synthGain);
        }
        nextTime += stepDur;
        step++;
      }
    }, 80);
  }

  function stopSynthFallback() {
    if (synthTimer) {
      clearInterval(synthTimer);
      synthTimer = null;
    }
  }

  function rampBgmVolume(target) {
    bgmTargetVol = target;
    if (ctx && synthGain) {
      synthGain.gain.setTargetAtTime(target * 0.8, ctx.currentTime, 0.35);
    }
    if (!bgmEl) return;
    if (bgmVolRaf) cancelAnimationFrame(bgmVolRaf);
    const tick = () => {
      if (!bgmEl) return;
      const cur = bgmEl.volume;
      const diff = bgmTargetVol - cur;
      if (Math.abs(diff) < 0.01) {
        bgmEl.volume = bgmTargetVol;
        bgmVolRaf = 0;
        return;
      }
      bgmEl.volume = Math.max(0, Math.min(1, cur + diff * 0.1));
      bgmVolRaf = requestAnimationFrame(tick);
    };
    bgmVolRaf = requestAnimationFrame(tick);
  }

  function setBgmDuck(ducked) {
    // Include ringing tails and already scheduled secondary bursts.
    if (fireworkGain) fireworkGain.gain.setTargetAtTime(ducked ? 0.28 : 1, ctx.currentTime, ducked ? 0.035 : 0.22);
    // 宇诺亲口语音响起时，温柔将钢琴背景乐压到 17% 作最舒服的电影衬底
    rampBgmVolume(ducked ? 0.17 : 0.44);
  }

  function notify() {
    if (typeof onStateChange === 'function') {
      onStateChange({
        muted,
        bgmPlaying,
        bgmRealReady: bgmReady,
        voiceAvailable,
        voicePlaying,
        currentTime: voiceEl ? voiceEl.currentTime : 0,
        duration: voiceEl && isFinite(voiceEl.duration) ? voiceEl.duration : 0
      });
    }
  }

  function init(options = {}) {
    voiceSrc = options.voiceSrc || '';
    onStateChange = options.onStateChange || null;
    bgmSrc = (options.fallbackBgm === 'harp')
      ? 'audio/bgm/cinematic_warm.mp3'
      : 'audio/bgm/piano_warm.mp3';

    // 初始化真实电影钢琴 BGM
    bgmEl = new Audio();
    bgmEl.loop = true;
    bgmEl.preload = 'auto';
    bgmEl.playsInline = true;
    bgmEl.volume = 0.44;
    bgmEl.src = bgmSrc;
    bgmEl.addEventListener('canplaythrough', () => {
      bgmReady = true;
      stopSynthFallback();
      notify();
    });
    bgmEl.addEventListener('error', () => {
      bgmReady = false;
      if (bgmPlaying) startSynthFallback();
    });

    // 初始化宇诺亲口语音轨道
    if (voiceSrc) {
      warmupStarted = warming = false;
      voiceEl = new Audio();
      voiceEl.preload = 'metadata';
      voiceEl.playsInline = true;
      voiceEl.src = voiceSrc;
      voiceEl.addEventListener('loadedmetadata', () => {
        if (voiceEl.duration > 0) {
          voiceAvailable = true;
          notify();
        }
      });
      voiceEl.addEventListener('canplaythrough', () => {
        voiceAvailable = true;
        notify();
      });
      voiceEl.addEventListener('error', () => {
        voiceAvailable = false;
        voicePlaying = false;
        setBgmDuck(false);
        notify();
      });
      voiceEl.addEventListener('play', () => {
        if (warming || voiceEl.paused) return;
        voicePlaying = true;
        setBgmDuck(true);
        notify();
      });
      voiceEl.addEventListener('pause', () => {
        if (warming || !voicePlaying || !voiceEl.paused) return;
        voicePlaying = false;
        setBgmDuck(false);
        notify();
      });
      voiceEl.addEventListener('ended', () => {
        voicePlaying = false;
        setBgmDuck(false);
        notify();
      });
      voiceEl.addEventListener('timeupdate', () => notify());
    }
  }

  function warmVoice() {
    if (!voiceEl || warmupStarted) return;
    const el = voiceEl;
    warmupStarted = warming = true;
    el.muted = true;
    const finish = () => {
      // A real playback request takes ownership even if loading was slow.
      if (!warming || el !== voiceEl) return;
      warming = false;
      el.pause();
      el.muted = muted;
      if (el.readyState) el.currentTime = 0;
    };
    el.play().then(finish, finish);
  }

  function startBgm() {
    warmVoice();
    ensureContext();
    bgmPlaying = true;
    if (bgmEl) {
      bgmEl.muted = muted;
      bgmEl.volume = voicePlaying ? 0.17 : 0.44;
      bgmEl.play().then(() => {
        bgmReady = true;
        stopSynthFallback();
        notify();
      }).catch(() => {
        startSynthFallback();
        notify();
      });
    } else {
      startSynthFallback();
      notify();
    }
  }

  function startVoice() {
    warmupStarted = true;
    warming = false;
    startBgm();
    if (!voiceEl || !voiceSrc) {
      notify();
      return Promise.resolve(false);
    }
    voiceEl.muted = muted;
    voiceEl.volume = 1.0;
    return voiceEl.play().then(() => {
      voiceAvailable = true;
      voicePlaying = true;
      setBgmDuck(true);
      notify();
      return true;
    }).catch(() => {
      voicePlaying = false;
      setBgmDuck(false);
      notify();
      return false;
    });
  }

  function toggleMute() {
    muted = !muted;
    if (ctx && master) {
      master.gain.setTargetAtTime(muted ? 0 : 0.96, ctx.currentTime, 0.08);
    }
    if (bgmEl) bgmEl.muted = muted;
    if (voiceEl && !warming) voiceEl.muted = muted;
    notify();
    return muted;
  }

  function toggleVoicePlayback() {
    if (!voiceEl || !voiceAvailable) {
      return toggleMute();
    }
    if (warming || voiceEl.paused) {
      startVoice();
    } else {
      voiceEl.pause();
    }
    return muted;
  }

  function replayVoice() {
    if (voiceEl && voiceAvailable) {
      voiceEl.currentTime = 0;
      startVoice();
    }
  }

  // ===== 电影级全套交互音效（真实预解码 SFX + Web Audio 智能兜底） =====
  function playWishPop(pitchOffset = 0) {
    if (muted || !ctx) return;
    const now = performance.now();
    if (now - lastPopAt < 50) return;
    lastPopAt = now;
    const rate = 0.9 + ((Math.abs(pitchOffset) % 7) * 0.055);
    if (!playBuffer('pop', 0.34, rate)) {
      const scale = [72, 74, 76, 79, 81, 84, 86, 88];
      playTone(midiToFreq(scale[Math.abs(Math.floor(pitchOffset)) % scale.length]), ctx.currentTime, 0.2, 0.06, 'sine', sfxGain);
    }
  }

  function sparkleNoise(time, duration, level, frequency, pan) {
    if (!noiseBuffer) {
      noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        const grain = Math.pow(Math.random(), 12);
        data[i] = (Math.random() * 2 - 1) * (0.15 + 0.85 * grain);
      }
    }
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.85;
    g.gain.setValueAtTime(0, time);
    g.gain.linearRampToValueAtTime(level, time + Math.min(0.018, duration * 0.06));
    g.gain.exponentialRampToValueAtTime(level * 0.02, time + duration);
    src.connect(filter);
    filter.connect(g);
    if (ctx.createStereoPanner) {
      const stereo = ctx.createStereoPanner();
      stereo.pan.value = pan;
      g.connect(stereo);
      stereo.connect(fireworkGain);
    } else g.connect(fireworkGain);
    src.start(time, Math.random() * 0.8, duration);
  }

  function playFireworkBoom(intensity = 1, type = 'chrysanthemum') {
    if (muted || !ctx || intensity <= 0) return;
    const t = ctx.currentTime, jitter = 0.96 + Math.random() * 0.08;
    const sample = (key, volume, rate, delay = 0) =>
      playBuffer(key, volume * intensity, rate * jitter, fireworkGain, t + delay);
    const dust = (delay, length, level, hz, pan = 0) =>
      sparkleNoise(t + delay, length, level * intensity, hz, pan);
    function report(key, level, rate) {
      if (sample(key, level, rate)) return;
      dust(0, 0.32, level * 2, 680 * rate);
      playTone(76 * rate, t, 0.44, level * 0.36, 'sine', fireworkGain);
    }
    switch (type) {
      case 'willow':
        report('boom1', 0.26, 0.74);
        dust(0.06, 1.1, 0.21, 6200, -0.42);
        dust(0.12, 1.04, 0.18, 8300, 0.42);
        break;
      case 'starburst': case 'crackle':
        report('boom2', 0.38, 1.17);
        for (let i = 0; i < 14; i++) {
          dust(0.25 + i * (0.036 + Math.random() * 0.012), 0.045 + Math.random() * 0.06,
            0.48 + Math.random() * 0.42, 2400 + Math.random() * 5200, Math.random() * 1.7 - 0.85);
        }
        break;
      case 'doubleHeart': case 'heart': case 'butterfly': case 'lotus':
        report('boom1', 0.28, 0.94);
        sample('hoof', 0.17, 1.08, 0.11);
        playTone(1568 * jitter, t + 0.14, 0.93, 0.026 * intensity, 'sine', fireworkGain);
        break;
      case 'double': case 'saturn': case 'galaxy':
        report('boom1', 0.44, 0.79);
        if (!sample('boom2', 0.23, 0.91, 0.42)) dust(0.42, 0.34, 0.6, 830);
        sample('boom1', 0.12, 0.83, 0.56);
        break;
      case 'word':
        report('impact', 0.38, 0.96);
        sample('seal', 0.24, 1.12, 0.17);
        dust(0.14, 0.87, 0.24, 7600);
        break;
      default:
        report('boom1', 0.32, 1);
        if (!sample('boom2', 0.19, 0.98, 0.085)) dust(0.085, 0.27, 0.51, 1350);
    }
  }

  function playRippleChime() {
    if (muted || !ctx) return;
    playBuffer('seal', 0.45, 1.15);
    const t = ctx.currentTime;
    [72, 76, 79, 84].forEach((m, i) => {
      playTone(midiToFreq(m), t + i * 0.05, 0.75, 0.055, 'sine', sfxGain);
    });
  }

  function playSealOpen() {
    if (muted || !ctx) return;
    playBuffer('seal', 0.58, 1.0);
    // 叠加一串轻柔星尘和弦增强拆信仪式感
    const t = ctx.currentTime;
    [64, 67, 71, 76, 79].forEach((m, i) => {
      playTone(midiToFreq(m), t + i * 0.06, 0.8, 0.055, 'sine', sfxGain);
    });
  }

  function playLanternWish() {
    if (muted || !ctx) return;
    if (!playBuffer('lantern', 0.55, 1.0)) {
      const t = ctx.currentTime;
      [60, 67, 72, 76, 84].forEach((m, i) => {
        playTone(midiToFreq(m), t + i * 0.08, 1.0, 0.07, 'triangle', sfxGain);
      });
    }
  }

  function playHoofSparkle(stepIdx = 0) {
    if (muted || !ctx) return;
    const rate = 0.92 + (stepIdx % 5) * 0.06;
    if (!playBuffer('hoof', 0.24, rate)) {
      const notes = [76, 79, 83, 86, 88];
      playTone(midiToFreq(notes[stepIdx % notes.length]), ctx.currentTime, 0.16, 0.045, 'sine', sfxGain);
    }
  }

  function playPortalWhoosh() {
    if (muted || !ctx) return;
    playBuffer('riser', 0.42, 1.15);
    playBuffer('whoosh', 0.55, 0.95);
    const t = ctx.currentTime;
    [48, 55, 60, 64, 67, 72].forEach((m, i) => {
      playTone(midiToFreq(m), t + i * 0.055, 1.2, 0.05, 'triangle', sfxGain);
    });
  }

  function playWarpImpact() {
    if (muted || !ctx) return;
    if (!playBuffer('impact', 0.65, 1.0)) {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.65);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
      osc.connect(g);
      g.connect(sfxGain);
      osc.start(t);
      osc.stop(t + 0.72);
    }
    const t = ctx.currentTime;
    [72, 76, 79, 84, 88].forEach((m, i) => {
      playTone(midiToFreq(m), t + 0.04 + i * 0.04, 0.95, 0.05, 'sine', sfxGain);
    });
  }

  return {
    init,
    startBgm,
    startVoice,
    toggleMute,
    toggleVoicePlayback,
    replayVoice,
    playWishPop,
    playFireworkBoom,
    playSealOpen,
    playLanternWish,
    playHoofSparkle,
    playPortalWhoosh,
    playWarpImpact,
    playRippleChime,
    getState: () => ({
      muted,
      bgmPlaying,
      bgmRealReady: bgmReady,
      voiceAvailable,
      voicePlaying
    })
  };
})();
