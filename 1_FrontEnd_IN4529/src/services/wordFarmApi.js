// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 5] wordFarmApi.js — Cầu nối FrontEnd <-> BackEnd C#
// ĐỊNH LUẬT BẢO TOÀN VẬT PHẨM (TUYỆT ĐỐI KHÔNG SAO CHÉP!):
// Mỗi vật phẩm / trái cây chỉ tồn tại ở ĐÚNG 1 trong 4 kho vật lý:
//   1. Rương Gỗ (chestItems — mỗi stack <= 64)
//   2. Túi Đồ 8 Ô trên người (hotbarSlots[0..7] — [1] Cuốc, [2] Tưới, [3..8] <= 64/ô)
//   3. 3 Ô Máu Vào Hang (loadoutCrops[0..2] — rút thật 1 quả từ Rương/Túi!)
//   4. 6 Ô Vật Phẩm Vào Hang (combatBagSlots[0..5] — rút thật {code, qty} từ Rương/Túi!)
// ============================================================================
import { apiClient } from './apiClient';
import vocab100 from '../data/vocab_100.json';
import { CROPS, ROLES, COMBAT_ITEMS, STAGES, validateRoleLoadout } from '../data/gameCatalog';

const LOCAL_DB_KEY = 'wf_pixel2dst_local_accounts_v1';
export const MAX_STACK = 64;
let isServerOnline = false;

export const getConnectionMode = () => (isServerOnline ? 'PostgreSQL API' : 'Local Mirror');

function readLocalDb() {
  try { return JSON.parse(localStorage.getItem(LOCAL_DB_KEY) || '{}'); } catch { return {}; }
}
function writeLocalDb(db) { localStorage.setItem(LOCAL_DB_KEY, JSON.stringify(db)); }

/** Đảm bảo 4 kho vật lý hợp lệ, tự migrate an toàn từ bản lưu cũ (không nhân đôi đồ!) */
function ensureStorageLayout(p) {
  if (!Array.isArray(p.unlockedRoles) || p.unlockedRoles.length === 0) p.unlockedRoles = ['Farmer'];
  if (!p.unlockedRoles.includes('Farmer')) p.unlockedRoles.unshift('Farmer');
  if (!p.unlockedRoles.includes(p.role)) p.role = 'Farmer';

  if (!Array.isArray(p.hotbarSlots) || p.hotbarSlots.length !== 8 || !Array.isArray(p.chestItems)) {
    p.hotbarSlots = [
      { id: 'tool:hoe', qty: 1 },
      { id: 'tool:water', qty: 1 },
      null, null, null, null, null, null,
    ];
    p.chestItems = [];
    for (const ci of (p.cropInventories || [])) {
      const spec = CROPS.find(c => c.key === ci.cropKey);
      if (!spec) continue;
      if (ci.seedQty > 0) p.chestItems.push({ id: `seed:${ci.cropKey}`, qty: ci.seedQty });
      if (ci.produceQty > 0) p.chestItems.push({ id: `crop:${ci.cropKey}`, qty: ci.produceQty });
    }
    for (const bi of (p.backpackItems || [])) {
      if (bi.quantity > 0) p.chestItems.push({ id: `item:${bi.itemCode}`, qty: bi.quantity });
    }
  }

  // Chuẩn hóa 3 ô HP (loadoutCrops[0..2]) & 6 ô Túi Hang vật lý (combatBagSlots[0..5])
  if (!Array.isArray(p.loadoutCrops) || p.loadoutCrops.length !== 3) {
    p.loadoutCrops = [0, 1, 2].map(i => p.loadoutCrops?.[i] || null);
  }
  if (!Array.isArray(p.combatBagSlots) || p.combatBagSlots.length !== 6) {
    // Migration lần đầu sang mô hình bảo toàn: rút đồ thật từ Rương/Hotbar vào combatBagSlots (KHÔNG sao chép!)
    p.combatBagSlots = [null, null, null, null, null, null];
    p._migratedPhysical = true;
    const oldBag = Array.isArray(p.activeBagItems) ? p.activeBagItems.slice(0, 6) : [];
    for (let i = 0; i < oldBag.length; i++) {
      const code = oldBag[i];
      if (!code) continue;
      // Rút toàn bộ stack đầu tiên tìm thấy trong Rương (nếu có) vào ô Hang i
      const cIdx = p.chestItems.findIndex(x => x && x.id === `item:${code}` && x.qty > 0);
      if (cIdx >= 0) {
        p.combatBagSlots[i] = { code, qty: Math.min(MAX_STACK, p.chestItems[cIdx].qty) };
        p.chestItems[cIdx].qty -= p.combatBagSlots[i].qty;
        if (p.chestItems[cIdx].qty <= 0) p.chestItems.splice(cIdx, 1);
      }
    }
    // Với 3 quả loadout cũ: rút thật 1 quả/ô khỏi kho nếu có, không có thì đặt null!
    for (let i = 0; i < 3; i++) {
      const k = p.loadoutCrops[i];
      if (!k) continue;
      const pulled = removeOneFromFreeStorage(p, `crop:${k}`);
      if (!pulled) p.loadoutCrops[i] = null;
    }
  }

  // Bảo vệ ô 1 (Cuốc) & ô 2 (Tưới) luôn cố định và chuẩn hóa stack <= 64
  p.hotbarSlots[0] = { id: 'tool:hoe', qty: 1 };
  p.hotbarSlots[1] = { id: 'tool:water', qty: 1 };
  const overflowToChest = [];
  p.hotbarSlots = p.hotbarSlots.map((s, idx) => {
    if (idx < 2) return s;
    if (!s || s.qty <= 0) return null;
    if (s.qty > MAX_STACK) {
      overflowToChest.push({ id: s.id, qty: s.qty - MAX_STACK });
      return { id: s.id, qty: MAX_STACK };
    }
    return s;
  });

  // Chuẩn hóa mọi stack trong Rương <= 64
  const normalizedChest = [];
  for (const entry of [...p.chestItems, ...overflowToChest]) {
    if (!entry || entry.qty <= 0) continue;
    let rem = entry.qty;
    while (rem > 0) {
      const take = Math.min(MAX_STACK, rem);
      normalizedChest.push({ id: entry.id, qty: take });
      rem -= take;
    }
  }
  p.chestItems = normalizedChest;

  // Chuẩn hóa 6 ô Túi Hang (xóa ô <= 0 ngay lập tức!)
  p.combatBagSlots = [0, 1, 2, 3, 4, 5].map(i => {
    const s = p.combatBagSlots[i];
    return (s && s.code && s.qty > 0) ? { code: s.code, qty: Math.min(MAX_STACK, s.qty) } : null;
  });

  // Nếu Role hiện tại bị CẤM quả đang nằm trong loadoutCrops -> tự trả quả đó về Rương gỗ!
  const role = ROLES[p.role] || ROLES.Farmer;
  let pumpkins = 0;
  for (let i = 0; i < 3; i++) {
    const k = p.loadoutCrops[i];
    if (!k) continue;
    const isBanned = role.banned?.includes(k);
    const overPumpkin = role.maxPumpkins && k === 'pumpkin' && pumpkins >= role.maxPumpkins;
    if (isBanned || overPumpkin) {
      addToChestRaw(p, `crop:${k}`, 1);
      p.loadoutCrops[i] = null;
    } else if (k === 'pumpkin') {
      pumpkins++;
    }
  }
}

