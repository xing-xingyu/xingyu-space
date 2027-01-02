(() => {
  'use strict';
  const catalog = [
    {"id": "towel", "name": "温泉毛巾", "price": 40, "desc": "右下角暖呼呼折叠温泉毛巾贴纸", "placement": "右下角贴纸"},
    {"id": "orange_hat", "name": "头顶小橘子", "price": 60, "desc": "经典水豚头顶多汁小橘子", "placement": "头顶居中"},
    {"id": "sunglasses", "name": "酷酷墨镜", "price": 100, "desc": "温泉度假防晒墨镜，酷感拉满", "placement": "眼部居中"},
    {"id": "sakura_clip", "name": "樱花发卡", "price": 120, "desc": "右上角粉嫩五瓣樱花小发卡", "placement": "右上角贴纸"},
    {"id": "glasses", "name": "学霸眼镜", "price": 150, "desc": "圆框金边学霸眼镜，期末稳过", "placement": "眼部居中"},
    {"id": "crown", "name": "金橘小皇冠", "price": 240, "desc": "嵌满橘色宝石的荣耀小皇冠", "placement": "头顶居中"}
  ];
  const key = 'xingyu.arcade.v1';
  const ids = 'fruit jump tower slither miner td fish survivor bubble raiden'.split(' ');
  const emptyRow = () => ({ best_score: 0, play_count: 0 });

  function install(host) {
    const original = host.fetch.bind(host);
    let memory = null;
    function load() {
      let saved;
      try { saved = JSON.parse(memory ?? host.localStorage.getItem(key)); } catch {}
      const db = saved || {
        games: Object.fromEntries(ids.map(id => [id, emptyRow()])),
        fruit: { best_score: 0, best_tier: 0, total_games: 0, total_merges: 0,
          coins: 0, intimacy: 0, owned: [], equipped: '', recent: [], receipts: {} }
      };
      const today = new Date().toDateString();
      if (db.fruit.day !== today) {
        db.fruit.day = today;
        db.fruit.daily = 0;
      }
      return db;
    }

    function save(db) {
      const json = JSON.stringify(db);
      try {
        host.localStorage.setItem(key, json);
        memory = null;
      } catch {
        memory = json;
        host.showToast?.('浏览器存储不可用，进度仅保留到本页关闭');
      }
    }

    function state(f) {
      const { best_score, best_tier, total_games, total_merges, coins, daily, recent } = f;
      const stats = { best_score, best_tier, total_games, total_merges, coins };
      const accessories = catalog.map(item => {
        const owned = f.owned.includes(item.id);
        return { ...item, accessory_id: item.id, css_key: item.id, cost: item.price,
          description: item.desc, owned, unlocked: owned, equipped: item.id === f.equipped };
      });
      const unlocked = accessories.filter(a => a.owned).map(a => a.id);
      return { ok: true, ...stats, stats, wallet: { coins }, profile: { intimacy: f.intimacy },
        high_score: best_score, max_tier: best_tier, games_played: total_games,
        merge_count: total_merges, orange_coins: coins, daily_intimacy: daily,
        today_intimacy: daily, daily_intimacy_gained: daily, daily_intimacy_cap: 20,
        intimacy_daily_cap: 20, equipped_accessory: f.equipped, owned_accessories: unlocked,
        unlocked_accessories: unlocked, accessories, recent, recent_top10: recent };
    }

    function route(endpoint, body) {
      const db = load();
      const f = db.fruit;
      function score(id, value) {
        if (!ids.includes(id) || !Number.isSafeInteger(value) || value < 0) throw Error('游戏或分数无效');
        const row = db.games[id];
        const is_new_record = value > row.best_score;
        row.best_score = Math.max(value, row.best_score);
        row.play_count++;
        return { ok: true, game_id: id, ...row, is_new_record, reward_text: '' };
      }

      if (endpoint === 'GET /api/arcade/summary') return { games: db.games };
      if (endpoint === 'POST /api/arcade/score') {
        const result = score(body.game_id ?? body.id, body.score);
        save(db);
        return result;
      }
      if (endpoint === 'GET /api/game/fruit/state') return state(f);
      if (endpoint === 'POST /api/game/fruit/finish') {
        const game_id = (body.game_id ?? '').trim();
        const { score: points, max_tier = 1, merge_count = 0, max_combo = 0, duration_sec = 1 } = body;
        const valid = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
        if (game_id.length > 64 || !valid(points, 0, 1000000) || !valid(max_tier, 1, 10) ||
            !valid(merge_count, 0, 100000) || !valid(max_combo, 0, 10000) ||
            !valid(duration_sec, 1, 86400)) throw Error('对局数据无效');
        const receipt = '#' + game_id;
        const duplicate = Boolean(game_id && f.receipts[receipt]);
        const fresh = !duplicate && points > f.best_score;
        const reward = !duplicate && points > 0;
        const coins = reward ? Math.floor(points / 80) + Math.max(0, max_tier - 5) * 3 + (fresh ? 15 : 0) : 0;
        const intimacy = reward ? Math.min(20 - f.daily, 1 + Math.floor(points / 200) + (fresh ? 2 : 0)) : 0;
        const awards = { coins_awarded: coins, coins_earned: coins, intimacy_awarded: intimacy,
          intimacy_earned: intimacy, is_new_record: fresh, is_new_best: fresh, new_record: fresh };
        let record = f.receipts[receipt];
        if (!duplicate) {
          score('fruit', points);
          f.best_score = Math.max(points, f.best_score);
          f.best_tier = Math.max(max_tier, f.best_tier);
          f.total_merges += merge_count;
          f.coins += coins;
          f.daily += intimacy;
          f.intimacy += intimacy;
          record = { id: ++f.total_games, game_id, score: points, max_tier, best_tier: max_tier,
            merge_count, max_combo, duration_sec, ...awards, is_record: fresh, created_at: new Date().toISOString() };
          f.recent = [record, ...f.recent.slice(0, 9)];
          if (game_id) f.receipts[receipt] = record;
          save(db);
        }
        const current = state(f);
        return { ...current, ...awards, duplicate, record, state: current };
      }
      const buy = endpoint === 'POST /api/game/fruit/accessory/buy';
      if (buy || endpoint === 'POST /api/game/fruit/accessory/equip') {
        const id = (body.accessory_id ?? '').trim();
        const item = catalog.find(a => a.id === id);
        if ((buy || id) && !item) throw Error('未知的装扮');
        if (buy) {
          if (f.owned.includes(id)) throw Error('这件装扮已经拥有啦');
          if (f.coins < item.price) throw Error('橘子币不足，再玩几局攒一攒吧');
          f.coins -= item.price;
          f.owned.push(id);
        }
        if (id && !f.owned.includes(id)) throw Error('请先解锁这件装扮');
        f.equipped = id;
        save(db);
        const current = state(f);
        const message = item ? (buy ? '成功解锁' : '已戴上') + '「' + item.name + '」' : '已卸下当前装扮';
        return { ...current, message, accessory: current.accessories.find(a => a.id === id), state: current };
      }
      throw Error('未知的本地游戏接口');
    }

    host.fetch = async (input, options = {}) => {
      const url = new URL(input.url || input, host.location.href);
      if (url.origin !== host.location.origin ||
          !(url.pathname.startsWith('/api/arcade/') || url.pathname.startsWith('/api/game/fruit/'))) {
        return original(input, options);
      }
      try {
        const method = (options.method || input.method || 'GET').toUpperCase();
        const raw = options.body ?? (input instanceof Request ? await input.clone().text() : null);
        const body = typeof raw === 'string' && raw ? JSON.parse(raw) : raw;
        return Response.json(route(method + ' ' + url.pathname, body || {}));
      } catch (e) {
        return Response.json({ ok: false, error: e.message, message: e.message }, { status: 400 });
      }
    };
    host.apiJson = async (...args) => {
      const res = await host.fetch(...args);
      const data = await res.json();
      if (!res.ok) throw Error(data.error || data.message || res.statusText);
      return data;
    };
  }

  if (typeof window !== 'undefined') {
    install(window);
    window.$ = id => document.getElementById(id);
    window.escapeHtml = text => String(text ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
    let timer;
    window.showToast = message => {
      const el = window.$('notice');
      el.textContent = message;
      el.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => { el.hidden = true; }, 2400);
    };
    window.switchPage = () => window.showToast('离线游乐场暂不提供小窝的其他页面');
    window.loadBadges = window.renderSecretProfile = window.syncLuluProfile = () => {};
  } else if (typeof require === 'function' && require.main === module) {
    // node js/offline_shim.js
    (async () => {
      const assert = require('node:assert/strict');
      const storage = new Map();
      const host = { location: new URL('http://localhost/xingyu-space/arcade/'),
        localStorage: { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v) },
        fetch: async () => 'pass' };
      install(host);
      const post = (path, body) => host.apiJson('/api/' + path, { method: 'POST', body: JSON.stringify(body) });
      const fruit = (path, body) => post('game/fruit/' + path, body);
      assert.equal(await host.fetch('/api/other'), 'pass');
      assert.equal((await host.apiJson('/api/game/fruit/state')).accessories.length, 6);
      for (const score of [42, 10]) await post('arcade/score', { game_id: 'fish', score });
      assert.deepEqual((await host.apiJson('/api/arcade/summary')).games.fish, { best_score: 42, play_count: 2 });
      const round = { game_id: 'first', score: 2400, max_tier: 7, merge_count: 12 };
      assert.equal((await fruit('finish', round)).coins_earned, 51);
      assert.equal((await fruit('finish', round)).coins_earned, 0);
      const towel = { accessory_id: 'towel' };
      assert.equal((await fruit('accessory/buy', towel)).coins, 11);
      await assert.rejects(fruit('accessory/buy', towel));
      assert.equal((await fruit('accessory/equip', { accessory_id: null })).equipped_accessory, '');
      assert.equal((await fruit('accessory/equip', towel)).equipped_accessory, 'towel');
      for (let i = 0; i < 11; i++) await fruit('finish', { ...round, game_id: String(i) });
      const f = await host.apiJson('/api/game/fruit/state');
      assert.deepEqual([f.total_games, f.recent.length, f.daily_intimacy], [12, 10, 20]);
      console.log('arcade + fruit OK');
    })().catch(e => { console.error(e); process.exitCode = 1; });
  }
})();
