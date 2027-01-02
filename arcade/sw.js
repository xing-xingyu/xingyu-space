// Only cache the arcade, never the parent site or API requests.
const scope = self.registration.scope;
const name = 'xingyu-arcade:' + scope;
const files = [
  "arcade.css",
  "assets/audio/fish_yunuo/boss_win.mp3",
  "assets/audio/fish_yunuo/chest.mp3",
  "assets/audio/fish_yunuo/dolphin.mp3",
  "assets/audio/fish_yunuo/gameover.mp3",
  "assets/audio/fish_yunuo/golden.mp3",
  "assets/audio/fish_yunuo/hit_01.mp3",
  "assets/audio/fish_yunuo/hit_02.mp3",
  "assets/audio/fish_yunuo/hit_03.mp3",
  "assets/audio/fish_yunuo/hit_04.mp3",
  "assets/audio/fish_yunuo/hit_05.mp3",
  "assets/audio/fish_yunuo/hit_06.mp3",
  "assets/audio/fish_yunuo/hit_07.mp3",
  "assets/audio/fish_yunuo/hit_08.mp3",
  "assets/audio/fish_yunuo/hit_09.mp3",
  "assets/audio/fish_yunuo/hit_10.mp3",
  "assets/audio/fish_yunuo/rankup.mp3",
  "assets/audio/fish_yunuo/shop.mp3",
  "assets/audio/fish_yunuo/sovereign.mp3",
  "assets/audio/fish_yunuo/tailbite.mp3",
  "assets/audio/fish_yunuo/vortex.mp3",
  "assets/img/fish3d/blue_tang.webp",
  "assets/img/fish3d/blue_whale.webp",
  "assets/img/fish3d/butterflyfish.webp",
  "assets/img/fish3d/clownfish.webp",
  "assets/img/fish3d/fl_coral_fish.webp",
  "assets/img/fish3d/fl_coral_prop.webp",
  "assets/img/fish3d/fl_crab.webp",
  "assets/img/fish3d/fl_crown.webp",
  "assets/img/fish3d/fl_dolphin.webp",
  "assets/img/fish3d/fl_gem_chest.webp",
  "assets/img/fish3d/fl_jellyfish.webp",
  "assets/img/fish3d/fl_lobster.webp",
  "assets/img/fish3d/fl_octopus.webp",
  "assets/img/fish3d/fl_oyster_pearl.webp",
  "assets/img/fish3d/fl_penguin.webp",
  "assets/img/fish3d/fl_sea_turtle.webp",
  "assets/img/fish3d/fl_seal.webp",
  "assets/img/fish3d/fl_shrimp.webp",
  "assets/img/fish3d/fl_spiral_shell.webp",
  "assets/img/fish3d/fl_spouting_whale.webp",
  "assets/img/fish3d/fl_star_emblem.webp",
  "assets/img/fish3d/fl_tropical_reef.webp",
  "assets/img/fish3d/giant_squid.webp",
  "assets/img/fish3d/golden_koi.webp",
  "assets/img/fish3d/great_white.webp",
  "assets/img/fish3d/hammerhead.webp",
  "assets/img/fish3d/hermit_crab.webp",
  "assets/img/fish3d/humpback_whale.webp",
  "assets/img/fish3d/narwhal.webp",
  "assets/img/fish3d/neon_tetra.webp",
  "assets/img/fish3d/orca.webp",
  "assets/img/fish3d/pufferfish.webp",
  "assets/img/fish3d/royal_gramma.webp",
  "assets/img/fish3d/sardine.webp",
  "assets/img/fish3d/seahorse.webp",
  "assets/img/fish3d/whale_shark.webp",
  "assets/img/lulu/lulu3d_01_toygun.jpg",
  "assets/img/lulu/lulu3d_02_shy.jpg",
  "assets/img/lulu/lulu3d_03_laugh.jpg",
  "assets/img/lulu/lulu3d_05_standing.jpg",
  "assets/img/lulu/lulu3d_07_balloon.jpg",
  "assets/img/lulu/lulu3d_08_capbag.jpg",
  "assets/img/lulu/lulu3d_09_phone.jpg",
  "assets/img/lulu/lulu3d_10_bamboofan.jpg",
  "assets/img/lulu/lulu3d_11_sohu01.webp",
  "assets/img/lulu/lulu3d_13_xiaonie03.gif",
  "assets/img/lulu/lulu3d_extra_01.gif",
  "assets/img/lulu/lulu3d_extra_03.gif",
  "assets/img/lulu/lulu3d_extra_07.webp",
  "assets/img/lulu/lulu3d_extra_08.webp",
  "assets/img/lulu/lulu3d_extra_10.webp",
  "assets/img/lulu/lulu3d_extra_15.webp",
  "assets/img/lulu/lulu3d_extra_16.webp",
  "index.html",
  "js/arcade_audio.js",
  "js/bubble_game.js",
  "js/fish_cosmetics.js",
  "js/fish_game.js",
  "js/fish_renderer.js",
  "js/fruit_game.js",
  "js/game_hub.js",
  "js/jump_game.js",
  "js/miner_game.js",
  "js/offline_shim.js",
  "js/raiden_game.js",
  "js/slither_game.js",
  "js/survivor_expansion.js",
  "js/survivor_game.js",
  "js/tower_defense_game.js",
  "js/tower_game.js"
];
const urls = new Set(files.map(file => new URL(file, scope).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(name).then(cache => cache.addAll(files)));
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  url.search = '';
  const key = url.href === scope ? new URL('index.html', scope).href : url.href;
  if (!urls.has(key)) return;
  event.respondWith(serve(req, key));
});

async function serve(req, key) {
  const cache = await caches.open(name);
  const cached = await cache.match(key);
  if (cached && key.startsWith(scope + 'assets/')) return cached;
  try {
    const response = await fetch(req);
    if (response.ok && response.status === 200) {
      await cache.put(key, response.clone()).catch(() => {});
    }
    return response.ok ? response : cached || response;
  } catch (error) {
    if (cached) return cached;
    throw error;
  }
}