/** Rút đúng 1 vật phẩm từ Kho tự do (ưu tiên Rương rồi tới Túi 8 ô) — dùng cho migration/Loadout */
function removeOneFromFreeStorage(p, itemId) {
  const cIdx = p.chestItems.findIndex(x => x && x.id === itemId && x.qty > 0);
  if (cIdx >= 0) {
    p.chestItems[cIdx].qty -= 1;
    if (p.chestItems[cIdx].qty <= 0) p.chestItems.splice(cIdx, 1);
    return true;
  }
  for (let i = 2; i < 8; i++) {
    const s = p.hotbarSlots[i];
    if (s && s.id === itemId && s.qty > 0) {
      s.qty -= 1;
      if (s.qty <= 0) p.hotbarSlots[i] = null;
      return true;
    }
  }
  return false;
}

/** Thêm vào Rương (không gọi ensureStorageLayout để tránh đệ quy) */
function addToChestRaw(p, itemId, qty) {
  let rem = qty;
  for (const row of p.chestItems) {
    if (rem <= 0) break;
    if (row.id === itemId && row.qty < MAX_STACK) {
      const add = Math.min(MAX_STACK - row.qty, rem);
      row.qty += add;
      rem -= add;
    }
  }
  while (rem > 0) {
    const add = Math.min(MAX_STACK, rem);
    p.chestItems.push({ id: itemId, qty: add });
    rem -= add;
  }
}

/** Đồng bộ thống kê kho TỰ DO (Rương + Túi 8 Ô) & kho HÀNH TRANG HANG (không trộn / không nhân đôi!) */
function syncTotalsFromStorage(p) {
  ensureStorageLayout(p);
  const freeTotals = {};
  for (let i = 2; i < 8; i++) {
    const s = p.hotbarSlots[i];
    if (s && s.qty > 0) freeTotals[s.id] = (freeTotals[s.id] || 0) + s.qty;
  }
  for (const c of p.chestItems) {
    if (c && c.qty > 0) freeTotals[c.id] = (freeTotals[c.id] || 0) + c.qty;
  }

  // cropInventories = số lượng TỰ DO trong Rương + Túi 8 Ô (chưa lắp vào ô HP!)
  p.cropInventories = CROPS.map(spec => ({
    cropKey: spec.key,
    seedQty: freeTotals[`seed:${spec.key}`] || 0,
    produceQty: freeTotals[`crop:${spec.key}`] || 0,
  }));

  // backpackItems = vật phẩm chiến đấu TỰ DO trong Rương + Túi 8 Ô (chưa lắp vào Túi Hang)
  p.backpackItems = Object.entries(freeTotals)
    .filter(([id, qty]) => id.startsWith('item:') && qty > 0)
    .map(([id, qty]) => ({ itemCode: id.slice(5), quantity: qty }));

  // activeBagItems = danh sách mã vật phẩm thực sự đang nằm trong 6 ô Túi Hang (>0)!
  p.activeBagItems = p.combatBagSlots.filter(Boolean).map(s => s.code);
}

function getHotbarFreeSpaceFor(p, itemId) {
  ensureStorageLayout(p);
  let space = 0;
  for (let i = 2; i < 8; i++) {
    const s = p.hotbarSlots[i];
    if (!s) space += MAX_STACK;
    else if (s.id === itemId && s.qty < MAX_STACK) space += (MAX_STACK - s.qty);
  }
  return space;
}

function canAddToHotbar(p, itemId, qty = 1) {
  return getHotbarFreeSpaceFor(p, itemId) >= qty;
}

function addToHotbar(p, itemId, qty) {
  ensureStorageLayout(p);
  let rem = qty;
  for (let i = 2; i < 8 && rem > 0; i++) {
    const s = p.hotbarSlots[i];
    if (s && s.id === itemId && s.qty < MAX_STACK) {
      const add = Math.min(MAX_STACK - s.qty, rem);
      s.qty += add;
      rem -= add;
    }
  }
  for (let i = 2; i < 8 && rem > 0; i++) {
    if (!p.hotbarSlots[i]) {
      const add = Math.min(MAX_STACK, rem);
      p.hotbarSlots[i] = { id: itemId, qty: add };
      rem -= add;
    }
  }
  return qty - rem;
}

function addToChest(p, itemId, qty) {
  ensureStorageLayout(p);
  addToChestRaw(p, itemId, qty);
}

