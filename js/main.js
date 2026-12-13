(function () {
  'use strict';

  const data = window.XINGYU_DATA || {};
  const byId = id => document.getElementById(id);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const lightbox = byId('lightbox');
  const gameModal = byId('miniGameModal');
  const essayModal = byId('essayModal');

  function readSaved(key) {
    try { return window.localStorage.getItem(key); } catch { return null; }
  }

  function save(key, value) {
    try { window.localStorage.setItem(key, value); } catch { return; }
  }

  function lockScroll(opener) {
    const style = document.body.style;
    const scrollTop = window.pageYOffset;
    const saved = { position: style.position, top: style.top, width: style.width };
    Object.assign(style, { position: 'fixed', top: -scrollTop + 'px', width: '100%' });
    return () => {
      const root = document.documentElement;
      const behavior = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      Object.assign(style, saved);
      opener.focus({ preventScroll: true });
      window.scrollTo(0, scrollTop);
      root.style.scrollBehavior = behavior;
    };
  }

  function add(parent, tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text != null) element.textContent = text;
    parent.appendChild(element);
    return element;
  }

  function initNavigation() {
    const header = byId('siteHeader');
    const links = all('[data-nav]');
    const sections = all('main section[id]');
    let current;
    let pending = false;
    function update() {
      pending = false;
      if (!lightbox.hidden || !gameModal.hidden) return;
      header.classList.toggle('is-scrolled', window.pageYOffset > 8);
      const marker = Math.max(header.offsetHeight + 12, window.innerHeight * 0.3);
      let active = sections[0].id;
      sections.forEach(section => {
        if (section.getBoundingClientRect().top <= marker) active = section.id;
      });
      if (active === current) return;
      current = active;
      links.forEach(link => {
        const selected = link.dataset.nav === current;
        link.classList.toggle('is-active', selected);
        if (selected) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    function schedule() {
      if (pending) return;
      pending = true;
      window.requestAnimationFrame(update);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    update();
  }

  function initReveal() {
    const elements = all('.reveal');
    const show = element => element.classList.add('is-visible');
    if (!window.IntersectionObserver ||
        (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
      elements.forEach(show);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting || entry.intersectionRatio > 0) {
          show(entry.target);
          observer.unobserve(entry.target);
        }
      });
    });
    elements.forEach(element => observer.observe(element));
  }

  function initTabs(selector, onSelect) {
    const tabs = all(selector);
    function select(active) {
      tabs.forEach(tab => {
        const selected = tab === active;
        tab.classList.toggle('is-active', selected);
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
      onSelect(active.dataset);
    }
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        const step = event.key === 'ArrowLeft' ? -1 : 1;
        const next = tabs[(index + step + tabs.length) % tabs.length];
        select(next);
        next.focus();
      });
    });
    select(tabs.find(tab => tab.classList.contains('is-active')) || tabs[0]);
  }

  function initCinema() {
    const grid = byId('cinemaGrid');
    (data.videos || []).forEach(video => {
      const card = add(grid, 'article', 'video-card is-' + video.orientation);
      const player = add(add(card, 'div', 'video-stage'), 'video');
      player.controls = true;
      player.setAttribute('playsinline', '');
      player.setAttribute('webkit-playsinline', '');
      player.setAttribute('aria-label', video.title);
      player.preload = 'metadata';
      player.poster = video.poster;
      player.src = video.src;
      const meta = add(card, 'div', 'video-meta');
      add(meta, 'span', 'video-act', video.act);
      add(meta, 'h3', '', video.title);
      add(meta, 'p', '', video.desc);
      const pills = add(meta, 'div', 'video-pills');
      add(pills, 'span', '', video.duration);
      add(pills, 'span', '', video.orientation === 'portrait' ? '竖屏' : '横屏');
      if (video.sizeMB) add(pills, 'span', '', video.sizeMB + ' MB');
    });
    document.addEventListener('play', event => {
      if (event.target.tagName !== 'VIDEO') return;
      all('video').forEach(player => {
        if (player !== event.target && !player.paused) player.pause();
      });
    }, true);
  }

  function initLightbox() {
    const image = byId('lbImg');
    const prev = byId('lbPrev');
    const next = byId('lbNext');
    const closeButton = lightbox.querySelector('.lightbox-close');
    let unlock;
    let items = [];
    let index = 0;
    let touch;

    function show(position) {
      index = (position + items.length) % items.length;
      const item = items[index];
      image.alt = item.title;
      image.src = item.full;
      byId('lbCounter').textContent = `${index + 1} / ${items.length}`;
      byId('lbCat').textContent = item.categoryLabel || '';
      byId('lbTitle').textContent = item.title;
      byId('lbDesc').textContent = item.caption || '';
      [prev, next].forEach(button => {
        button.hidden = items.length < 2;
        button.style.display = button.hidden ? 'none' : '';
      });
    }

    function open(list, position, trigger) {
      if (!lightbox.hidden || !gameModal.hidden || !list[position]) return;
      items = list;
      unlock = lockScroll(trigger);
      show(position);
      lightbox.hidden = false;
      closeButton.focus({ preventScroll: true });
    }

    function close() {
      if (lightbox.hidden) return;
      lightbox.hidden = true;
      touch = null;
      items = [];
      image.removeAttribute('src');
      unlock();
    }

    prev.addEventListener('click', () => show(index - 1));
    next.addEventListener('click', () => show(index + 1));
    all('[data-lb-close]').forEach(button => button.addEventListener('click', close));
    document.addEventListener('keydown', event => {
      if (lightbox.hidden) return;
      switch (event.key) {
        case 'Escape': close(); break;
        case 'ArrowLeft': show(index - 1); break;
        case 'ArrowRight': show(index + 1); break;
        case 'Tab': {
          const last = next.hidden ? closeButton : next;
          if (event.shiftKey && document.activeElement === closeButton) last.focus();
          else if (!event.shiftKey && document.activeElement === last) closeButton.focus();
          else return;
          break;
        }
        default: return;
      }
      event.preventDefault();
    });
    lightbox.addEventListener('touchstart', event => {
      touch = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    lightbox.addEventListener('touchcancel', () => { touch = null; });
    lightbox.addEventListener('touchend', event => {
      if (!touch) return;
      const end = event.changedTouches[0];
      const dx = end.clientX - touch.clientX;
      const dy = end.clientY - touch.clientY;
      touch = null;
      if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy)) {
        if (event.cancelable) event.preventDefault();
        show(index + (dx < 0 ? 1 : -1));
      }
    }, { passive: false });
    return open;
  }

  function initPhotos(open) {
    const gallery = data.gallery || [];
    function bindPreview(element, list, index) {
      element.setAttribute('role', 'button');
      element.tabIndex = 0;
      element.addEventListener('click', () => open(list, index, element));
      element.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          open(list, index, element);
        }
      });
    }

    function thumbnail(parent, item) {
      const image = add(parent, 'img');
      image.alt = item.title;
      image.setAttribute('loading', 'lazy');
      if (item.w && item.h) {
        image.width = item.w;
        image.height = item.h;
      }
      image.src = item.thumb || item.full;
    }

    all('[data-open-lightbox]').forEach(poster => {
      bindPreview(poster, gallery, gallery.findIndex(item => item.id === poster.dataset.openLightbox));
    });
    const shots = all('[data-preview-src]');
    const screenshots = shots.map(shot => ({
      full: shot.dataset.previewSrc,
      title: shot.dataset.previewTitle,
      categoryLabel: '水豚小窝 · 实机截图',
      caption: shot.querySelector('figcaption').textContent
    }));
    shots.forEach((shot, index) => bindPreview(shot, screenshots, index));

    initTabs('#galleryFilters .filter-chip[data-filter]', ({ filter }) => {
      const list = filter === 'all' ? gallery : gallery.filter(item => item.category === filter);
      const grid = byId('galleryGrid');
      grid.textContent = '';
      list.forEach((item, index) => {
        const card = add(grid, 'figure', 'art-card');
        const frame = add(card, 'div', 'art-card-img');
        thumbnail(frame, item);
        add(frame, 'span', 'art-cat-tag', item.categoryLabel);
        const body = add(card, 'figcaption', 'art-card-body');
        add(body, 'strong', '', item.title);
        add(body, 'p', '', item.caption);
        bindPreview(card, list, index);
      });
    });

    const scenery = (data.sceneryPhotos || []).map((entry, index) => {
      const photo = typeof entry === 'string' ? { src: entry } : entry;
      return {
        full: photo.full || photo.src || photo.thumb,
        thumb: photo.thumb,
        w: photo.w,
        h: photo.h,
        category: photo.category || 'nature',
        title: photo.title || `光影胶片 ${String(index + 1).padStart(2, '0')}`,
        categoryLabel: photo.categoryLabel || '沿途光影 · 风景胶片',
        caption: photo.caption || photo.desc,
        stamp: photo.stamp || `FILM · ${String(index + 1).padStart(2, '0')}`
      };
    });
    if (scenery.length && byId('scenerySection')) {
      byId('scenerySection').hidden = false;
      byId('sceneryCountBadge').textContent = `${scenery.length} 帧光影`;
      const renderScenery = filter => {
        const list = !filter || filter === 'all' ? scenery : scenery.filter(item => item.category === filter);
        const grid = byId('sceneryGrid');
        grid.textContent = '';
        list.forEach((photo, index) => {
          const card = add(grid, 'figure', 'scenery-card');
          const frame = add(card, 'div', 'scenery-frame');
          thumbnail(frame, photo);
          add(frame, 'span', 'scenery-stamp', photo.stamp);
          const caption = add(card, 'figcaption');
          add(caption, 'strong', '', photo.title);
          if (photo.caption) add(caption, 'span', '', photo.caption);
          bindPreview(card, list, index);
        });
      };
      if (all('#sceneryFilters .filter-chip[data-scenery-filter]').length) {
        initTabs('#sceneryFilters .filter-chip[data-scenery-filter]', ({ sceneryFilter }) => renderScenery(sceneryFilter));
      } else {
        renderScenery('all');
      }
    }

    const photos = (data.foodPhotos || []).map((entry, index) => {
      const photo = typeof entry === 'string' ? { src: entry } : entry;
      return {
        full: photo.full || photo.src || photo.thumb,
        thumb: photo.thumb,
        title: photo.title || `美食胶片 ${index + 1}`,
        categoryLabel: '美食拍立得',
        caption: photo.caption || photo.desc
      };
    });
    if (!photos.length) return;
    byId('foodSection').hidden = false;
    byId('foodCountBadge').textContent = `${photos.length} 张胶片`;
    photos.forEach((photo, index) => {
      const card = add(byId('foodGrid'), 'figure', 'food-polaroid');
      thumbnail(card, photo);
      const caption = add(card, 'figcaption');
      add(caption, 'strong', '', photo.title);
      if (photo.caption) add(caption, 'span', '', photo.caption);
      bindPreview(card, photos, index);
    });
  }

  function initSongs() {
    const grid = byId('songGrid');
    const search = byId('songSearch');
    function render() {
      const query = search.value.trim().toLowerCase();
      grid.textContent = '';
      (data.songs || []).forEach(song => {
        const fields = [song.title, song.artist, song.mood, song.tag];
        if (!fields.join(' ').toLowerCase().includes(query)) return;
        const card = add(grid, 'article', 'song-card');
        add(card, 'div', 'vinyl-disc', song.no);
        const main = add(card, 'div', 'song-main');
        const top = add(main, 'div', 'song-top');
        add(top, 'strong', '', song.title);
        add(top, 'span', 'song-artist', song.artist);
        add(main, 'div', 'song-mood', song.mood);
        const meta = add(main, 'div', 'song-meta-row');
        add(meta, 'span', 'song-tag', song.tag);
        add(meta, 'span', 'song-dur', song.duration);
        const link = add(card, 'a', 'song-link', '听歌 ↗');
        link.setAttribute('aria-label', `在网易云音乐搜索《${song.title}》`);
        link.href = 'https://music.163.com/#/search/m/?s=' + encodeURIComponent(song.title + ' ' + song.artist);
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      });
      if (!grid.children.length) add(grid, 'p', '', '暂时没找到这首歌，换个心情词试试吧 🎵');
    }
    search.addEventListener('input', render);
    render();
  }

  function initCheer() {
    const button = byId('orangeCheerBtn');
    const badge = byId('orangeCheerCount');
    const key = 'xingyu.orangeCheerCount';
    const cloud = data.guestbookCloud && data.guestbookCloud.provider === 'supabase' ? data.guestbookCloud : null;
    const icons = ['🍊', '✨', '🦫', '💛'];
    const messages = [
      '收到你的好运小橘子啦！祝你今天也顺顺利利 🍊',
      '宇诺和噜噜给你比个心，欢迎常来坐坐 ✨',
      '噜噜把这颗橘子顶在头上，陪你晒会儿太阳 🦫',
      '分你一半甜，愿你今晚做个好梦 💛'
    ];
    let count = 18;
    let message = 0;
    let storage;
    try {
      storage = window.localStorage;
      const saved = storage.getItem(key);
      if (saved && /^\d+$/.test(saved) && Number.isSafeInteger(Number(saved))) count = Number(saved);
    } catch (error) {
      storage = null;
    }
    badge.textContent = count;

    if (cloud && cloud.url && cloud.anonKey) {
      fetch(`${cloud.url}/rest/v1/site_counters?key=eq.orange_cheer&select=value`, {
        headers: { apikey: cloud.anonKey, Authorization: 'Bearer ' + cloud.anonKey }
      })
        .then(res => (res.ok ? res.json() : null))
        .then(rows => {
          if (Array.isArray(rows) && rows[0] && typeof rows[0].value === 'number') {
            count = rows[0].value;
            badge.textContent = count;
            if (storage) try { storage.setItem(key, String(count)); } catch {}
          }
        })
        .catch(() => {});
    }

    button.addEventListener('click', () => {
      count += 1;
      badge.textContent = count;
      try {
        if (storage) storage.setItem(key, String(count));
      } catch (error) {
        storage = null;
      }
      byId('cheerToast').textContent = messages[message];
      message = (message + 1) % messages.length;
      scatter(button, icons, 10);

      if (cloud && cloud.url && cloud.anonKey) {
        fetch(`${cloud.url}/rest/v1/rpc/increment_orange_cheer`, {
          method: 'POST',
          headers: {
            apikey: cloud.anonKey,
            Authorization: 'Bearer ' + cloud.anonKey,
            'Content-Type': 'application/json'
          },
          body: '{}'
        })
          .then(res => (res.ok ? res.json() : null))
          .then(val => {
            if (typeof val === 'number' && val >= count) {
              count = val;
              badge.textContent = count;
              if (storage) try { storage.setItem(key, String(count)); } catch {}
            }
          })
          .catch(() => {});
      }
    });
  }

  function scatter(button, icons, count) {
    const layer = byId('cheerLayer');
    const rect = button.getBoundingClientRect();
    const offset = Math.random() * Math.PI * 2;
    for (let index = 0; index < count; index++) {
      const angle = offset + index * Math.PI * 2 / count;
      const radius = 85 + Math.random() * 85;
      const particle = add(layer, 'span', 'cheer-particle', icons[index % icons.length]);
      particle.style.left = rect.left + rect.width / 2 - 11 + 'px';
      particle.style.top = rect.top + rect.height / 2 - 16 + 'px';
      particle.style.setProperty('--dx', Math.cos(angle) * radius + 'px');
      particle.style.setProperty('--dy', Math.sin(angle) * radius - 55 + 'px');
      particle.style.setProperty('--rot', Math.random() * 150 - 75 + 'deg');
      window.setTimeout(() => particle.remove(), 1400);
    }
  }

  function initTheme() {
    const root = document.documentElement;
    const button = byId('themeToggleBtn');
    const meta = document.querySelector('meta[name=theme-color]');
    function apply(dark) {
      if (dark) root.dataset.theme = 'dark';
      else delete root.dataset.theme;
      byId('themeToggleIcon').textContent = dark ? '☀️' : '🌙';
      byId('themeToggleLabel').textContent = dark ? '暖光' : '暗房';
      button.setAttribute('aria-pressed', String(dark));
      meta.content = dark ? '#151210' : '#FAF6F0';
    }
    apply(readSaved('xingyu.theme') === 'dark');
    button.addEventListener('click', () => {
      const dark = root.dataset.theme !== 'dark';
      apply(dark);
      save('xingyu.theme', dark ? 'dark' : 'light');
    });
  }

  function initFortunes() {
    const deck = data.fortunes || [];
    if (!deck.length) return;
    const button = byId('drawFortuneBtn');
    const card = byId('fortuneCard');
    const cover = byId('fortuneCover');
    const result = byId('fortuneResult');
    const key = 'xingyu.fortunesSeen';
    let saved;
    try { saved = JSON.parse(readSaved(key)); } catch { saved = []; }
    const seen = new Set(deck.filter(item => Array.isArray(saved) && saved.includes(item.id)).map(item => item.id));
    let previous;
    function progress() {
      byId('fortuneProgress').textContent = `已收集 ${seen.size} / ${deck.length} 款盲盒`;
    }
    function draw() {
      const choices = deck.length > 1 ? deck.filter(item => item !== previous) : deck;
      const item = choices[Math.floor(Math.random() * choices.length)];
      previous = item;
      byId('fortuneImg').src = item.img;
      byId('fortuneImg').alt = item.title;
      byId('fortuneRank').textContent = item.rank;
      byId('fortuneTitle').textContent = item.title;
      byId('fortuneDesc').textContent = item.desc;
      byId('fortuneTip').textContent = item.tip;
      cover.hidden = true;
      cover.style.display = 'none';
      result.hidden = false;
      result.style.display = '';
      card.classList.add('is-revealed');
      card.classList.remove('is-popping');
      void card.offsetWidth;
      card.classList.add('is-popping');
      seen.add(item.id);
      save(key, JSON.stringify(Array.from(seen)));
      progress();
      scatter(button, ['🍊', '✨'], 6);
    }
    result.style.display = 'none';
    progress();
    button.addEventListener('click', draw);
    card.addEventListener('click', draw);
    card.addEventListener('keydown', event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) draw();
    });
  }

  async function copyLink() {
    const url = window.location.href;
    let copied = false;
    try {
      if (window.isSecureContext !== false && navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        copied = true;
      }
    } catch { copied = false; }
    if (!copied) {
      const focus = document.activeElement;
      const field = add(document.body, 'textarea');
      field.value = url;
      field.readOnly = true;
      field.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
      try {
        field.focus();
        field.select();
        field.setSelectionRange(0, url.length);
        copied = document.execCommand('copy');
      } catch { copied = false; } finally {
        field.remove();
        if (focus) focus.focus({ preventScroll: true });
      }
    }
    byId('cheerToast').textContent = copied ? '客厅链接已复制好啦，快分享给朋友来坐坐吧 🍊✨' : '请从浏览器菜单复制客厅链接 🍊';
  }

  function initGame() {
    const game = window.XingyuMiniGame;
    const button = byId('openMiniGameBtn');
    const first = byId('mgMuteBtn');
    const closeButton = gameModal.querySelector('button[data-mg-close]');
    let unlock;
    function close() {
      if (gameModal.hidden) return;
      game.stop();
      gameModal.hidden = true;
      unlock();
    }
    button.addEventListener('click', () => {
      if (!gameModal.hidden || !lightbox.hidden) return;
      unlock = lockScroll(button);
      gameModal.hidden = false;
      game.start();
      closeButton.focus({ preventScroll: true });
    });
    all('[data-mg-close]').forEach(control => control.addEventListener('click', close));
    document.addEventListener('keydown', event => {
      if (gameModal.hidden) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      } else if (event.key === 'Tab') {
        const last = byId('mgOver').hidden ? closeButton : byId('mgReplayBtn');
        if (document.activeElement !== (event.shiftKey ? first : last)) return;
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    });
    first.addEventListener('click', game.toggleMute);
    byId('mgRestartBtn').addEventListener('click', game.restart);
    byId('mgReplayBtn').addEventListener('click', () => {
      game.restart();
      closeButton.focus({ preventScroll: true });
    });
  }

  function initEssay() {
    if (!essayModal) return;
    const opener = byId('openEssayBtn');
    const scroller = byId('essayScroll');
    const bar = byId('essayProgressBar');
    const pct = byId('essayPct');
    const closeButton = essayModal.querySelector('button[data-essay-close]');
    const toast = byId('essayToast');
    let unlock;

    function updateProgress() {
      const max = scroller.scrollHeight - scroller.clientHeight;
      const ratio = max > 0 ? Math.min(1, Math.max(0, scroller.scrollTop / max)) : 0;
      const percent = Math.round(ratio * 100);
      bar.style.width = percent + '%';
      pct.textContent = percent + '%';
    }

    function open() {
      if (!essayModal.hidden || !lightbox.hidden || !gameModal.hidden) return;
      unlock = lockScroll(opener);
      essayModal.hidden = false;
      scroller.scrollTop = 0;
      updateProgress();
      closeButton.focus({ preventScroll: true });
    }

    function close() {
      if (essayModal.hidden) return;
      essayModal.hidden = true;
      if (unlock) unlock();
    }

    if (opener) opener.addEventListener('click', open);
    all('[data-essay-close]').forEach(el => el.addEventListener('click', close));
    scroller.addEventListener('scroll', updateProgress, { passive: true });
    document.addEventListener('keydown', event => {
      if (!essayModal.hidden && event.key === 'Escape') {
        event.preventDefault();
        close();
      }
    });

    const essayCheer = byId('essayCheerBtn');
    if (essayCheer) {
      essayCheer.addEventListener('click', () => {
        byId('orangeCheerBtn').click();
        scatter(essayCheer, ['🍊', '✨', '🦫', '💛'], 10);
        if (toast) toast.textContent = '谢谢你认真读完，宇诺和噜噜把满满好运小橘子送给你 🍊✨';
      });
    }
    const essayCopy = byId('essayCopyBtn');
    if (essayCopy) {
      essayCopy.addEventListener('click', async () => {
        await copyLink();
        if (toast) toast.textContent = '客厅链接已复制好啦，欢迎把这篇深夜长信分享给同行人 🍊✨';
      });
    }
  }

  function initGuestbook() {
    const form = byId('gbForm');
    const wall = byId('gbWall');
    if (!form || !wall) return;

    const nameInput = byId('gbName');
    const tagSelect = byId('gbTag');
    const msgInput = byId('gbMsg');
    const charCnt = byId('gbCharCnt');
    const status = byId('gbStatus');
    const badge = byId('gbCountBadge');
    const modePill = byId('gbModePill');
    const submitBtn = byId('gbSubmitBtn');
    const avatarBtns = all('#gbAvatarRow .gb-avatar-opt');

    const STORE_KEY = 'xingyu.guestbookNotes.v2';
    const LIKED_KEY = 'xingyu.guestbookLiked.v2';
    const TOKEN_KEY = 'xingyu.guestbookTokens.v1';
    const cloud = data.guestbookCloud && data.guestbookCloud.provider === 'supabase' ? data.guestbookCloud : null;

    const DEFAULT_NOTES = [
      {
        id: 'seed_xingyu',
        avatar: '🌟',
        name: '宇诺（客厅主人）',
        tag: '深夜同路人',
        message: '欢迎来我的数字客厅坐坐！不管是偶遇还是老友重逢，喝杯热茶，留下一句话再走吧～追上光，成为光。',
        time: '2026-12-13',
        likes: 12
      },
      {
        id: 'seed_lulu',
        avatar: '🦫',
        name: '水豚噜噜',
        tag: '被水豚圈粉',
        message: '头顶小橘子迎接每一位贵客！逛完画廊和风景墙别忘了拆一只 3D 盲盒，再试玩一局《合成大水豚》呀 🍊♨️',
        time: '2026-12-13',
        likes: 9
      },
      {
        id: 'seed_codex',
        avatar: '☕',
        name: 'Codex 搭档',
        tag: '一起学 AI',
        message: '凌晨 02:32 一起调完物理引擎和灯箱滑屏的战友来打卡！愿每一位敢于从 0 到 1 动手的开发者都能写出热爱。',
        time: '2026-12-13',
        likes: 7
      }
    ];

    let selectedAvatar = '🦫';
    let notes = [];
    let likedSet = new Set();
    let ownTokens = {};
    let submitting = false;
    let confirmingId = null;
    const deletingIds = new Set();
    let pollSeq = 0;

    try {
      const raw = readSaved(STORE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      notes = Array.isArray(parsed) && parsed.length ? parsed : DEFAULT_NOTES.slice();
    } catch {
      notes = DEFAULT_NOTES.slice();
    }
    try {
      const rawLiked = readSaved(LIKED_KEY);
      const parsedLiked = rawLiked ? JSON.parse(rawLiked) : [];
      if (Array.isArray(parsedLiked)) likedSet = new Set(parsedLiked.map(String));
    } catch {
      likedSet = new Set();
    }
    try {
      const rawTok = readSaved(TOKEN_KEY);
      const parsedTok = rawTok ? JSON.parse(rawTok) : {};
      if (parsedTok && typeof parsedTok === 'object' && !Array.isArray(parsedTok)) ownTokens = parsedTok;
    } catch {
      ownTokens = {};
    }

    function makeToken() {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') {
        return window.crypto.randomUUID();
      }
      return 'tok_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 12);
    }

    function loadTokensFromStorage() {
      try {
        const rawTok = readSaved(TOKEN_KEY);
        const parsedTok = rawTok ? JSON.parse(rawTok) : {};
        if (parsedTok && typeof parsedTok === 'object' && !Array.isArray(parsedTok)) {
          ownTokens = Object.assign({}, parsedTok, ownTokens);
        }
      } catch {}
    }

    function saveTokenEntry(id, token) {
      loadTokensFromStorage();
      if (token) ownTokens[String(id)] = token;
      else delete ownTokens[String(id)];
      save(TOKEN_KEY, JSON.stringify(ownTokens));
    }

    function persist() {
      save(STORE_KEY, JSON.stringify(notes.slice(0, 80)));
      save(LIKED_KEY, JSON.stringify(Array.from(likedSet)));
    }

    function formatDate(iso) {
      const d = iso ? new Date(iso) : new Date();
      if (Number.isNaN(d.getTime())) return '刚刚';
      const pad = n => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
    }

    function sbHeaders(extra) {
      return Object.assign(
        { apikey: cloud.anonKey, Authorization: 'Bearer ' + cloud.anonKey },
        extra || {}
      );
    }

    function mapCloudRow(row) {
      return {
        id: String(row.id),
        cloudId: row.id,
        avatar: row.avatar || '🦫',
        name: row.name || '路过的朋友',
        tag: row.tag || '路过的老友',
        message: row.message || '',
        time: formatDate(row.created_at),
        likes: typeof row.likes === 'number' ? row.likes : 1
      };
    }

    async function removeOwnNote(item, btn) {
      const keyId = String(item.id);
      if (deletingIds.has(keyId)) return;
      loadTokensFromStorage();
      const token = ownTokens[keyId];
      const isLocal = keyId.startsWith('local_');
      if (!isLocal && !token) return;

      deletingIds.add(keyId);
      confirmingId = null;
      btn.disabled = true;
      btn.textContent = '删除中...';

      if (!isLocal && cloud && item.cloudId != null) {
        try {
          const res = await fetch(`${cloud.url}/rest/v1/rpc/delete_own_note`, {
            method: 'POST',
            headers: sbHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({ p_note_id: Number(item.cloudId), p_token: token })
          });
          const ok = res.ok ? await res.json() : false;
          if (!ok) {
            deletingIds.delete(keyId);
            btn.disabled = false;
            btn.classList.remove('is-confirm');
            btn.textContent = '删除';
            status.textContent = '删除未能验证通过，请稍后再试 🍊';
            return;
          }
        } catch {
          deletingIds.delete(keyId);
          btn.disabled = false;
          btn.classList.remove('is-confirm');
          btn.textContent = '删除';
          status.textContent = '当前网络波动，暂时无法连接云端删除 🍊';
          return;
        }
      }

      deletingIds.delete(keyId);
      notes = notes.filter(n => String(n.id) !== keyId);
      saveTokenEntry(keyId, null);
      likedSet.delete(keyId);
      persist();
      render();
      status.textContent = '已撤回并删除这条留言，可以重新写一句哦 🍊';
    }

    function render(highlightId) {
      wall.textContent = '';
      badge.textContent = `${notes.length} 张便利贴`;
      notes.forEach(item => {
        const keyId = String(item.id);
        const card = add(wall, 'article', 'gb-note' + (keyId === String(highlightId) ? ' is-new' : ''));
        const top = add(card, 'div', 'gb-note-top');
        add(top, 'div', 'gb-note-av', item.avatar || '🦫');
        const meta = add(top, 'div', 'gb-note-meta');
        add(meta, 'strong', '', item.name);
        add(meta, 'span', 'gb-note-tag', '# ' + (item.tag || '路过的老友'));
        add(card, 'p', 'gb-note-body', item.message);
        const foot = add(card, 'div', 'gb-note-foot');
        add(foot, 'span', '', item.time || '刚刚');
        const actions = add(foot, 'div', 'gb-foot-actions');

        if (ownTokens[keyId] || keyId.startsWith('local_')) {
          const delBtn = add(actions, 'button', 'gb-del-btn', '删除');
          delBtn.type = 'button';
          delBtn.setAttribute('aria-label', '删除自己发布的这条留言');
          let confirmTimer = null;
          delBtn.addEventListener('click', () => {
            if (deletingIds.has(keyId)) return;
            if (!delBtn.classList.contains('is-confirm')) {
              confirmingId = keyId;
              delBtn.classList.add('is-confirm');
              delBtn.textContent = '确认删除？';
              confirmTimer = window.setTimeout(() => {
                if (confirmingId === keyId) confirmingId = null;
                delBtn.classList.remove('is-confirm');
                delBtn.textContent = '删除';
              }, 3500);
              return;
            }
            if (confirmTimer) window.clearTimeout(confirmTimer);
            removeOwnNote(item, delBtn);
          });
        }

        const likeBtn = add(actions, 'button', 'gb-like-btn' + (likedSet.has(keyId) ? ' is-liked' : ''));
        likeBtn.type = 'button';
        likeBtn.setAttribute('aria-label', '给这条留言点赞');
        likeBtn.textContent = `♥ ${item.likes || 0}`;
        likeBtn.addEventListener('click', () => {
          if (likedSet.has(keyId)) {
            likedSet.delete(keyId);
            item.likes = Math.max(0, (item.likes || 1) - 1);
          } else {
            likedSet.add(keyId);
            item.likes = (item.likes || 0) + 1;
          }
          persist();
          render();
          if (cloud && item.cloudId != null) {
            fetch(`${cloud.url}/rest/v1/guestbook_notes?id=eq.${encodeURIComponent(item.cloudId)}`, {
              method: 'PATCH',
              headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'return=minimal' }),
              body: JSON.stringify({ likes: item.likes })
            }).catch(() => {});
          }
        });
      });
    }

    async function loadCloudNotes(highlightId) {
      if (!cloud || !cloud.url || !cloud.anonKey) return;
      if (confirmingId || deletingIds.size > 0) return;
      const mySeq = ++pollSeq;
      try {
        const res = await fetch(
          `${cloud.url}/rest/v1/guestbook_notes?select=id,avatar,name,tag,message,likes,created_at&order=created_at.desc&limit=80`,
          { headers: sbHeaders() }
        );
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const rows = await res.json();
        if (mySeq !== pollSeq || confirmingId || deletingIds.size > 0) return;
        if (Array.isArray(rows)) {
          loadTokensFromStorage();
          const remote = rows.map(mapCloudRow);
          const unsynced = notes.filter(n => String(n.id).startsWith('local_'));
          notes = unsynced.concat(remote, DEFAULT_NOTES);
          persist();
          render(highlightId);
          modePill.textContent = '☁️ 全网实时互通已连接';
        }
      } catch {
        modePill.textContent = '本地即时上墙 · 云端重连中';
      }
    }

    avatarBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        selectedAvatar = btn.dataset.avatar || '🦫';
        avatarBtns.forEach(b => {
          const active = b === btn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-checked', String(active));
        });
      });
    });

    msgInput.addEventListener('input', () => {
      charCnt.textContent = `${msgInput.value.length} / 160`;
    });

    if (cloud && cloud.url && cloud.anonKey) {
      modePill.textContent = '☁️ 正在同步全网留言...';
      loadCloudNotes();
      window.setInterval(() => {
        if (!document.hidden) loadCloudNotes();
      }, 30000);
    }

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (submitting) return;
      const name = nameInput.value.trim();
      const message = msgInput.value.trim();
      if (!name) {
        status.textContent = '先填一个可爱称呼吧～';
        nameInput.focus();
        return;
      }
      if (!message) {
        status.textContent = '写下一两句想说的话再贴上墙哦～';
        msgInput.focus();
        return;
      }

      const token = makeToken();
      const payload = {
        avatar: selectedAvatar,
        name,
        tag: tagSelect.value || '路过的老友',
        message,
        likes: 1
      };

      submitting = true;
      submitBtn.disabled = true;
      status.textContent = cloud ? '正在贴到全网留言墙...' : '正在贴上留言墙...';

      let syncedNote = null;
      if (cloud && cloud.url && cloud.anonKey) {
        try {
          const res = await fetch(`${cloud.url}/rest/v1/rpc/create_guestbook_note`, {
            method: 'POST',
            headers: sbHeaders({ 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              p_avatar: payload.avatar,
              p_name: payload.name,
              p_tag: payload.tag,
              p_message: payload.message,
              p_token: token
            })
          });
          if (res.ok) {
            const created = await res.json();
            const row = Array.isArray(created) ? created[0] : created;
            if (row && row.id != null) {
              syncedNote = mapCloudRow(row);
              saveTokenEntry(syncedNote.id, token);
            }
          }
        } catch {
          syncedNote = null;
        }
      }

      const note = syncedNote || {
        id: 'local_' + Date.now(),
        avatar: payload.avatar,
        name: payload.name,
        tag: payload.tag,
        message: payload.message,
        time: formatDate(),
        likes: 1
      };

      notes.unshift(note);
      likedSet.add(String(note.id));
      persist();
      render(note.id);
      msgInput.value = '';
      charCnt.textContent = '0 / 160';
      status.textContent = syncedNote
        ? '已同步到全网留言墙！写错了点卡片右下角可随时自删 🍊☁️'
        : '已先为你贴在本地墙上啦（当前网络波动，稍后可重试云端同步）🍊';
      if (syncedNote) modePill.textContent = '☁️ 全网实时互通已连接';
      scatter(submitBtn, ['🍊', '✨', selectedAvatar], 8);
      submitting = false;
      submitBtn.disabled = false;
    });

    render();
  }

  initTheme();
  initTabs('[data-proj-tab]', ({ projTab }) => {
    all('[data-proj-panel]').forEach(panel => {
      panel.hidden = panel.dataset.projPanel !== projTab;
      panel.classList.toggle('is-active', !panel.hidden);
    });
  });
  initCinema();
  initPhotos(initLightbox());
  initSongs();
  initCheer();
  initNavigation();
  initReveal();
  initFortunes();
  byId('copyLinkBtn').addEventListener('click', copyLink);
  initGame();
  initEssay();
  initGuestbook();
})();
