// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] BattleStageView.jsx — Võ Đài 10 Màn Multi-Wave
// - Đồng bộ hóa trạng thái HP / Quái / Wave bằng Ref song song State (diệt 100% lỗi React 18 batching!).
// - Chỉ THUA khi CẢ 3 QUẢ MÁU đều về 0 HP; quả nào về 0 HP bị tiêu hao thật khỏi kho Nông Trại!
// - Khay chữ cái xáo trộn Pixel + Độ khó tăng theo 10 Màn (Màn 7-10 thêm chữ nhiễu & giới hạn 45-50s).
// - Dùng vật phẩm hạ quái cuối -> Chuyển đợt / CHIẾN THẮNG NGAY LẬP TỨC không chờ lượt!
// ============================================================================
import React, { useEffect, useRef, useState, useCallback } from 'react';
import vocab100 from '../data/vocab_100.json';
import { CROPS, ROLES, COMBAT_ITEMS, MONSTER_DEFS, STAGES, EFFECT_GUIDE, getEffectiveCropHp } from '../data/gameCatalog';
import { renderBattleCanvas, getMonsterPositions, getStatusIconHitboxes, preloadBattleVfx } from '../game/battleVfxCanvas';
import { soundFx } from '../game/soundFx';

/** Hiển thị chuỗi số nguyên bằng ảnh Pixel thật trong public/assets/UI/Numbers/ */
function PixelNumber({ value, height = '1.35rem' }) {
  const digits = String(Math.max(0, Math.floor(value))).split('');
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.08rem' }}>
      {digits.map((d, i) => (
        <img key={i} src={`/assets/UI/Numbers/${d}.png`} alt={d} style={{ height, width: 'auto' }} />
      ))}
    </span>
  );
}

/** Thời gian cơ bản theo độ khó Màn (Màn 1-6: 60s, Màn 7-8: 50s, Màn 9-10: 45s) */
function getStageBaseTimer(stageId) {
  if (stageId >= 9) return 45;
  if (stageId >= 7) return 50;
  return 60;
}

