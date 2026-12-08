// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 3] battleVfxCanvas.js — Sân Khấu 10 Màn Multi-Wave
// Render 60fps: Nền Hang HD, Hero góc 3/4 (south-east.png) bên trái, Quái lật ngang
// bên phải (chạy animation JSON pixelfx thật!), Buff/Debuff dưới chân,
// Khung chọn mục tiêu pixel sắc nét & Hoạt ảnh VFX Effect/Combat riêng cho từng đòn!
// ============================================================================
import { heroSpritePath, EFFECT_GUIDE } from '../data/gameCatalog';

// Bảng ánh xạ khóa VFX -> file trong public/assets/Effect/Combat/
// mode: 'travel' (bay từ người ra đòn -> mục tiêu) | 'impact' (bùng nổ to rõ ngay tại mục tiêu!)
export const VFX_FILES = {
  spear_thrust:     { img: '/assets/Effect/Combat/Spear-sweep/spear-sweep.png',                      json: '/assets/Effect/Combat/Spear-sweep/spear-sweep.json', rotate: -18, mode: 'impact' },
  arrow_original:   { img: '/assets/Effect/Combat/Arrow/arrow-original.png',                         grid: [4, 4], mode: 'travel' },
  arrow_green:      { img: '/assets/Effect/Combat/Arrow/arrow-toxic-green.png',                      grid: [4, 4], mode: 'travel' },
  double_slash:     { img: '/assets/Effect/Combat/Sword slash/sword-slash-arcane-violet.png',        json: '/assets/Effect/Combat/Sword slash/sword-slash-arcane-violet.json', mode: 'impact' },
  sword_pink:       { img: '/assets/Effect/Combat/Sword slash/sword-slash-neon-pink.png',            json: '/assets/Effect/Combat/Sword slash/sword-slash-neon-pink.json', mode: 'impact' },
  sword_gold:       { img: '/assets/Effect/Combat/Sword slash/sword-slash-golden-hour.png',          json: '/assets/Effect/Combat/Sword slash/sword-slash-golden-hour.json', mode: 'impact' },
  sword_slash_blue: { img: '/assets/Effect/Combat/Sword slash/sword-slash-glacial-blue.png',         json: '/assets/Effect/Combat/Sword slash/sword-slash-glacial-blue.json', mode: 'impact' },
  sword_slash_green:{ img: '/assets/Effect/Combat/Sword slash/sword-slash-toxic-green.png',          json: '/assets/Effect/Combat/Sword slash/sword-slash-toxic-green.json', mode: 'impact' },
  shield_block:     { img: '/assets/Effect/Combat/Shield/shield-block.png',                          json: '/assets/Effect/Combat/Shield/shield-block.json', mode: 'impact' },
  fireball:         { img: '/assets/Effect/Combat/Fire/fireball.png',                                json: '/assets/Effect/Combat/Fire/fireball.json', mode: 'travel' },
  fire_breath:      { img: '/assets/Effect/Combat/Fire/fire-breath.png',                             json: '/assets/Effect/Combat/Fire/fire-breath.json', mode: 'impact' },
  fire_tornado:     { img: '/assets/Effect/Combat/Fire/fire-tornado.png',                            json: '/assets/Effect/Combat/Fire/fire-tornado.json', mode: 'impact' },
  chain_lightning:  { img: '/assets/Effect/Combat/Lightning-strike/chain-lightning.png',             json: '/assets/Effect/Combat/Lightning-strike/chain-lightning.json', mode: 'impact' },
  lightning_pink:   { img: '/assets/Effect/Combat/Lightning-strike/lightning-strike-neon-pink.png',  json: '/assets/Effect/Combat/Lightning-strike/lightning-strike-neon-pink.json', mode: 'impact' },
  zap_hit:          { img: '/assets/Effect/Combat/Lightning-strike/zap-hit.png',                     json: '/assets/Effect/Combat/Lightning-strike/zap-hit.json', mode: 'impact' },
  thunderclap:      { img: '/assets/Effect/Combat/Lightning-strike/thunderclap.png',                 json: '/assets/Effect/Combat/Lightning-strike/thunderclap.json', mode: 'impact' },
  charge_up:        { img: '/assets/Effect/Combat/Lightning-strike/charge-up.png',                   json: '/assets/Effect/Combat/Lightning-strike/charge-up.json', mode: 'impact' },
  heal_aoe:         { img: '/assets/Effect/Combat/Heal/heal-aoe.png',                                json: '/assets/Effect/Combat/Heal/heal-aoe.json', mode: 'impact' },
  angel_revive:     { img: '/assets/Effect/Combat/Heal/heal-aoe.png',                                json: '/assets/Effect/Combat/Heal/heal-aoe.json', mode: 'impact' },
  ice_lance:        { img: '/assets/Effect/Combat/Frost/ice-lance.png',                              json: '/assets/Effect/Combat/Frost/ice-lance.json', mode: 'travel' },
  ice_spikes:       { img: '/assets/Effect/Combat/Frost/ice-spikes.png',                             json: '/assets/Effect/Combat/Frost/ice-spikes.json', mode: 'impact' },
  icicle_fall:      { img: '/assets/Effect/Combat/Frost/icicle-fall.png',                            json: '/assets/Effect/Combat/Frost/icicle-fall.json', mode: 'impact' },
  snowflake_burst:  { img: '/assets/Effect/Combat/Frost/snowflake-burst.png',                        json: '/assets/Effect/Combat/Frost/snowflake-burst.json', mode: 'impact' },
  blizzard_vortex:  { img: '/assets/Effect/Combat/Frost/blizzard-vortex.png',                        json: '/assets/Effect/Combat/Frost/blizzard-vortex.json', mode: 'impact' },
  arcane_missiles:  { img: '/assets/Effect/Combat/Arcane/arcane-missiles.png',                       json: '/assets/Effect/Combat/Arcane/arcane-missiles.json', mode: 'travel' },
  arcane_beam:      { img: '/assets/Effect/Combat/Arcane/arcane-beam.png',                           json: '/assets/Effect/Combat/Arcane/arcane-beam.json', mode: 'travel' },
  arcane_beam_gold: { img: '/assets/Effect/Combat/Arcane/arcane-beam-golden-hour.png',               json: '/assets/Effect/Combat/Arcane/arcane-beam-golden-hour.json', mode: 'impact' },
  arcane_beam_pink: { img: '/assets/Effect/Combat/Arcane/arcane-beam-neon-pink.png',                 json: '/assets/Effect/Combat/Arcane/arcane-beam-neon-pink.json', mode: 'travel' },
  ground_slam:      { img: '/assets/Effect/Combat/Ground-slam/ground-slam.png',                      json: '/assets/Effect/Combat/Ground-slam/ground-slam.json', mode: 'impact' },
  small_explosion:  { img: '/assets/Effect/Combat/Explosion/small-explosion.png',                    json: '/assets/Effect/Combat/Explosion/small-explosion.json', mode: 'impact' },
  nuke:             { img: '/assets/Effect/Combat/Nuke/nuke.png',                                    json: '/assets/Effect/Combat/Nuke/nuke.json', mode: 'impact' },
  smoke_bomb:       { img: '/assets/Effect/Combat/Smoke/smoke-bomb.png',                             json: '/assets/Effect/Combat/Smoke/smoke-bomb.json', mode: 'impact' },
  implosion:        { img: '/assets/Effect/Combat/Implosion/implosion.png',                          json: '/assets/Effect/Combat/Implosion/implosion.json', mode: 'impact' },
  meteor:           { img: '/assets/Effect/Combat/Fire/meteor.png',                                  json: '/assets/Effect/Combat/Fire/meteor.json', mode: 'travel' },
  meteor_green:     { img: '/assets/Effect/Combat/Fire/meteor-toxic-green.png',                      json: '/assets/Effect/Combat/Fire/meteor-toxic-green.json', mode: 'travel' },
  meteor_purple:    { img: '/assets/Effect/Combat/Fire/meteor-arcane-violet.png',                    json: '/assets/Effect/Combat/Fire/meteor-arcane-violet.json', mode: 'travel' },
  toxic_puddle:     { img: '/assets/Effect/Combat/Toxic/toxic-puddle.png',                           grid: [4, 2], mode: 'impact' },
  rain_blue:        { img: '/assets/Effect/Combat/Rain/rain-glacial-blue.png',                       json: '/assets/Effect/Combat/Rain/rain-glacial-blue.json', mode: 'impact' },
  coin_spin:        { img: '/assets/Effect/Combat/Coin/coin-spin.png',                               json: '/assets/Effect/Combat/Coin/coin-spin.json', mode: 'impact' },
};