function consumeFromFreeStorage(p, itemId, qty, hotbarOnly = false) {
  ensureStorageLayout(p);
  let left = qty;
  for (let i = 2; i < 8 && left > 0; i++) {
    const s = p.hotbarSlots[i];
    if (s && s.id === itemId) {
      const take = Math.min(s.qty, left);
      s.qty -= take;
      left -= take;
      if (s.qty <= 0) p.hotbarSlots[i] = null;
    }
  }
  if (!hotbarOnly && left > 0) {
    for (const c of p.chestItems) {
      if (c.id === itemId && left > 0) {
        const take = Math.min(c.qty, left);
        c.qty -= take;
        left -= take;
      }
    }
    p.chestItems = p.chestItems.filter(x => x.qty > 0);
  }
  return left === 0;
}

function makeDefaultLocalProfile(username) {
  const profile = {
    userId: `local-${username.toLowerCase()}`,
    username,
    displayName: username,
    role: 'Farmer',
    unlockedRoles: ['Farmer'],
    level: 1, exp: 0, gold: 320, unlockedStage: 1, scarecrowHp: 2,
    posX: 12.6, posY: 5.3, facing: 'south',
    // 3 quả máu tân thủ nằm THỰC SỰ trong 3 ô HP (KHÔNG trùng lặp với Rương hay Túi 8 ô!)
    loadoutCrops: ['carrot', 'tomato', 'potato'],
    // 6 ô Túi Hang tân thủ nằm THỰC SỰ trong Hành Trang Hang (KHÔNG trùng lặp với Rương!)
    combatBagSlots: [
      { code: 'small_health_potion', qty: 2 },
      { code: 'green_antidote', qty: 2 },
      { code: 'ancient_hint_scroll', qty: 2 },
      { code: 'espresso_shot', qty: 1 },
      null,
      null,
    ],
    activeBagItems: [],
    plots: Array.from({ length: 16 }, (_, i) => ({ plotIndex: i, cropKey: null, state: 'Empty', isWatered: false, matureAtMs: null, remainingSeconds: 0 })),
    // Thanh 8 ô trên người: [1] Cuốc, [2] Tưới, [3..6] 4 gói hạt giống tân thủ, [7..8] Trống!
    hotbarSlots: [
      { id: 'tool:hoe', qty: 1 },
      { id: 'tool:water', qty: 1 },
      { id: 'seed:carrot', qty: 6 },
      { id: 'seed:tomato', qty: 4 },
      { id: 'seed:potato', qty: 2 },
      { id: 'seed:watermelon', qty: 1 },
      null,
      null,
    ],
    // Rương gỗ cạnh Nhà Chính: vật phẩm & nông sản dự phòng (tách biệt hoàn toàn với Hành Trang Hang!)
    chestItems: [
      { id: 'crop:carrot', qty: 2 },
      { id: 'crop:tomato', qty: 2 },
      { id: 'item:iron_bear_trap', qty: 1 },
      { id: 'item:frost_freeze_vial', qty: 1 },
    ],
    cropInventories: [],
    backpackItems: [],
    seenMonsters: [],
    vocabProgress: {},
  };
  syncTotalsFromStorage(profile);
  return profile;
}

function hydrateLocalSnapshot(p) {
  syncTotalsFromStorage(p);
  const now = Date.now();
  const plots = p.plots.map(pl => {
    let state = pl.state;
    let rem = 0;
    if (state === 'Growing' && pl.isWatered && pl.matureAtMs) {
      rem = Math.max(0, Math.ceil((pl.matureAtMs - now) / 1000));
      if (rem <= 0) state = 'Harvestable';
    }
    return { ...pl, state, remainingSeconds: rem };
  });
  const mastered = Object.values(p.vocabProgress || {}).filter(v => v === 'Mastered').length;
  const needReviewVocabIds = Object.entries(p.vocabProgress || {})
    .filter(([, v]) => v === 'NeedReview')
    .map(([k]) => Number(k));
  const usedHotbarSlots = p.hotbarSlots.filter(Boolean).length;
  return {
    ...p,
    hotbarSlots: p.hotbarSlots.map(s => (s ? { ...s } : null)),
    chestItems: p.chestItems.map(c => ({ ...c })),
    loadoutCrops: [...p.loadoutCrops],
    combatBagSlots: p.combatBagSlots.map(s => (s ? { ...s } : null)),
    usedHotbarSlots,
    plots,
    masteredVocabCount: mastered,
    totalVocabCount: vocab100.length,
    needReviewVocabIds,
  };
}

function currentLocalUser() {
  const uname = localStorage.getItem('wf_local_user');
  const db = readLocalDb();
  return uname && db[uname] ? { db, uname, acc: db[uname] } : null;
}