/** Tạo khay chữ cái xáo trộn (Fisher-Yates). Màn Khó 7-8 thêm 1 chữ nhiễu, Siêu khó 9-10 thêm 2 chữ nhiễu! */
function buildScrambledTiles(word, role, stageId) {
  const chars = (word || '').toUpperCase().split('');
  const decoyCount = stageId >= 9 ? 2 : (stageId >= 7 ? 1 : 0);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const decoys = [];
  for (let d = 0; d < decoyCount; d++) {
    const ch = alphabet[Math.floor(Math.random() * alphabet.length)];
    decoys.push({ id: `decoy_${d}_${ch}`, ch, used: false, isDecoy: true });
  }

  const tiles = [
    ...chars.map((ch, idx) => ({ id: `${idx}_${ch}`, ch, used: false, isDecoy: false })),
    ...decoys,
  ];
  for (let i = tiles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  if (new Set(chars).size > 1 && tiles.map(t => t.ch).join('').startsWith(chars.join(''))) {
    const swapIdx = tiles.findIndex(t => t.ch !== tiles[0].ch);
    if (swapIdx > 0) [tiles[0], tiles[swapIdx]] = [tiles[swapIdx], tiles[0]];
  }

  const filled = [];
  // Xạ Thủ tự mở sẵn chữ cái đầu tiên từ khay chữ cái xáo trộn
  if (role === 'Ranger' && chars.length > 0) {
    const t = tiles.find(x => !x.used && x.ch === chars[0]);
    if (t) {
      t.used = true;
      filled.push({ ch: t.ch, tileId: t.id });
    }
  }
  return { tiles, filled };
}

/** Tạo 1 con quái sống từ mã trong MONSTER_DEFS */
function spawnMonster(code, uid) {
  const def = MONSTER_DEFS[code] || MONSTER_DEFS.slime;
  return {
    uid, code: def.code, name: def.name, img: def.img, json: def.json, vfx: def.vfx,
    hp: def.hp, maxHp: def.hp, timer: def.timer, maxTimer: def.timer, dmg: def.dmg,
    armor: def.armor || 0, taunt: !!def.taunt, stealth: !!def.stealth, flying: !!def.flying,
    thorns: !!def.thorns, poison: !!def.poison, burn: !!def.burn, cutSec: def.cutSec || 0,
    lifesteal: !!def.lifesteal, bomb: !!def.bomb, blind: !!def.blind,
    pierceScarecrow: !!def.pierceScarecrow, healer: !!def.healer, hideChar: !!def.hideChar,
    boss: !!def.boss, alive: true, flashUntil: 0, lungePx: 0, acid: false, burning: false,
    frozen: false, triggered70: false, triggered35: false, bossRot: 0,
  };
}

export default function BattleStageView({
  snapshot, stageNumber, loadoutCrops, activeBagCodes,
  onMarkSeen, onConsumeItem, onCompleteBattle, onRetreat
}) {
  const stage = STAGES.find(s => s.id === stageNumber) || STAGES[0];
  const roleDef = ROLES[snapshot.role] || ROLES.Farmer;
  const stageBaseSec = getStageBaseTimer(stage.id);

  // Khởi tạo 3 Quả Máu + Ref đồng bộ tuyệt đối (KHÔNG BAO GIỜ BỊ LỖI CHẾT OAN DO REACT BATCHING!)
  const initialFruits = loadoutCrops.map((k, idx) => {
    const hp = getEffectiveCropHp(snapshot.role, k);
    return { idx, key: k, hp, maxHp: hp };
  });
  const [fruits, setFruits] = useState(initialFruits);
  const fruitsRef = useRef(initialFruits);

  const initScarecrow = snapshot.role === 'Farmer' ? 2 : 0;
  const [scarecrowHp, setScarecrowHp] = useState(initScarecrow);
  const scarecrowRef = useRef(initScarecrow);

  const [waveIdx, setWaveIdx] = useState(0);
  const waveIdxRef = useRef(0);

  const initMonsters = stage.waves[0].map((c, i) => spawnMonster(c, `w0_${i}`));
  const [monsters, setMonsters] = useState(initMonsters);
  const monstersRef = useRef(initMonsters);
  const [targetIdx, setTargetIdx] = useState(0);

  const syncFruits = (next) => { fruitsRef.current = next; setFruits(next); };
  const syncScarecrow = (val) => { scarecrowRef.current = val; setScarecrowHp(val); };
  const syncMonsters = (next) => { monstersRef.current = next; setMonsters(next); };

  // Chọn từ vựng phân tầng độ khó theo Màn 1..10 (Dễ -> Trung bình -> Khó -> Siêu khó!)
  const usedIdsRef = useRef(new Set());
  const pickNextWord = useCallback(() => {
    const unused = vocab100.filter(w => !usedIdsRef.current.has(w.id));
    const base = unused.length ? unused : vocab100;
    let tierPool = base;
    if (stage.id <= 3)      tierPool = base.filter(w => w.word.length <= 5);
    else if (stage.id <= 6) tierPool = base.filter(w => w.word.length >= 5 && w.word.length <= 7);
    else if (stage.id <= 8) tierPool = base.filter(w => w.word.length >= 6 && w.word.length <= 9);
    else                    tierPool = base.filter(w => w.word.length >= 7);
    const list = tierPool.length ? tierPool : base;
    const w = list[Math.floor(Math.random() * list.length)];
    usedIdsRef.current.add(w.id);
    return w;
  }, [stage.id]);

  const [wordObj, setWordObj] = useState(() => pickNextWord());
  const [letterTiles, setLetterTiles] = useState([]);
  const [filledSlots, setFilledSlots] = useState([]);
  const typed = filledSlots.map(s => s.ch).join('');
  const [timeLeft, setTimeLeft] = useState(stageBaseSec);
  const [turnMaxSec, setTurnMaxSec] = useState(stageBaseSec);
  const [timerFrozen, setTimerFrozen] = useState(false);
  const [showVnHint, setShowVnHint] = useState(false);

  // Trạng thái chiến thuật & Buff/Debuff (kèm Ref đồng bộ cho các hàm async!)
  const [combo, setCombo] = useState(0);
  const [holyShield, setHolyShield] = useState(0);
  const holyShieldRef = useRef(0);
  const syncHolyShield = (v) => { holyShieldRef.current = v; setHolyShield(v); };

  const [dmgMult, setDmgMult] = useState(1);
  const [immuneTurns, setImmuneTurns] = useState(0);
  const immuneTurnsRef = useRef(0);
  const syncImmune = (v) => { immuneTurnsRef.current = v; setImmuneTurns(v); };

  const [thornTurns, setThornTurns] = useState(0);
  const thornTurnsRef = useRef(0);
  const syncThorn = (v) => { thornTurnsRef.current = v; setThornTurns(v); };

  const [heroPoison, setHeroPoison] = useState(false);
  const heroPoisonRef = useRef(false);
  const syncPoison = (v) => { heroPoisonRef.current = v; setHeroPoison(v); };

  const [heroBurn, setHeroBurn] = useState(false);
  const heroBurnRef = useRef(false);
  const syncBurn = (v) => { heroBurnRef.current = v; setHeroBurn(v); };

  const [heroChilled, setHeroChilled] = useState(false);

  const [clueBlind, setClueBlind] = useState(false);
  const [obscuredIdx, setObscuredIdx] = useState(-1);
  const [usedBlitzBonus, setUsedBlitzBonus] = useState(false);
  const [firstHitWave, setFirstHitWave] = useState(true);
  const [usedEmeraldRing, setUsedEmeraldRing] = useState(false);
  const usedEmeraldRef = useRef(false);

  const [combatLog, setCombatLog] = useState(
    `Màn ${stage.id} (${stage.tier}) bắt đầu! Ghép từ tiếng Anh & bấm Enter để tung chiêu!`
  );

  // UI Popups & Kết quả trận đấu
  const [bagOpen, setBagOpen] = useState(false);
  const [bagHover, setBagHover] = useState('Rê chuột vào vật phẩm để xem kỹ năng!');
  const [rolePopup, setRolePopup] = useState(false);
  const [effectPopup, setEffectPopup] = useState(null);     // { effectObj, ownerName } khi click icon hiệu ứng!
  const [retreatConfirm, setRetreatConfirm] = useState(false); // Xác nhận rút lui giữa trận (mất tất cả 3 quả!)
  const [seenLocal, setSeenLocal] = useState(() => new Set(snapshot.seenMonsters || []));
  const [newMonsterQueue, setNewMonsterQueue] = useState([]);
  const [practiced, setPracticed] = useState([]);
  const practicedRef = useRef([]);
  const recordWord = (entry) => {
    const next = [...practicedRef.current, entry];
    practicedRef.current = next;
    setPracticed(next);
  };

  const [outcome, setOutcome] = useState(null);
  const outcomeRef = useRef(null);
  const [summaryPage, setSummaryPage] = useState(1);
  const [busyTurn, setBusyTurn] = useState(false);

  // Canvas & VFX Refs (60fps mượt)
  const canvasRef = useRef(null);
  const vfxRef = useRef([]);
  const popTextRef = useRef([]);
  const heroAnimRef = useRef({ lungePx: 0, flashUntil: 0 });
  const liveStateRef = useRef({});

  // Danh sách quả đã BỊ CẮN MẤT (hp < maxHp) -> mất luôn khỏi kho; quả còn nguyên vẹn (hp === maxHp) -> giữ lại dùng tiếp!
  const getConsumedCrops = () => fruitsRef.current.filter(f => f.hp < f.maxHp).map(f => f.key);
  const getKeptCrops = () => fruitsRef.current.filter(f => f.hp >= f.maxHp).map(f => f.key);

  // Danh sách vật phẩm thực sự đang có trong 6 ô Túi Hang vật lý (hết x0 tự biến mất ngay!)
  const liveBagSlots = (snapshot.combatBagSlots || []).filter(s => s && s.qty > 0);
  const liveBagCodes = liveBagSlots.map(s => s.code);

  // Preload toàn bộ sprite hiệu ứng Băng / Lửa / Điện / Độc ngay khi vào trận!
  useEffect(() => {
    preloadBattleVfx();
  }, []);

  // Kiểm tra quái mới chưa từng gặp ở mỗi đợt để bật Popup Cuộn Giấy đúng 1 lần
  useEffect(() => {
    const fresh = [];
    monstersRef.current.forEach(m => {
      if (!seenLocal.has(m.code) && !fresh.some(f => f.code === m.code)) {
        fresh.push(MONSTER_DEFS[m.code]);
      }
    });
    if (fresh.length) setNewMonsterQueue(fresh);
  }, [waveIdx]);

  // Sinh khay chữ cái xáo trộn mỗi khi đổi từ
  useEffect(() => {
    const { tiles, filled } = buildScrambledTiles(wordObj?.word, snapshot.role, stage.id);
    setLetterTiles(tiles);
    setFilledSlots(filled);
    setShowVnHint(snapshot.role === 'Mage' && combo >= 2);
  }, [wordObj, snapshot.role, stage.id]);

  // Chọn 1 chữ từ khay xáo trộn -> xếp vào ô đáp án
  const handlePickTile = (tileId) => {
    if (busyTurn || outcomeRef.current || newMonsterQueue.length > 0) return;
    if (filledSlots.length >= wordObj.word.length) return;
    const tile = letterTiles.find(t => t.id === tileId && !t.used);
    if (!tile) return;
    setLetterTiles(prev => prev.map(t => (t.id === tileId ? { ...t, used: true } : t)));
    setFilledSlots(prev => [...prev, { ch: tile.ch, tileId: tile.id }]);
    soundFx.keyClick();
  };

  // Bấm vào ô đáp án đã điền -> trả chữ về lại khay
  const handleRemoveSlot = (slotIdx) => {
    if (busyTurn || outcomeRef.current || !filledSlots[slotIdx]) return;
    const removed = filledSlots[slotIdx];
    setFilledSlots(prev => prev.filter((_, i) => i !== slotIdx));
    setLetterTiles(prev => prev.map(t => (t.id === removed.tileId ? { ...t, used: false } : t)));
    soundFx.keyClick();
  };

  const handleClearSlots = () => {
    if (busyTurn || outcomeRef.current) return;
    setFilledSlots([]);
    setLetterTiles(prev => prev.map(t => ({ ...t, used: false })));
    soundFx.keyClick();
  };

  const handleReshuffleTiles = () => {
    if (busyTurn || outcomeRef.current) return;
    setLetterTiles(prev => {
      const next = [...prev];
      for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
      }
      return next;
    });
    soundFx.keyClick();
  };

  const applyExactPrefix = (prefixStr) => {
    const targetChars = prefixStr.toUpperCase().split('');
    const nextTiles = letterTiles.map(t => ({ ...t, used: false }));
    const nextFilled = [];
    for (const ch of targetChars) {
      const t = nextTiles.find(x => !x.used && x.ch === ch);
      if (t) { t.used = true; nextFilled.push({ ch: t.ch, tileId: t.id }); }
    }
    setLetterTiles(nextTiles);
    setFilledSlots(nextFilled);
  };

  const getStageCoords = () => {
    const cvs = canvasRef.current;
    const w = cvs?.width || 800;
    const h = cvs?.height || 300;
    return { w, h, hx: w * 0.28, hy: h * 0.62 };
  };

  const spawnVfx = (vfxKey, fromX, fromY, toX, toY, durationMs = 560, size = 115, flip = false) => {
    vfxRef.current.push({ vfxKey, fromX, fromY, toX, toY, startMs: performance.now(), durationMs, size, flip });
  };
  const spawnPopText = (text, x, y, color = '#ffe066') => {
    popTextRef.current.push({ text, x, y, color, startMs: performance.now() });
  };

  // Đồng bộ toàn bộ 24 Buff & Debuff hiển thị trực quan dưới chân Hero!
  const heroEffects = [];
  if (snapshot.role === 'Farmer' && scarecrowHp > 0) heroEffects.push('divine_guard');
  if (holyShield > 0) heroEffects.push('shield');
  if (thornTurns > 0) heroEffects.push('thorns_buff');
  if (dmgMult > 1 || (snapshot.role === 'Assassin' && firstHitWave)) heroEffects.push('atk_boost');
  if (snapshot.role === 'Ranger' && loadoutCrops.includes('carrot')) heroEffects.push('crit_up');
  if (snapshot.role === 'Assassin' && !usedBlitzBonus) heroEffects.push('swiftness');
  if (snapshot.role === 'Mage') heroEffects.push('element_boost');
  if (snapshot.role === 'Farmer' || usedEmeraldRing) heroEffects.push('lucky_boost');
  if (immuneTurns > 0) heroEffects.push('immunity');
  if (timerFrozen) heroEffects.push('time_freeze');
  if (heroBurn) heroEffects.push('burning');
  if (heroPoison) heroEffects.push('poison');
  if (heroChilled) heroEffects.push('slowed');
  if (clueBlind) heroEffects.push('blind');
  if (obscuredIdx >= 0) heroEffects.push('hidden_char');

  liveStateRef.current = {
    bgSrc: stage.bg, role: snapshot.role, scarecrowHp, monsters, targetIdx, heroEffects,
    heroLungePx: heroAnimRef.current.lungePx, heroFlashUntil: heroAnimRef.current.flashUntil,
    activeVfx: vfxRef.current, popTexts: popTextRef.current,
  };

  // Vòng lặp vẽ Canvas 60fps (có làm mượt lungePx giật lùi khi đánh!)
  useEffect(() => {
    let rafId;
    const loop = (now) => {
      const cvs = canvasRef.current;
      if (cvs) {
        const rect = cvs.getBoundingClientRect();
        if (cvs.width !== Math.floor(rect.width) || cvs.height !== Math.floor(rect.height)) {
          cvs.width = Math.max(320, Math.floor(rect.width));
          cvs.height = Math.max(180, Math.floor(rect.height));
        }
        heroAnimRef.current.lungePx *= 0.84;
        if (Math.abs(heroAnimRef.current.lungePx) < 0.4) heroAnimRef.current.lungePx = 0;

        vfxRef.current = vfxRef.current.filter(v => now - v.startMs <= v.durationMs + 40);
        popTextRef.current = popTextRef.current.filter(p => now - p.startMs <= 980);
        liveStateRef.current.activeVfx = vfxRef.current;
        liveStateRef.current.popTexts = popTextRef.current;
        liveStateRef.current.heroLungePx = heroAnimRef.current.lungePx;
        liveStateRef.current.heroFlashUntil = heroAnimRef.current.flashUntil;
        renderBattleCanvas(cvs.getContext('2d'), cvs.width, cvs.height, liveStateRef.current, now);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Bộ đếm thời gian (tạm dừng khi mở Popup Quái mới / Xem hiệu ứng / Role / Hỏi rút lui / Đóng băng)
  useEffect(() => {
    if (outcome || newMonsterQueue.length > 0 || busyTurn || timerFrozen || effectPopup || rolePopup || retreatConfirm) return;
    const id = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 0.1) {
          clearInterval(id);
          handleWrongOrTimeout(true);
          return 0;
        }
        return +(prev - 0.1).toFixed(1);
      });
    }, 100);
    return () => clearInterval(id);
  }, [outcome, newMonsterQueue.length, busyTurn, timerFrozen, effectPopup, rolePopup, retreatConfirm, wordObj]);

  // =========================================================================
  // TRỪ MÁU ĐỒNG BỘ VÀO 3 QUẢ NÔNG SẢN (CHỈ CHẾT KHI CẢ 3 QUẢ ĐỀU VỀ 0 HP!)
  // =========================================================================
  const applyDamageToHero = (dmg, bypassScarecrow = false, isAoE = false) => {
    if (dmg <= 0) return { dead: false, blocked: false };
    const { hx, hy } = getStageCoords();

    // 1. Khiên Thánh / Khiên Mai Rùa chặn 100% sát thương!
    if (holyShieldRef.current > 0) {
      syncHolyShield(Math.max(0, holyShieldRef.current - 1));
      spawnVfx('shield_block', hx, hy, hx, hy, 520, 120);
      spawnPopText('BLOCKED!', hx, hy - 42, '#ffd54f');
      return { dead: false, blocked: true };
    }

    // 2. Sát Thủ 30% né đòn
    if (snapshot.role === 'Assassin' && Math.random() < 0.30) {
      spawnPopText('DODGE!', hx, hy - 42, '#c084fc');
      return { dead: false, blocked: false };
    }

    // 3. Bù Nhìn Rơm của Nông Dân hứng sát thương trước (trừ đòn xuyên Bù Nhìn / AoE)
    let rem = dmg;
    if (!bypassScarecrow && !isAoE && scarecrowRef.current > 0) {
      const absorb = Math.min(scarecrowRef.current, rem);
      syncScarecrow(scarecrowRef.current - absorb);
      rem -= absorb;
      spawnPopText(`Bù nhìn -${absorb}`, hx + 28, hy - 35, '#fbbf24');
      if (rem <= 0) return { dead: false, blocked: false };
    }

    // 4. Trừ HP ĐỒNG BỘ trực tiếp trên fruitsRef.current (tuyệt đối không phụ thuộc callback async!)
    const nextFruits = fruitsRef.current.map(f => ({ ...f }));
    if (isAoE) {
      nextFruits.forEach(f => { f.hp = Math.max(0, f.hp - rem); });
    } else {
      let left = rem;
      for (const f of nextFruits) {
        if (f.hp > 0 && left > 0) {
          const take = Math.min(f.hp, left);
          f.hp -= take;
          left -= take;
        }
      }
    }
    syncFruits(nextFruits);

    const aliveSum = nextFruits.reduce((sum, f) => sum + f.hp, 0);
    heroAnimRef.current.flashUntil = performance.now() + 360;
    soundFx.hurt();
    spawnPopText(`-${rem} HP`, hx, hy - 44, '#ff5c5c');
    return { dead: aliveSum <= 0, blocked: false };
  };

  // Hồi HP nông sản đồng bộ (chỉ hồi cho quả đang còn sống > 0 HP; quả đã chết chỉ hồi sinh bằng Angel Wings!)
  const healHero = (amount) => {
    const { hx, hy } = getStageCoords();
    const nextFruits = fruitsRef.current.map(f => ({ ...f }));
    let left = amount;
    for (const f of nextFruits) {
      if (left <= 0) break;
      if (f.hp > 0 && f.hp < f.maxHp) {
        const add = Math.min(f.maxHp - f.hp, left);
        f.hp += add;
        left -= add;
      }
    }
    syncFruits(nextFruits);
    spawnVfx('heal_aoe', hx, hy, hx, hy, 600, 115);
    spawnPopText(`+${amount} HP`, hx, hy - 48, '#4ade80');
  };

  // Chốt Chiến Thắng hoặc Chuyển Đợt (đọc 100% từ Ref -> chạy chuẩn xác kể cả khi giết quái bằng Vật Phẩm!)
  const advanceWaveOrWin = () => {
    if (outcomeRef.current) return;
    const curWave = waveIdxRef.current;
    if (curWave + 1 < stage.waves.length) {
      const nextW = curWave + 1;
      waveIdxRef.current = nextW;
      setWaveIdx(nextW);
      const nextMobs = stage.waves[nextW].map((c, i) => spawnMonster(c, `w${nextW}_${i}`));
      syncMonsters(nextMobs);
      setTargetIdx(0);
      setFirstHitWave(true);
      setTurnMaxSec(stageBaseSec);
      setTimeLeft(stageBaseSec);
      setWordObj(pickNextWord());
      setBusyTurn(false);
      setCombatLog(`🔥 ĐỢT ${nextW + 1}/${stage.waves.length} XUẤT HIỆN!`);
    } else {
      soundFx.victory();
      const hasRustyKey = liveBagSlots.some(s => s.code === 'rusty_bronze_key' && s.qty > 0);
      let gold = stage.gold;
      if (snapshot.role === 'Farmer') gold = Math.round(gold * 1.25);
      if (usedEmeraldRef.current) gold *= 2;
      if (hasRustyKey) gold += 30;
      const exp = usedEmeraldRef.current ? stage.exp * 2 : stage.exp;
      const destroyedCrops = getConsumedCrops();
      const keptCrops = getKeptCrops();
      // Trả về chính xác số quả còn sống sót (vd bị cắn 1 quả -> ra ngoài chỉ còn 2 quả trong ô HP!)
      const survivingLoadout = [keptCrops[0] || null, keptCrops[1] || null, keptCrops[2] || null];

      const resOutcome = { victory: true, killerName: null, gold, exp, destroyedCrops, keptCrops };
      outcomeRef.current = resOutcome;
      setOutcome(resOutcome);
      setBusyTurn(false);
      onCompleteBattle({
        stageNumber: stage.id, victory: true, goldEarned: gold, expEarned: exp,
        hasRustyKeyBonus: hasRustyKey, usedEmeraldRing: usedEmeraldRef.current,
        destroyedCrops, survivingLoadout,
        practicedWords: practicedRef.current.map(p => ({ vocabId: p.vocabId, isCorrect: p.isCorrect }))
      });
    }
  };

  // Chốt Thất Bại (chỉ gọi khi aliveSum === 0!)
  const triggerDefeat = (killerName) => {
    if (outcomeRef.current) return;
    soundFx.defeat();
    const destroyedCrops = getConsumedCrops();
    const keptCrops = getKeptCrops();
    const survivingLoadout = [keptCrops[0] || null, keptCrops[1] || null, keptCrops[2] || null];
    const resOutcome = { victory: false, killerName, gold: 0, exp: 0, destroyedCrops, keptCrops };
    outcomeRef.current = resOutcome;
    setOutcome(resOutcome);
    setBusyTurn(false);
    onCompleteBattle({
      stageNumber: stage.id, victory: false, goldEarned: 0, expEarned: 0,
      destroyedCrops, survivingLoadout,
      practicedWords: practicedRef.current.map(p => ({ vocabId: p.vocabId, isCorrect: p.isCorrect }))
    });
  };

  // Lượt Quái Vật phản công tuần tự từng con (cách nhau 620ms) + tính sát thương Cháy & Axit!
  const runMonsterTurn = async (currentMonsters, nextTurnSecBase = stageBaseSec) => {
    setBusyTurn(true);
    const { w, h, hx, hy } = getStageCoords();
    const positions = getMonsterPositions(currentMonsters.length, w, h);
    let nextSec = nextTurnSecBase;
    const updated = currentMonsters.map(m => ({ ...m }));
    let killer = null;

    // 1. Xử lý Độc & Thiêu Đốt Lửa trên Hero cuối lượt
    if ((heroPoisonRef.current || heroBurnRef.current) && immuneTurnsRef.current <= 0) {
      if (heroBurnRef.current) spawnVfx('fire_breath', hx, hy, hx, hy, 520, 140);
      if (heroPoisonRef.current) spawnVfx('toxic_puddle', hx, hy, hx, hy, 520, 140);
      const pHit = applyDamageToHero(1, true, false);
      syncPoison(false);
      syncBurn(false);
      if (pHit.dead) { triggerDefeat('Trúng Độc / Thiêu Đốt'); return; }
    }
    setHeroChilled(false);
    if (immuneTurnsRef.current > 0) syncImmune(immuneTurnsRef.current - 1);
    if (thornTurnsRef.current > 0) syncThorn(thornTurnsRef.current - 1);

    // 2. Duyệt tuần tự từng quái còn sống
    for (let i = 0; i < updated.length; i++) {
      const m = updated[i];
      if (!m.alive) continue;
      const pos = positions[i] || { x: w * 0.7, y: hy };

      // Hiệu ứng Axit & Thiêu Đốt (Pháp Sư Lửa) trừ HP đầu lượt quái!
      if (m.acid || m.burning) {
        const dotDmg = (m.acid ? 1 : 0) + (m.burning ? 1 : 0);
        m.hp = Math.max(0, m.hp - dotDmg);
        m.burning = false; // Lửa đốt cháy 1 lượt (Axit ăn mòn vĩnh viễn)
        m.flashUntil = performance.now() + 260;
        spawnPopText(`🔥 -${dotDmg}`, pos.x, pos.y - 38, '#fb923c');
        if (m.hp <= 0) {
          m.alive = false;
          syncMonsters([...updated]);
          await new Promise(r => setTimeout(r, 320));
          continue;
        }
      }

      m.timer -= 1;
      if (m.stealth && m.timer <= 1) m.stealth = false;
      if (m.timer > 0) continue;

      // Quái tới lượt tung chiêu!
      m.timer = m.maxTimer;
      m.lungePx = 28;
      syncMonsters([...updated]);

      if (m.healer) {
        const ally = updated.filter(a => a.alive && a.hp < a.maxHp).sort((a, b) => a.hp - b.hp)[0];
        if (ally) {
          ally.hp = Math.min(ally.maxHp, ally.hp + 1);
          spawnPopText('+1 HP', pos.x, pos.y - 36, '#4ade80');
        }
        spawnVfx('heal_aoe', pos.x, pos.y, pos.x, pos.y, 550, 100);
        setCombatLog(`${m.name} hồi +1 HP cho đồng minh!`);
      } else {
        let fxKey = m.vfx;
        let isAoE = m.bomb;
        if (m.boss) {
          m.bossRot = (m.bossRot + 1) % 3;
          if (m.hp <= 10) { fxKey = 'fire_tornado'; isAoE = true; nextSec = Math.min(nextSec, 30); }
          else if (m.bossRot === 1) { fxKey = 'fire_breath'; }
          else { fxKey = 'ground_slam'; isAoE = true; }
        }
        spawnVfx(fxKey, pos.x, pos.y, hx, hy, 640, m.boss ? 185 : 155, true);
        if (m.cutSec > 0) {
          spawnVfx('snowflake_burst', pos.x, pos.y, hx, hy, 640, 155); // Hiệu ứng băng nổ rõ trên Hero!
          nextSec = Math.max(15, nextSec - m.cutSec);
          if (immuneTurnsRef.current <= 0) setHeroChilled(true);
        }
        if (m.burn && immuneTurnsRef.current <= 0) {
          spawnVfx('fire_breath', pos.x, pos.y, hx, hy, 620, 155, true); // Hiệu ứng lửa thiêu rõ trên Hero!
          syncBurn(true);
        }
        if (m.bomb) { m.hp = 0; m.alive = false; }
        if (m.flying) m.flying = false;
        if (m.lifesteal) m.hp = Math.min(m.maxHp, m.hp + 1);
        if (m.poison && immuneTurnsRef.current <= 0) syncPoison(true);
        if (m.blind && immuneTurnsRef.current <= 0) setClueBlind(true);
        if (m.hideChar && immuneTurnsRef.current <= 0) setObscuredIdx(Math.floor(Math.random() * 4));

        const hit = applyDamageToHero(m.dmg, m.pierceScarecrow, isAoE);
        if (hit.blocked && snapshot.role === 'Paladin') {
          m.hp = Math.max(0, m.hp - 1);
          m.flashUntil = performance.now() + 280;
          spawnPopText('Phản -1', pos.x, pos.y - 34, '#facc15');
          if (m.hp <= 0) m.alive = false;
        }
        if (thornTurnsRef.current > 0 && m.alive) {
          m.hp = Math.max(0, m.hp - 2);
          m.flashUntil = performance.now() + 280;
          spawnPopText('Gai -2', pos.x, pos.y - 34, '#fb923c');
          if (m.hp <= 0) m.alive = false;
        }
        setCombatLog(`${m.name} tấn công (-${m.dmg} HP)!`);
        if (hit.dead) { killer = m.name; break; }
      }
      await new Promise(r => setTimeout(r, 620));
      m.lungePx = 0;
      syncMonsters([...updated]);
    }

    syncMonsters([...updated]);
    setUsedBlitzBonus(false);
    setTimerFrozen(false);

    if (killer) {
      triggerDefeat(killer);
      return;
    }

    // Kiểm tra xem quái tự nổ / bị phản đòn / cháy chết hết chưa -> THẮNG NGAY!
    if (updated.every(m => !m.alive)) {
      advanceWaveOrWin();
    } else {
      const nextAlive = updated.findIndex(m => m.alive && !m.stealth);
      if (nextAlive >= 0) setTargetIdx(nextAlive);
      setTurnMaxSec(nextSec);
      setTimeLeft(nextSec);
      setWordObj(pickNextWord());
      setBusyTurn(false);
    }
  };

  // Xử lý gõ sai hoặc hết giờ
  const handleWrongOrTimeout = (isTimeout = false) => {
    if (busyTurn || outcomeRef.current) return;
    setBusyTurn(true);
    soundFx.hurt();
    setCombo(0);
    recordWord({ vocabId: wordObj.id, word: wordObj.word, meaningVi: wordObj.meaningVi, isCorrect: false });

    const elapsed = turnMaxSec - timeLeft;
    const blitzLimit = Math.max(4, 10 - loadoutCrops.filter(k => k === 'pumpkin').length * 3);
    if (!isTimeout && snapshot.role === 'Assassin' && elapsed <= blitzLimit) {
      const hit = applyDamageToHero(1, true, false);
      setCombatLog(`Sát Thủ hấp tấp gõ sai trong ${blitzLimit}s Thần Tốc (-1 HP)!`);
      if (hit.dead) { triggerDefeat('Ám Sát Hụt (Tự thương)'); return; }
    } else {
      setCombatLog(
        isTimeout
          ? `Hết giờ! Đáp án là ${wordObj.word} (${wordObj.meaningVi}).`
          : `Sai chính tả! Đáp án là ${wordObj.word} (${wordObj.meaningVi}).`
      );
    }
    // Màn 5+ gõ sai bị áp lực cắt -5s ở lượt tiếp theo!
    const penaltyNextSec = stage.id >= 5 ? Math.max(20, stageBaseSec - 5) : stageBaseSec;
    runMonsterTurn(monstersRef.current, penaltyNextSec);
  };

  // Xử lý nộp từ vựng ĐÚNG -> TÍNH SÁT THƯƠNG CHÍNH XÁC + HIỆU ỨNG VFX + CHUYỂN LƯỢT/THẮNG!
  const handleSubmitWord = (forceCorrect = false, forceCrit = false) => {
    if (busyTurn || outcomeRef.current || newMonsterQueue.length > 0) return;
    const ok = forceCorrect || typed.trim().toUpperCase() === wordObj.word.toUpperCase();
    if (!ok) { handleWrongOrTimeout(false); return; }

    setBusyTurn(true); // Khóa ngay tránh bấm Enter đúp!
    soundFx.attack();
    heroAnimRef.current.lungePx = 36; // Hero lao tới tung đòn rõ ràng!

    const newCombo = combo + 1;
    setCombo(newCombo);
    recordWord({ vocabId: wordObj.id, word: wordObj.word, meaningVi: wordObj.meaningVi, isCorrect: true });
    setClueBlind(false);
    setObscuredIdx(-1);

    // Xác định mục tiêu (bắt buộc đánh quái Taunt nếu cận chiến!)
    const updated = monstersRef.current.map(m => ({ ...m }));
    const bypassTaunt = snapshot.role === 'Ranger' || snapshot.role === 'Mage';
    let tIdx = targetIdx;
    const tauntIdx = updated.findIndex(m => m.alive && m.taunt);
    if (!bypassTaunt && tauntIdx >= 0) tIdx = tauntIdx;
    if (!updated[tIdx] || !updated[tIdx].alive || updated[tIdx].stealth) {
      tIdx = updated.findIndex(m => m.alive && !m.stealth);
    }
    if (tIdx < 0) {
      // Nếu tất cả quái còn lại đang Tàng hình -> bỏ qua đòn & qua lượt quái
      setCombatLog('Quái đang Tàng Hình! Hãy chờ lộ diện hoặc dùng True Sight Eye.');
      setTimeout(() => runMonsterTurn(updated, stageBaseSec), 480);
      return;
    }
    const target = updated[tIdx];
    setTargetIdx(tIdx);

    const { w, h, hx, hy } = getStageCoords();
    const positions = getMonsterPositions(updated.length, w, h);
    const pos = positions[tIdx] || { x: w * 0.7, y: hy };

    // Tính sát thương chuẩn từng Role & 5 Hệ Pháp Sư
    let dmg = (forceCrit ? 2 : 1) * dmgMult;
    let vfxKey = roleDef.vfxKey;
    let ignoreArmor = false;
    let extraTurn = false;
    let log = '';

    if (snapshot.role === 'Farmer') {
      vfxKey = 'spear_thrust';
      log = `Nông Dân đâm giáo thẳng tới (-${dmg} HP)!`;
      if (newCombo % 2 === 0) { healHero(1); log += ' Combo x2 hồi +1 HP!'; }
    } else if (snapshot.role === 'Ranger') {
      const carrots = loadoutCrops.filter(k => k === 'carrot').length;
      const crit = forceCrit || Math.random() < Math.min(0.45, carrots * 0.15);
      if (crit) { dmg = Math.max(dmg, 2 * dmgMult); vfxKey = 'arrow_green'; log = `Xạ Thủ CHÍ MẠNG Double Shot (-${dmg} HP)!`; }
      else { vfxKey = 'arrow_original'; log = `Xạ Thủ bắn tên xuyên rào (-${dmg} HP)!`; }
    } else if (snapshot.role === 'Assassin') {
      if (firstHitWave) dmg *= 2;
      vfxKey = 'double_slash';
      spawnVfx('sword_pink', pos.x - 10, pos.y - 10, pos.x + 12, pos.y + 10, 480, 110);
      const elapsed = turnMaxSec - timeLeft;
      const blitzLimit = Math.max(4, 10 - loadoutCrops.filter(k => k === 'pumpkin').length * 3);
      if (!usedBlitzBonus && elapsed <= blitzLimit) { extraTurn = true; setUsedBlitzBonus(true); }
      log = extraTurn ? `Sát Thủ Ám Sát Thần Tốc (-${dmg} HP) — THÊM 1 LƯỢT!` : `Sát Thủ chém 2 nhát (-${dmg} HP)!`;
    } else if (snapshot.role === 'Paladin') {
      vfxKey = 'sword_gold';
      if (newCombo % 3 === 0) {
        syncHolyShield(holyShieldRef.current + 1);
        spawnVfx('shield_block', hx, hy, hx, hy, 560, 115);
        log = `Hộ Vệ chém kiếm vàng (-${dmg} HP) & dựng KHIÊN THÁNH!`;
      } else {
        log = `Hộ Vệ vung kiếm đơn (-${dmg} HP)!`;
      }
    } else if (snapshot.role === 'Mage') {
      const el = Math.floor(Math.random() * 5); // 5 Hệ: 20% mỗi hệ!
      if (el === 0) {
        vfxKey = 'fireball';
        target.burning = true;
        log = `Pháp Sư [🔥 LỬA]: Cầu lửa (-${dmg} HP + Thiêu đốt 1 HP)!`;
      } else if (el === 1) {
        vfxKey = 'chain_lightning';
        const otherIdx = updated.findIndex((m, i) => i !== tIdx && m.alive);
        if (otherIdx >= 0) {
          const other = updated[otherIdx];
          other.stealth = false;
          other.paralyzed = true;
          other.hp = Math.max(0, other.hp - 1);
          other.flashUntil = performance.now() + 340;
          const oPos = positions[otherIdx] || pos;
          spawnVfx('zap_hit', pos.x, pos.y, oPos.x, oPos.y, 560, 150);
          spawnPopText('⚡ -1', oPos.x, oPos.y - 34, '#38bdf8');
          if (other.hp <= 0) other.alive = false;
        }
        log = `Pháp Sư [⚡ ĐIỆN]: Sét đánh (-${dmg} HP) & giật lan quái kế bên!`;
      } else if (el === 2) {
        vfxKey = 'heal_aoe';
        healHero(1);
        log = `Pháp Sư [🌿 THẢO]: Phép thảo (-${dmg} HP) & hồi +1 HP!`;
      } else if (el === 3) {
        vfxKey = 'ice_lance';
        target.timer += 1;
        target.frozen = true;
        log = `Pháp Sư [❄️ BĂNG]: Thương băng (-${dmg} HP & làm chậm +1 lượt)!`;
      } else {
        vfxKey = 'arcane_missiles';
        dmg = 2 * dmgMult;
        ignoreArmor = true;
        log = `Pháp Sư [✨ PHÉP THUẦN]: Đạn năng lượng xuyên giáp (-${dmg} HP)!`;
      }
    }

    setDmgMult(1);
    setFirstHitWave(false);

    // Quái Bay né 50% đòn cận chiến
    if (!bypassTaunt && target.flying && Math.random() < 0.5) {
      spawnPopText('MISS (BAY)!', pos.x, pos.y - 34, '#cbd5e1');
      setCombatLog(`${target.name} bay lên né đòn cận chiến!`);
    } else {
      spawnVfx(vfxKey, hx + 20, hy, pos.x, pos.y, 520, 120);
      if (target.armor > 0 && !ignoreArmor) {
        target.armor -= 1;
        spawnVfx('shield_block', pos.x, pos.y, pos.x, pos.y, 460, 100);
        spawnPopText('GIÁP ĐỠ!', pos.x, pos.y - 38, '#fbbf24');
        log = `${target.name} dùng Giáp chặn đòn! (Còn ${target.armor} giáp)`;
      } else {
        target.hp = Math.max(0, target.hp - dmg);
        target.flashUntil = performance.now() + 340;
        spawnPopText(`-${dmg}`, pos.x, pos.y - 34, '#ffe066');
        if (target.boss && !target.triggered70 && target.hp <= 17 && target.hp > 0) {
          target.triggered70 = true; target.armor += 2; log += ' 🐉 BOSS bật Giáp Nham Thạch!';
        }
        if (target.boss && !target.triggered35 && target.hp <= 9 && target.hp > 0) {
          target.triggered35 = true; target.armor += 2; target.maxTimer = 1; log += ' 🐉 BOSS CUỒNG NỘ!';
        }
        if (target.hp <= 0) target.alive = false;
      }
      // Sứa Điện phản sốc 1 DMG cận chiến
      if (!bypassTaunt && target.thorns) {
        spawnVfx('zap_hit', pos.x, pos.y, hx, hy, 450, 95);
        const thornHit = applyDamageToHero(1, false, false);
        if (thornHit.dead) {
          syncMonsters(updated);
          triggerDefeat(`${target.name} (Phản Điện)`);
          return;
        }
      }
      setCombatLog(log);
    }

    syncMonsters(updated);

    if (updated.every(m => !m.alive)) {
      setTimeout(() => advanceWaveOrWin(), 520);
    } else if (extraTurn) {
      const nextAlive = updated.findIndex(m => m.alive && !m.stealth);
      if (nextAlive >= 0) setTargetIdx(nextAlive);
      setTimeout(() => {
        setWordObj(pickNextWord());
        setTimeLeft(stageBaseSec);
        setBusyTurn(false);
      }, 420);
    } else {
      setTimeout(() => runMonsterTurn(updated, stageBaseSec), 540);
    }
  };

  // =========================================================================
  // SỬ DỤNG 1 TRONG 24 VẬT PHẨM [I] — NẾU HẠ HẾT QUÁI -> THẮNG LIỀN NGAY!
  // =========================================================================
  const handleUseItem = async (code) => {
    if (busyTurn || outcomeRef.current) return;
    const spec = COMBAT_ITEMS.find(i => i.code === code);
    const bagRow = liveBagSlots.find(s => s.code === code);
    if (!spec || !bagRow || bagRow.qty < 1) return;

    try { await onConsumeItem(code); } catch { return; }
    soundFx.harvest();
    setBagOpen(false);

    const { w, h, hx, hy } = getStageCoords();
    const updated = monstersRef.current.map(m => ({ ...m }));
    const positions = getMonsterPositions(updated.length, w, h);
    let tIdx = targetIdx;
    if (!updated[tIdx] || !updated[tIdx].alive) tIdx = updated.findIndex(m => m.alive);
    const target = updated[tIdx];
    const pos = positions[tIdx] || { x: w * 0.7, y: hy };

    spawnVfx(spec.vfx, hx, hy, pos.x, pos.y, 600, 125);

    switch (code) {
      case 'empty_water_vial': setTimeLeft(t => t + 2); setCombatLog('Empty Water Vial: Quái ngơ ngác (+2s)!'); break;
      case 'small_health_potion': healHero(1); setCombatLog('Small Health Potion: Hồi +1 HP!'); break;
      case 'espresso_shot': setTimeLeft(t => Math.min(90, t + 20)); setCombatLog('Espresso Shot: +20 giây suy nghĩ!'); break;
      case 'spotted_mushroom':
        if (Math.random() < 0.5) { healHero(3); setDmgMult(2); setCombatLog('Spotted Mushroom MAY MẮN: +3 HP & x2 DMG!'); }
        else {
          const hit = applyDamageToHero(1, true, false);
          setCombatLog('Spotted Mushroom XUI: Tự trúng độc -1 HP!');
          if (hit.dead) { triggerDefeat('Nấm Đốm Độc'); return; }
        }
        break;
      case 'mystery_pink_berry': {
        const roll = Math.floor(Math.random() * 4);
        if (roll === 0) { healHero(2); setCombatLog('Mystery Pink Berry: Hồi +2 HP!'); }
        else if (roll === 1) {
          updated.forEach((m, idx) => {
            if (m.alive) {
              m.hp = Math.max(0, m.hp - 1); m.flashUntil = performance.now() + 340;
              const mp = positions[idx] || pos; spawnPopText('-1', mp.x, mp.y - 34, '#f472b6');
              if (m.hp <= 0) m.alive = false;
            }
          });
          setCombatLog('Mystery Pink Berry: Bùng nổ hồng -1 HP toàn sân!');
        } else if (roll === 2) {
          updated.forEach(m => { if (m.alive) { m.timer += 1; m.frozen = true; } });
          setCombatLog('Mystery Pink Berry: Đóng băng toàn bộ quái +1 lượt!');
        } else {
          setWordObj(pickNextWord());
          setCombatLog('Mystery Pink Berry: Đổi sang từ vựng mới!');
        }
        break;
      }
      case 'green_antidote': syncPoison(false); syncBurn(false); setHeroChilled(false); setClueBlind(false); setObscuredIdx(-1); syncImmune(2); setCombatLog('Green Antidote: Giải sạch Độc/Lửa/Băng/Mù & miễn nhiễm 2 lượt!'); break;
      case 'iron_bear_trap': if (target) { target.taunt = false; target.flying = false; target.stunned = true; } setCombatLog('Iron Bear Trap: Trói chặt — tắt Khiêu Khích & kéo Quái Bay!'); break;
      case 'true_sight_eye': updated.forEach(m => { m.stealth = false; }); setObscuredIdx(-1); setCombatLog('True Sight Eye: Toàn bộ Bóng Ma hiện hình!'); break;
      case 'ancient_hint_scroll':
        setShowVnHint(true);
        applyExactPrefix(wordObj.word.slice(0, Math.min(wordObj.word.length, filledSlots.length + 1)));
        setCombatLog('Ancient Hint Scroll: Mở 1 ký tự & nghĩa tiếng Việt!');
        break;
      case 'sparkling_tonic': healHero(1); setCombo(c => c + 1); setCombatLog('Sparkling Tonic: +1 HP & +1 Combo!'); break;
      case 'orange_haste_vial': setUsedBlitzBonus(false); setTimeLeft(t => t + 10); setCombatLog('Orange Haste Vial: Reset 10s Thần Tốc & +10s!'); break;
      case 'health_jar':
        healHero(3);
        if (snapshot.role === 'Farmer' && scarecrowRef.current < 2) syncScarecrow(2);
        setCombatLog('Health Jar: Hồi +3 HP & vá đầy Bù Nhìn!');
        break;
      case 'frost_freeze_vial': updated.forEach(m => { if (m.alive) { m.timer += (m.boss ? 1 : 2); m.frozen = true; } }); setCombatLog('Frost Freeze Vial: Đóng băng toàn sân!'); break;
      case 'piercing_arrow':
        if (target) {
          target.armor = 0;
          target.armorBroken = true;
          target.hp = Math.max(0, target.hp - 2);
          target.flashUntil = performance.now() + 360;
          spawnPopText('-2 (XUYÊN GIÁP)', pos.x, pos.y - 36, '#4ade80');
          if (target.hp <= 0) target.alive = false;
        }
        setCombatLog('Piercing Arrow: Phá sạch Giáp Đá & gây 2 DMG!');
        break;
      case 'iron_thorn_ring': syncThorn(2); setCombatLog('Iron Thorn Ring: Phản 2 DMG trong 2 lượt!'); break;
      case 'toxic_acid_flask': if (target) target.acid = true; setCombatLog('Toxic Acid Flask: Axit ăn mòn -1 HP mỗi lượt!'); break;
      case 'turtle_shell_shield': syncHolyShield(holyShieldRef.current + 2); setCombatLog('Turtle Shell Shield: +2 tầng Khiên chặn 100%!'); break;
      case 'crimson_fire_bomb':
        updated.forEach((m, idx) => {
          if (m.alive) {
            m.hp = Math.max(0, m.hp - 2);
            m.flashUntil = performance.now() + 360;
            const mp = positions[idx] || pos;
            spawnPopText('💥 -2', mp.x, mp.y - 36, '#ff6b6b');
            if (m.hp <= 0) m.alive = false;
          }
        });
        setCombatLog('Crimson Fire Bomb: Nổ AoE -2 HP toàn bộ quái!');
        break;
      case 'void_hourglass': setTimerFrozen(true); setCombatLog('Void Hourglass: Đóng băng đồng hồ lượt này!'); break;
      case 'emerald_gold_ring': usedEmeraldRef.current = true; setUsedEmeraldRing(true); setCombatLog('Emerald Gold Ring: x2 Vàng & EXP khi thắng màn!'); break;
      case 'blood_rage_flask': {
        const hit = applyDamageToHero(1, true, false);
        if (hit.dead) { triggerDefeat('Blood Rage (Cạn HP)'); return; }
        setDmgMult(3);
        setCombatLog('Blood Rage Flask: Hy sinh 1 HP -> Đòn tới x3 DMG!');
        break;
      }
      case 'master_quill_ink':
        applyExactPrefix(wordObj.word);
        handleSubmitWord(true, true); // Giải đúng 100% & đánh Chí Mạng ngay!
        return;
      case 'angel_wings_elixir':
        syncFruits(fruitsRef.current.map(f => ({ ...f, hp: f.maxHp })));
        syncPoison(false);
        setClueBlind(false);
        setObscuredIdx(-1);
        setCombatLog('Angel Wings Elixir: Hồi sinh & hồi đầy 100% cả 3 quả!');
        break;
      default: break;
    }

    syncMonsters(updated);

    // NẾU VẬT PHẨM HẠ SẠCH QUÁI ĐỢT HIỆN TẠI -> KHÓA LƯỢT & CHUYỂN ĐỢT / THẮNG LIỀN NGAY!
    if (updated.every(m => !m.alive)) {
      setBusyTurn(true);
      setTimeout(() => advanceWaveOrWin(), 480);
    } else {
      const nextAlive = updated.findIndex(m => m.alive && !m.stealth);
      if (nextAlive >= 0 && (!updated[targetIdx] || !updated[targetIdx].alive)) {
        setTargetIdx(nextAlive);
      }
    }
  };

  // Phím tắt bàn phím trong Chiến Đấu
  useEffect(() => {
    const onKeyDown = (e) => {
      if (newMonsterQueue.length > 0) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); dismissNewMonster(); }
        return;
      }
      if (outcomeRef.current) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (effectPopup) setEffectPopup(null);
        else if (rolePopup) setRolePopup(false);
        else if (retreatConfirm) setRetreatConfirm(false);
        else if (bagOpen) setBagOpen(false);
        else setRetreatConfirm(true);
        return;
      }
      if (effectPopup || rolePopup || retreatConfirm) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        const aliveIdxs = monstersRef.current.map((m, i) => (m.alive && !m.stealth ? i : -1)).filter(i => i >= 0);
        if (aliveIdxs.length > 1) {
          const curPos = aliveIdxs.indexOf(targetIdx);
          setTargetIdx(aliveIdxs[(curPos + 1) % aliveIdxs.length]);
          soundFx.keyClick();
        }
        return;
      }
      if (e.key === 'Enter') { e.preventDefault(); handleSubmitWord(false); return; }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (filledSlots.length > 0) handleRemoveSlot(filledSlots.length - 1);
        return;
      }
      if (bagOpen && /^[1-6]$/.test(e.key)) {
        e.preventDefault();
        const code = liveBagCodes[Number(e.key) - 1];
        if (code) handleUseItem(code);
        return;
      }
      if (/^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey) {
        const ch = e.key.toUpperCase();
        if (filledSlots.length < wordObj.word.length) {
          const matchTile = letterTiles.find(t => !t.used && t.ch === ch);
          if (matchTile) handlePickTile(matchTile.id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Rút lui giữa trận: MẤT TẤT CẢ 3 QUẢ NÔNG SẢN MANG THEO (chống thoát ngang né phạt!)
  const confirmRetreatAndLoseAll = () => {
    setRetreatConfirm(false);
    if (!outcomeRef.current) {
      onCompleteBattle({
        stageNumber: stage.id, victory: false, goldEarned: 0, expEarned: 0,
        destroyedCrops: [...loadoutCrops],
        survivingLoadout: [null, null, null],
        practicedWords: practicedRef.current.map(p => ({ vocabId: p.vocabId, isCorrect: p.isCorrect }))
      });
    }
    onRetreat();
  };

  const dismissNewMonster = () => {
    const first = newMonsterQueue[0];
    if (first) {
      setSeenLocal(prev => new Set([...prev, first.code]));
      onMarkSeen(first.code);
    }
    setNewMonsterQueue(q => q.slice(1));
  };

  // Click trên Canvas: Ưu tiên kiểm tra CLICK VÀO ICON HIỆU ỨNG dưới chân Hero/Quái -> Mở Popup giải thích!
  const handleCanvasClick = (e) => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const rect = cvs.getBoundingClientRect();
    const cx = (e.clientX - rect.left) * (cvs.width / rect.width);
    const cy = (e.clientY - rect.top) * (cvs.height / rect.height);

    // 1. Kiểm tra bấm trúng icon Buff / Debuff dưới chân Hero hoặc Quái!
    const hitBoxes = getStatusIconHitboxes(cvs.width, cvs.height, liveStateRef.current);
    const hitFx = hitBoxes.find(b => cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h);
    if (hitFx) {
      const effectObj = EFFECT_GUIDE.find(ef => ef.key === hitFx.key);
      if (effectObj) {
        soundFx.keyClick();
        setEffectPopup({ effectObj, ownerName: hitFx.ownerName });
        return;
      }
    }

    // 2. Bấm trực tiếp lên quái để đổi mục tiêu (KHÔNG RESET ĐỒNG HỒ!)
    const positions = getMonsterPositions(monstersRef.current.length, cvs.width, cvs.height);
    positions.forEach((p, idx) => {
      if (monstersRef.current[idx]?.alive && !monstersRef.current[idx]?.stealth && Math.hypot(cx - p.x, cy - p.y) < 58) {
        setTargetIdx(idx);
        soundFx.keyClick();
      }
    });
  };

  const summaryPerPage = 6;
  const summaryTotalPages = Math.max(1, Math.ceil(practiced.length / summaryPerPage));
  const summaryItems = practiced.slice((summaryPage - 1) * summaryPerPage, summaryPage * summaryPerPage);

  return (
    <div className="battle-screen">
      {/* 1. TOP BAR SÁNG ẤM: Thanh 3 Quả Máu + Combo + Stage/Wave */}
      <header className="battle-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
          <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.68rem' }}>HP:</span>
          {fruits.map((f, i) => {
            const spec = CROPS.find(c => c.key === f.key);
            return (
              <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', padding: '0.18rem 0.45rem', background: f.hp <= 0 ? '#9c8b7a' : '#fff4d4', border: '0.16rem solid #4b2d18', opacity: f.hp <= 0 ? 0.55 : 1 }}>
                {spec && <img src={spec.icon} alt={spec.nameEn} style={{ width: '1.55rem', height: '1.55rem' }} />}
                <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem', color: f.hp <= 1 ? '#d64242' : '#2c1607' }}>
                  {f.hp}/{f.maxHp}
                </span>
              </div>
            );
          })}
          <span className="tier-badge tier-S" style={{ marginLeft: '0.35rem' }}>COMBO x{combo}</span>
        </div>

        <div
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            minWidth: '18.5rem',
            background: 'url(/assets/TemplateObject/UI_Ribbons/ribbon_wide.png) center / 100% 100% no-repeat',
            padding: '0.42rem 2.8rem',
            imageRendering: 'pixelated',
          }}
        >
          <strong style={{
            fontFamily: 'var(--font-pixel-title)',
            fontSize: '0.8rem',
            letterSpacing: '0.06rem',
            color: '#fff8dc',
            textShadow: '2px 2px 0 #3b1e0a, -1px -1px 0 #3b1e0a, 1px -1px 0 #3b1e0a, -1px 1px 0 #3b1e0a',
            whiteSpace: 'nowrap',
          }}>
            STAGE {stage.id} - WAVE {waveIdx + 1}/{stage.waves.length}
          </strong>
        </div>

        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button className="px-btn px-btn--gold px-btn--sm" onClick={() => setRolePopup(true)}>[?] {roleDef.nameVi}</button>
          <button className="px-btn px-btn--red px-btn--sm" onClick={() => setRetreatConfirm(true)}>RÚT LUI [ESC]</button>
        </div>
      </header>

      {/* 2. SÂN KHẤU HANG ĐỘNG CANVAS 60FPS */}
      <div className="battle-stage-area">
        <canvas ref={canvasRef} onClick={handleCanvasClick} style={{ width: '100%', height: '100%', display: 'block' }} />
        <div style={{ position: 'absolute', top: '0.45rem', left: '50%', transform: 'translateX(-50%)', background: 'rgba(246, 223, 186, 0.94)', border: '0.15rem solid #4b2d18', padding: '0.22rem 0.8rem', fontSize: '1rem', fontWeight: 700, whiteSpace: 'nowrap' }}>
          {combatLog}
        </div>
      </div>

      {/* 3. BOTTOM DECK SÁNG ẤM: Timer + Gợi Ý + Ô Đáp Án + Khay Chữ Xáo Trộn + 1 Nút Túi Đồ */}
      <footer className="battle-bottom-deck">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <div style={{ flex: 1, height: '1.1rem', background: '#3a2416', border: '0.16rem solid #4b2d18', position: 'relative' }}>
              <div style={{
                height: '100%',
                width: `${Math.max(0, Math.min(100, (timeLeft / turnMaxSec) * 100))}%`,
                background: timerFrozen ? '#38bdf8' : (timeLeft < 15 ? '#ef4444' : '#48a842'),
                transition: 'width 0.1s linear'
              }} />
            </div>
            <PixelNumber value={Math.ceil(timeLeft)} height="1.25rem" />
            <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>/ {turnMaxSec}s</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div style={{ fontSize: '1.06rem', filter: clueBlind ? 'blur(4px)' : 'none' }}>
              <strong>Gợi ý:</strong> {wordObj.clueVi}
              {showVnHint && <span style={{ marginLeft: '0.5rem', color: '#1d7a36', fontWeight: 700 }}>→ ({wordObj.meaningVi})</span>}
            </div>
            <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
              <button className="px-btn px-btn--blue px-btn--sm" onClick={() => setShowVnHint(true)}>GỢI Ý VN</button>
              <button className="px-btn px-btn--wood px-btn--sm" onClick={() => soundFx.speakEnglish(wordObj.word)}>🔊</button>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div className="word-slots-row">
              {wordObj.word.split('').map((_, idx) => {
                const slot = filledSlots[idx];
                const ch = slot?.ch;
                const isObscured = idx === obscuredIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => slot && handleRemoveSlot(idx)}
                    title={slot ? 'Bấm để trả chữ này về khay' : 'Ô đáp án'}
                    className={`word-letter-box ${!ch ? 'empty' : 'filled'} ${isObscured ? 'obscured' : ''}`}
                  >
                    {ch && !isObscured && /^[A-Z]$/.test(ch) && (
                      <img src={`/assets/UI/Letters/${ch}.png`} alt={ch} style={{ height: '1.45rem', width: 'auto' }} />
                    )}
                    {isObscured && <span style={{ color: '#e9d5ff', fontFamily: 'var(--font-pixel-title)' }}>?</span>}
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center', flexShrink: 0 }}>
              <button className="px-btn" disabled={busyTurn} onClick={() => handleSubmitWord(false)}>ATTACK [ENTER]</button>
              <span style={{ fontSize: '0.86rem', color: 'var(--ink-soft)' }}>[Tab] Đổi quái</span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', background: 'rgba(139, 85, 43, 0.16)', border: '0.14rem solid #8b552b', padding: '0.26rem 0.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'nowrap', overflow: 'hidden' }}>
              <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.64rem', color: '#4b2d18', marginRight: '0.2rem', flexShrink: 0 }}>
                {stage.id >= 7 ? 'CHỮ XÁO (+NHIỄU):' : 'CHỮ XÁO:'}
              </span>
              {letterTiles.map((tile) => (
                <button
                  key={tile.id}
                  type="button"
                  disabled={tile.used || busyTurn}
                  onClick={() => handlePickTile(tile.id)}
                  className={`scramble-tile-btn ${tile.used ? 'used' : ''}`}
                >
                  {/^[A-Z]$/.test(tile.ch) ? (
                    <img src={`/assets/UI/Letters/${tile.ch}.png`} alt={tile.ch} style={{ height: '1.3rem', width: 'auto' }} />
                  ) : tile.ch}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: '0.3rem', flexShrink: 0 }}>
              <button type="button" className="px-btn px-btn--gold px-btn--sm" onClick={handleReshuffleTiles}>XÁO</button>
              <button type="button" className="px-btn px-btn--wood px-btn--sm" onClick={handleClearSlots}>XÓA</button>
            </div>
          </div>
        </div>

        <button className="pixel-panel clickable" onClick={() => setBagOpen(o => !o)}
          style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '0.25rem', background: bagOpen ? '#fff1b3' : '#e8c794' }}>
          <img src="/assets/FarmClean/chest.png" alt="Bag" style={{ width: '3.2rem', height: '2.5rem' }} />
          <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>TÚI ĐỒ</span>
          <span style={{ fontSize: '0.88rem' }}>({liveBagCodes.length} món)</span>
        </button>
      </footer>

      {/* POPOVER 6 VẬT PHẨM KHI BẤM TÚI ĐỒ (DÙNG HẾT x0 LÀ TỰ MẤT KHỎI Ô!) */}
      {bagOpen && (
        <div className="pixel-panel bag-popover">
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem' }}>
            <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>COMBAT BAG (Keys 1–6)</strong>
            <button className="px-btn px-btn--red px-btn--sm" onClick={() => setBagOpen(false)}>X</button>
          </div>
          {liveBagCodes.length === 0 ? (
            <div style={{ padding: '0.8rem', textAlign: 'center', fontSize: '0.96rem', color: '#7a441e' }}>
              Đã dùng hết vật phẩm mang theo trong trận này!
            </div>
          ) : (
            <div className="bag-grid-6">
              {liveBagSlots.map((slot, i) => {
                const spec = COMBAT_ITEMS.find(x => x.code === slot.code);
                if (!spec || slot.qty <= 0) return null;
                return (
                  <button key={slot.code} disabled={busyTurn} className="bag-slot-card"
                    onMouseEnter={() => setBagHover(`[${spec.tier === 'SPlus' ? 'S+' : spec.tier}] ${spec.nameEn}: ${spec.descEn}`)}
                    onClick={() => handleUseItem(slot.code)}>
                    <span style={{ position: 'absolute', top: '0.1rem', left: '0.2rem', fontFamily: 'var(--font-pixel-title)', fontSize: '0.58rem' }}>{i + 1}</span>
                    <img src={spec.icon} alt={spec.nameEn} style={{ width: '2rem', height: '2rem' }} />
                    <span style={{ fontSize: '0.78rem', fontWeight: 700 }}>x{slot.qty}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div style={{ marginTop: '0.45rem', padding: '0.3rem 0.45rem', background: '#fff4d4', border: '0.12rem solid #8b552b', fontSize: '0.92rem' }}>
            {bagHover}
          </div>
        </div>
      )}

      {/* POPUP CUỘN GIẤY TỐI PIXEL KHI GẶP QUÁI MỚI LẦN ĐẦU */}
      {newMonsterQueue.length > 0 && (
        <div className="modal-backdrop">
          <div className="scroll-popup">
            <span className="tier-badge tier-SPlus" style={{ fontSize: '0.56rem' }}>QUÁI MỚI XUẤT HIỆN!</span>
            <img src={newMonsterQueue[0].img} alt={newMonsterQueue[0].name} style={{ width: '3.6rem', height: '3.6rem', objectFit: 'contain' }} />
            <h3 className="scroll-title">{newMonsterQueue[0].name}</h3>
            <div className="scroll-text"><strong style={{ color: '#fbbf24' }}>Chiêu:</strong> {newMonsterQueue[0].skill}</div>
            <div className="scroll-text" style={{ color: '#6ee7b7' }}><strong>Khắc chế:</strong> {newMonsterQueue[0].counter}</div>
            <button className="px-btn px-btn--sm" onClick={dismissNewMonster}>HIỂU RỒI [ENTER]</button>
          </div>
        </div>
      )}

      {/* POPUP CUỘN GIẤY TỐI XEM NHANH ROLE [?] (CHỮ PIXEL MÀU GỌN BÊN TRONG CUỘN GIẤY!) */}
      {rolePopup && (
        <div className="modal-backdrop" onClick={() => setRolePopup(false)}>
          <div className="scroll-popup" onClick={e => e.stopPropagation()}>
            <h3 className="scroll-title">{roleDef.nameVi} ({roleDef.id})</h3>
            <div className="scroll-text">{roleDef.skillShort}</div>
            <button className="px-btn px-btn--sm" onClick={() => setRolePopup(false)}>ĐÓNG</button>
          </div>
        </div>
      )}

      {/* POPUP CUỘN GIẤY TỐI GIẢI THÍCH HIỆU ỨNG KHI BẤM VÀO ICON DƯỚI CHÂN HERO / QUÁI */}
      {effectPopup && (
        <div className="modal-backdrop" onClick={() => setEffectPopup(null)}>
          <div className="scroll-popup" onClick={e => e.stopPropagation()}>
            <span className={`tier-badge ${effectPopup.effectObj.type === 'Buff' ? 'tier-C' : (effectPopup.effectObj.type === 'Debuff' ? 'tier-SPlus' : 'tier-S')}`} style={{ fontSize: '0.56rem' }}>
              {effectPopup.effectObj.type.toUpperCase()} • {effectPopup.ownerName}
            </span>
            <div style={{ width: '3rem', height: '3rem', background: '#1a100b', border: '0.16rem solid #d9a44b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <img src={effectPopup.effectObj.icon} alt={effectPopup.effectObj.name} style={{ width: '2.3rem', height: '2.3rem' }} />
            </div>
            <h3 className="scroll-title">{effectPopup.effectObj.name}</h3>
            <div className="scroll-text">{effectPopup.effectObj.desc}</div>
            <button className="px-btn px-btn--sm" onClick={() => setEffectPopup(null)}>ĐÃ HIỂU</button>
          </div>
        </div>
      )}

      {/* POPUP CUỘN GIẤY TỐI CẢNH BÁO RÚT LUI GIỮA TRẬN -> MẤT TẤT CẢ 3 NÔNG SẢN! */}
      {retreatConfirm && (
        <div className="modal-backdrop" onClick={() => setRetreatConfirm(false)}>
          <div className="scroll-popup" onClick={e => e.stopPropagation()}>
            <h3 className="scroll-title" style={{ color: '#ff7b7b' }}>CẢNH BÁO RÚT LUI!</h3>
            <div className="scroll-text">
              Nếu thoát ra giữa trận đấu, bạn sẽ <strong style={{ color: '#ff8a8a' }}>MẤT TẤT CẢ 3 QUẢ NÔNG SẢN</strong> mang theo vào hang!
            </div>
            <div style={{ display: 'flex', gap: '0.45rem', marginTop: '0.25rem' }}>
              <button className="px-btn px-btn--red px-btn--sm" onClick={confirmRetreatAndLoseAll}>RÚT LUI (MẤT 3 QUẢ)</button>
              <button className="px-btn px-btn--sm" onClick={() => setRetreatConfirm(false)}>ĐÁNH TIẾP</button>
            </div>
          </div>
        </div>
      )}

      {/* MÀN HÌNH THẮNG / THUA 2 CỘT PIXEL + BẢNG TỔNG KẾT TỪ VỰNG XANH/ĐỎ */}
      {outcome && (
        <div className="modal-backdrop">
          <div className="pixel-panel" style={{ width: 'min(48rem, 94vw)', padding: '1.1rem 1.3rem' }}>
            <h2 style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '1.25rem', textAlign: 'center', color: outcome.victory ? '#20803a' : '#c92a2a', marginBottom: '0.75rem' }}>
              {outcome.victory ? `CHIẾN THẮNG MÀN ${stage.id}!` : `THẤT BẠI TẠI MÀN ${stage.id}`}
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr', gap: '0.9rem' }}>
              <div style={{ background: '#fff3d6', border: '0.16rem solid #4b2d18', padding: '0.8rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.5rem' }}>
                {outcome.victory ? (
                  <div style={{ fontSize: '1.1rem' }}>
                    <div>Vàng thưởng: <strong>+{outcome.gold}G</strong></div>
                    <div>Kinh nghiệm: <strong>+{outcome.exp} EXP</strong></div>
                    {stage.id < 10 && <div style={{ color: '#1f7a38', marginTop: '0.3rem' }}>Đã mở khóa <strong>Màn {stage.id + 1}</strong>!</div>}
                    {outcome.keptCrops?.length > 0 && (
                      <div style={{ color: '#1f7a38', marginTop: '0.32rem', fontSize: '0.96rem' }}>
                        Quả còn nguyên (giữ lại): <strong>{outcome.keptCrops.map(k => CROPS.find(c => c.key === k)?.nameVi || k).join(', ')}</strong>
                      </div>
                    )}
                    {outcome.destroyedCrops?.length > 0 && (
                      <div style={{ color: '#b45309', marginTop: '0.25rem', fontSize: '0.96rem' }}>
                        Quả bị cắn mất (trừ kho): <strong>{outcome.destroyedCrops.map(k => CROPS.find(c => c.key === k)?.nameVi || k).join(', ')}</strong>
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ fontSize: '1.08rem' }}>
                    <div>Quái kết liễu: <strong style={{ color: '#c92a2a' }}>{outcome.killerName}</strong></div>
                    <div style={{ color: '#b91c1c', marginTop: '0.3rem', fontSize: '0.98rem' }}>
                      Cả 3 quả máu mang theo đã bị tiêu hao khỏi kho Nông Trại!
                    </div>
                    <div style={{ marginTop: '0.35rem', fontSize: '0.98rem' }}>
                      Mẹo: Về Nông Trại trồng thêm Dưa Hấu / Bí Ngô, bắt sâu ôn lại các từ vừa sai & mua vật phẩm khắc chế!
                    </div>
                  </div>
                )}
                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <button className="px-btn" onClick={onRetreat}>VỀ NÔNG TRẠI</button>
                </div>
              </div>

              <div style={{ background: '#fff3d6', border: '0.16rem solid #4b2d18', padding: '0.7rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: '14rem' }}>
                <div>
                  <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem', marginBottom: '0.35rem' }}>TỔNG KẾT TỪ VỰNG TRẬN ĐẤU</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.28rem' }}>
                    {summaryItems.length === 0 && <div style={{ fontSize: '0.98rem' }}>Chưa giải từ nào trong trận này.</div>}
                    {summaryItems.map((w, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.98rem', borderBottom: '1px dashed #c99762', paddingBottom: '0.15rem' }}>
                        <span><strong>{w.word}</strong> ({w.meaningVi})</span>
                        <span style={{ fontWeight: 700, color: w.isCorrect ? '#20803a' : '#c92a2a' }}>
                          {w.isCorrect ? 'ĐÃ THUỘC' : 'CẦN ÔN'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
                {summaryTotalPages > 1 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.4rem' }}>
                    <button className="px-btn px-btn--wood px-btn--sm" disabled={summaryPage <= 1} onClick={() => setSummaryPage(p => p - 1)}>◀</button>
                    <span style={{ fontSize: '0.88rem' }}>{summaryPage}/{summaryTotalPages}</span>
                    <button className="px-btn px-btn--wood px-btn--sm" disabled={summaryPage >= summaryTotalPages} onClick={() => setSummaryPage(p => p + 1)}>▶</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