const imgPool = new Map();
const jsonPool = new Map();

function loadImg(src) {
  if (!src) return null;
  if (!imgPool.has(src)) {
    const im = new Image();
    im.src = src;
    imgPool.set(src, im);
  }
  const im = imgPool.get(src);
  return im.complete && im.naturalWidth > 0 ? im : null;
}

function loadJsonFrames(src) {
  if (!src) return null;
  if (!jsonPool.has(src)) {
    jsonPool.set(src, { loading: true, frames: null });
    fetch(src).then(r => r.json()).then(d => {
      jsonPool.set(src, { loading: false, frames: Array.isArray(d.frames) ? d.frames : [] });
    }).catch(() => jsonPool.set(src, { loading: false, frames: [] }));
  }
  return jsonPool.get(src)?.frames || null;
}

const effectIconByKey = Object.fromEntries(EFFECT_GUIDE.map(e => [e.key, e.icon]));

/** Nạp trước toàn bộ sprite VFX & icon Buff/Debuff ngay khi vào Hang (không bao giờ mất hiệu ứng đòn đầu!) */
export function preloadBattleVfx() {
  Object.values(VFX_FILES).forEach(def => {
    loadImg(def.img);
    if (def.json) loadJsonFrames(def.json);
  });
  EFFECT_GUIDE.forEach(ef => loadImg(ef.icon));
}

