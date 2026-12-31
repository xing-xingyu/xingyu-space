window.NY2027PortalIntro = (() => {
  'use strict';
  const { sin, cos, PI, sqrt, exp, random } = Math;
  const TAU = 2 * PI;
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, u) => a + (b - a) * u;
  function ease(a, b, t) {
    const u = clamp((t - a) / (b - a));
    return u * u * (3 - 2 * u);
  }
  const make = (n, fn) => Array.from({ length: n }, (_, i) => fn(i));
  const scatter = n => make(n, () => ({
    u: random(), v: random(), a: random() * TAU, b: random(), k: random()
  }));
  const colors = ['#fff9e2', '#ffcf67', '#ff9a2e', '#8affca', '#e5f7ff',
    '#ffb6d9', '#a3ceff', '#cebaff', '#00bd72', '#284aff', '#ff987b'];
  let raf, canvas;

  function tile(w, h) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    return el;
  }

  // Separate wide, low-energy bloom from the sharp cores.
  function sprite(color, core) {
    const el = tile(64, 64), g = el.getContext('2d');
    const ink = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    ink.addColorStop(0, color);
    ink.addColorStop(core ? .24 : .16, color + (core ? 'ee' : 'af'));
    ink.addColorStop(core ? .39 : .45, color + (core ? '48' : '42'));
    ink.addColorStop(1, color + '00');
    g.fillStyle = ink;
    g.fillRect(0, 0, 64, 64);
    return el;
  }

  function numerals() {
    return window.NY2027Fireworks.sample('2027').map(([x,y,z,a,edge,flare,mist]) => ({
      x,y,z,a,edge,flare,mist,dx:cos(a),dy:sin(a),speed:random(),color:1
    }));
  }

  // Model space: x across the spine, y up, z along the direction of travel.
  function sculpture() {
    const body = [], legs = [];
    function point(x, y, z, light, head = false) {
      const fleck = random();
      body.push({ x, y, z, head, a: TAU * random(), size: .9 + 1.5 * fleck,
        color: light + random() * .42 > 1.06 ? 0 : light > .39 ? 1 : 2,
        power: .23 + .71 * light });
    }
    function muscle(n, x, y, z, rx, ry, rz, tilt = 0, head = false) {
      for (let i = 0; i < n; i++) {
        const a = TAU * random(), v = 2 * random() - 1, h = sqrt(1 - v * v);
        const u = h * cos(a), w = h * sin(a);
        const radius = i % 16 ? .93 + random() * .09 : .7 + random() * .58;
        const rim = 1 - Math.abs(.46 * u + .22 * v - .86 * w);
        point(x + rx * radius * u, y + radius * (ry * v * cos(tilt) - rz * w * sin(tilt)),
          z + radius * (rz * w * cos(tilt) + ry * v * sin(tilt)),
          clamp(.22 + .65 * rim ** 2 + .29 * v - .16 * u), head);
      }
    }
    muscle(1120, 0, 78, 0, 24, 27, 51, -.08);
    muscle(600, 0, 80, -32, 25, 24, 25);
    muscle(480, 0, 88, 31, 21, 26, 23);
    muscle(630, 0, 113, 43, 14, 34, 16, .32);
    muscle(375, 0, 143, 54, 14, 17, 16, .15, true);
    muscle(125, 0, 140, 69, 9, 9, 14, .2, true);
    muscle(85, 0, 84, -56, 5, 10, 5, -.36);
    for (const side of [-1, 1]) {
      muscle(180, side * 14, 68, -35, 10, 22, 14, .18);
      for (let i = 0; i < 100; i++) {
        const u = random(), a = random() * TAU, r = 4 * sin(PI * u);
        point(side * (10 + 20 * u), 144 + 9 * u + r * cos(a), 52 - 5 * u + r * sin(a), .8, true);
      }
      // Ringed, tapered horns sweep outwards and curl back towards the viewer.
      for (let i = 0; i < 740; i++) {
        const u = i / 740, a = 49 * TAU * u;
        const r = (6.2 * (1 - u) ** .76 + .38) * (1 + .09 * cos(18 * TAU * u));
        const slope = Math.atan2(99 - 194 * u, 36 + 46 * u);
        point(side * (8 + 36 * u + 23 * u * u - r * sin(slope) * cos(a)),
          153 + 99 * u - 97 * u * u + r * cos(slope) * cos(a),
          52 - 26 * u ** 1.6 + r * sin(a),
          clamp(.54 + .28 * cos(a) + .18 * cos(18 * TAU * u)), true);
      }
    }
    for (let j = 0; j < 4; j++) {
      legs.push(make(310, i => {
        const u = random(), a = i * 2.4;
        const r = u < .46 ? mix(8, 3, u / .46) : u > .91 ? 3.4 : 2.15 + .8 * sin(u * 12);
        return { u, dx: cos(a) * r, dz: sin(a) * r, a, size: .9 + random() * 1.3 };
      }));
    }
    return { body, legs };
  }

  function stop() {
    cancelAnimationFrame(raf);
    if (canvas) {
      canvas.hidden = true;
      canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
    }
    canvas = null;
  }

  function run(el, done) {
    stop();
    canvas = el;
    el.hidden = false;
    const c = el.getContext('2d');
    const bloom = colors.map(color => sprite(color, false));
    const sparks = colors.map(color => sprite(color, true));
    const ram = sculpture(), year = numerals();
    const sky = scatter(670), road = scatter(2650), veil = scatter(1000);
    const gate = scatter(1550), tunnel = scatter(1250), curtains = scatter(105);
    const dust = scatter(2350), petals = scatter(64), salute = scatter(280);
    const feet = make(4, () => ({ x: 0, y: 0, cycle: -1 }));
    const rings = [];
    let w, h, d, base, cx, cy, span, opacity, hoof = 0, opened = false, hit = false;
    let previous, slowFrames = 0, step = 1;
    const start = performance.now();

    function clippedSprite(img, x, y, width, height) {
      const left = Math.max(0, x), top = Math.max(0, y);
      const W = Math.min(w, x + width) - left, H = Math.min(h, y + height) - top;
      if (W <= 0 || H <= 0) return;
      c.drawImage(img, (left - x) * 64 / width, (top - y) * 64 / height,
        W * 64 / width, H * 64 / height, left, top, W, H);
    }
    function glow(x, y, rx, ry, color, alpha) {
      if (alpha <= 0 || rx <= 0 || ry <= 0) return;
      c.globalAlpha = clamp(alpha * opacity);
      clippedSprite(bloom[color], x - rx, y - ry, rx * 2, ry * 2);
    }
    function dot(x, y, size, color, alpha) {
      if (alpha <= 0 || x < 0 || x > w || y < 0 || y > h) return;
      const r = size * 1.55;
      c.globalAlpha = clamp(alpha * opacity);
      if (x < r || y < r) clippedSprite(sparks[color], x - r, y - r, r * 2, r * 2);
      else c.drawImage(sparks[color], x - r, y - r, r * 2, r * 2);
    }
    function line(x, y, X, Y, width, color, alpha) {
      if (alpha <= 0 || x < 0 || y < 0 || x > w || y > h) return;
      let end = 1;
      if (X < 0) end = x / (x - X);
      if (Y < 0) end = Math.min(end, y / (y - Y));
      X = Math.max(0, mix(x, X, end));
      Y = Math.max(0, mix(y, Y, end));
      c.globalAlpha = clamp(alpha * opacity);
      c.strokeStyle = colors[color];
      c.lineWidth = width;
      c.beginPath(); c.moveTo(x, y); c.lineTo(X, Y); c.stroke();
    }
    function glint(x, y, size, color, alpha) {
      glow(x, y, size * 2, size * 2, color, alpha * .52);
      glow(x, y, size * 2.4, size * .12, color, alpha);
      glow(x, y, size * .12, size * 1.55, color, alpha);
      dot(x, y, 2.3, 0, alpha);
    }

    function resize() {
      w = innerWidth; h = innerHeight;
      d = Math.min(devicePixelRatio || 1, w < 600 ? 2 : 1.5);
      el.width = Math.round(w * d); el.height = Math.round(h * d);
      c.setTransform(d, 0, 0, d, 0, 0);
      span = Math.min(h, w * 1.53);
      base = c.createLinearGradient(0, 0, 0, h);
      base.addColorStop(0, '#030908'); base.addColorStop(.47, '#071c15');
      base.addColorStop(.8, '#041710'); base.addColorStop(1, '#020706');
    }

    function forest(t, light, rush) {
      glow(cx, h * .21, span * .63, h * .55, 8, .17 * light);
      glow(w * .36, h * .78, w * .65, h * .35, 8, .23 * light);
      glow(w * .8, h * .78, w * .48, h * .3, 2, .13 * light);
      for (const p of curtains) {
        const x = w * (p.u + .008 * sin(t + p.a));
        const y = h * (.52 + .075 * sin(8 * p.u + .5 * t) + .05 * p.b);
        const a = light * (.085 + .062 * sin(p.a + t)) * Math.min(1, Math.abs(x - cx) / (.23 * w));
        glow(x, y, (.004 + p.v ** 3 * .05) * w, (.13 + .38 * p.k) * h, 8, a);
      }
      for (const p of sky) {
        const x = w * p.u + 6 * sin(t + p.a), y = h * ((p.v + t * (.01 + .04 * p.k)) % 1);
        const a = (.52 + .4 * sin(p.a + t * 2)) * (1 - rush);
        if (p.b > .93) glow(x, y, 9, 9, p.k > .5 ? 1 : 3, a * .37);
        else dot(x, y, .55 + 1.9 * p.b ** 4, p.k < .42 ? 1 : 4, a);
      }
    }

    function runway(t, light, rush) {
      const depth = h - cy, travel = t * .44 + 2.8 * rush;
      for (let i = 0; i < 23; i++) {
        const lane = (i - 11 + .34 * sin(i * 43)) / 16;
        const dx = w * lane - (cx - w / 2) * 2.3;
        const z = ((i * .618 + travel) % 1) ** 2;
        const end = z + .09 + .54 * z + rush;
        line(cx, cy, cx + dx, h, .52, 1, .12 * light);
        line(cx + dx * z, cy + depth * z, cx + dx * end, cy + depth * end,
          .45 + z, 1, light * (.21 + .44 * z));
        if (i % 4 === 0) glow(cx + dx * z, cy + depth * z, 6, 6, 1, light * z);
      }
      const roadCount = step === 1 ? road.length : 1700;
      for (let i = 0; i < roadCount; i++) {
        const p = road[i];
        const q = (p.u + travel) % 1, z = q / (3.4 - 2.4 * q);
        const dx = (p.v - .5) * (span * .36 + w * 1.52 * z) - (cx - w / 2) * z * 2;
        const x = cx + dx, y = cy + depth * z + (p.b - .5) * span * .055;
        const color = p.k < .4 ? 3 : p.k < .73 ? 1 : 0;
        const a = light * (.64 + .34 * sin(p.a + t * 5)) * clamp(q * 22);
        if (rush > 0) line(x, y, x + dx * rush, y + depth * z * rush, .6, color, a * rush);
        dot(x, y, (.65 + p.b * 1.4 + z * 1.6) * Math.min(1, .63 + w / 3200), color, a);
      }
    }

    function portal(t, open) {
      const fade = 1 - ease(4.08, 4.75, t);
      const radius = span * .128 * (1 + open ** 3 * 3);
      const Y = cy - radius * .72;
      const split = open ** 2 * w * .57;
      glow(cx, cy, radius * 2.8, radius * .34, 1, .35 * fade);
      glow(cx, Y, radius * 1.6, radius * 1.9, 1, .12 * fade);
      for (const side of [-1, 1]) {
        const x = cx + side * (radius + split);
        glow(x, Y + radius * .24, radius * .16, radius * 1.32, 1, .34 * fade);
        glow(x, cy, radius * .43, radius * .06, 0, .86 * fade);
      }
      for (let i = 0; i < gate.length; i += step) {
        const p = gate[i];
        const side = p.a < PI ? -1 : 1, u = p.u * 2.3;
        const r = radius * (1 + (p.v - .5) * (p.k > .83 ? .22 : .036) + (p.b > .8 ? .078 : 0));
        const x = cx + side * (split + r * sin(Math.min(PI / 2, u)));
        const y = Y - r * (u < PI / 2 ? cos(u) : PI / 2 - u);
        dot(x, y, .65 + p.b, p.k > .7 ? 0 : 1, fade * (.47 + .42 * sin(p.a + 4 * t)));
      }
      glint(cx, Y - radius, span * .016, 0, fade * (1 - open));
      const size = radius * 1.64, alpha = 1 - ease(3.62, 4.05, t);
      for (let i = 0; i < year.length; i += size < 165 ? 3 : 2) {
        const p = year[i];
        window.NY2027Fireworks.drawGrain(c,cx+size*p.x,Y+size*p.y,p.z,
          alpha*(.67+.31*sin(t*4+p.a)),p.flare,p.mist,.24);
      }
      c.globalAlpha = opacity * (1 - ease(3.22, 3.91, t));
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#ffe4a1';
      c.font = Math.round(span * .064) + 'px Georgia, "Times New Roman", serif';
      c.fillText('2 0 2 7', w / 2, h * .079);
      c.font = Math.round(span * .044) + 'px KaiTi, STKaiti, "Songti SC", SimSun, serif';
      c.fillStyle = '#fff5d6';
      c.fillText('新 年 快 乐', w / 2, h * .143);
      glow(w / 2, h * .1, span * .24, span * .14, 1, .09 * alpha);
    }

    function gallop(t) {
      const progress = clamp(t / 3.6), leap = ease(3.6, 4.2, t);
      const phase = Math.min(t, 3.6) * 1.94;
      const stride = phase * TAU;
      const scale = span * mix(.00226, .00151, progress) * (1 - .73 * leap);
      const X = mix(w * .405, cx, .51 * progress + .49 * leap);
      const ground = mix(h * (.83 - progress * .119), cy, leap);
      const Y = ground - span * .135 * sin(PI * leap);
      const bob = 5 * sin(stride * 2 - .8) + 3 * cos(stride);
      const pitch = .086 * sin(stride) + .31 * sin(PI * leap);
      const fade = 1 - ease(3.94, 4.22, t);
      const yaw = .49 - .21 * leap, right = sqrt(1 - yaw * yaw);
      const sway = 2.8 * sin(stride);
      const rumpX = X - 24 * scale, rumpY = Y - (70 + bob) * scale;
      glow(X, ground, scale * 96, scale * 19, 1, .27 * fade * (1 - leap));
      glow(X, ground + 33 * scale, scale * 53, scale * 60, 2, .13 * fade * (1 - leap));
      glow(X, Y - 100 * scale, 78 * scale, 99 * scale, 2, .28 * fade);
      glow(X + 22 * scale, Y - 138 * scale, 43 * scale, 61 * scale, 1, .34 * fade);

      for (let j = 0; j < 4; j++) {
        const front = j >= 2, side = j % 2 ? 1 : -1;
        const clock = phase + (front ? .48 : 0) + (j % 2) * .16;
        const cycle = Math.floor(clock), u = clock - cycle;
        const lift = sin(PI * clamp((u - .29) / .71));
        const rootZ = front ? 33 : -34;
        const rootY = (front ? 83 : 74) + bob + pitch * rootZ;
        const reach = 32 * cos(TAU * (u + .105));
        const footZ = rootZ + mix(reach, front ? 36 : -42, leap);
        const footY = mix(27 * lift, front ? 38 : 14, leap);
        const kneeZ = mix(rootZ, footZ, .51) + (front ? 1 : -1) * (6 + 17 * lift);
        const kneeY = mix(rootY, footY, .49) + lift * 5;
        const foot = feet[j];
        foot.x = X + (side * 15 * right + footZ * yaw) * scale;
        foot.y = Y - (footY + footZ * .22) * scale;
        if (cycle !== foot.cycle && t < 3.6 && u < .29 && (cycle > 0 || j === 0)) {
          window.NY2027Audio?.playHoofSparkle(++hoof);
          rings.push({ x: foot.x, y: foot.y, time: t, scale });
        }
        foot.cycle = cycle;
        for (let i = 0; i < ram.legs[j].length; i += step) {
          const p = ram.legs[j][i];
          const k = p.u, v = k < .5 ? 2 * k : 2 * k - 1;
          const z = (k < .5 ? mix(rootZ, kneeZ, v) : mix(kneeZ, footZ, v)) + p.dz;
          const y = k < .5 ? mix(rootY, kneeY, v) : mix(kneeY, footY, v);
          const x = side * (14 + k) + p.dx + sway * (1 - k);
          dot(X + scale * (right * x + yaw * z), Y - scale * (y + .22 * z),
            p.size, p.dx < -1 ? 1 : 2, fade * (front ? .42 : .68));
        }
      }
      while (rings.length && t - rings[0].time > .54) rings.shift();
      for (const ring of rings) {
        const age = (t - ring.time) / .54, r = (4 + 48 * age) * ring.scale;
        for (let i = 0; i < 68; i++) {
          const a = i * 2.4;
          dot(ring.x + cos(a) * r, ring.y + sin(a) * r * .19 + age * span * .09,
            1.45, i % 3 ? 1 : 0, (1 - age) * fade);
        }
      }

      // Analytic particle age keeps the silk continuous across dropped frames.
      for (let i = 0; i < veil.length; i += step) {
        const p = veil[i], age = (p.u + t * (.84 + p.k * .49)) % 1;
        const silk = i < 640, foot = feet[(i / step) % 4];
        const distance = age * span * (silk ? .37 : .21);
        const wave = sin(8 * age - 4 * t + p.b * .88);
        const x = (silk ? rumpX : foot.x) - distance * (.88 + .32 * p.k) + .19 * distance * wave;
        const y = (silk ? rumpY : foot.y) + distance * (silk ? .63 : .29)
          + scale * ((silk ? 28 : 9) * wave * sin(PI * age) + (p.v - .5) * (8 + 26 * age));
        dot(x, y, .8 + p.k * 1.8, i % 6 ? 1 : 0, (1 - age) * fade);
        if (i % 8 === 0) glow(x, y, 22, 9, 2, .23 * (1 - age) * fade);
      }
      for (let i = 0; i < ram.body.length; i += step) {
        const p = ram.body[i];
        const z = p.z + (p.head ? 2 * sin(stride) : 0);
        const depth = 1 / (1 + z * .0012);
        const x = X + scale * depth * ((p.x + sway) * right + z * yaw);
        const y = Y - scale * (p.y + bob + z * (.22 + pitch) + (p.head ? 2 * cos(stride) : 0));
        const a = p.power * (.79 + .21 * sin(7 * t + p.a)) * fade;
        const size = Math.max(.9, p.size * Math.min(1, scale * .57 + .08));
        dot(x, y, step === 1 ? size : Math.min(2.4, size * 1.23), p.color, a);
        if (p.a < .27) {
          glow(x, y, 8, 8, p.color, .26 * a);
          dot(x + 5 * sin(p.a * 80 + t * 7), ground + (ground - y) * .56,
            p.size, 1, .34 * a * (1 - leap));
        }
      }
    }

    function collapse(t) {
      const u = ease(3.50, 3.75, t), release = ease(3.78, 4.15, t);
      const pull = u * (1 - release);
      for (const p of tunnel) {
        const r = (.05 + .69 * p.u) * span * (1 - .94 * pull);
        const angle = p.a + .22 * pull * p.v;
        const x = cos(angle) * r, y = sin(angle) * r;
        const tail = 1 + .36 * (1 - u) + .57 * release;
        line(cx + x, cy + y, cx + x * tail, cy + y * tail,
          .45 + p.b, p.k < .33 ? 3 : 1, pull * p.b * .78);
      }
      glow(cx, cy, span * .12, span * .12, 1, pull * .9);
      if (release > 0) {
        c.save();
        c.strokeStyle = '#ffe2a0';
        c.globalAlpha = (1 - release) * .85;
        c.lineWidth = 1 + 5 * (1 - release);
        c.beginPath(); c.arc(cx, cy, span * (.04 + .94 * release), 0, TAU); c.stroke();
        c.restore();
        glow(cx, cy, span, span * .05, 1, exp(-120 * (t - 3.87) ** 2));
      }
    }

    function warp(t, rush) {
      const wave = ease(3.98, 4.87, t);
      const radius = Math.max(w, h);
      for (const p of tunnel) {
        const u = (p.u + (t - 3.6) * 1.31) % 1;
        const r = radius * (.018 + .73 * u ** 3);
        const angle = p.a + .27 * rush * (1 - u);
        const dx = cos(angle), dy = sin(angle);
        const end = r * (1 + (.23 + 1.7 * p.v) * rush);
        const color = p.k < .27 ? 3 : p.k < .72 ? 1 : 0;
        line(cx + dx * r, cy + dy * r, cx + dx * end, cy + dy * end,
          .32 + p.b * u * 1.75, color, rush * (.12 + .64 * u) * p.b);
        const blast = radius * wave * (.49 + p.k * .45);
        dot(cx + dx * blast, cy + dy * blast * .68, 1 + p.b * 2, 1, 4 * wave * (1 - wave));
      }
      const flash = exp(-34 * (t - 4.17) ** 2) + exp(-52 * (t - 5.16) ** 2);
      glow(cx, cy, radius * .85, radius * .85, 1, flash * .83);
      glow(cx, cy, radius * .55, radius * .45, 0, flash);
      glow(cx, cy, radius, span * .036, 0, flash);
    }

    function astrolabe(t, scale, side, alpha) {
      const tilt = side * (.47 + .065 * sin(t * 1.4 + side));
      const rx = Math.min(w*.49, scale*.64) * (side > 0 ? 1 : .92);
      const ry = scale * (.31 + side * .035);
      const dx = cos(tilt), dy = sin(tilt);
      c.strokeStyle = '#ffd48c';
      for (const k of [1, .967]) {
        c.globalAlpha = opacity * alpha * (k === 1 ? .56 : .24);
        c.lineWidth = k === 1 ? .95 : .6;
        c.beginPath();
        c.ellipse(cx, cy, rx*k, ry*k, tilt, 0, TAU);
        c.stroke();
      }
      for (let i = 0; i < 120; i++) {
        const a = i * TAU / 120 + side * t * .34;
        const u = rx * cos(a), v = ry * sin(a);
        const x = dx*u - dy*v, y = dy*u + dx*v;
        const light = alpha * (.67 + .28 * sin(a));
        if (i % 5 === 0) line(cx+x*.95, cy+y*.95, cx+x*1.02, cy+y*1.02, .9, 1, light);
        if (i % 15 === 0) glint(cx+x, cy+y, 7 + 3*sin(t*6+i), 1, light);
        else dot(cx+x, cy+y, 1.3, 1, light);
      }
    }

    function heavens(t, scale) {
      const rise = ease(4.9, 5.68, t), fade = 1 - ease(6.62, 7.32, t);
      const light = rise * fade, radius = Math.hypot(w,h) * .52;
      // Layer translucent ribbons along separate drifting curves.
      for (let j = 0; j < 3; j++) {
        for (let i = -9; i <= 9; i++) {
          const u = i / 16;
          const y = cy + span * (.34 * sin(4*u + j*2.1 + t*.48) - .24*u);
          glow(cx+w*u, y, w*.21, span*.24, [8,9,10][j], light * (j===2 ? .087 : .16));
        }
      }
      const disk = scale * (.33 + .68*rise);
      for (let i = 0; i < dust.length; i += step) {
        const p = dust[i], r = .14 + p.u*.9;
        const a = i%5 * TAU/5 + t*.32 - 4.6*r + (p.v-.5)*(.24+p.k);
        const z = r*sin(a), depth = 1/(1-.23*z);
        const x = disk*r*cos(a)*depth, y = disk*(z*.59+(p.b-.5)*.09)*depth;
        dot(cx+x, cy+y-.28*x, (.55+p.k**4*1.6)*depth, i%3===0 ? 6 : i%4 ? 0 : 5,
          light * (.49+.3*sin(t*4+p.a)) * ease(.14,.39,r));
      }
      for (let i = 0; i < 400; i += step) {
        const p = tunnel[i], q = (p.u+t*(.29+.24*p.k))%1;
        const r = .18*scale+radius*q*q, x = r*cos(p.a), y = r*sin(p.a);
        const tail = 1+.18*q*p.v;
        line(cx+x,cy+y,cx+x*tail,cy+y*tail,.45+p.b*.54,i%3 ? 1 : 6,rise*q*.55);
      }
      for (const side of [-1,1]) astrolabe(t,disk,side,light);
      for (const p of petals) {
        const q = (p.u+t*(.24+p.k*.17))%1, a = p.a+.13*sin(4*q+p.a);
        const r = .29*scale + q*radius, s = (2+5*p.b)*(.6+q);
        const x = cx+r*cos(a), y = cy+r*sin(a)+12*sin(t*3+p.a);
        if (x < -s || y < -s || x > w+s || y > h+s) continue;
        const color = p.v>.51 ? 5 : 1;
        glow(x,y,s*2,s*2,color,.32*rise*q);
        c.fillStyle = colors[color];
        c.globalAlpha = opacity*rise*sin(PI*q)*.84;
        c.beginPath();
        c.ellipse(x,y,s,s*(.1+.36*Math.abs(sin(p.a+t*5))),a+t*(2+p.k),0,TAU);
        c.fill();
      }
    }

    function impact(age, scale) {
      if (age < 0 || age > 1) return;
      for (let i = 0; i < 3; i++) {
        const u = clamp((age-i*.085)/.68);
        if (!u || u === 1) continue;
        const r = scale*.13 + Math.hypot(w,h)*.53*u*(1.68-.68*u);
        c.strokeStyle = i===1 ? '#a6eaff' : '#ffdb89';
        for (const width of [10, 1.8]) {
          c.globalAlpha = opacity*(1-u)*(width===10 ? .13 : .96);
          c.lineWidth = width;
          c.beginPath(); c.arc(cx,cy,r,0,TAU); c.stroke();
        }
      }
      for (const p of salute) {
        const u = clamp(age/(.56+.44*p.b)), a = (1-u*u)*(.56+.44*sin(25*age+p.a));
        const r = scale*(.13+(.26+.59*p.v)*(1-(1-u)**3));
        const x = r*cos(p.a), y = r*sin(p.a), fall = scale*.14*u*u;
        const tail = 1-.32*(1-u), color = p.k<.6 ? 1 : p.k<.8 ? 6 : 5;
        line(cx+x*tail,cy+y*tail+fall,cx+x,cy+y+fall,.9,color,a);
        dot(cx+x,cy+y+fall,2.7,color,a);
        if (p.k>.9) glint(cx+x,cy+y+fall,8,0,a);
      }
    }

    function caption(label, y, size, tracking, alpha) {
      if (alpha <= 0) return;
      c.font = size+'px Georgia, "Songti SC", SimSun, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.globalAlpha = alpha*opacity;
      c.fillStyle = '#ffe4a3';
      const chars = Array.from(label);
      const widths = chars.map(ch => c.measureText(ch).width);
      let x = cx - (widths.reduce((a,b)=>a+b,0)+tracking*(chars.length-1))/2;
      chars.forEach((ch,i) => {
        c.fillText(ch,x+widths[i]/2,y);
        x += widths[i]+tracking;
      });
    }

    function finale(t) {
      const scale = Math.min(.86*w, h*1.19);
      heavens(t,scale);
      if (t < 5.2) return;
      impact(t-5.8,scale);
      const fly = ease(5.2, 5.8, t), burst = clamp((t - 6.6) / .8);
      const shock = exp(-12 * Math.abs(t - 5.8));
      const size = scale / (1 + 19 * (1 - fly) ** 2);
      const x0 = w / 2 + shock * sin(t * 159) * 7, y0 = h / 2 + shock * sin(t * 193) * 6;
      const spread = Math.hypot(w,h)*.68 * burst * (1.45 - .48 * burst);
      glow(x0, y0, size, size * .46, 1, .18 + shock * .65);
      glow(x0, y0, w, span * .061, 0, shock * .68);
      glow(x0, y0, w, h, 1, exp(-16 * Math.abs(t - 6.6)) * .6);
      const count = year.length;
      const sweep = ((t-5.5)*2.3)%1.2-.6;
      const rain = ease(6.6,6.76,t);
      for (let i = 0; i < count; i++) {
        const p = year[i];
        const k = size / (1 + p.z * (.24 * (1 - fly) + .012));
        const r = spread * (.1 + p.speed);
        const x = x0 + k * p.x + p.dx * r + p.z * 4 * (1 - fly);
        const y = y0 + k * p.y + p.dy * r + burst ** 2 * h * .34 + p.z * 4 * (1 - fly);
        const a = .71 + .29 * sin(p.a + t * 8);
        if (rain < 1) window.NY2027Fireworks.drawGrain(c,x,y,p.z,a*opacity*(1-rain),p.flare,p.mist);
        if (p.edge && p.z>.78 && Math.abs(p.x-sweep)<.045) {
          glint(x,y,6+p.speed*7,0,fly*(1-rain)*(1-Math.abs(p.x-sweep)/.045));
        }
        if (rain) {
          const color = i%3 ? i%7+1 : 1;
          dot(x,y,1.6+p.z*2,color,rain*a);
          if (p.flare) glint(x,y,8,color,rain*a);
          if (p.z>.58) line(x,y,x-p.dx*12,y-p.dy*12-24*burst,.85,color,.58*rain);
        }
        if (p.z > .91 && fly < 1) line(x, y, mix(x, x0, .33 * (1 - fly)),
          mix(y, y0, .33 * (1 - fly)), .8, p.color, a * .45);
      }
      const stay = 1-ease(6.54,6.78,t);
      caption('WELCOME TO',cy-scale*.254,Math.max(12,scale*.035),scale*.014,stay*ease(5.49,5.98,t));
      caption('新年快乐 · 万事胜意',cy+scale*.255,Math.max(16,scale*.046),scale*.007,stay*ease(5.73,6.12,t));
    }

    function frame(now) {
      if (canvas !== el) return;
      const t = Math.max(0, (now - start) / 1000);
      if (t >= 7.48) {
        stop();
        done();
        return;
      }
      // Thin stable subsets only after sustained missed frames, never slow the clock.
      if (previous !== undefined && step === 1) {
        slowFrames = Math.max(0, slowFrames + (now - previous > 22 ? 2 : -1));
        if (slowFrames >= 12) step = 2;
      }
      previous = now;
      if (w !== innerWidth || h !== innerHeight) resize();
      const open = ease(3.96, 4.78, t);
      const rush = ease(3.78, 4.04, t) * (1 - ease(5.05, 5.57, t));
      const light = 1 - ease(4.18, 5.22, t);
      cx = w / 2 + Math.min(.085 * w, .14 * span) * (1 - open);
      cy = h * (.446 + .054 * open);
      opacity = 1 - ease(7.02, 7.48, t);
      c.clearRect(0, 0, w, h);
      c.globalAlpha = opacity;
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'lighter';
      forest(t, light, rush);
      window.NY2027Fireworks.stardust(c,t);
      if (light > 0) runway(t, light, rush);
      if (t < 4.75) portal(t, open);
      if (t < 4.22) gallop(t);
      if (t >= 3.50 && t < 4.15) collapse(t);
      if (!opened && t >= 3.78) {
        opened = true;
        window.NY2027Audio?.playPortalWhoosh();
      }
      if (t >= 3.78 && t < 5.57) warp(t, rush);
      if (!hit && t >= 5.8) {
        hit = true;
        window.NY2027Audio?.playWarpImpact();
      }
      if (t >= 4.9) finale(t);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
  }

  return { run, stop };
})();
