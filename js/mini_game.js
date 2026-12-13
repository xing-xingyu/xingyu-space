(function () {
  'use strict';

  const width = 380;
  const height = 480;
  const warning = 76;
  const levels = [
    ['🍊', '小橘子', 18, 2, '#ffbd66', '#e88038'],
    ['🍋', '甜柚子', 23, 4, '#ffe986', '#e4ac40'],
    ['🥚', '温泉蛋', 29, 8, '#fff3d6', '#e2b18b'],
    ['🧸', '奶团子', 35, 16, '#efcba4', '#c58c67'],
    ['🦫', '迷你噜噜', 43, 32, '#b4e4cd', '#63ac9e'],
    ['🎀', '蝴蝶结噜噜', 51, 64, '#ffbace', '#de779e'],
    ['👑', '温泉大王', 60, 128, '#ffdc81', '#da8841'],
    ['🌟', '星海大水豚', 70, 256, '#bdb9ff', '#766dc2']
  ].map(([icon, name, radius, points, light, shade]) => ({ icon, name, radius, points, light, shade }));
  const byId = id => document.getElementById(id);
  const canvas = byId('miniGameCanvas');
  const context = canvas.getContext('2d');
  const randomLevel = () => Math.floor(Math.random() * 4);
  const clamp = (value, radius) => Math.max(radius, Math.min(width - radius, value));
  const balls = [];
  const effects = [];
  let open = false;
  let over = false;
  let muted = false;
  let audio;
  let frame;
  let lastTime;
  let readyAt;
  let pointer = null;
  let aim;
  let current;
  let next;
  let score;
  let best = 0;
  try {
    const stored = Number(window.localStorage.getItem('xingyu.mgBest'));
    if (Number.isSafeInteger(stored) && stored > 0) best = stored;
  } catch { best = 0; }

  function updateHud() {
    byId('mgScore').textContent = score;
    byId('mgBest').textContent = best;
    byId('mgNextLabel').textContent = `${levels[next].icon} ${levels[next].name}`;
  }

  function enableAudio() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (muted || !Audio) return;
    try {
      if (!audio) audio = new Audio();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
    } catch { audio = null; }
  }

  function tone(frequency, delay, duration, endFrequency = frequency) {
    if (!audio || muted) return;
    const startTime = audio.currentTime + delay;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.frequency.setValueAtTime(frequency, startTime);
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startTime + duration);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(0.075, startTime + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + duration);
  }

  function silence() {
    if (audio) audio.close().catch(() => {});
    audio = null;
  }

  function toggleMute() {
    muted = !muted;
    byId('mgMuteBtn').textContent = muted ? '🔇' : '🔊';
    if (muted) silence();
    else if (open) enableAudio();
  }

  function ball(level, left, top) {
    return { level, radius: levels[level].radius, left, top, vx: 0, vy: 0, grace: 0, danger: 0 };
  }

  function drop() {
    const now = performance.now();
    if (!open || over || now < readyAt) return;
    const fresh = ball(current, clamp(aim, levels[current].radius), 38);
    fresh.grace = 0.4;
    balls.push(fresh);
    readyAt = now + 400;
    current = next;
    next = randomLevel();
    updateHud();
    tone(740, 0, 0.13, 260);
  }

  function merge(first, second) {
    const level = first.level + 1;
    const finale = level === levels.length;
    const points = finale ? 1024 : levels[level].points;
    const left = (first.left + second.left) / 2;
    const top = (first.top + second.top) / 2;
    first.removed = second.removed = true;
    if (!finale) balls.push(ball(level, left, top));
    effects.push({ left, top, points, finale, age: 0, radius: first.radius });
    score += points;
    if (score > best) {
      best = score;
      try { window.localStorage.setItem('xingyu.mgBest', String(best)); } catch {}
    }
    updateHud();
    const notes = [392, 440, 523.25, 587.33, 659.25];
    for (let index = 0; index < (finale ? 5 : 3); index++) {
      const note = index + Math.floor(level / 2);
      tone(notes[note % 5] * (note >= 5 ? 2 : 1), index * 0.065, 0.22);
    }
  }

  function confine(body) {
    const bounded = clamp(body.left, body.radius);
    if (bounded !== body.left) {
      if ((bounded - body.left) * body.vx < 0) body.vx *= -0.28;
      body.left = bounded;
    }
    if (body.top + body.radius >= height) {
      body.top = height - body.radius;
      if (body.vy > 0) body.vy = body.vy > 55 ? -body.vy * 0.22 : 0;
      body.vx *= 0.96;
    }
  }

  function collide(first, second) {
    const dx = second.left - first.left;
    const dy = second.top - first.top;
    const reach = first.radius + second.radius;
    const squared = dx * dx + dy * dy;
    if (squared > reach * reach) return;
    if (first.level === second.level) {
      merge(first, second);
      return;
    }
    const distance = Math.sqrt(squared);
    const nx = distance ? dx / distance : 0;
    const ny = distance ? dy / distance : 1;
    const share = second.radius ** 2 / (first.radius ** 2 + second.radius ** 2);
    const overlap = reach - distance;
    first.left -= nx * overlap * share;
    first.top -= ny * overlap * share;
    second.left += nx * overlap * (1 - share);
    second.top += ny * overlap * (1 - share);
    const approach = (first.vx - second.vx) * nx + (first.vy - second.vy) * ny;
    if (approach <= 0) return;
    const impulse = approach * (approach > 60 ? 1.16 : 1);
    first.vx -= nx * impulse * share;
    first.vy -= ny * impulse * share;
    second.vx += nx * impulse * (1 - share);
    second.vy += ny * impulse * (1 - share);
  }

  function step(seconds) {
    for (const body of balls) {
      body.vy += 1200 * seconds;
      body.vx *= Math.exp(-1.7 * seconds);
      body.left += body.vx * seconds;
      body.top += body.vy * seconds;
      confine(body);
    }
    const count = balls.length;
    for (let index = 0; index < count; index++) {
      const first = balls[index];
      for (let other = index + 1; !first.removed && other < count; other++) {
        if (!balls[other].removed) collide(first, balls[other]);
      }
    }
    for (let index = balls.length - 1; index >= 0; index--) {
      const body = balls[index];
      if (body.removed) {
        balls.splice(index, 1);
        continue;
      }
      confine(body);
      body.grace -= seconds;
      body.danger = body.grace <= 0 && body.top - body.radius < warning ? body.danger + seconds : 0;
      if (body.danger > 1.8) over = true;
    }
  }

  function makeSprite(level, scale) {
    const sprite = document.createElement('canvas');
    const radius = level.radius;
    const center = radius + 1;
    sprite.width = sprite.height = Math.ceil(center * 2 * scale);
    const brush = sprite.getContext('2d');
    const ratio = sprite.width / (center * 2);
    brush.scale(ratio, ratio);
    brush.translate(center, center);
    const fill = brush.createRadialGradient(-radius * 0.32, -radius * 0.42, 0, 0, 0, radius);
    fill.addColorStop(0, '#fffdf2');
    fill.addColorStop(0.66, level.light);
    fill.addColorStop(1, level.shade);
    brush.fillStyle = fill;
    brush.beginPath();
    brush.arc(0, 0, radius, 0, Math.PI * 2);
    brush.fill();
    brush.fillStyle = 'rgba(255,255,255,0.68)';
    brush.beginPath();
    brush.ellipse(-radius * 0.3, -radius * 0.73, radius * 0.3, radius * 0.085, -0.4, 0, Math.PI * 2);
    brush.fill();
    brush.font = `${radius * 1.16}px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif`;
    brush.textAlign = 'center';
    brush.textBaseline = 'middle';
    brush.fillStyle = '#51372b';
    brush.fillText(level.icon, 0, radius * 0.08);
    return sprite;
  }

  function drawBall(level, left, top) {
    const size = levels[level].radius + 1;
    context.drawImage(levels[level].sprite, left - size, top - size, size * 2, size * 2);
  }

  function drawEffect(effect, dark) {
    const progress = effect.age / (effect.finale ? 1.2 : 0.8);
    if (progress >= 1) return false;
    context.save();
    context.translate(effect.left, effect.top);
    context.globalAlpha = 1 - progress * progress;
    const span = effect.radius + progress * (effect.finale ? 105 : 38);
    context.lineWidth = 3 * (1 - progress);
    context.strokeStyle = dark ? '#ffda87' : '#f29758';
    context.beginPath();
    context.arc(0, 0, span, 0, Math.PI * 2);
    context.stroke();
    const sparks = effect.finale ? 48 : 10;
    for (let index = 0; index < sparks; index++) {
      const angle = index * 2 * Math.PI / sparks;
      const distance = span * (1 + (index % 3) * 0.15);
      context.fillStyle = levels[index % levels.length].light;
      context.beginPath();
      context.arc(Math.cos(angle) * distance, Math.sin(angle) * distance, 3, 0, Math.PI * 2);
      context.fill();
    }
    context.font = 'bold 20px sans-serif';
    context.textAlign = 'center';
    context.fillStyle = dark ? '#fff1bb' : '#8e421e';
    context.strokeStyle = dark ? '#492c24' : '#fff6dc';
    context.lineWidth = 3;
    const top = Math.max(22 - effect.top, -effect.radius - progress * 50);
    context.strokeText('+' + effect.points, 0, top);
    context.fillText('+' + effect.points, 0, top);
    context.restore();
    return true;
  }

  function render(now, elapsed) {
    const dark = document.documentElement.dataset.theme === 'dark';
    const background = context.createLinearGradient(0, 0, 0, height);
    background.addColorStop(0, dark ? '#201e2e' : '#fff8ed');
    background.addColorStop(1, dark ? '#553528' : '#f5dbc0');
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
    context.fillStyle = dark ? 'rgba(255,213,147,0.24)' : 'rgba(255,255,255,0.55)';
    for (let index = 1; index <= 32; index++) {
      context.beginPath();
      context.arc(index * 157 % width, index * 93 % height, 1 + index % 3, 0, Math.PI * 2);
      context.fill();
    }
    context.setLineDash([6, 6]);
    context.strokeStyle = balls.some(body => body.danger > 0) ? '#ff6359' : dark ? '#eeb48d' : '#c78258';
    context.beginPath();
    context.moveTo(0, warning);
    context.lineTo(width, warning);
    context.stroke();
    if (!over && now >= readyAt) {
      const left = clamp(aim, levels[current].radius);
      context.strokeStyle = dark ? '#ffdb914d' : '#aa683c4d';
      context.beginPath();
      context.moveTo(left, 38);
      context.lineTo(left, height);
      context.stroke();
      drawBall(current, left, 38);
    }
    context.setLineDash([]);
    for (const body of balls) drawBall(body.level, body.left, body.top);
    for (let index = effects.length - 1; index >= 0; index--) {
      effects[index].age += elapsed;
      if (!drawEffect(effects[index], dark)) effects.splice(index, 1);
    }
  }

  function animate(now) {
    const elapsed = Math.min(0.05, Math.max(0, now - lastTime) / 1000);
    lastTime = now;
    for (let substep = 0; substep < 4 && !over; substep++) step(elapsed / 4);
    render(now, elapsed);
    if (over) {
      byId('mgFinalScore').textContent = score;
      byId('mgOver').hidden = false;
      byId('mgReplayBtn').focus({ preventScroll: true });
      return;
    }
    frame = window.requestAnimationFrame(animate);
  }

  function restart() {
    if (!open) return;
    window.cancelAnimationFrame(frame);
    balls.length = effects.length = 0;
    pointer = null;
    aim = width / 2;
    over = false;
    score = 0;
    current = randomLevel();
    next = randomLevel();
    byId('mgOver').hidden = true;
    updateHud();
    readyAt = lastTime = performance.now();
    render(lastTime, 0);
    frame = window.requestAnimationFrame(animate);
  }

  function start() {
    if (open) return;
    const scale = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    levels.forEach(level => { level.sprite = makeSprite(level, scale); });
    open = true;
    restart();
  }

  function stop() {
    open = false;
    pointer = null;
    window.cancelAnimationFrame(frame);
    silence();
  }

  function move(point) {
    const rect = canvas.getBoundingClientRect();
    aim = (point.clientX - rect.left) * width / rect.width;
  }

  if (window.PointerEvent) {
    canvas.addEventListener('pointerdown', event => {
      if (!open || over || pointer !== null || event.button !== 0) return;
      enableAudio();
      pointer = event.pointerId;
      canvas.setPointerCapture(pointer);
      move(event);
    });
    canvas.addEventListener('pointermove', event => {
      if (event.pointerId === pointer || (pointer === null && event.pointerType === 'mouse')) move(event);
    });
    canvas.addEventListener('pointerup', event => {
      if (event.pointerId !== pointer) return;
      pointer = null;
      move(event);
      drop();
    });
    const cancel = event => { if (event.pointerId === pointer) pointer = null; };
    canvas.addEventListener('pointercancel', cancel);
    canvas.addEventListener('lostpointercapture', cancel);
  } else {
    function touch(event) {
      if (event.cancelable) event.preventDefault();
      if (!open || over) return;
      if (event.type === 'touchstart' && pointer === null) {
        enableAudio();
        pointer = event.changedTouches[0].identifier;
      }
      const point = Array.from(event.changedTouches).find(item => item.identifier === pointer);
      if (!point) return;
      move(point);
      if (event.type === 'touchend' || event.type === 'touchcancel') pointer = null;
      if (event.type === 'touchend') drop();
    }
    ['touchstart', 'touchmove', 'touchend', 'touchcancel'].forEach(type => {
      canvas.addEventListener(type, touch, { passive: false });
    });
    canvas.addEventListener('mousemove', move);
    canvas.addEventListener('click', event => {
      enableAudio();
      move(event);
      drop();
    });
  }

  window.XingyuMiniGame = { start, stop, restart, toggleMute, isOpen: () => open };
})();
