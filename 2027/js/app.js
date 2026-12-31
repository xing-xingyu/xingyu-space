/**
 * 2027 跨年有声星海来信 · 5 幕主控状态机
 * 第 0 幕：星夜启幕（解锁音频 + 倒计时）
 * 第 1 幕：2027 羊年粒子小羊奔赴星光大门 -> 推门穿梭 -> 2027 迎面炸裂
 * 第 2 幕：步入 2027 大标题盛典 + 盛大双层物理烟花
 * 第 3 幕：祝福小标签（1个 -> 36张拼巨型跳动爱心 -> 铺满全屏 -> 星尘消散）
 * 第 4 幕：3D 鎏金火漆信封 -> 点击拆信 -> 播放宇诺录音背景音乐 + 沉浸滚屏长信 + 终章粒子大字与许愿灯
 */
(() => {
  'use strict';

  const cfg = window.NY2027_CONFIG;
  const stage = document.getElementById('stage');
  const trailsCanvas = document.getElementById('trails');
  const mainCanvas = document.getElementById('main');
  const portalCanvas = document.getElementById('portal');

  // 初始化双层星夜物理烟花引擎
  NY2027Fireworks.init(trailsCanvas, mainCanvas);

  // 解析目标版本
  const params = new URLSearchParams(location.search);
  const resolvedModeId = window.NY2027_FORCE_MODE || params.get('mode') || '';
  const mode = cfg.modes[resolvedModeId] || null;

  // 全局点击空白夜空随时放一朵烟花
  document.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, a, input, .letter-shell, .envelope-wrap, .gate-card, .wish-modal, .hub-card')) {
      return;
    }
    if (!portalCanvas.hidden) return;
    NY2027Fireworks.launchAt(e.clientX, e.clientY);
  });

  // 如果打开的是 index.html 且没指定 mode，展示三版本发射台
  if (!mode) {
    renderHub();
    return;
  }

  document.title = mode.pageTitle;
  document.documentElement.style.setProperty('--accent', mode.accentColor || '#ffd699');

  // 工具与定时器管理
  let timers = [];
  let countdownTimer = null;
  let autoScrollRaf = 0;
  let hudBar = null;
  let muteBtn = null;
  let audioUi = null;

  function clearAllJobs() {
    timers.forEach(clearTimeout);
    timers = [];
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
    stopAutoScroll();
    NY2027PortalIntro.stop();
    NY2027Rose.stop();
    NY2027Wishes.stop();
  }

  function later(ms, fn) {
    const id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function stopAutoScroll() {
    if (autoScrollRaf) {
      cancelAnimationFrame(autoScrollRaf);
      autoScrollRaf = 0;
    }
  }

  // 初始化音频引擎
  NY2027Audio.init({
    fallbackBgm: mode.fallbackBgm,
    voiceSrc: mode.audioSrc,
    onStateChange: (state) => {
      if (muteBtn) {
        muteBtn.innerHTML = (state.muted ? '🔇' : '🎵') + '<span class="label">' + (state.muted ? '已静音' : '声音') + '</span>';
      }
      if (audioUi) {
        audioUi.update(state);
      }
    }
  });

  // 挂载右上角极简悬浮工具条
  function mountHud() {
    if (hudBar) return;
    hudBar = document.createElement('div');
    hudBar.className = 'hud-bar';
    hudBar.innerHTML = `
      <button class="hud-btn" data-act="mute" title="声音开关">🎵<span class="label">声音</span></button>
      <button class="hud-btn" data-act="fire" title="放烟花">🎆<span class="label">烟花</span></button>
      <button class="hud-btn" data-act="replay" title="重看全程">🔁<span class="label">重看</span></button>
    `;
    document.body.appendChild(hudBar);
    muteBtn = hudBar.querySelector('[data-act="mute"]');
    muteBtn.onclick = () => NY2027Audio.toggleMute();
    hudBar.querySelector('[data-act="fire"]').onclick = () => NY2027Fireworks.burstSalvo(4);
    hudBar.querySelector('[data-act="replay"]').onclick = () => startFullShow();
  }

  function setHudVisible(show) {
    mountHud();
    hudBar.classList.toggle('visible', show);
  }

  function formatCountdown() {
    const target = new Date('2027-01-01T00:00:00+08:00').getTime();
    const diff = target - Date.now();
    if (diff <= 0) {
      return '✨ 2027 已如期而至 · 新年快乐';
    }
    const h = String(Math.floor(diff / 3600000)).padStart(2, '0');
    const m = String(Math.floor((diff % 3600000) / 60000)).padStart(2, '0');
    const s = String(Math.floor((diff % 60000) / 1000)).padStart(2, '0');
    return `距 2027 零点还有 ${h} : ${m} : ${s}`;
  }

  // ================= 第 0 幕：星夜启幕门 =================
  function enterGateAct() {
    clearAllJobs();
    NY2027Fireworks.clearParticleText();
    NY2027Fireworks.setIntensity('idle');
    setHudVisible(false);

    stage.innerHTML = `
      <section class="act-layer" id="gateLayer">
        <div class="gate-card">
          <div class="gate-badge">${mode.gateBadge}</div>
          <h1 class="gate-year">2027</h1>
          <p class="gate-sub">${mode.gateSubtitle}</p>
          <div class="gate-countdown" id="gateCountdown">${formatCountdown()}</div>
          <button class="gate-btn" id="enterBtn">${mode.gateButton}</button>
          <p class="gate-tip">建议开启手机声音，收下这份带声音的星海烟花 ✨</p>
        </div>
      </section>
    `;

    const cdEl = document.getElementById('gateCountdown');
    countdownTimer = setInterval(() => {
      if (cdEl) cdEl.textContent = formatCountdown();
    }, 1000);

    document.getElementById('enterBtn').onclick = (e) => {
      e.currentTarget.disabled = true;
      const rect = e.currentTarget.getBoundingClientRect();
      NY2027Audio.startBgm();
      const layer = document.getElementById('gateLayer');
      NY2027Audio.playRippleChime();
      layer.classList.add('leaving');
      for (let i = 0; i < 3; i++) {
        const ring = document.createElement('i');
        ring.className = 'gate-wave';
        ring.style.left = (e.detail ? e.clientX : rect.left + rect.width / 2) + 'px';
        ring.style.top = (e.detail ? e.clientY : rect.top + rect.height / 2) + 'px';
        ring.style.animationDelay = i * 95 + 'ms';
        stage.append(ring);
      }
      later(820, startFullShow);
    };
  }

  // 一键启动第 1 ~ 4 幕完整电影演出
  function startFullShow() {
    clearAllJobs();
    NY2027Fireworks.clearParticleText();
    NY2027Audio.startBgm();
    enterPortalAct();
  }

  // ================= 第 1 幕：粒子小羊奔赴星光大门 + 2027 迎面炸裂 =================
  function enterPortalAct() {
    NY2027Fireworks.setIntensity('portal');
    setHudVisible(false);
    stage.innerHTML = `<button class="portal-skip" id="portalSkip">跳过开场 →</button>`;
    const skipBtn = document.getElementById('portalSkip');

    const finishPortal = () => {
      NY2027PortalIntro.stop();
      enterTitlesAct();
    };

    skipBtn.onclick = finishPortal;
    later(2400, () => skipBtn && skipBtn.classList.add('visible'));

    NY2027PortalIntro.run(portalCanvas, finishPortal);
  }

  // ================= 第 2 幕：步入 2027 大标题 + 盛大双层物理烟花 =================
  function enterTitlesAct() {
    clearAllJobs();
    setHudVisible(true);
    const fx = NY2027Fireworks;
    fx.setIntensity('show');

    stage.innerHTML = `
      <section class="act-layer titles-layer" id="titlesLayer">
        ${mode.introLines.map((line, i) => `<div class="title-line line-${i}" id="tLine${i}">${line}</div>`).join('')}
        <div class="title-sub" id="tSub">${mode.introSub}</div>
      </section>
    `;

    const layer = document.getElementById('titlesLayer');
    const skip = document.createElement('button');
    skip.className = 'portal-skip fire-skip';
    skip.textContent = '跳过烟花 →';
    skip.disabled = true;
    skip.onclick = () => {
      fx.clearParticleText();
      enterRoseAct();
    };
    stage.append(skip);
    later(3500, () => { skip.disabled = false; skip.classList.add('visible'); });
    [...layer.children].forEach((line, i) => later(90 + 510*i, () => line.classList.add('show')));
    const launch = (type, x, y, delay=0) => fx.launchAt(innerWidth*x, innerHeight*y, type, delay);
    launch('doubleHeart', .5, .24);
    launch('lotus', .19, .42);
    launch('willow', .82, .34);
    later(2600, () => layer.classList.add('recede'));
    const pairs = [['butterfly','saturn'], ['galaxy','double'], ['willow','starburst']];
    [2600,5800,8800].forEach((ms,i) => later(ms, () => {
      fx.launchWordFirework(mode.fireworkWords[i], innerWidth*[.5,.45,.55][i], innerHeight*[.22,.27,.2][i]);
      launch(pairs[i][0], .17, .48, .32);
      launch(pairs[i][1], .83, .44, .53);
      if (i === 2) {
        launch('doubleHeart', .5, .56, .92);
        launch('lotus', .23, .54, 1.34);
        launch('galaxy', .78, .53, 1.6);
      }
    }));
    later(12200, () => layer.classList.add('leaving'));
    later(12500, enterRoseAct);
  }

  function enterRoseAct() {
    clearAllJobs();
    NY2027Fireworks.setIntensity('portal');
    stage.innerHTML = '<button class="portal-skip rose-skip" disabled>跳过玫瑰 →</button>';
    const skip = stage.firstChild;
    skip.onclick = enterWishesAct;
    later(2000, () => { skip.disabled = false; skip.classList.add('visible'); });
    NY2027Rose.run(portalCanvas, enterWishesAct);
  }

  // ================= 第 3 幕：祝福小标签（1个 → 爱心 → 满屏 → 星尘消散） =================
  function enterWishesAct() {
    clearAllJobs();
    setHudVisible(true);
    NY2027Fireworks.setIntensity('show');

    stage.innerHTML = `<div class="wishes-root" id="wishesRoot"></div>`;
    const root = document.getElementById('wishesRoot');
    NY2027Wishes.run(root, mode, skipped => skipped ? enterEnvelopeAct() : enterGiftBoxAct());
  }

  function enterGiftBoxAct() {
    clearAllJobs();
    NY2027Fireworks.setIntensity('show');
    const faces = ['front','right','back','left','top','bottom']
      .map((face,i) => `<i class="gift-face ${face}" style="--yaw:${i*90}deg"></i>`).join('');
    const dust = Array.from({length:36}, (_,i) =>
      `<i class="gift-star" style="--delay:-${i/10}s;--radius:${101+i%5*12}px;--lift:${i%7*23-70}px"></i>`
    ).join('');
    const sparks = Array.from({length:48}, (_,i) => {
      const angle = i * Math.PI / 24;
      const radius = 112 + Math.random()*155;
      return `<i class="gift-spark" style="--dx:${Math.cos(angle)*radius}px;
        --dy:${Math.sin(angle)*radius-54}px;--delay:${Math.random()*.14}s"></i>`;
    }).join('');
    stage.innerHTML = `
      <section class="act-layer gift-stage">
        <div class="gift-scene" aria-hidden="true">
          <div class="gift-orbit"></div><div class="gift-orbit second"></div>
          <div class="gift-camera">
            <div class="gift-turn">
              <div class="gift-base">${faces}</div>
              <div class="gift-lid">${faces}
                <div class="gift-bow"><b></b><b></b><b></b><b></b></div>
              </div>
            </div>
            ${dust}
          </div>
          <div class="gift-light"></div><div class="gift-beam"></div>
          ${sparks}
        </div>
        <div class="gift-letter" aria-hidden="true"></div>
        <div class="gift-hint">✨ 一份 2027 专属跨年礼物正在为你开启…</div>
      </section>`;
    later(2450, () => {
      NY2027Audio.playSealOpen();
      NY2027Fireworks.burstSalvo(6);
    });
    later(3800, enterEnvelopeAct);
  }

  // ================= 第 4 幕（上）：鎏金火漆信封 =================
  function enterEnvelopeAct() {
    clearAllJobs();
    setHudVisible(true);
    NY2027Fireworks.setIntensity('idle');

    // Keep the rising silhouette mounted while the real seal materializes.
    const gift = stage.querySelector('.gift-stage');
    if (!gift) stage.replaceChildren();
    stage.insertAdjacentHTML('beforeend', `
      <section class="act-layer envelope-stage" id="envelopeLayer">
        <div class="envelope-wrap" id="envelopeWrap" role="button" tabindex="0" aria-label="开启跨年信封">
          <div class="envelope-glow"></div>
          <div class="envelope-body">
            <div class="envelope-lining"></div>
            <div class="envelope-letter-peek">
              <span>NEW YEAR LETTER · 2027</span>
              <div>2027 · 展信佳</div>
            </div>
            <div class="envelope-ribbon-h"></div>
            <div class="envelope-ribbon-v"></div>
            <div class="envelope-flap"></div>
            <div class="silk-light"></div>
            <div class="wax-seal">${mode.envelopeSeal}</div>
          </div>
        </div>
        <div class="envelope-meta">
          <h2>${mode.envelopeTitle}</h2>
          <p>${mode.envelopeSub}</p>
          <button class="envelope-cta" id="openEnvelopeBtn">轻触火漆 · 开启这封信 ✉️</button>
        </div>
      </section>
    `);
    if (gift) later(600, () => gift.remove());

    let opened = false;
    const triggerOpen = () => {
      if (opened) return;
      opened = true;
      NY2027Audio.playSealOpen();
      // 立刻启动宇诺亲口录音（+智能压低真实电影钢琴伴奏衬底）
      NY2027Audio.startVoice();
      NY2027Fireworks.burstSalvo(4);

      const wrap = document.getElementById('envelopeWrap');
      if (wrap) {
        // 拆封瞬间在火漆印章处迸发 24 颗四散金色星尘火花
        for (let i = 0; i < 24; i++) {
          const sp = document.createElement('span');
          sp.className = 'env-spark';
          const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.25;
          const dist = 56 + Math.random() * 96;
          sp.style.left = '50%';
          sp.style.top = '52%';
          sp.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
          sp.style.setProperty('--dy', `${Math.sin(angle) * dist}px`);
          wrap.appendChild(sp);
        }
        wrap.classList.add('opening');
      }
      later(820, () => {
        document.getElementById('envelopeLayer')?.classList.add('leaving');
      });
      later(1220, () => enterLetterAct());
    };

    document.getElementById('envelopeWrap').onclick = triggerOpen;
    document.getElementById('openEnvelopeBtn').onclick = triggerOpen;
  }

  // ================= 第 4 幕（下）：沉浸长信阅读 + 录音波形胶囊 =================
  function enterLetterAct() {
    clearAllJobs();
    setHudVisible(true);
    NY2027Fireworks.setIntensity('reading');

    const letter = mode.letter;
    stage.innerHTML = `
      <section class="act-layer letter-stage" id="letterLayer">
        <article class="letter-shell${mode.id === 'grandpa' ? ' large-text' : ''}">
          <header class="audio-pill">
            <div class="audio-left">
              <div class="wave-bars playing" id="waveBars">
                <span></span><span></span><span></span><span></span>
              </div>
              <div class="audio-meta">
                <div class="audio-title" id="audioTitle">${mode.audioTrackName}</div>
                <div class="audio-sub" id="audioSub">🎹 星空钢琴伴奏 · 边听边读这封信</div>
              </div>
            </div>
            <div class="audio-actions">
              <button class="audio-mini-btn" id="fontToggleBtn" aria-label="大字号" aria-pressed="${mode.id === 'grandpa'}">A+</button>
              <button class="audio-mini-btn" id="voiceToggleBtn">暂停</button>
              <button class="audio-mini-btn" id="voiceReplayBtn">重听</button>
            </div>
          </header>

          <div class="letter-scroll" id="letterScroll">
            <div class="letter-header">
              <h2 class="letter-salutation">${letter.salutation}</h2>
              <p class="letter-date">${letter.subtitle}</p>
            </div>

            ${letter.paragraphs.map((p, idx) => `<p class="letter-p" id="lp${idx}">${p}</p>`).join('')}

            <div class="letter-sign">${letter.signature}</div>
            <div class="letter-ps">${letter.postscript}</div>

            <div class="letter-footer-actions">
              <button class="primary-cta" id="finaleBtn">🎆 收下这份星光 · 点亮 2027 烟花</button>
              <button class="secondary-cta" id="lanternBtn">🏮 放飞万千天灯海</button>
            </div>
          </div>
        </article>
      </section>
    `;

    // 绑定顶部语音/音乐波形胶囊状态
    const waveBars = document.getElementById('waveBars');
    const fontBtn = document.getElementById('fontToggleBtn');
    fontBtn.onclick = () => {
      const large = fontBtn.closest('.letter-shell').classList.toggle('large-text');
      fontBtn.setAttribute('aria-pressed', String(large));
    };
    const audioSub = document.getElementById('audioSub');
    const toggleBtn = document.getElementById('voiceToggleBtn');
    const replayBtn = document.getElementById('voiceReplayBtn');

    audioUi = {
      update(st) {
        const active = !st.muted && (st.voicePlaying || st.bgmPlaying);
        waveBars?.classList.toggle('playing', active);
        if (st.voiceAvailable) {
          audioSub.textContent = st.voicePlaying
            ? '🎙️ 宇诺亲口语音播放中 · 星空钢琴轻伴奏'
            : '🎙️ 宇诺语音已暂停 · 点右侧继续聆听';
          toggleBtn.textContent = st.voicePlaying ? '暂停' : '播放';
          replayBtn.style.display = 'inline-block';
        } else {
          audioSub.textContent = st.muted
            ? '🔇 已静音 · 点右侧恢复星空钢琴伴奏'
            : '🎹 星空钢琴纯享伴奏（放入录音后自动混声）';
          toggleBtn.textContent = st.muted ? '开启' : '静音';
          replayBtn.style.display = 'none';
        }
      }
    };
    audioUi.update(NY2027Audio.getState());

    toggleBtn.onclick = () => NY2027Audio.toggleVoicePlayback();
    replayBtn.onclick = () => NY2027Audio.replayVoice();

    // 段落依次柔和显现
    letter.paragraphs.forEach((_, idx) => {
      later(220 + idx * 460, () => {
        document.getElementById(`lp${idx}`)?.classList.add('revealed');
      });
    });

    // 温柔自动慢滚阅读（用户一触碰/滚动立即交还手动控制权）
    const scroller = document.getElementById('letterScroll');
    let userTookControl = false;
    const cancelAuto = () => {
      userTookControl = true;
      stopAutoScroll();
    };
    ['wheel', 'touchstart', 'pointerdown'].forEach((ev) => {
      scroller.addEventListener(ev, cancelAuto, { passive: true, once: true });
    });

    later(2400, () => {
      if (userTookControl) return;
      let lastTs = performance.now();
      const stepScroll = (ts) => {
        if (userTookControl || !scroller.isConnected) return;
        const dt = Math.min(0.05, (ts - lastTs) / 1000);
        lastTs = ts;
        const maxScroll = scroller.scrollHeight - scroller.clientHeight;
        if (scroller.scrollTop < maxScroll - 1) {
          scroller.scrollTop += 16 * dt; // 柔和舒适的阅读速度
          autoScrollRaf = requestAnimationFrame(stepScroll);
        }
      };
      autoScrollRaf = requestAnimationFrame(stepScroll);
    });

    document.getElementById('finaleBtn').onclick = () => enterFinaleAct();
    document.getElementById('lanternBtn').onclick = () => openLanternModal(false);
  }

  // ================= 终章：2027 粒子大字 + 盛大烟花 + 放飞孔明灯 =================
  function enterFinaleAct() {
    clearAllJobs();
    setHudVisible(true);
    NY2027Fireworks.setIntensity('finale');
    NY2027Fireworks.burstSalvo(8);
    NY2027Fireworks.showParticleText(cfg.common.finaleText);

    stage.innerHTML = `
      <div class="finale-dock">
        <button class="finale-btn accent" id="dockLantern">🏮 放飞万千天灯海</button>
        <button class="finale-btn" id="dockWord">✨ 放一发祝福字烟花</button>
        <button class="finale-btn" id="dockFire">🎆 齐放图案烟花</button>
        <button class="finale-btn" id="dockLetter">📖 重读信件</button>
      </div>
    `;

    document.getElementById('dockLantern').onclick = () => openLanternModal(true);
    let wordIndex = 0;
    document.getElementById('dockWord').onclick = () => {
      NY2027Fireworks.launchWordFirework(mode.fireworkWords[wordIndex++ % mode.fireworkWords.length]);
    };
    document.getElementById('dockFire').onclick = () => NY2027Fireworks.burstSalvo(5);
    document.getElementById('dockLetter').onclick = () => {
      NY2027Fireworks.clearParticleText();
      enterLetterAct();
    };
  }

  function openLanternModal(stayInFinale) {
    const mask = document.createElement('div');
    mask.className = 'wish-modal-mask';
    mask.innerHTML = `
      <div class="wish-modal">
        <h3>🏮 放飞万千天灯海</h3>
        <p>写下一句给 2027 的心愿，让星海替你照亮它</p>
        <input type="text" id="wishInput" maxlength="16" placeholder="例如：平安喜乐，万事胜意 ✨" />
        <div class="wish-modal-btns">
          <button class="secondary-cta" id="cancelWish">取消</button>
          <button class="primary-cta" id="sendWish">放飞孔明灯</button>
        </div>
      </div>
    `;
    document.body.appendChild(mask);
    const input = mask.querySelector('#wishInput');
    input.focus();

    const close = () => mask.remove();
    mask.querySelector('#cancelWish').onclick = close;
    mask.onclick = (e) => { if (e.target === mask) close(); };

    const fireLantern = () => {
      const text = input.value.trim() || '2027 平安喜乐';
      close();
      NY2027Audio.playLanternWish();
      if (!stayInFinale) {
        enterFinaleAct();
      }
      NY2027Fireworks.launchLanternSea(22, text);
    };

    mask.querySelector('#sendWish').onclick = fireLantern;
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') close();
      if (!e.isComposing && e.key === 'Enter') fireLantern();
    });
  }

  // ================= index.html 三版本发射台 =================
  function renderHub() {
    NY2027Fireworks.setIntensity('idle');
    const cards = [
      { key: 'parents', file: 'parents.html', icon: '🏠', title: '爸爸妈妈专属版', desc: '发给在外拼搏的爸妈：感恩扛起生活费与细致照料，一家人努力奋进。' },
      { key: 'grandpa', file: 'grandpa.html', icon: '🎖️', title: '敬爱爷爷专属版', desc: '单独献给最亲的爷爷：致敬军人风骨与隔代托举，誓言变强翻修老家带您看世界。' },
      { key: 'sister', file: 'sister.html', icon: '🌸', title: '亲爱姐姐专属版', desc: '单独献给姐姐：姐弟并肩分担，祝我姐 2027 自由热烈、顺风顺水。' },
      { key: 'family', file: 'family.html', icon: '🏮', title: '家人群团圆版', desc: '发给全家人微信群：逐个点名送祝福，一家人整整齐齐、越过越好。' },
      { key: 'friends', file: 'friends.html', icon: '🌌', title: '好朋友公用版', desc: '一条链接转发给所有好朋友：青春星海长信 + 粒子小羊光门烟花盛宴。' }
    ];

    stage.innerHTML = `
      <section class="act-layer hub-layer">
        <div class="hub-wrap">
          <div class="gate-badge">2027 NEW YEAR LAUNCHPAD</div>
          <h1 class="hub-title">宇诺 · 2027 跨年有声星海来信</h1>
          <p class="hub-sub">五个独立纯净入口（父母 / 爷爷 / 姐姐 / 家人群 / 好朋友）</p>
          <div class="hub-grid">
            ${cards.map(c => `
              <div class="hub-card">
                <h3>${c.icon} ${c.title}</h3>
                <p>${c.desc}</p>
                <div class="hub-status" id="st_${c.key}">检测语音文件 audio/${c.key}.mp3 …</div>
                <div class="hub-links">
                  <a href="${c.file}">立即预览</a>
                  <button type="button" data-copy="${c.file}">复制链接</button>
                </div>
              </div>
            `).join('')}
          </div>
          <div class="hub-note">
            🎙️ <strong>接入宇诺亲口录音背景乐：</strong> 录好 5 段纯干声后运行
            <code>python mix_voice_bgm.py --parents 父母.m4a --grandpa 爷爷.m4a --sister 姐姐.m4a --family 家人群.m4a --friends 朋友.m4a</code>，
            会自动降噪润色并生成 <code>audio/parents.mp3</code>、<code>audio/grandpa.mp3</code>、<code>audio/sister.mp3</code>、<code>audio/family.mp3</code>、<code>audio/friends.mp3</code>，
            拆开信封时会自动与星空钢琴伴奏智能混声播放！
          </div>
        </div>
      </section>
    `;

    // 检测五个录音文件是否已放入
    cards.forEach((c) => {
      const el = document.getElementById(`st_${c.key}`);
      fetch(`audio/${c.key}.mp3`, { method: 'HEAD' })
        .then((res) => {
          el.textContent = res.ok ? '✅ 已接入宇诺亲口录音' : '🎹 当前为星空钢琴纯享（待放入录音）';
        })
        .catch(() => {
          el.textContent = '🎹 当前为星空钢琴纯享（待放入录音）';
        });
    });

    stage.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.onclick = () => {
        const url = new URL(btn.dataset.copy, location.href).href;
        navigator.clipboard?.writeText(url).then(() => {
          const old = btn.textContent;
          btn.textContent = '已复制 ✓';
          setTimeout(() => { btn.textContent = old; }, 1600);
        }).catch(() => {});
      };
    });
  }

  // 启动第 0 幕
  enterGateAct();
})();