export const wordFarmApi = {
  async register(username, password, confirmPassword) {
    try {
      const { data } = await apiClient.post('/api/auth/register', { username, password, confirmPassword });
      isServerOnline = true;
      localStorage.setItem('wf_access_token', data.accessToken);
      localStorage.setItem('wf_refresh_token', data.refreshToken);
      return hydrateLocalSnapshot(data.snapshot);
    } catch (err) {
      if (err.response) throw new Error(err.response.data?.detail || 'Đăng ký thất bại.');
      isServerOnline = false;
      const clean = (username || '').trim();
      if (!/^[a-zA-Z0-9_]{3,20}$/.test(clean)) throw new Error('Username phải dài 3–20 ký tự (chữ, số, _).');
      if (!password || password.length < 8) throw new Error('Mật khẩu bắt buộc tối thiểu 8 ký tự.');
      if (password !== confirmPassword) throw new Error('Xác nhận mật khẩu không khớp.');
      const db = readLocalDb();
      const key = clean.toLowerCase();
      if (db[key]) throw new Error(`Tên tài khoản '${clean}' đã tồn tại!`);
      db[key] = { password, profile: makeDefaultLocalProfile(clean) };
      writeLocalDb(db);
      localStorage.setItem('wf_local_user', key);
      return hydrateLocalSnapshot(db[key].profile);
    }
  },

  async login(username, password) {
    try {
      const { data } = await apiClient.post('/api/auth/login', { username, password });
      isServerOnline = true;
      localStorage.setItem('wf_access_token', data.accessToken);
      localStorage.setItem('wf_refresh_token', data.refreshToken);
      return hydrateLocalSnapshot(data.snapshot);
    } catch (err) {
      if (err.response) throw new Error(err.response.data?.detail || 'Sai tài khoản hoặc mật khẩu.');
      isServerOnline = false;
      const db = readLocalDb();
      const key = (username || '').trim().toLowerCase();
      if (!db[key] || db[key].password !== password) throw new Error('Tài khoản hoặc mật khẩu không chính xác.');
      localStorage.setItem('wf_local_user', key);
      return hydrateLocalSnapshot(db[key].profile);
    }
  },

  logout() {
    localStorage.removeItem('wf_access_token');
    localStorage.removeItem('wf_refresh_token');
    localStorage.removeItem('wf_local_user');
  },

  async restoreSession() {
    const token = localStorage.getItem('wf_access_token');
    if (token) {
      try {
        const { data } = await apiClient.get('/api/player/snapshot');
        isServerOnline = true;
        return hydrateLocalSnapshot(data);
      } catch { /* fallback local */ }
    }
    const loc = currentLocalUser();
    if (loc) { isServerOnline = false; return hydrateLocalSnapshot(loc.acc.profile); }
    return null;
  },

  async savePosition(posX, posY, facing) {
    if (isServerOnline) {
      apiClient.put('/api/player/position', { posX, posY, facing }).catch(() => {});
      return;
    }
    const loc = currentLocalUser();
    if (loc) { loc.acc.profile.posX = posX; loc.acc.profile.posY = posY; loc.acc.profile.facing = facing; writeLocalDb(loc.db); }
  },

  async interactPlot(plotIndex, action, cropKey = null, answerWord = null, vocabId = null) {
    if (isServerOnline) {
      const { data } = await apiClient.post('/api/farm/interact', { plotIndex, action, cropKey, answerWord, vocabId });
      return { ...data, snapshot: hydrateLocalSnapshot(data.snapshot) };
    }
    const loc = currentLocalUser();
    if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile;
    ensureStorageLayout(p);
    const pl = p.plots[plotIndex];
    const now = Date.now();
    if (pl.state === 'Growing' && pl.isWatered && pl.matureAtMs && now >= pl.matureAtMs) pl.state = 'Harvestable';

    let learningWord = null;
    let pestSolved = null;
    let message = '';

    if (action === 'till') {
      if (pl.state !== 'Empty') throw new Error('Ô đất này đã cuốc hoặc đang có cây rồi!');
      pl.state = 'Tilled';
      message = 'Đã cuốc đất trồng [1]! Giờ hãy chọn bịch hạt giống ở ô [3–8] để gieo vào nhé.';
    } else if (action === 'plant') {
      if (pl.state === 'Empty') throw new Error('Phải dùng Cuốc [1] tạo đất trồng trước rồi mới gieo hạt được!');
      if (pl.state !== 'Tilled') throw new Error('Ô đất này đang có cây!');
      const spec = CROPS.find(c => c.key === cropKey);
      if (!spec) throw new Error('Vật phẩm này không thể đem trồng!');
      const requiredItemId = `seed:${spec.key}`;
      const okConsume = consumeFromFreeStorage(p, requiredItemId, 1, true);
      if (!okConsume) throw new Error(`Không có Bịch Hạt ${spec.nameVi} trên thanh đồ 8 ô!`);
      pl.cropKey = cropKey;
      pl.state = 'Growing';
      pl.isWatered = false;
      pl.matureAtMs = null;
      const rw = vocab100[Math.floor(Math.random() * vocab100.length)];
      learningWord = { ...rw, mastery: p.vocabProgress[rw.id] || 'Unseen' };
      message = `Đã gieo Hạt ${spec.nameVi}! Dùng Bình Tưới [2] để bắt đầu chạy thời gian mọc cây!`;
    } else if (action === 'water') {
      if (pl.state !== 'Growing') throw new Error('Chỉ tưới được cho ô đã gieo hạt!');
      if (pl.isWatered) throw new Error('Ô cây này đã được tưới nước và đang lớn rồi!');
      const spec = CROPS.find(c => c.key === pl.cropKey);
      pl.isWatered = true;
      pl.matureAtMs = now + (spec ? spec.growSec : 15) * 1000;
      if (Math.random() < 0.16) {
        pl.state = 'Pest';
        pl.pestPausedAtMs = now;
        message = 'Đã tưới nước — Ôi sâu xuất hiện! Bấm [E] chọn 4 đáp án bắt sâu nhé!';
      } else {
        message = `Đã tưới nước! ${spec?.nameVi || 'Cây'} bắt đầu mọc (${spec?.growSec || 15}s)!`;
      }
    } else if (action === 'cure_pest') {
      const target = vocab100.find(w => w.id === vocabId);
      const ok = target && target.word.toUpperCase() === (answerWord || '').trim().toUpperCase();
      pestSolved = Boolean(ok);
      if (ok) {
        if (pl.pestPausedAtMs && pl.matureAtMs) pl.matureAtMs += Math.max(0, now - pl.pestPausedAtMs);
        pl.pestPausedAtMs = null;
        pl.state = 'Growing';
        p.vocabProgress[target.id] = 'Mastered';
        learningWord = { ...target, mastery: 'Mastered' };
        message = `Chính xác! ${target.word} (${target.meaningVi}) — Đã bắt sạch sâu!`;
      } else {
        if (target) p.vocabProgress[target.id] = 'NeedReview';
        message = 'Chưa chính xác! Hãy thử lại nhé.';
      }
    } else if (action === 'harvest') {
      if (pl.state !== 'Harvestable') throw new Error('Cây chưa chín, hãy chờ thêm nhé!');
      const spec = CROPS.find(c => c.key === pl.cropKey);
      const cropItemId = `crop:${pl.cropKey}`;
      const addedHotbar = addToHotbar(p, cropItemId, 2);
      if (addedHotbar < 2) addToChest(p, cropItemId, 2 - addedHotbar);
      p.exp += 10;
      if (p.exp >= 100) { p.exp -= 100; p.level += 1; }
      pl.cropKey = null; pl.state = 'Empty'; pl.isWatered = false; pl.matureAtMs = null;
      const rw = vocab100[Math.floor(Math.random() * vocab100.length)];
      learningWord = { ...rw, mastery: p.vocabProgress[rw.id] || 'Unseen' };
      message = addedHotbar === 2
        ? `Thu hoạch +2 ${spec?.nameVi} vào thanh đồ 8 ô!`
        : `Túi 8 ô đã đầy — Đã cất phần dư ${spec?.nameVi} vào Rương gỗ cạnh Nhà Chính!`;
    }

    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    const snap = hydrateLocalSnapshot(p);
    return { plot: snap.plots[plotIndex], snapshot: snap, learningWord, pestSolved, message };
  },

  // SHOP: Mua xong vào thẳng Thanh 8 Ô, đầy 8 ô (64/ô) thì chặn mua!
  async buySeed(itemKey, quantity = 1) {
    if (isServerOnline) return hydrateLocalSnapshot((await apiClient.post('/api/shop/buy-seed', { itemKey, quantity })).data);
    const loc = currentLocalUser(); const p = loc.acc.profile;
    ensureStorageLayout(p);
    const spec = CROPS.find(c => c.key === itemKey);
    const targetItemId = `seed:${spec.key}`;
    if (!canAddToHotbar(p, targetItemId, quantity)) {
      throw new Error('Túi đồ 8 ô trên người đã ĐẦY (tối đa 64/ô)! Hãy lại Rương gỗ cất bớt đồ trước khi mua thêm.');
    }
    const cost = spec.seedPrice * quantity;
    if (p.gold < cost) throw new Error(`Không đủ Vàng! Cần ${cost}G.`);
    p.gold -= cost;
    addToHotbar(p, targetItemId, quantity);
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async buyCombatItem(itemKey, quantity = 1) {
    if (isServerOnline) return hydrateLocalSnapshot((await apiClient.post('/api/shop/buy-item', { itemKey, quantity })).data);
    const loc = currentLocalUser(); const p = loc.acc.profile;
    ensureStorageLayout(p);
    const spec = COMBAT_ITEMS.find(i => i.code === itemKey);
    const targetItemId = `item:${spec.code}`;
    if (!canAddToHotbar(p, targetItemId, quantity)) {
      throw new Error('Túi đồ 8 ô trên người đã ĐẦY (tối đa 64/ô)! Hãy lại Rương gỗ cất bớt đồ trước khi mua thêm.');
    }
    const cost = spec.price * quantity;
    if (p.gold < cost) throw new Error(`Không đủ Vàng! Cần ${cost}G.`);
    p.gold -= cost;
    addToHotbar(p, targetItemId, quantity);
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async sellProduce(itemKey, quantity = 1) {
    if (isServerOnline) return hydrateLocalSnapshot((await apiClient.post('/api/shop/sell-produce', { itemKey, quantity })).data);
    const loc = currentLocalUser(); const p = loc.acc.profile;
    ensureStorageLayout(p);
    const spec = CROPS.find(c => c.key === itemKey);
    const ok = consumeFromFreeStorage(p, `crop:${itemKey}`, quantity, false);
    if (!ok) throw new Error('Không đủ nông sản trong Rương/Túi để bán!');
    p.gold += spec.sellPrice * quantity;
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  // =========================================================================
  // CHUYỂN ĐỒ VẬT LÝ GIỮA 4 KHO: RƯƠNG ↔ TÚI 8 Ô ↔ 3 Ô HP ↔ 6 Ô TÚI HANG!
  // (TRỪ THẬT Ở BÊN NGUỒN, KHÔNG BAO GIỜ SAO CHÉP!)
  // =========================================================================

  async moveHotbarToChest(slotIdx, qty = null) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    if (slotIdx < 2 || slotIdx > 7) throw new Error('Không thể cất Cuốc [1] hoặc Bình Tưới [2]!');
    const slot = p.hotbarSlots[slotIdx];
    if (!slot || slot.qty <= 0) return hydrateLocalSnapshot(p);
    const amt = qty === null ? slot.qty : Math.max(1, Math.min(slot.qty, Math.floor(qty)));
    addToChest(p, slot.id, amt);
    slot.qty -= amt;
    if (slot.qty <= 0) p.hotbarSlots[slotIdx] = null;
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async moveChestToHotbar(chestIdx, qty = null, targetSlotIdx = null) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    const row = p.chestItems[chestIdx];
    if (!row || row.qty <= 0) return hydrateLocalSnapshot(p);
    const itemId = row.id;
    const reqAmt = qty === null ? row.qty : Math.max(1, Math.min(row.qty, Math.floor(qty)));
    let moved = 0;

    if (targetSlotIdx !== null && targetSlotIdx >= 2 && targetSlotIdx <= 7) {
      const target = p.hotbarSlots[targetSlotIdx];
      if (!target) {
        moved = Math.min(MAX_STACK, reqAmt);
        p.hotbarSlots[targetSlotIdx] = { id: itemId, qty: moved };
      } else if (target.id === itemId) {
        const room = MAX_STACK - target.qty;
        if (room <= 0) {
          moved = addToHotbar(p, itemId, reqAmt);
          if (moved <= 0) throw new Error('Ô này đã đầy 64 và các ô còn lại trên Thanh 8 Ô cũng đầy!');
        } else {
          const direct = Math.min(room, reqAmt);
          target.qty += direct;
          moved = direct;
          if (reqAmt > direct) moved += addToHotbar(p, itemId, reqAmt - direct);
        }
      } else {
        addToChest(p, target.id, target.qty);
        moved = Math.min(MAX_STACK, reqAmt);
        p.hotbarSlots[targetSlotIdx] = { id: itemId, qty: moved };
      }
    } else {
      moved = addToHotbar(p, itemId, reqAmt);
      if (moved <= 0) throw new Error('Thanh đồ 8 ô đã ĐẦY (64/ô)! Hãy cất bớt đồ vào rương trước.');
    }

    row.qty -= moved;
    p.chestItems = p.chestItems.filter(x => x.qty > 0);
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async quickTransferAllStacks(fromSource, itemId) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);

    if (fromSource === 'chest') {
      const totalInChest = p.chestItems.filter(x => x.id === itemId).reduce((s, x) => s + x.qty, 0);
      if (totalInChest <= 0) return { snapshot: hydrateLocalSnapshot(p), moved: 0 };
      const moved = addToHotbar(p, itemId, totalInChest);
      if (moved <= 0) throw new Error('Thanh đồ 8 ô đã ĐẦY (64/ô), không thể chuyển thêm!');
      let toRemove = moved;
      for (const row of p.chestItems) {
        if (row.id === itemId && toRemove > 0) {
          const take = Math.min(row.qty, toRemove);
          row.qty -= take; toRemove -= take;
        }
      }
      p.chestItems = p.chestItems.filter(x => x.qty > 0);
      syncTotalsFromStorage(p); writeLocalDb(loc.db);
      return { snapshot: hydrateLocalSnapshot(p), moved };
    } else {
      let moved = 0;
      for (let i = 2; i < 8; i++) {
        const s = p.hotbarSlots[i];
        if (s && s.id === itemId) {
          addToChest(p, itemId, s.qty);
          moved += s.qty;
          p.hotbarSlots[i] = null;
        }
      }
      syncTotalsFromStorage(p); writeLocalDb(loc.db);
      return { snapshot: hydrateLocalSnapshot(p), moved };
    }
  },

  async swapHotbarSlots(fromIdx, toIdx, qty = null) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    if (fromIdx < 2 || fromIdx > 7 || toIdx < 2 || toIdx > 7 || fromIdx === toIdx) return hydrateLocalSnapshot(p);
    const a = p.hotbarSlots[fromIdx];
    const b = p.hotbarSlots[toIdx];
    if (!a) return hydrateLocalSnapshot(p);
    const moveQty = qty === null ? a.qty : Math.max(1, Math.min(a.qty, Math.floor(qty)));

    if (!b) {
      p.hotbarSlots[toIdx] = { id: a.id, qty: moveQty };
      a.qty -= moveQty;
      if (a.qty <= 0) p.hotbarSlots[fromIdx] = null;
    } else if (a.id === b.id) {
      const add = Math.min(MAX_STACK - b.qty, moveQty);
      b.qty += add;
      a.qty -= add;
      if (a.qty <= 0) p.hotbarSlots[fromIdx] = null;
    } else {
      p.hotbarSlots[fromIdx] = b;
      p.hotbarSlots[toIdx] = a;
    }
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** RÚT THẬT 1 QUẢ từ Rương / Túi 8 Ô (hoặc kho tự do) -> ĐẶT VÀO Ô HP#hpIdx (TRỪ THẬT Ở NGUỒN!) */
  async moveFruitToHpSlot(source, sourceIdx, cropKey, hpIdx) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    if (hpIdx < 0 || hpIdx > 2) throw new Error('Ô HP không hợp lệ.');

    const role = ROLES[p.role] || ROLES.Farmer;
    if (role.banned?.includes(cropKey)) {
      throw new Error(`${role.nameVi} bị CẤM mang ${CROPS.find(c => c.key === cropKey)?.nameVi || cropKey} vào Hang!`);
    }
    // Kiểm tra giới hạn Bí Ngô (Sát Thủ tối đa 2)
    const testSlots = [...p.loadoutCrops];
    testSlots[hpIdx] = cropKey;
    if (role.maxPumpkins && testSlots.filter(x => x === 'pumpkin').length > role.maxPumpkins) {
      throw new Error(`${role.nameVi} chỉ được mang tối đa ${role.maxPumpkins} Bí Ngô!`);
    }

    // Trừ THẬT 1 quả từ đúng nơi người chơi chọn!
    const itemId = `crop:${cropKey}`;
    if (source === 'chest') {
      const row = p.chestItems[sourceIdx];
      if (!row || row.id !== itemId || row.qty < 1) throw new Error('Không còn quả này trong ô Rương!');
      row.qty -= 1;
      if (row.qty <= 0) p.chestItems.splice(sourceIdx, 1);
    } else if (source === 'hotbar') {
      const slot = p.hotbarSlots[sourceIdx];
      if (!slot || slot.id !== itemId || slot.qty < 1) throw new Error('Không còn quả này trên ô Túi 8 Ô!');
      slot.qty -= 1;
      if (slot.qty <= 0) p.hotbarSlots[sourceIdx] = null;
    } else {
      if (!removeOneFromFreeStorage(p, itemId)) throw new Error('Hết quả này trong kho!');
    }

    // Nếu ô HP#hpIdx đang có quả cũ -> TRẢ THẬT quả cũ về lại Rương gỗ!
    const oldKey = p.loadoutCrops[hpIdx];
    if (oldKey) addToChest(p, `crop:${oldKey}`, 1);

    p.loadoutCrops[hpIdx] = cropKey;
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** GỠ QUẢ khỏi Ô HP#hpIdx -> TRẢ THẬT +1 quả về Rương gỗ hoặc đúng ô Túi 8 Ô! */
  async removeFruitFromHpSlot(hpIdx, dest = 'chest', destSlotIdx = null) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    const oldKey = p.loadoutCrops[hpIdx];
    if (!oldKey) return hydrateLocalSnapshot(p);
    const itemId = `crop:${oldKey}`;

    if (dest === 'hotbar') {
      if (destSlotIdx !== null && destSlotIdx >= 2 && destSlotIdx <= 7) {
        const t = p.hotbarSlots[destSlotIdx];
        if (!t) p.hotbarSlots[destSlotIdx] = { id: itemId, qty: 1 };
        else if (t.id === itemId && t.qty < MAX_STACK) t.qty += 1;
        else {
          if (addToHotbar(p, itemId, 1) <= 0) throw new Error('Túi 8 Ô đã đầy! Hãy cất về Rương.');
        }
      } else if (addToHotbar(p, itemId, 1) <= 0) {
        throw new Error('Túi 8 Ô đã đầy! Hãy cất về Rương.');
      }
    } else {
      addToChest(p, itemId, 1);
    }

    p.loadoutCrops[hpIdx] = null;
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** RÚT THẬT qty VẬT PHẨM CHIẾN ĐẤU từ Rương / Túi 8 Ô -> ĐẶT VÀO Ô bagIdx (0..5) TÚI HANG! */
  async moveCombatItemToBagSlot(source, sourceIdx, itemCode, qty, bagIdx) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    if (bagIdx < 0 || bagIdx > 5) throw new Error('Ô túi chiến đấu không hợp lệ.');

    const itemId = `item:${itemCode}`;
    let available = 0;
    if (source === 'chest') available = p.chestItems[sourceIdx]?.qty || 0;
    else if (source === 'hotbar') available = p.hotbarSlots[sourceIdx]?.qty || 0;
    else available = p.backpackItems.find(b => b.itemCode === itemCode)?.quantity || 0;

    if (available <= 0) throw new Error('Vật phẩm này đã hết (x0)!');
    const reqAmt = qty === null ? available : Math.max(1, Math.min(available, Math.floor(qty)));

    // Kiểm tra xem itemCode đã nằm ở ô khác trong 6 ô Hang chưa (gộp chung 1 ô cho gọn!)
    const existingOtherIdx = p.combatBagSlots.findIndex((s, i) => i !== bagIdx && s?.code === itemCode);
    const target = p.combatBagSlots[bagIdx];

    let moved = reqAmt;
    if (target && target.code === itemCode) {
      moved = Math.min(MAX_STACK - target.qty, reqAmt);
      if (moved <= 0) throw new Error('Ô chiến đấu này đã đầy 64!');
      target.qty += moved;
    } else {
      // Nếu ô bagIdx đang có vật phẩm khác -> TRẢ THẬT vật phẩm cũ về Rương gỗ!
      if (target) addToChest(p, `item:${target.code}`, target.qty);
      // Nếu itemCode đang nằm ở ô khác trong túi Hang -> gộp nó sang ô bagIdx mới!
      let carryQty = 0;
      if (existingOtherIdx >= 0) {
        carryQty = p.combatBagSlots[existingOtherIdx].qty;
        p.combatBagSlots[existingOtherIdx] = null;
      }
      moved = Math.min(MAX_STACK - carryQty, reqAmt);
      p.combatBagSlots[bagIdx] = { code: itemCode, qty: carryQty + moved };
    }

    // Trừ THẬT số lượng đã chuyển khỏi đúng ô nguồn!
    if (source === 'chest') {
      p.chestItems[sourceIdx].qty -= moved;
      if (p.chestItems[sourceIdx].qty <= 0) p.chestItems.splice(sourceIdx, 1);
    } else if (source === 'hotbar') {
      p.hotbarSlots[sourceIdx].qty -= moved;
      if (p.hotbarSlots[sourceIdx].qty <= 0) p.hotbarSlots[sourceIdx] = null;
    } else {
      consumeFromFreeStorage(p, itemId, moved, false);
    }

    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** GỠ VẬT PHẨM khỏi Ô bagIdx (0..5) TÚI HANG -> TRẢ THẬT về Rương gỗ hoặc đúng ô Túi 8 Ô! */
  async removeCombatItemFromBagSlot(bagIdx, qty = null, dest = 'chest', destSlotIdx = null) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    const slot = p.combatBagSlots[bagIdx];
    if (!slot || slot.qty <= 0) return hydrateLocalSnapshot(p);

    const itemId = `item:${slot.code}`;
    const amt = qty === null ? slot.qty : Math.max(1, Math.min(slot.qty, Math.floor(qty)));

    if (dest === 'hotbar') {
      if (destSlotIdx !== null && destSlotIdx >= 2 && destSlotIdx <= 7) {
        const t = p.hotbarSlots[destSlotIdx];
        if (!t) p.hotbarSlots[destSlotIdx] = { id: itemId, qty: amt };
        else if (t.id === itemId && t.qty + amt <= MAX_STACK) t.qty += amt;
        else {
          const added = addToHotbar(p, itemId, amt);
          if (added < amt) throw new Error('Túi 8 Ô đã đầy! Hãy cất về Rương.');
        }
      } else {
        const added = addToHotbar(p, itemId, amt);
        if (added < amt) throw new Error('Túi 8 Ô đã đầy! Hãy cất về Rương.');
      }
    } else {
      addToChest(p, itemId, amt);
    }

    slot.qty -= amt;
    if (slot.qty <= 0) p.combatBagSlots[bagIdx] = null;
    syncTotalsFromStorage(p); writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  // MUA MỞ KHÓA 1 TRONG 4 NHÂN VẬT TẠI SHOP
  async unlockRole(roleId) {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    const spec = ROLES[roleId];
    if (!spec) throw new Error('Nhân vật không hợp lệ.');
    if (p.unlockedRoles.includes(roleId)) throw new Error(`${spec.nameVi} đã được mở khóa rồi!`);
    const cost = spec.price || 0;
    if (p.gold < cost) throw new Error(`Không đủ Vàng! Cần ${cost}G để chiêu mộ ${spec.nameVi}.`);
    p.gold -= cost;
    p.unlockedRoles.push(roleId);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async changeRole(role) {
    const loc = currentLocalUser();
    if (loc) {
      ensureStorageLayout(loc.acc.profile);
      if (!loc.acc.profile.unlockedRoles.includes(role)) {
        throw new Error(`Chưa mở khóa ${ROLES[role]?.nameVi || role}! Hãy vào Chợ Quê (Shop) mua trước.`);
      }
    }
    if (isServerOnline) return hydrateLocalSnapshot((await apiClient.put('/api/player/role', { role })).data);
    const p = loc.acc.profile;
    p.role = role;
    if (role === 'Farmer') p.scarecrowHp = 2;
    // ensureStorageLayout sẽ tự trả mọi quả bị CẤM của Role mới về lại Rương gỗ!
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** Xác thực đội hình đang lắp thật trong loadoutCrops & combatBagSlots trước khi bước vào Hang */
  async validateReadyForBattle() {
    const loc = currentLocalUser(); if (!loc) throw new Error('Chưa đăng nhập.');
    const p = loc.acc.profile; ensureStorageLayout(p);
    if (p.loadoutCrops.some(k => !k)) throw new Error('Cần lắp đủ 3 quả nông sản hợp lệ vào 3 ô HP trước khi vào Hang!');
    const check = validateRoleLoadout(p.role, p.loadoutCrops);
    if (!check.ok) throw new Error(check.msg);
    if (isServerOnline) {
      try { await apiClient.put('/api/player/loadout', { cropKeys: p.loadoutCrops, activeBagItems: p.activeBagItems }); } catch { /* ignore */ }
    }
    return hydrateLocalSnapshot(p);
  },

  async markMonsterSeen(monsterCode) {
    if (isServerOnline) { apiClient.post('/api/battle/seen-monster', { monsterCode }).catch(() => {}); return; }
    const loc = currentLocalUser();
    if (loc && !loc.acc.profile.seenMonsters.includes(monsterCode)) {
      loc.acc.profile.seenMonsters.push(monsterCode);
      writeLocalDb(loc.db);
    }
  },

  /** Dùng 1 vật phẩm trong trận -> TRỪ THẬT 1 cái trực tiếp trong combatBagSlots (hết x0 tự biến mất!) */
  async consumeCombatItem(itemCode) {
    if (isServerOnline) return hydrateLocalSnapshot((await apiClient.post('/api/battle/use-item', { itemCode })).data);
    const loc = currentLocalUser(); const p = loc.acc.profile;
    ensureStorageLayout(p);
    const idx = p.combatBagSlots.findIndex(s => s && s.code === itemCode && s.qty > 0);
    if (idx < 0) throw new Error('Hết vật phẩm này trong Túi Hang!');
    p.combatBagSlots[idx].qty -= 1;
    if (p.combatBagSlots[idx].qty <= 0) p.combatBagSlots[idx] = null;
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  /** Kết thúc trận đấu: Quả bị cắn mất (hoặc rút lui) bị XÓA HẲN khỏi loadoutCrops — KHÔNG trừ kép vào Rương/Túi! */
  async completeBattle(payload) {
    if (isServerOnline) return hydrateLocalSnapshot((await apiClient.post('/api/battle/complete', payload)).data);
    const loc = currentLocalUser(); const p = loc.acc.profile;
    ensureStorageLayout(p);
    const st = STAGES.find(s => s.id === payload.stageNumber) || STAGES[0];
    if (payload.victory) {
      let gold = st.gold;
      if (p.role === 'Farmer') gold = Math.round(gold * 1.25);
      if (payload.usedEmeraldRing) gold *= 2;
      if (payload.hasRustyKeyBonus) gold += 30;
      const exp = payload.usedEmeraldRing ? st.exp * 2 : st.exp;
      p.gold += gold;
      p.exp += exp;
      while (p.exp >= 100) { p.exp -= 100; p.level += 1; }
      if (payload.stageNumber >= p.unlockedStage && p.unlockedStage < 10) p.unlockedStage = payload.stageNumber + 1;
    }
    // 3 quả máu đã được rút vật lý vào loadoutCrops trước khi vào trận -> chỉ giữ lại ĐÚNG quả còn sống sót!
    if (Array.isArray(payload.survivingLoadout)) {
      p.loadoutCrops = [0, 1, 2].map(i => payload.survivingLoadout[i] || null);
    } else if (!payload.victory) {
      p.loadoutCrops = [null, null, null];
    }
    for (const pw of payload.practicedWords || []) {
      p.vocabProgress[pw.vocabId] = pw.isCorrect ? 'Mastered' : 'NeedReview';
    }
    syncTotalsFromStorage(p);
    writeLocalDb(loc.db);
    return hydrateLocalSnapshot(p);
  },

  async getCodexPage(page = 1, filter = 'all') {
    if (isServerOnline) return (await apiClient.get(`/api/codex/words?page=${page}&pageSize=10&filter=${filter}`)).data;
    const loc = currentLocalUser();
    const prog = loc?.acc.profile.vocabProgress || {};
    let list = vocab100.map(w => ({ ...w, mastery: prog[w.id] || 'Unseen' }));
    if (filter !== 'all') list = list.filter(w => w.mastery.toLowerCase() === filter.toLowerCase());
    const totalPages = Math.max(1, Math.ceil(list.length / 10));
    const safePage = Math.min(Math.max(1, page), totalPages);
    return { page: safePage, pageSize: 10, totalItems: list.length, totalPages, items: list.slice((safePage - 1) * 10, safePage * 10) };
  },
};