/** Trả về danh sách mã hiệu ứng đang hoạt động dưới chân 1 con quái */
export function getMonsterEffectKeys(m) {
  const mEffects = [];
  if (m.taunt) mEffects.push('taunt');
  if (m.stealth) mEffects.push('stealth');
  if (m.armor > 0) mEffects.push('shield');
  if (m.thorns) mEffects.push('thorns_buff');
  if (m.healer) mEffects.push('regen');
  if (m.burning) mEffects.push('burning');
  if (m.frozen) mEffects.push('frozen');
  if (m.acid) mEffects.push('acid');
  if (m.paralyzed) mEffects.push('paralyzed');
  if (m.stunned) mEffects.push('stunned');
  if (m.armorBroken) mEffects.push('armor_break');
  if (m.boss && m.hp <= 10) mEffects.push('cursed');
  return mEffects;
}

/** Tính vùng bấm (hitbox) của mọi icon Buff/Debuff dưới chân Hero & Quái để click mở popup giải thích! */
export function getStatusIconHitboxes(w, h, state) {
  const boxes = [];
  const sz = 22;
  const gap = 4;

  const pushRow = (cx, y, keys, ownerName) => {
    if (!keys || !keys.length) return;
    const totalW = keys.length * sz + (keys.length - 1) * gap;
    keys.forEach((k, i) => {
      boxes.push({
        x: cx - totalW / 2 + i * (sz + gap) - 2,
        y: y - 2,
        w: sz + 4,
        h: sz + 4,
        key: k,
        ownerName,
      });
    });
  };

  // Hitbox dưới chân Hero
  const hx = w * 0.28 + (state.heroLungePx || 0);
  const hy = h * 0.62;
  const heroSize = Math.min(78, h * 0.28);
  pushRow(hx, hy + heroSize * 0.62, state.heroEffects || [], 'Anh Hùng');

  // Hitbox dưới chân từng Quái đang sống
  const positions = getMonsterPositions((state.monsters || []).length, w, h);
  (state.monsters || []).forEach((m, idx) => {
    if (!m.alive) return;
    const pos = positions[idx] || { x: w * 0.7, y: hy };
    const mx = pos.x - (m.lungePx || 0);
    const mSize = m.boss ? Math.min(126, h * 0.44) : Math.min(76, h * 0.27);
    pushRow(mx, pos.y + mSize * 0.58, getMonsterEffectKeys(m), m.name);
  });

  return boxes;
}

