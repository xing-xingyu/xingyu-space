(function (global) {
  "use strict";

  const doc = global.document;
  const storageKey = "capybara_arcade_scores_v1";
  const fruit = {
    id: "fruit",
    name: "合成大橘子",
    icon: "🍊",
    subtitle: "把小水果合成一颗大橘子",
    controlsHint: "移动鼠标或滑动瞄准，点击或松手投放",
  };
  const icons = {
    jump: "♨️", tower: "🏯", slither: "🐍", miner: "⛏️", td: "🏰",
    fish: "🐟", survivor: "⚔️", bubble: "🫧", raiden: "🚀",
  };
  const covers = new Map([
    ["fruit", { color: "#f4a24a", image: "lulu3d_03_laugh.jpg", label: "水果合成" }],
    ["jump", { color: "#78b9e4", image: "lulu3d_11_sohu01.webp", fallback: "lulu3d_03_laugh.jpg", label: "无尽跳一跳" }],
    ["tower", { color: "#dc9175", image: "lulu3d_07_balloon.jpg", label: "叠楼挑战" }],
    ["slither", { color: "#77bd91", image: "lulu3d_extra_07.webp", fallback: "lulu3d_03_laugh.jpg", label: "炫彩贪吃蛇" }],
    ["miner", { color: "#e5a93c", image: "lulu3d_09_phone.jpg", fallback: "lulu3d_03_laugh.jpg", label: "4399 淘金" }],
    ["td", { color: "#7c6ee6", image: "lulu3d_13_xiaonie03.gif", fallback: "lulu3d_03_laugh.jpg", label: "策略塔防" }],
    ["fish", { color: "#2b9fd9", image: "lulu3d_extra_08.webp", fallback: "lulu3d_03_laugh.jpg", label: "3D 珊瑚海" }],
    ["survivor", { color: "#9b5de5", image: "lulu3d_01_toygun.jpg", fallback: "lulu3d_03_laugh.jpg", label: "肉鸽割草无双" }],
    ["bubble", { color: "#f2789f", image: "lulu3d_10_bamboofan.jpg", fallback: "lulu3d_03_laugh.jpg", label: "经典泡泡龙" }],
    ["raiden", { color: "#3d5afe", image: "lulu3d_07_balloon.jpg", fallback: "lulu3d_03_laugh.jpg", label: "星际弹幕 Boss" }],
  ]);
  const luluArtPath = "assets/img/lulu/";
  const plugins = new Map();
  const registry = global.CapybaraGames || {
    register(plugin) { plugins.set(plugin.id, plugin); },
    getAll() { return Array.from(plugins.values()); },
    get(id) { return plugins.get(id); },
  };
  global.CapybaraGames = registry;

  const register = registry.register;
  let renderLobby = () => {};
  registry.register = function (plugin) {
    if (!plugin || typeof plugin.id !== "string" || !plugin.id || typeof plugin.mount !== "function") {
      throw new TypeError("游戏插件必须提供 id 和 mount");
    }
    const result = register.call(this, plugin);
    renderLobby();
    return result;
  };

  if (!doc) return;

  function readStorage(key) {
    try {
      return JSON.parse(global.localStorage.getItem(key)) || {};
    } catch {
      return {};
    }
  }

  const saved = readStorage(storageKey);
  const server = new Map(Object.entries(saved.server || {}));
  const offline = new Map(Object.entries(saved.offline || {}));
  let serverRevision = 0;
  let scoreQueue = Promise.resolve();

  function saveScores() {
    try {
      global.localStorage.setItem(storageKey, JSON.stringify({
        server: Object.fromEntries(server), offline: Object.fromEntries(offline),
      }));
    } catch {
      // 存储不可用时，当前页面仍能从内存读取成绩。
    }
  }

  function count(value) {
    return Number.isSafeInteger(value) && value >= 0 ? value : 0;
  }

  function stats(id) {
    const remote = server.get(id) || {};
    const local = offline.get(id) || {};
    const best = Math.max(count(remote.best_score), count(local.best_score));
    const plays = count(remote.play_count) + count(local.play_count);
    if (id !== "fruit") return { best_score: best, play_count: plays };

    const runtime = global.FruitGameRuntime?.state;
    const cached = readStorage("capybara_fruit_cache");
    return {
      best_score: Math.max(best, count(runtime?.bestScore), count(cached.best_score)),
      play_count: Math.max(plays, count(runtime?.totalGames), count(cached.total_games)),
    };
  }

  async function request(url, options) {
    const response = await global.fetch(url, { cache: "no-store", ...options });
    if (!response.ok) throw new Error(`请求失败 (${response.status})`);
    return response.json();
  }

  function validStats(row) {
    return row && count(row.best_score) === row.best_score && count(row.play_count) === row.play_count;
  }

  // Undo the portrait layout's clockwise quarter turn for canvas input.
  function gamePoint(target, event) {
    const rect = target.getBoundingClientRect();
    if (target.closest(".arcade-wide") && global.matchMedia("(orientation:portrait)").matches) {
      return { x: event.clientY - rect.top, y: rect.right - event.clientX,
        width: rect.height, height: rect.width };
    }
    return { x: event.clientX - rect.left, y: event.clientY - rect.top,
      width: rect.width, height: rect.height };
  }

  // 按下点即摇杆中心。双人模式按起始半屏分配，越过中线也不交换玩家。
  function attachTouchStick(canvas, playerCount) {
    const active = new Map();
    const controller = new AbortController();
    const options = { signal: controller.signal };
    canvas.style.touchAction = "none";
    function release(id) {
      const stick = active.get(id);
      if (!stick) return;
      active.delete(id);
      stick.base.remove();
      if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
    }
    function reset() {
      for (const id of active.keys()) release(id);
    }
    canvas.addEventListener("pointerdown", e => {
      if (e.pointerType === "mouse") return;
      const count = playerCount();
      if (!count) return;
      const point = gamePoint(canvas, e);
      const slot = count === 2 && point.x >= point.width / 2 ? 1 : 0;
      for (const stick of active.values()) if (stick.slot === slot) return;
      e.preventDefault();
      canvas.setPointerCapture(e.pointerId);
      const base = doc.createElement("div");
      base.className = "arcade-stick";
      base.setAttribute("aria-hidden", "true");
      const knob = base.appendChild(doc.createElement("span"));
      if (count === 2) knob.textContent = slot ? "P2" : "P1";
      const parent = canvas.offsetParent;
      const origin = gamePoint(parent, e);
      base.style.left = (origin.x - parent.clientLeft) + "px";
      base.style.top = (origin.y - parent.clientTop) + "px";
      parent.appendChild(base);
      active.set(e.pointerId, { slot, base, knob, x: point.x, y: point.y, dx: 0, dy: 0 });
    }, options);
    canvas.addEventListener("pointermove", e => {
      const stick = active.get(e.pointerId);
      if (!stick) return;
      const point = gamePoint(canvas, e);
      const x = point.x - stick.x, y = point.y - stick.y;
      const length = Math.hypot(x, y);
      const scale = length < 5 ? 0 : 1 / length;
      stick.dx = x * scale;
      stick.dy = y * scale;
      const radius = Math.min(28, length);
      stick.knob.style.transform = `translate(${stick.dx * radius}px, ${stick.dy * radius}px)`;
    }, options);
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      canvas.addEventListener(type, e => release(e.pointerId), options);
    }
    global.addEventListener("blur", reset, options);
    global.addEventListener("resize", reset, options);
    doc.addEventListener("visibilitychange", reset, options);
    return {
      direction(slot = 0) {
        for (const stick of active.values()) if (stick.slot === slot) return stick;
      },
      reset,
      destroy() { reset(); controller.abort(); },
    };
  }

  function install() {
    const root = doc.getElementById("arcadeHubRoot");
    const fruitStage = doc.getElementById("fruitGameStageWrap");
    const pluginStage = doc.getElementById("arcadePluginStage");
    const page = doc.getElementById("page-game");
    if (!root || !fruitStage || !pluginStage || !page || root.dataset.arcadeReady) return;
    root.dataset.arcadeReady = "true";

    function element(tag, className, label) {
      const node = doc.createElement(tag);
      node.className = className;
      if (label !== undefined) node.textContent = label;
      return node;
    }

    function luluImage(className, filename, fallback) {
      const image = element("img", className);
      image.alt = "";
      image.decoding = "async";
      if (fallback) {
        image.addEventListener("error", () => { image.src = luluArtPath + fallback; }, { once: true });
      }
      image.src = luluArtPath + filename;
      return image;
    }

    const styles = element("style", "", `
      #arcadeHubRoot .arcade-lobby[hidden], #fruitGameStageWrap[hidden],
      #arcadePluginStage[hidden], #arcadeHubRoot .arcade-toolbar[hidden] { display: none !important; }
      #arcadeHubRoot .arcade-lobby {
        display: flex; flex-direction: column; gap: clamp(16px, 2.5vw, 26px);
        color: var(--text, #462a19);
      }
      #arcadeHubRoot .arcade-hero {
        display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, .45fr);
        align-items: center; gap: clamp(12px, 3vw, 32px);
        padding: clamp(18px, 4vw, 44px);
        border: 1px solid var(--border, #e7c9a5); border-radius: 30px;
        background:
          radial-gradient(ellipse at 85% 25%, var(--accent-soft, #ffe6c8), transparent 54%),
          linear-gradient(135deg, var(--surface-strong, #fffcf7), var(--surface-soft, #fff4e2));
        box-shadow: var(--shadow, 0 12px 30px #7c48221a);
      }
      #arcadeHubRoot .arcade-title {
        margin: 0; font-size: clamp(1.5rem, 4.2vw, 2.8rem);
        font-weight: 850; line-height: 1.15; letter-spacing: .015em;
      }
      #arcadeHubRoot .arcade-welcome {
        margin: 10px 0 0; color: var(--text-muted, #866045);
        font-size: clamp(.9rem, 2vw, 1.05rem); line-height: 1.65;
      }
      #arcadeHubRoot .arcade-capsules { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
      #arcadeHubRoot .arcade-capsule {
        padding: 6px 11px; border: 1px solid var(--border, #e7c9a5); border-radius: 999px;
        background: var(--surface-strong, #fffcf7); font-size: .83rem; line-height: 1.4;
      }
      #arcadeHubRoot .arcade-score-capsule {
        border-color: #e3b65c; background: linear-gradient(135deg, #fff7dc, #ffdf94);
        color: #603808; box-shadow: inset 0 1px 0 #fffdf4, 0 2px 6px #bb7c2429;
      }
      #arcadeHubRoot .arcade-hero-art {
        position: relative; display: block; justify-self: center; width: min(100%, 234px); aspect-ratio: 1;
        padding: 7px; overflow: hidden; border: 1.5px solid var(--border, #e7c9a5);
        border-radius: 30% 30% 24% 24%; background: var(--surface-strong, #fffcf7);
        box-shadow: var(--shadow, 0 12px 30px #7c48221a);
        cursor: pointer; user-select: none;
      }
      #arcadeHubRoot .arcade-hero-art .arcade-carousel-img {
        position: absolute; inset: 7px; width: calc(100% - 14px); height: calc(100% - 14px);
        object-fit: cover; border-radius: 24% 24% 19% 19%;
        opacity: 0; transform: scale(1.04);
        transition: opacity .55s ease, transform .65s ease;
        pointer-events: none;
      }
      #arcadeHubRoot .arcade-hero-art .arcade-carousel-img.is-active {
        opacity: 1; transform: scale(1);
      }
      #arcadeHubRoot .arcade-hero-art:hover .arcade-carousel-img.is-active {
        transform: scale(1.045);
      }
      #arcadeHubRoot .arcade-carousel-dots {
        position: absolute; left: 50%; bottom: 13px; transform: translateX(-50%);
        display: flex; gap: 5px; padding: 4px 8px; border-radius: 999px;
        background: rgba(42, 24, 14, 0.45); backdrop-filter: blur(6px);
        z-index: 2; pointer-events: none;
      }
      #arcadeHubRoot .arcade-carousel-dots span {
        width: 6px; height: 6px; border-radius: 999px;
        background: rgba(255, 255, 255, 0.48); transition: width .25s ease, background .25s ease;
      }
      #arcadeHubRoot .arcade-carousel-dots span.is-active {
        width: 16px; background: #ffd166;
      }
      #arcadeHubRoot .arcade-carousel-tip {
        position: absolute; top: 12px; right: 12px; z-index: 2;
        padding: 3px 9px; border-radius: 999px; font-size: .72rem; font-weight: 700;
        background: rgba(255, 252, 244, 0.86); color: #6e3b17;
        box-shadow: 0 2px 8px rgba(67, 42, 40, 0.16);
        opacity: 0; transform: translateY(-4px); transition: opacity .22s ease, transform .22s ease;
        pointer-events: none;
      }
      #arcadeHubRoot .arcade-hero-art:hover .arcade-carousel-tip { opacity: 1; transform: translateY(0); }
      #arcadeHubRoot .arcade-toolbar {
        display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;
        gap: 10px; margin-bottom: 14px;
      }
      #arcadeHubRoot .arcade-toolbar-actions {
        display: flex; align-items: center; flex-wrap: wrap; gap: 8px;
      }
      #arcadeHubRoot .arcade-tool-btn {
        min-height: 40px; cursor: pointer; padding: 7px 14px; font: inherit; font-size: .88rem; font-weight: 700;
        border: 1px solid var(--border, #e7c9a5); border-radius: 999px;
        background: var(--surface-strong, #fffcf7); color: var(--text, #462a19);
        box-shadow: var(--shadow-sm, 0 4px 12px #7c482212);
        transition: background .18s ease, transform .15s ease, border-color .18s ease;
      }
      #arcadeHubRoot .arcade-tool-btn:hover { background: var(--accent-soft, #ffe6c8); border-color: var(--accent, #e87a35); }
      #arcadeHubRoot .arcade-tool-btn.is-off { opacity: .66; }
      #page-game.arcade-immersive {
        position: fixed; inset: 0; z-index: 999; margin: 0; padding: 14px 20px 20px;
        background: var(--bg, #fdf6ec); overflow-y: auto;
      }
      #arcadeHubRoot .arcade-grid {
        display: grid; gap: 16px;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 215px), 1fr));
      }
      #arcadeHubRoot .arcade-card {
        display: flex; flex-direction: column; min-width: 0; padding: 9px;
        border: 1px solid var(--border, #e7c9a5); border-radius: 23px;
        background: var(--surface-strong, #fffcf7);
        box-shadow: var(--shadow-sm, 0 4px 12px #7c482212);
      }
      #arcadeHubRoot .arcade-cover {
        position: relative; overflow: hidden; aspect-ratio: 1.62; border-radius: 16px;
        background:
          radial-gradient(ellipse at 72% 18%, #ffffffba, transparent 48%),
          linear-gradient(140deg, var(--arcade-color), var(--surface-soft, #fff4e2));
      }
      #arcadeHubRoot .arcade-cover-image {
        position: absolute; inset: 0 5% 0 auto; margin: auto 0;
        max-width: 84%; max-height: 88%; border-radius: 12px;
        box-shadow: 0 6px 12px #432a2840;
        transition: transform .26s ease;
      }
      #arcadeHubRoot .arcade-cover-tag {
        position: absolute; bottom: 8px; left: 8px; max-width: calc(100% - 16px);
        display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px;
        border: 1px solid #ffffffb8; border-radius: 999px;
        background: #fffcf2dc; color: #462a19; backdrop-filter: blur(8px);
        box-shadow: 0 3px 10px #432a2824; font-size: .75rem; font-weight: 750; line-height: 1.35;
      }
      #arcadeHubRoot .arcade-card-body {
        display: flex; flex: 1; flex-direction: column; gap: 8px; padding: 13px 5px 5px;
      }
      #arcadeHubRoot .arcade-card :is(h3, p, dl, dd) { margin: 0; }
      #arcadeHubRoot .arcade-card h3 { font-size: 1.16rem; line-height: 1.35; overflow-wrap: anywhere; }
      #arcadeHubRoot .arcade-subtitle { font-size: .93rem; }
      #arcadeHubRoot :is(.arcade-hint, .arcade-card dt) {
        color: var(--text-muted, #866045); font-size: .8rem; line-height: 1.5;
      }
      #arcadeHubRoot .arcade-card dl {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px;
        margin-top: auto; padding-top: 6px;
      }
      #arcadeHubRoot .arcade-card dl > div {
        padding: 6px 8px; border-radius: 10px; background: var(--surface-soft, #fff4e2);
        overflow-wrap: anywhere;
      }
      #arcadeHubRoot :is(.arcade-total, .arcade-card dd) {
        font-weight: 800; font-variant-numeric: tabular-nums;
      }
      #arcadeHubRoot :is(.arcade-play, .arcade-back) {
        min-height: 44px; cursor: pointer; padding: 8px 14px; font: inherit; font-weight: 750;
      }
      #arcadeHubRoot .arcade-play {
        margin-top: 4px; border: 1px solid #ad4c1b; border-radius: 12px;
        background: linear-gradient(165deg, #ffcc8d, #ff9952 57%, #f27b37); color: #431e0c;
        box-shadow: inset 0 1px 0 #fff3d8c9, 0 3px 0 #9e421b, 0 6px 11px #bb561e33;
      }
      #arcadeHubRoot .arcade-back {
        align-self: flex-start; margin-bottom: 14px;
        border: 1px solid var(--border, #e7c9a5); border-radius: 999px;
        background: var(--surface-strong, #fffcf7); color: var(--text, #462a19);
        box-shadow: var(--shadow-sm, 0 4px 12px #7c482212);
      }
      #arcadeHubRoot .arcade-back:hover { background: var(--accent-soft, #ffe6c8); }
      #arcadeHubRoot :is(.arcade-play, .arcade-back):focus-visible {
        outline: 2px solid var(--accent-deep, #c95b1c); outline-offset: 3px;
      }
      #arcadeHubRoot .arcade-status:empty { display: none; }
      @media (hover: hover) and (prefers-reduced-motion: no-preference) {
        #arcadeHubRoot .arcade-card:hover .arcade-cover-image { transform: scale(1.07); }
      }
      @media (hover: hover) {
        #arcadeHubRoot .arcade-card:hover {
          border-color: var(--border-strong, #d3a574); box-shadow: var(--shadow, 0 12px 30px #7c48221a);
        }
        #arcadeHubRoot .arcade-play:hover {
          background: linear-gradient(165deg, #ffdbab, #ffa765 57%, #f58a4a);
          box-shadow: inset 0 1px 0 #fff3d8c9, 0 3px 0 #9e421b, 0 6px 11px #bb561e33;
        }
      }
      #arcadeHubRoot .arcade-play:active {
        transform: translateY(2px); box-shadow: inset 0 1px 0 #fff3d8c9, 0 1px 0 #9e421b;
      }
      @media (prefers-reduced-motion: reduce), (hover: none) {
        #arcadeHubRoot :is(.arcade-card, .arcade-play, .arcade-cover-image) { transition: none; }
        #arcadeHubRoot :is(.arcade-card:hover, .arcade-play:hover, .arcade-play:active) { transform: none; }
      }
      #page-game.arcade-wide #arcadeHubRoot .f4-foot { display:none; }
      #page-game.arcade-wide #arcadeHubRoot .f4-foot-btns { display:flex; gap:6px; }
      #page-game.arcade-wide #arcadeHubRoot .f4-fbtn {
        background:#176484; border:1px solid #abe2e6; color:white; padding:6px;
        border-radius:10px; cursor:pointer; font-size:12px;
      }
      #page-game.arcade-wide #arcadeHubRoot .f4-fbtn[hidden] { display:none; }
      #page-game.arcade-wide #arcadeHubRoot .arcade-toolbar { z-index:40; }
      #page-game.arcade-wide.arcade-immersive {
        width:100%; max-width:none; height:100vh; height:100dvh; box-sizing:border-box;
        padding:max(3px,env(safe-area-inset-top)) max(4px,env(safe-area-inset-right))
          max(3px,env(safe-area-inset-bottom)) max(4px,env(safe-area-inset-left));
        scrollbar-gutter:auto; animation:none; overflow:hidden; background:#132c32;
      }
      #page-game.arcade-wide #arcadeHubRoot {
        max-width:none; display:grid; grid-template-columns:clamp(78px,8vmax,108px) minmax(0,1fr);
        grid-template-rows:minmax(0,1fr); gap:5px; height:100%; width:100%; margin:0;
      }
      #page-game.arcade-wide #arcadeHubRoot .arcade-toolbar:not([hidden]) {
        position:static; height:100%; padding:3px; margin:0; display:flex; flex-direction:column;
        flex-wrap:nowrap; justify-content:center; justify-content:safe center; gap:6px;
        overflow-y:auto; overflow-x:hidden; border:none; border-radius:12px; background:#1c4146; animation:none;
      }
      #page-game.arcade-wide #arcadeHubRoot :is(.arcade-toolbar-actions,.f4-foot-btns) {
        width:100%; flex-flow:column nowrap; gap:5px;
      }
      #page-game.arcade-wide #arcadeHubRoot .arcade-toolbar button {
        width:100%; flex:none; margin:0; padding:4px 1px; line-height:1.3; font-size:clamp(11px,1.1vw,14px);
        min-height:clamp(32px,10vmin,46px); border-radius:9px; font-weight:bold;
      }
      #page-game.arcade-wide #arcadeHubRoot .arcade-toolbar button:not(.f4-fbtn) {
        background:#305a5d; color:#fff6dc; border-color:#ffffff26; box-shadow:none;
      }
      #page-game.arcade-wide #arcadeHubRoot .arcade-toolbar button:hover { filter:brightness(1.2); }
      #page-game.arcade-wide #arcadePluginStage {
        min-width:0; min-height:0; height:100%; display:grid; grid-template-columns:minmax(0,1fr);
        grid-template-rows:minmax(0,1fr); align-items:center; overflow:auto; container-type:size; padding:0;
      }
      #page-game.arcade-wide #arcadePluginStage :is(.sv-root,.cs-root,.fish-4399-stage) {
        width:100%; max-width:none; min-height:0; height:100%; border:none; border-radius:10px;
      }
      #page-game.arcade-wide .fish-4399-stage {
        grid-template: minmax(0,1fr) / minmax(0,1fr); place-items:center; background:#092f49;
      }
      #page-game.arcade-wide .fish-4399-stage > canvas {
        width:min(100%,165.625cqh); max-width:none; height:auto; grid-area:1/1;
      }
      #page-game.arcade-wide .fish-4399-stage :is(.f4-menu,.f4-modal) {
        position:absolute; inset:0; width:100%; height:100%; box-sizing:border-box;
        grid-template-rows:minmax(0,1fr); padding:5px;
      }
      #page-game.arcade-wide .fish-4399-stage .f4-card { max-height:100%; box-sizing:border-box; }
      #page-game.arcade-wide .fish-4399-stage .f4-skins { grid-template-columns:repeat(4,minmax(0,1fr)); }
      #page-game.arcade-wide :is(.sv-overlay,.cs-overlay) { overflow:auto; justify-content:safe center; padding:7px; }
      #page-game.arcade-wide .mg-root { max-width:min(100%,calc(145cqh + 184px)); }
      #page-game.arcade-wide .mg-shell {
        display:grid; grid-template-columns:minmax(0,1fr) 173px; grid-template-rows:1fr auto;
        padding:4px; gap:5px; max-height:100cqh;
      }
      #page-game.arcade-wide .mg-stage { grid-area:1/1/3/2; align-self:center; }
      #page-game.arcade-wide .mg-topbar { display:flex; flex-direction:column; justify-content:center; gap:5px; padding:0; }
      #page-game.arcade-wide .mg-progress { width:100%; }
      #page-game.arcade-wide :is(.mg-hud-left,.mg-hud-right,.mg-actionbar) { justify-content:center; flex-wrap:wrap; gap:4px; padding:0; }
      #page-game.arcade-wide .mg-actionbar .mg-btn { min-height:32px; padding:4px 7px; font-size:12px; }
      #page-game.arcade-wide .mg-actionbar :is(.mg-hint,kbd) { display:none; }
      #page-game.arcade-wide .td-root {
        width:min(100%,calc(156.25cqh + 198px)); margin:auto;
      }
      #page-game.arcade-wide .td-shell {
        display:grid; grid-template-columns:minmax(0,1fr) clamp(205px,25cqw,275px);
        align-items:start; gap:5px;
      }
      #page-game.arcade-wide .td-topbar { grid-column:1/-1; }
      #page-game.arcade-wide .td-stage { min-height:0; align-self:center; }
      #page-game.arcade-wide .td-builds { grid-template-columns:repeat(2,minmax(0,1fr)); }
      #page-game.arcade-wide .td-dock { align-self:stretch; }
      @media (max-height:640px), (max-width:640px) {
        #page-game.arcade-wide .td-root { width:min(100%,calc(156.25cqh + 143px)); }
        #page-game.arcade-wide .td-topbar { flex-wrap:nowrap; padding:3px 5px; gap:4px; }
        #page-game.arcade-wide .td-topbar .td-brand { display:none; }
        #page-game.arcade-wide .td-stats { width:auto; order:0; margin:0 auto 0 0; gap:2px; flex-wrap:nowrap; }
        #page-game.arcade-wide .td-stat { padding:3px 5px; font-size:10px; gap:1px; }
        #page-game.arcade-wide .td-stat b { font-size:11px; }
        #page-game.arcade-wide .td-tools { gap:2px; }
        #page-game.arcade-wide .td-tool { width:28px; height:28px; }
        #page-game.arcade-wide .td-dock { padding:4px; gap:4px; overflow:auto; max-height:calc(100cqh - 44px); }
        #page-game.arcade-wide .td-builds { gap:4px; }
        #page-game.arcade-wide .td-build {
          display:grid; grid-template-columns:30px 1fr; min-height:36px; padding:0; gap:0; line-height:1;
        }
        #page-game.arcade-wide .td-build-icon { width:30px; height:30px; grid-row:span 2; }
        #page-game.arcade-wide .td-build-name, #page-game.arcade-wide .td-build-cost { font-size:10px; }
        #page-game.arcade-wide :is(.td-sel-icon,.td-build-key,.td-ult-copy small,.td-ult-icon,.td-heat small) { display:none; }
        #page-game.arcade-wide .td-side { gap:4px; display:grid; grid-template-columns:1fr 1.2fr; }
        #page-game.arcade-wide :is(.td-selected,.td-ults) { grid-column:1/-1; min-height:0; }
        #page-game.arcade-wide .td-selected { padding:3px; }
        #page-game.arcade-wide .td-sel-empty { font-size:11px; }
        #page-game.arcade-wide .td-sel-body { gap:3px; }
        #page-game.arcade-wide .td-sel-head { gap:3px; }
        #page-game.arcade-wide .td-sel-title b { font-size:11px; }
        #page-game.arcade-wide .td-target { padding:4px; }
        #page-game.arcade-wide .td-sel-stats { gap:3px; }
        #page-game.arcade-wide .td-ult { padding:3px; min-height:34px; text-align:center; }
        #page-game.arcade-wide .td-ult-cd { position:static; display:block; }
        #page-game.arcade-wide :is(.td-next,.td-heat) { min-height:32px; padding:3px; font-size:10px; white-space:normal; justify-content:center; }
        #page-game.arcade-wide .td-scout { font-size:10px; gap:4px; line-height:1.2; }
        #page-game.arcade-wide .td-options button { width:19cqw; padding:7px 3px; font-size:12px; gap:3px; }
        #page-game.arcade-wide .td-options i { width:30px; font-size:17px; }
        #page-game.arcade-wide .td-options span { font-size:10px; }
        #page-game.arcade-wide .td-draft h3 { font-size:13px; margin:0 0 6px; }
        #page-game.arcade-wide .td-draft small { font-size:10px; }
      }
      #page-game.arcade-wide .fish-4399-stage .f4-menu .f4-card {
        display:flex; flex-direction:column; gap:6px; padding:10px; scroll-padding-top:48px;
      }
      #page-game.arcade-wide .f4-menu .f4-card > * { flex-shrink:0; }
      #page-game.arcade-wide .f4-menu .f4-head { order:-2; }
      #page-game.arcade-wide .fish-4399-stage .f4-menu .f4-start {
        order:-1; position:sticky; top:0; z-index:3; min-height:42px; margin:0;
      }
      #page-game.arcade-wide :is(.cs-start-actions,.sv-start-modal .sv-primary,.mg-modal .mg-primary) {
        position:sticky; bottom:0; z-index:2;
      }
      #page-game.arcade-wide .mg-overlay { padding:5px; }
      #page-game.arcade-wide .mg-modal { padding:12px; }
      #page-game.arcade-wide .sv-start-modal { padding:12px 15px; }
      #page-game.arcade-wide .cs-start-actions { background:var(--cs-panel); padding:5px; border-radius:12px; }
      @media (max-height:640px), (max-width:640px) {
        #page-game.arcade-wide .td-side .td-next { grid-column:2; }
        #page-game.arcade-wide .td-side .td-heat { grid-column:1; }
        #page-game.arcade-wide .td-side { grid-template-rows:auto auto auto; }
        #page-game.arcade-wide .td-sel-empty { line-height:1.3; }
        #page-game.arcade-wide .td-ults { grid-template-columns:1fr 1fr; }
        #page-game.arcade-wide .td-dock { overflow:auto; }

        #page-game.arcade-wide .td-build-icon { padding:2px; }
        #page-game.arcade-wide .td-draft .td-options button { width:clamp(74px,17cqw,135px); }
        #page-game.arcade-wide .td-overlay { padding:4px; }
        #page-game.arcade-wide .td-result-card { padding:5px 9px; }
        #page-game.arcade-wide .td-result-card p { margin:2px; font-size:11px; }
        #page-game.arcade-wide .td-result-icon { display:none; }
      }

      @media (max-height:640px), (max-width:640px) {
        #page-game.arcade-wide :is(.cs-hints,.cs-feed,.cs-board-foot,.cs-minimap-wrap span,.sv-diff-chip,.sv-brand) { display:none; }
        #page-game.arcade-wide .cs-bottom { left:8px; right:auto; bottom:8px; }
        #page-game.arcade-wide .cs-boost-pill { bottom:8px; width:min(37cqw,210px); }
        #page-game.arcade-wide .cs-touch-boost { left:auto; right:104px; bottom:8px; transform:none; width:58px; height:58px; }
        #page-game.arcade-wide .cs-minimap-wrap { bottom:8px; right:8px; width:84px; height:84px; }
        #page-game.arcade-wide .cs-board { top:6px; right:6px; width:160px; padding:5px; }
        #page-game.arcade-wide .cs-hud-tl { top:6px; left:6px; transform:scale(.8); transform-origin:top left; }
        #page-game.arcade-wide .sv-energy-hud { top:6px; width:36%; padding:4px 7px; }
        #page-game.arcade-wide .sv-wave-chip { max-width:15cqw; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; }
      }
      @media (max-width:740px) and (max-height:740px) {
        #page-game.arcade-wide :is(.cs-objective,.cs-board li:nth-child(n+4),.sv-wave-chip) { display:none; }
        #page-game.arcade-wide .cs-boost-pill { width:30cqw; }
        #page-game.arcade-wide .cs-boost-label span { display:none; }
        #page-game.arcade-wide .cs-touch-boost { right:92px; }
        #page-game.arcade-wide .sv-energy-hud { width:40%; }
      }
      /* A WebView can stay portrait even after a successful fullscreen request. */
      @media (orientation:portrait) {
        #page-game.arcade-wide.arcade-immersive { padding:0; overflow:clip; }
        #page-game.arcade-wide #arcadeHubRoot {
          position:absolute; top:0; left:0; box-sizing:border-box;
          width:100vh; width:100dvh; height:100vw; height:100dvw;
          transform-origin:0 0; transform:rotate(90deg) translateY(-100%);
          padding:max(3px,env(safe-area-inset-right)) max(4px,env(safe-area-inset-bottom))
            max(3px,env(safe-area-inset-left)) max(4px,env(safe-area-inset-top));
        }
      }
      #arcadeHubRoot .arcade-stick {
        position:absolute; z-index:4; pointer-events:none; width:76px; height:76px;
        transform:translate(-50%,-50%); display:grid; place-items:center;
        background:#06284455; border:2px solid #fff9; border-radius:50%;
      }
      #arcadeHubRoot .arcade-stick span {
        display:grid; place-items:center; width:32px; height:32px;
        background:#ffda8f; color:#583609; font-weight:bold; border-radius:50%;
      }
      @media (max-width: 550px) {
        #arcadeHubRoot .arcade-plugin-stage { contain:inline-size; width:100%; }
        #arcadeHubRoot .td-stats { max-width:100%; flex-wrap:wrap; }
        #arcadeHubRoot .arcade-hero { grid-template-columns: minmax(0, 1fr); }
        #arcadeHubRoot .arcade-hero-art { width: min(48%, 156px); justify-self: start; }
      }
    `);
    const lobby = element("div", "arcade-lobby");
    const hero = element("header", "arcade-hero");
    const intro = element("div", "");
    const title = element("h2", "arcade-title", "🎮 水豚游乐场");
    const welcome = element("p", "arcade-welcome", "挑个小游戏，陪噜噜玩一局。成绩保存在本机。");
    const capsules = element("div", "arcade-capsules");
    const total = element("strong", "arcade-total");
    const totalCapsule = element("span", "arcade-capsule");
    totalCapsule.append("总游玩 ", total, " 局");
    const highScore = element("strong", "arcade-total");
    const scoreCapsule = element("span", "arcade-capsule arcade-score-capsule");
    scoreCapsule.append("🏆 游乐场总高分 ", highScore, " 分");
    capsules.append(totalCapsule, scoreCapsule, element("span", "arcade-capsule", "🍊 合成大橘子，赚币换装扮"));
    intro.append(title, welcome, capsules);
    const heroSlides = [
      "lulu3d_extra_03.gif",
      "lulu3d_03_laugh.jpg",
      "lulu3d_13_xiaonie03.gif",
      "lulu3d_07_balloon.jpg",
      "lulu3d_extra_08.webp",
      "lulu3d_05_standing.jpg",
      "lulu3d_extra_01.gif",
      "lulu3d_01_toygun.jpg",
      "lulu3d_extra_10.webp",
      "lulu3d_11_sohu01.webp",
      "lulu3d_extra_07.webp",
      "lulu3d_02_shy.jpg",
      "lulu3d_extra_15.webp",
      "lulu3d_10_bamboofan.jpg",
      "lulu3d_extra_16.webp",
      "lulu3d_08_capbag.jpg",
    ];
    const heroArt = element("div", "arcade-hero-art");
    heroArt.setAttribute("role", "button");
    heroArt.setAttribute("tabindex", "0");
    heroArt.setAttribute("aria-label", "点击切换下一张 3D 噜噜轮播图");
    heroArt.title = "3D 噜噜自动轮播（点击立刻换一张 ✨）";

    const slideImgA = luluImage("arcade-carousel-img is-active", heroSlides[0], "lulu3d_03_laugh.jpg");
    const slideImgB = luluImage("arcade-carousel-img", heroSlides[1], "lulu3d_03_laugh.jpg");
    const slideTip = element("span", "arcade-carousel-tip", "点我换图 ✨");
    const dotsWrap = element("div", "arcade-carousel-dots");
    const dotCount = 6;
    const dotNodes = [];
    for (let d = 0; d < dotCount; d += 1) {
      const dot = element("span", d === 0 ? "is-active" : "");
      dotsWrap.append(dot);
      dotNodes.push(dot);
    }
    heroArt.append(slideImgA, slideImgB, slideTip, dotsWrap);

    let heroIdx = 0;
    let frontIsA = true;
    function showHeroSlide(nextIdx) {
      heroIdx = ((nextIdx % heroSlides.length) + heroSlides.length) % heroSlides.length;
      const incoming = frontIsA ? slideImgB : slideImgA;
      const outgoing = frontIsA ? slideImgA : slideImgB;
      incoming.src = luluArtPath + heroSlides[heroIdx];
      incoming.classList.add("is-active");
      outgoing.classList.remove("is-active");
      frontIsA = !frontIsA;
      const activeDot = heroIdx % dotCount;
      dotNodes.forEach((n, idx) => n.classList.toggle("is-active", idx === activeDot));
    }
    let heroTimer = global.setInterval(() => {
      if (page.classList.contains("active") && !lobby.hidden) {
        showHeroSlide(heroIdx + 1);
      }
    }, 3400);
    heroArt.addEventListener("click", () => {
      global.CapybaraArcadeAudio?.playUiClick?.();
      showHeroSlide(heroIdx + 1);
    });
    heroArt.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        showHeroSlide(heroIdx + 1);
      }
    });

    hero.append(intro, heroArt);
    const grid = element("div", "arcade-grid");
    const status = element("p", "arcade-status");
    status.setAttribute("role", "status");

    const toolbar = element("div", "arcade-toolbar");
    toolbar.hidden = true;
    const back = element("button", "arcade-back", "← 返回游乐场大厅");
    back.type = "button";
    back.style.marginBottom = "0";
    const toolActions = element("div", "arcade-toolbar-actions");
    const sfxBtn = element("button", "arcade-tool-btn", "🔊 音效：开");
    sfxBtn.type = "button";
    const bgmBtn = element("button", "arcade-tool-btn", "🎵 音乐：开");
    bgmBtn.type = "button";
    const fsBtn = element("button", "arcade-tool-btn", "⛶ 沉浸全屏");
    fsBtn.type = "button";
    toolActions.append(sfxBtn, bgmBtn, fsBtn);
    toolbar.append(back, toolActions);

    function syncAudioToolbar() {
      const audio = global.CapybaraArcadeAudio;
      const sfxOn = audio ? audio.isSfxEnabled() : true;
      const bgmOn = audio ? audio.isBgmEnabled() : true;
      sfxBtn.textContent = sfxOn ? "🔊 音效：开" : "🔇 音效：关";
      sfxBtn.classList.toggle("is-off", !sfxOn);
      bgmBtn.textContent = bgmOn ? "🎵 音乐：开" : "🔇 音乐：关";
      bgmBtn.classList.toggle("is-off", !bgmOn);
    }
    sfxBtn.addEventListener("click", () => {
      global.CapybaraArcadeAudio?.toggleSfx?.();
      syncAudioToolbar();
    });
    bgmBtn.addEventListener("click", () => {
      global.CapybaraArcadeAudio?.toggleBgm?.();
      syncAudioToolbar();
    });
    const wideGames = new Set(["td", "fish", "slither", "survivor", "miner"]);
    const mobile = () => global.matchMedia("(pointer: coarse), (max-width: 700px), (max-height: 520px) and (max-width: 1024px)").matches;

    const fullscreenElement = () => doc.fullscreenElement || doc.webkitFullscreenElement;
    let immersive = false, generation = 0, hasOrientationLock = false;
    let fishTools;

    function syncScreen(next) {
      immersive = next;
      if (next && active) active.autoWide = false;
      back.textContent = next ? "← 大厅" : "← 返回游乐场大厅";
      page.classList.toggle("arcade-immersive", next);
      root.classList.toggle("arcade-immersive", next);
      page.classList.toggle("arcade-wide", next && wideGames.has(active?.id));
      fsBtn.textContent = next ? "✕ 退出全屏" : wideGames.has(active?.id) ? "⛶ 横屏全屏" : "⛶ 沉浸全屏";
      fsBtn.setAttribute("aria-pressed", String(next));
      if (next) {
        page.scrollTop = 0;
        const foot = pluginStage.querySelector(".f4-foot");
        const buttons = foot?.querySelector(".f4-foot-btns");
        if (buttons) {
          fishTools = { foot, buttons };
          toolbar.append(buttons);
        }
      } else if (fishTools) {
        fishTools.foot.append(fishTools.buttons);
        fishTools = null;
      }
    }

    function leaveFullscreen() {
      generation++;
      syncScreen(false);
      if (hasOrientationLock) {
        hasOrientationLock = false;
        try { global.screen.orientation.unlock(); } catch { /* WebView may release it first. */ }
      }
      if (fullscreenElement() === page) {
        const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
        try { Promise.resolve(exit?.call(doc)).catch(() => {}); } catch { /* Already closed. */ }
      }
    }

    async function enterFullscreen() {
      if (!active || immersive) return;
      const ticket = ++generation;
      syncScreen(true);
      const request = page.requestFullscreen || page.webkitRequestFullscreen;
      try {
        if (request && !fullscreenElement()) await request.call(page);
      } catch { /* The fixed viewport also works in embedded browsers. */ }
      if (ticket !== generation) {
        if (!immersive && fullscreenElement() === page) leaveFullscreen();
        return;
      }
      const orientation = global.screen?.orientation;
      if (wideGames.has(active?.id) && mobile() && orientation?.lock) {
        try {
          await orientation.lock("landscape");
          if (ticket === generation) hasOrientationLock = true;
          else if (!immersive) orientation.unlock();
        } catch { /* In portrait the rotation hint remains visible. */ }
      }
    }
    fsBtn.addEventListener("click", () => {
      global.CapybaraArcadeAudio?.playUiClick?.();
      if (immersive) leaveFullscreen();
      else enterFullscreen();
    });
    for (const event of ["fullscreenchange", "webkitfullscreenchange"]) {
      doc.addEventListener(event, () => {
        if (immersive && fullscreenElement() !== page) leaveFullscreen();
      });
    }
    doc.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && immersive) leaveFullscreen();
    });
    global.addEventListener("pagehide", () => { if (immersive) leaveFullscreen(); });
    // Direct links have no user gesture on load. Use the first explicit start action.
    pluginStage.addEventListener("click", event => {
      if (active?.autoWide && event.target.closest(".f4-start, .td-next, .cs-start-actions [data-action=start], .sv-start [data-start], .mg-overlay .mg-primary")) {
        active.autoWide = false;
        enterFullscreen();
      }
    }, true);

    global.CapybaraArcadeAudio?.subscribe?.(syncAudioToolbar);
    syncAudioToolbar();

    // 大厅与舞台可作为同级容器，也可放在同一个根容器中。
    lobby.append(hero, grid);
    root.prepend(styles, toolbar, lobby, status);

    const cards = new Map();
    let active = null;

    function refreshStats() {
      let totalPlays = 0;
      let totalHighScore = 0;
      cards.forEach(({ best, plays }, id) => {
        const row = stats(id);
        best.textContent = String(row.best_score);
        plays.textContent = String(row.play_count);
        totalPlays += row.play_count;
        totalHighScore += row.best_score;
      });
      total.textContent = String(totalPlays);
      highScore.textContent = totalHighScore.toLocaleString("zh-CN");
    }

    function showToast(message) {
      if (!message) return;
      if (typeof global.showToast === "function" && doc.getElementById("toastBox")) {
        global.showToast(message);
      } else {
        status.textContent = message;
      }
    }

    async function refreshSummary() {
      const revision = serverRevision;
      try {
        const payload = await request("/api/arcade/summary");
        const games = payload?.games ?? payload?.data?.games;
        if (!games || revision !== serverRevision) return;
        const rows = Array.isArray(games) ? games :
          Object.entries(games).map(([game_id, stats]) => ({ game_id, ...stats }));
        rows.forEach((row) => {
          if (validStats(row) && typeof row.game_id === "string") server.set(row.game_id, row);
        });
        saveScores();
        refreshStats();
      } catch {
        // 大厅已用本地缓存渲染，服务恢复后在下次打开大厅时更新。
      }
    }

    async function saveScore(id, score, meta) {
      const previous = stats(id);
      let row;
      try {
        const payload = await request("/api/arcade/score", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ game_id: id, score, meta }),
        });
        row = payload?.data ?? payload;
        if (!validStats(row) || (row.game_id != null && row.game_id !== id)) {
          throw new Error("无法读取服务端成绩");
        }
        server.set(id, row);
        serverRevision += 1;
      } catch {
        const local = offline.get(id) || {};
        offline.set(id, {
          best_score: Math.max(count(local.best_score), score),
          play_count: count(local.play_count) + 1,
          total_score: count(local.total_score) + score,
        });
        row = { is_new_record: score > previous.best_score, reward_text: "", offline: true };
      }
      saveScores();
      refreshStats();
      return { ...row, ...stats(id), game_id: id };
    }

    function pluginHook(instance, name, ...args) {
      try {
        Promise.resolve(instance?.[name]?.(...args)).catch(console.error);
      } catch (error) {
        console.error(error);
      }
    }

    function closeGame() {
      const current = active;
      active = null;
      global.CapybaraArcadeAudio?.stopBgm?.();
      if (immersive) leaveFullscreen();
      if (current?.id === "fruit") global.FruitGameAPI?.pause();
      pluginHook(current?.instance, "destroy");
      pluginStage.replaceChildren();
      pluginStage.hidden = true;
      fruitStage.hidden = true;
      toolbar.hidden = true;
      lobby.hidden = false;
    }

    function updateUrl(id) {
      const url = new URL(global.location.href);
      if (id) url.searchParams.set("game", id);
      else url.searchParams.delete("game");
      if (url.href !== global.location.href) global.history.replaceState(null, "", url);
    }

    function openLobby() {
      updateUrl(null);
      closeGame();
      refreshStats();
      refreshSummary();
      Promise.resolve(global.FruitGameRuntime?.fetchServerState?.()).then(refreshStats).catch(() => {});
    }

    function openGame(id, fromLobby = false) {
      if (!page.classList.contains("active")) return;
      const plugin = id === "fruit" ? null : registry.get(id);
      if (!plugin && id !== "fruit") return;
      closeGame();
      status.textContent = "";
      const autoWide = mobile() && wideGames.has(id);
      const session = { id, autoWide: autoWide && !fromLobby };
      active = session;
      lobby.hidden = true;
      toolbar.hidden = false;
      syncScreen(false);
      global.CapybaraArcadeAudio?.unlock?.();
      global.CapybaraArcadeAudio?.startBgm?.(id);
      syncAudioToolbar();
      try {
        if (id === "fruit") {
          fruitStage.hidden = false;
          global.FruitGameAPI?.open();
        } else {
          pluginStage.hidden = false;
          const hostApi = {
            attachTouchStick, gamePoint,
            reportScore(gameId, score, meta = null) {
              // 兼容 reportScore(score, meta) 和已有插件的显式 gameId 形式。
              if (typeof gameId === "number") {
                meta = score ?? null;
                score = gameId;
                gameId = id;
              }
              if (active !== session || !page.classList.contains("active")) return Promise.resolve(null);
              if (gameId !== id || count(score) !== score) {
                return Promise.reject(new TypeError("游戏编号或得分无效"));
              }
              const result = scoreQueue.then(() => saveScore(id, score, meta));
              scoreQueue = result.catch(() => {});
              return result.then((row) => {
                if (active === session) showToast(row.reward_text || (row.offline ? "成绩已保存到本机" : ""));
                return row;
              });
            },
            getBestScore(gameId = id) { return stats(gameId).best_score; },
            showToast(message) { if (active === session) showToast(message); },
          };
          session.instance = plugin.mount(pluginStage, hostApi);
        }
        if (autoWide && fromLobby) enterFullscreen();
        const stage = id === "fruit" ? fruitStage : pluginStage;
        const target = stage.querySelector("canvas[tabindex]") || stage;
        if (target === stage) stage.tabIndex = -1;
        target.focus({ preventScroll: true });
        global.scrollTo(0, 0);
        updateUrl(id);
      } catch (error) {
        closeGame();
        showToast("游戏暂时无法启动，请稍后再试");
        console.error(error);
      }
    }

    renderLobby = function () {
      const focused = doc.activeElement;
      const focusedGame = Array.from(cards).find(([, card]) => card.button === focused)?.[0];
      cards.clear();
      grid.replaceChildren();
      [fruit, ...registry.getAll().filter((plugin) => plugin.id !== "fruit")].forEach((game) => {
        const card = element("article", "arcade-card");
        const art = covers.get(game.id);
        const cover = element("div", "arcade-cover");
        cover.style.setProperty("--arcade-color", art?.color || "var(--accent, #e87a35)");
        if (art) cover.append(luluImage("arcade-cover-image", art.image, art.fallback));
        const tag = element("span", "arcade-cover-tag");
        const icon = element("span", "", game.icon || icons[game.id] || "🎮");
        icon.setAttribute("aria-hidden", "true");
        tag.append(icon, art?.label || "小游戏");
        cover.append(tag);
        const cardBody = element("div", "arcade-card-body");
        const details = element("dl", "");
        const best = element("dd", "");
        const plays = element("dd", "");
        [["最高分", best], ["游玩次数", plays]].forEach(([label, value]) => {
          const group = element("div", "");
          group.append(element("dt", "", label), value);
          details.append(group);
        });
        const name = game.name || game.title || game.id;
        const button = element("button", "arcade-play", "开始游玩");
        button.type = "button";
        button.setAttribute("aria-label", `开始游玩 ${name}`);
        button.addEventListener("click", () => {
          global.CapybaraArcadeAudio?.unlock?.();
          global.CapybaraArcadeAudio?.playUiChime?.("launch");
          openGame(game.id, true);
        });
        cardBody.append(element("h3", "", name),
          element("p", "arcade-subtitle", game.subtitle || game.tagline || ""),
          element("p", "arcade-hint", game.controlsHint || game.instructions || "操作说明见游戏内"),
          details, button);
        card.append(cover, cardBody);
        cards.set(game.id, { best, plays, button });
        grid.append(card);
      });
      refreshStats();
      cards.get(focusedGame)?.button.focus();
    };

    back.addEventListener("click", () => {
      const id = active?.id;
      global.CapybaraArcadeAudio?.playUiChime?.("back");
      openLobby();
      cards.get(id)?.button.focus();
    });

    // core.js 使用页面的 active 类和 body 上的 data-theme 切换视图。
    let pageActive = page.classList.contains("active");
    new global.MutationObserver(() => {
      const visible = page.classList.contains("active");
      if (visible === pageActive) return;
      pageActive = visible;
      if (visible) openLobby();
      else closeGame();
      // 兼容水果模块先注册的页面加载器。
      global.FruitGameAPI?.pause();
    }).observe(page, { attributes: true, attributeFilter: ["class"] });
    new global.MutationObserver(() => {
      pluginHook(active?.instance, "onThemeChange", doc.body.getAttribute("data-theme") || "onsen");
    }).observe(doc.body, { attributes: true, attributeFilter: ["data-theme"] });

    const pages = global.CapybaraRegistry || (typeof CapybaraRegistry !== "undefined" ? CapybaraRegistry : null);
    pages?.registerPage("game", () => {
      if (active?.id !== "fruit") global.FruitGameAPI?.pause();
    });
    renderLobby();
    closeGame();
    if (pageActive) {
      const id = new URLSearchParams(global.location.search).get("game");
      if (cards.has(id)) {
        refreshSummary();
        openGame(id);
      } else openLobby();
    }
  }

  if (doc.readyState === "loading") doc.addEventListener("DOMContentLoaded", install, { once: true });
  else install();
})(typeof window !== "undefined" ? window : globalThis);