/** Tính tọa độ (x, y) cho từng quái bên phải sân đấu để đứng vững trên nền hang (không chạm rìa đen) */
export function getMonsterPositions(count, w, h) {
  const baseY = h * 0.62;
  if (count === 1) return [{ x: w * 0.70, y: baseY }];
  if (count === 2) return [{ x: w * 0.61, y: baseY - 12 }, { x: w * 0.77, y: baseY + 14 }];
  if (count === 3) return [{ x: w * 0.56, y: baseY - 16 }, { x: w * 0.69, y: baseY + 14 }, { x: w * 0.81, y: baseY - 8 }];
  return [
    { x: w * 0.54, y: baseY - 20 }, { x: w * 0.65, y: baseY + 18 },
    { x: w * 0.75, y: baseY - 16 }, { x: w * 0.84, y: baseY + 14 }
  ];
}

/** Vẽ 1 frame Sân Khấu Chiến Đấu lên Canvas 2D */
export function renderBattleCanvas(ctx, w, h, state, nowMs) {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, w, h);

  // 1. Nền hang HD riêng của từng màn (phóng phủ tỉ lệ chuẩn cover — tuyệt đối không bóp méo ảnh!)
  const bg = loadImg(state.bgSrc);
  if (bg) {
    const scale = Math.max(w / bg.naturalWidth, h / bg.naturalHeight);
    const dw = bg.naturalWidth * scale;
    const dh = bg.naturalHeight * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.drawImage(bg, dx, dy, dw, dh);
    ctx.fillStyle = 'rgba(18, 11, 7, 0.18)';
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#2a1d15';
    ctx.fillRect(0, 0, w, h);
  }

  // 2. HERO (Bên trái trên nền hang — hướng south-east.png nhìn 3/4 sang phải thấy rõ mặt & vũ khí!)
  const hx = w * 0.28 + (state.heroLungePx || 0);
  const hy = h * 0.62;
  const heroBob = Math.sin(nowMs / 260) * 2.5;
  const heroSize = Math.min(78, h * 0.28); // Tỉ lệ nhỏ gọn cân đối với môi trường!

  // Bóng đổ mềm dưới chân Hero
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(hx, hy + heroSize * 0.48, heroSize * 0.42, heroSize * 0.13, 0, 0, Math.PI * 2);
  ctx.fill();

  const heroImg = loadImg(heroSpritePath(state.role, 'south-east'));
  if (heroImg) {
    ctx.save();
    if (state.heroFlashUntil > nowMs) ctx.filter = 'brightness(2.5) saturate(2)';
    ctx.drawImage(heroImg, hx - heroSize / 2, hy - heroSize / 2 + heroBob, heroSize, heroSize);
    ctx.restore();
  }

  // Nếu là Nông Dân & Bù Nhìn Rơm còn HP -> vẽ Bù Nhìn đứng che ngay trước mặt
  if (state.role === 'Farmer' && state.scarecrowHp > 0) {
    ctx.fillStyle = '#e0a94c';
    ctx.fillRect(hx + heroSize * 0.52, hy - 8, 18, 34);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`BN:${state.scarecrowHp}`, hx + heroSize * 0.52 + 9, hy - 14);
  }

  // CHỈ HIỂN THỊ ICON BUFF / DEBUFF NGAY DƯỚI CHÂN HERO (đúng yêu cầu!)
  drawStatusRow(ctx, hx, hy + heroSize * 0.62, state.heroEffects || []);

  // 3. ĐỘI HÌNH QUÁI VẬT (Bên phải — lật ngang scale(-1,1) nhìn sang trái về phía Hero!)
  const positions = getMonsterPositions(state.monsters.length, w, h);
  state.monsters.forEach((m, idx) => {
    if (!m.alive) return;
    const pos = positions[idx] || { x: w * 0.72, y: hy };
    const mx = pos.x - (m.lungePx || 0);
    const my = pos.y;
    const mSize = m.boss ? Math.min(126, h * 0.44) : Math.min(76, h * 0.27);
    const bob = Math.sin(nowMs / 240 + idx * 1.4) * (m.flying ? 7 : 2.5);

    // Bóng đổ dưới chân Quái
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(mx, my + mSize * 0.45, mSize * 0.42, mSize * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tâm ngắm chọn mục tiêu 100% PIXEL (khung góc vàng nhấp nháy — KHÔNG vòng tròn mịn!)
    if (idx === state.targetIdx) {
      drawPixelTargetBrackets(ctx, mx, my + bob, mSize * 0.56, mSize * 0.56, nowMs);
    }

    // Vẽ sprite Quái (chạy animation JSON pixelfx nếu có, hoặc ảnh tĩnh 1 frame)
    const mImg = loadImg(m.img);
    const frames = m.json ? loadJsonFrames(m.json) : null;
    if (mImg) {
      ctx.save();
      ctx.translate(mx, my + bob);
      ctx.scale(-1, 1); // Lật ngang nhìn sang trái đối mặt Hero!
      if (m.stealth) ctx.globalAlpha = 0.28; // Bóng Ma tàng hình mờ ảo
      if (m.flashUntil > nowMs) ctx.filter = 'brightness(3)';

      if (frames && frames.length > 0) {
        const fi = Math.floor(nowMs / 45) % frames.length;
        const fr = frames[fi].frame;
        ctx.drawImage(mImg, fr.x, fr.y, fr.w, fr.h, -mSize * 0.65, -mSize * 0.6, mSize * 1.3, mSize * 1.2);
      } else {
        ctx.drawImage(mImg, -mSize / 2, -mSize / 2, mSize, mSize);
      }
      ctx.restore();
    }

    // Thanh HP + Đồng hồ lượt [Xt] trên đầu quái
    const barW = m.boss ? 96 : 64;
    const barY = my - mSize * 0.58;
    ctx.fillStyle = '#24140d';
    ctx.fillRect(mx - barW / 2 - 2, barY - 2, barW + 4, 10);
    ctx.fillStyle = m.boss ? '#f97316' : '#e04646';
    ctx.fillRect(mx - barW / 2, barY, Math.max(0, barW * (m.hp / m.maxHp)), 6);

    ctx.fillStyle = '#fff4d2';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${m.hp}/${m.maxHp}  [${m.timer}t]`, mx, barY - 6);

    // CHỈ HIỂN THỊ ICON HIỆU ỨNG DƯỚI CHÂN QUÁI (đồng bộ 100% với getStatusIconHitboxes để click xem giải thích!)
    drawStatusRow(ctx, mx, my + mSize * 0.58, getMonsterEffectKeys(m));
  });

  // 4. PHÁT HIỆU ỨNG VFX CHIẾN ĐẤU THẬT TỪ Effect/Combat/ (bùng nổ to rõ, giữ đúng tỉ lệ khung hình!)
  (state.activeVfx || []).forEach((fx) => {
    const progress = (nowMs - fx.startMs) / fx.durationMs;
    if (progress < 0 || progress > 1) return;
    const def = VFX_FILES[fx.vfxKey] || VFX_FILES.fireball;
    const im = loadImg(def.img);
    if (!im) return;

    // Hiệu ứng 'impact' bùng nổ trực tiếp tại mục tiêu (toX, toY); 'travel' bay vút từ nguồn tới mục tiêu!
    const isImpact = def.mode === 'impact';
    const x = isImpact ? fx.toX : (fx.fromX + (fx.toX - fx.fromX) * progress);
    const y = isImpact ? fx.toY : (fx.fromY + (fx.toY - fx.fromY) * progress);
    const size = Math.max(135, fx.size || 150);

    ctx.save();
    ctx.translate(x, y);
    if (fx.flip) ctx.scale(-1, 1);
    if (def.rotate) ctx.rotate((def.rotate * Math.PI) / 180);

    if (def.json) {
      const frames = loadJsonFrames(def.json);
      if (frames && frames.length > 0) {
        const fi = Math.min(frames.length - 1, Math.floor(progress * frames.length));
        const fr = frames[fi].frame;
        const aspect = fr.w / Math.max(1, fr.h);
        const dw = aspect >= 1 ? size * 1.15 : size * aspect;
        const dh = aspect >= 1 ? (size * 1.15) / aspect : size;
        ctx.drawImage(im, fr.x, fr.y, fr.w, fr.h, -dw / 2, -dh / 2, dw, dh);
      }
    } else if (def.grid) {
      const [cols, rows] = def.grid;
      const total = cols * rows;
      const fi = Math.min(total - 1, Math.floor(progress * total));
      const fw = im.naturalWidth / cols;
      const fh = im.naturalHeight / rows;
      ctx.drawImage(im, (fi % cols) * fw, Math.floor(fi / cols) * fh, fw, fh, -size / 2, -size / 2, size, size);
    } else {
      ctx.drawImage(im, -size / 2, -size / 2, size, size);
    }
    ctx.restore();
  });

  // 5. SỐ SÁT THƯƠNG / CHỮ NỔI BAY LÊN
  (state.popTexts || []).forEach((pt) => {
    const p = (nowMs - pt.startMs) / 950;
    if (p < 0 || p > 1) return;
    ctx.save();
    ctx.globalAlpha = 1 - p;
    ctx.font = 'bold 18px Silkscreen, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#1b0e06';
    ctx.fillText(pt.text, pt.x + 2, pt.y - p * 38 + 2);
    ctx.fillStyle = pt.color || '#ffe066';
    ctx.fillText(pt.text, pt.x, pt.y - p * 38);
    ctx.restore();
  });
}

function drawStatusRow(ctx, cx, y, keys) {
  if (!keys.length) return;
  const sz = 22;
  const gap = 4;
  const totalW = keys.length * sz + (keys.length - 1) * gap;
  keys.forEach((k, i) => {
    const im = loadImg(effectIconByKey[k]);
    const x = cx - totalW / 2 + i * (sz + gap);
    ctx.fillStyle = 'rgba(28,18,12,0.88)';
    ctx.fillRect(x - 1, y - 1, sz + 2, sz + 2);
    ctx.strokeStyle = '#d9a44b';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 1, y - 1, sz + 2, sz + 2);
    if (im) ctx.drawImage(im, x, y, sz, sz);
  });
}

function drawPixelTargetBrackets(ctx, cx, cy, hw, hh, nowMs) {
  const pulse = Math.sin(nowMs / 150) > 0 ? '#ffe066' : '#ff6b6b';
  ctx.fillStyle = pulse;
  const L = 12, T = 3;
  // 4 góc vuông pixel sắc nét tuyệt đối
  ctx.fillRect(cx - hw, cy - hh, L, T); ctx.fillRect(cx - hw, cy - hh, T, L);
  ctx.fillRect(cx + hw - L, cy - hh, L, T); ctx.fillRect(cx + hw - T, cy - hh, T, L);
  ctx.fillRect(cx - hw, cy + hh - T, L, T); ctx.fillRect(cx - hw, cy + hh - L, T, L);
  ctx.fillRect(cx + hw - L, cy + hh - T, L, T); ctx.fillRect(cx + hw - T, cy + hh - L, T, L);
}
