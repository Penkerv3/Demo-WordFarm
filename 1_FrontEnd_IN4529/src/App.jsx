// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] App.jsx — Trái Tim Kết Nối Toàn Bộ Game
// - Bắt buộc xoay ngang trên điện thoại (Portrait Lock).
// - Màn hình Đăng ký/Đăng nhập Pixel -> Nông Trại 2.5D Zoom (WASD, 16 ô đất,
//   Popup học từ vựng mềm mại khi trồng/thu hoạch/bắt sâu) -> Chợ Quê -> Cổng Hang 10 Màn!
// ============================================================================
import React, { useEffect, useRef, useState } from 'react';
import { CROPS, ROLES, heroSpritePath, getInventoryItemMeta } from './data/gameCatalog';
import vocab100 from './data/vocab_100.json';
import { wordFarmApi } from './services/wordFarmApi';
import {
  MAP_COLS, MAP_ROWS, INTERACT_ZONES, renderFarmCanvas, getAimTile,
  tileToPlotIndex, plotIndexToCenter, screenToFarmWorld, isFarmBlocked
} from './game/farmCanvasEngine';
import { soundFx } from './game/soundFx';
import AuthPixelModal from './components/AuthPixelModal';
import BookCodexModal from './components/BookCodexModal';
import ShopPixelModal from './components/ShopPixelModal';
import ChestStorageModal from './components/ChestStorageModal';
import LoadoutStageModal from './components/LoadoutStageModal';
import BattleStageView from './components/BattleStageView';

export default function App() {
  const [snapshot, setSnapshot] = useState(null);
  const [booting, setBooting] = useState(true);
  const [hotbarIdx, setHotbarIdx] = useState(0); // 0..7 (phím 1..8 — thanh đồ 8 ô trên người!)
  const [activeModal, setActiveModal] = useState(null); // null | 'book' | 'shop' | 'chest' | 'cave'
  const [battleConfig, setBattleConfig] = useState(null); // null | { stageNumber, loadoutCrops, activeBagCodes }
  const [farmVocabCard, setFarmVocabCard] = useState(null); // Khung học từ vựng mềm mại sau trồng/thu hoạch/bắt sâu!
  const [pestQuiz, setPestQuiz] = useState(null); // { plotIndex, wordObj, options: [w1..w4], wrongIds: [], fromBattleReview }
  const [toast, setToast] = useState('');

  // Trạng thái nhân vật đi lại 60fps trên Nông Trại (xuất phát ngay sân trước Nhà Chính!)
  const playerRef = useRef({ x: 12.6, y: 5.3, facing: 'south', moving: false });
  const keysRef = useRef(new Set());
  const farmCanvasRef = useRef(null);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;

  // Khôi phục phiên đăng nhập từ JWT / LocalStorage
  useEffect(() => {
    wordFarmApi.restoreSession().then(s => {
      if (s) {
        setSnapshot(s);
        const sx = s.posX >= 1 && s.posX <= MAP_COLS - 1 ? s.posX : 12.6;
        const sy = s.posY >= 4 && s.posY <= MAP_ROWS - 1 ? s.posY : 5.3;
        playerRef.current.x = isFarmBlocked(sx, sy) ? 12.6 : sx;
        playerRef.current.y = isFarmBlocked(sx, sy) ? 5.3 : sy;
        playerRef.current.facing = s.facing || 'south';
      }
      setBooting(false);
    });
  }, []);

  // Cập nhật đếm ngược cây chín mỗi giây trên Nông Trại
  useEffect(() => {
    if (!snapshot || battleConfig) return;
    const id = setInterval(() => {
      setSnapshot(prev => {
        if (!prev) return prev;
        const plots = prev.plots.map(pl => {
          // CHỈ chạy thời gian mọc cây khi ĐÃ TƯỚI NƯỚC (isWatered === true)!
          if (pl.state === 'Growing' && pl.isWatered && pl.remainingSeconds > 0) {
            const rem = pl.remainingSeconds - 1;
            return { ...pl, remainingSeconds: rem, state: rem <= 0 ? 'Harvestable' : 'Growing' };
          }
          return pl;
        });
        return { ...prev, plots };
      });
    }, 1000);
    return () => clearInterval(id);
  }, [Boolean(snapshot), Boolean(battleConfig)]);

  const findNearZone = () => {
    const p = playerRef.current;
    return INTERACT_ZONES.find(z => Math.hypot(p.x - z.x, p.y - z.y) <= z.r) || null;
  };

  // Tạo câu đố bắt sâu 4 đáp án — ƯU TIÊN CÁC TỪ LÀM SAI TRONG CHIẾN TRƯỜNG (NeedReview)!
  const openPestQuizForPlot = (plotIdx, snap) => {
    const reviewIds = snap.needReviewVocabIds || [];
    const reviewPool = vocab100.filter(w => reviewIds.includes(w.id));
    const fromBattleReview = reviewPool.length > 0;
    const pool = fromBattleReview ? reviewPool : vocab100;
    const targetWord = pool[Math.floor(Math.random() * pool.length)];

    // Chọn 3 đáp án nhiễu khác nhau + xáo trộn đủ 4 phương án A/B/C/D
    const distractors = vocab100
      .filter(w => w.id !== targetWord.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const options = [targetWord, ...distractors].sort(() => Math.random() - 0.5);
    setPestQuiz({ plotIndex: plotIdx, wordObj: targetWord, options, wrongIds: [], fromBattleReview });
  };

  // Thực hiện hành động tương tác nông trại (Space / E hoặc Click trực tiếp lên ô đất / công trình!)
  const triggerFarmInteract = async (forcedPlotIdx = null) => {
    const snap = snapshotRef.current;
    if (!snap || activeModal || pestQuiz || battleConfig) return;

    // 1. Nếu không click trực tiếp ô đất -> kiểm tra đang đứng gần Nhà / Rương / Shop / Cổng Hang
    if (forcedPlotIdx === null) {
      const zone = findNearZone();
      if (zone) {
        soundFx.keyClick();
        if (zone.id === 'house') setActiveModal('book');
        if (zone.id === 'chest') setActiveModal('chest');
        if (zone.id === 'shop')  setActiveModal('shop');
        if (zone.id === 'cave')  setActiveModal('cave');
        return;
      }
    }

    // 2. Xác định ô đất mục tiêu (từ click trực tiếp, ô đỏ trước mặt, hoặc ngay dưới chân)
    let plotIdx = forcedPlotIdx !== null ? forcedPlotIdx : -1;
    if (plotIdx < 0) {
      const aim = getAimTile(playerRef.current);
      plotIdx = tileToPlotIndex(aim.col, aim.row);
    }
    if (plotIdx < 0) plotIdx = tileToPlotIndex(Math.floor(playerRef.current.x), Math.floor(playerRef.current.y));
    if (plotIdx < 0) { setToast('Hãy đi vào khu vườn 4×4 ở giữa sân (hoặc bấm trực tiếp lên ô đất) để canh tác!'); return; }

    const pl = snap.plots[plotIdx];
    const heldSlot = snap.hotbarSlots?.[hotbarIdx];
    const heldMeta = heldSlot ? getInventoryItemMeta(heldSlot.id) : null;

    // Nếu ô có Sâu -> Mở câu đố 4 đáp án ưu tiên từ làm sai trong Hang động!
    if (pl.state === 'Pest') {
      openPestQuizForPlot(plotIdx, snap);
      return;
    }

    // Nếu ô đã chín -> Thu hoạch ngay (không cần đổi dụng cụ cho tiện!)
    let action = '';
    let cropKey = null;
    if (pl.state === 'Harvestable') {
      action = 'harvest';
    } else if (!heldSlot || !heldMeta) {
      soundFx.hurt();
      setToast(`Ô số [${hotbarIdx + 1}] đang trống! Chọn Cuốc [1], Bình Tưới [2] hoặc Củ/Hạt giống ở ô [3–8].`);
      return;
    } else if (heldSlot.id === 'tool:hoe') {
      action = 'till';
    } else if (heldSlot.id === 'tool:water') {
      action = 'water';
    } else if (heldMeta.plantable) {
      action = 'plant';
      cropKey = heldMeta.cropKey;
    } else if (heldMeta.kind === 'crop') {
      soundFx.hurt();
      setToast(`${heldMeta.label} (QUẢ) dùng làm máu vào Hang hoặc bán — muốn trồng hãy mua/chọn gói HẠT ${heldMeta.label}!`);
      return;
    } else {
      soundFx.hurt();
      setToast(`${heldMeta.label} là vật phẩm chiến đấu! Hãy cất vào Rương gỗ cạnh nhà hoặc mang vào Hang.`);
      return;
    }

    try {
      const res = await wordFarmApi.interactPlot(plotIdx, action, cropKey);
      setSnapshot(res.snapshot);
      setToast(res.message);
      soundFx.harvest();
      // Khi trồng cây hoặc thu hoạch xong -> Hiện khung học từ vựng mềm mại!
      if (res.learningWord) {
        setFarmVocabCard(res.learningWord);
      }
    } catch (err) {
      soundFx.hurt();
      setToast(err.message);
    }
  };

  // Bắt phím WASD / Mũi tên / 1-7 / Space / E / B / I / M trên Nông Trại
  useEffect(() => {
    if (!snapshot || battleConfig) return;
    const down = (e) => {
      if (activeModal || pestQuiz) {
        if (e.key === 'Escape') { setActiveModal(null); setPestQuiz(null); return; }
        // Cho phép bấm phím 1–4 để chọn nhanh đáp án A–D khi bắt sâu!
        if (pestQuiz && /^[1-4]$/.test(e.key)) {
          const picked = pestQuiz.options[Number(e.key) - 1];
          if (picked) handleChoosePestOption(picked);
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) {
        e.preventDefault();
        keysRef.current.add(k);
      } else if (/^[1-8]$/.test(k)) {
        setHotbarIdx(Number(k) - 1);
        soundFx.keyClick();
      } else if (k === ' ' || k === 'e') {
        e.preventDefault();
        triggerFarmInteract();
      } else if (k === 'b') { setActiveModal('book'); soundFx.keyClick(); }
      else if (k === 'i') { setActiveModal('cave'); soundFx.keyClick(); }
      else if (k === 'm') { soundFx.enabled = !soundFx.enabled; setToast(soundFx.enabled ? 'Đã bật âm thanh 🔊' : 'Đã tắt âm thanh 🔇'); }
    };
    const up = (e) => keysRef.current.delete(e.key.toLowerCase());
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [Boolean(snapshot), Boolean(battleConfig), activeModal, pestQuiz, hotbarIdx]);

  // Vòng lặp di chuyển 8 hướng & vẽ Nông Trại 60fps + lưu tọa độ về BackEnd
  useEffect(() => {
    if (!snapshot || battleConfig) return;
    let rafId;
    let lastTs = performance.now();
    let lastSave = performance.now();

    const tick = (now) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;
      const ks = keysRef.current;
      let dx = 0, dy = 0;
      if (ks.has('w') || ks.has('arrowup'))    dy -= 1;
      if (ks.has('s') || ks.has('arrowdown'))  dy += 1;
      if (ks.has('a') || ks.has('arrowleft'))  dx -= 1;
      if (ks.has('d') || ks.has('arrowright')) dx += 1;

      const p = playerRef.current;
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        const speed = 5.0; // Tốc độ đi bộ chuẩn Stardew
        const nx = Math.max(0.8, Math.min(MAP_COLS - 0.8, p.x + (dx / len) * speed * dt));
        const ny = Math.max(3.85, Math.min(MAP_ROWS - 0.7, p.y + (dy / len) * speed * dt));
        // Kiểm tra va chạm Ao nước & Vách đá (cho phép đi lên cầu tàu gỗ!)
        if (!isFarmBlocked(nx, ny)) { p.x = nx; p.y = ny; }
        else if (!isFarmBlocked(nx, p.y)) { p.x = nx; }
        else if (!isFarmBlocked(p.x, ny)) { p.y = ny; }
        p.moving = true;
        if (dy < 0 && dx > 0) p.facing = 'north-east';
        else if (dy < 0 && dx < 0) p.facing = 'north-west';
        else if (dy > 0 && dx > 0) p.facing = 'south-east';
        else if (dy > 0 && dx < 0) p.facing = 'south-west';
        else if (dy < 0) p.facing = 'north';
        else if (dy > 0) p.facing = 'south';
        else if (dx > 0) p.facing = 'east';
        else if (dx < 0) p.facing = 'west';

        if (now - lastSave > 1800) {
          lastSave = now;
          wordFarmApi.savePosition(p.x, p.y, p.facing);
        }
      } else {
        p.moving = false;
      }

      const cvs = farmCanvasRef.current;
      if (cvs && snapshotRef.current) {
        const rect = cvs.getBoundingClientRect();
        if (cvs.width !== Math.floor(rect.width) || cvs.height !== Math.floor(rect.height)) {
          cvs.width = Math.max(320, Math.floor(rect.width));
          cvs.height = Math.max(200, Math.floor(rect.height));
        }
        renderFarmCanvas(cvs.getContext('2d'), cvs.width, cvs.height, {
          player: p,
          plots: snapshotRef.current.plots,
          role: snapshotRef.current.role,
          nearZone: findNearZone(),
        }, now);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [Boolean(snapshot), Boolean(battleConfig)]);

  // Xử lý chọn 1 trong 4 đáp án Trắc nghiệm Bắt Sâu
  const handleChoosePestOption = async (chosenWordObj) => {
    if (!pestQuiz) return;
    if (chosenWordObj.id !== pestQuiz.wordObj.id) {
      soundFx.hurt();
      setPestQuiz(prev => prev ? { ...prev, wrongIds: [...new Set([...prev.wrongIds, chosenWordObj.id])] } : null);
      setToast(`Chưa đúng! '${chosenWordObj.word}' là ${chosenWordObj.meaningVi}. Hãy chọn lại nhé!`);
      return;
    }
    const res = await wordFarmApi.interactPlot(pestQuiz.plotIndex, 'cure_pest', null, chosenWordObj.word, pestQuiz.wordObj.id);
    setSnapshot(res.snapshot);
    setToast(res.message);
    if (res.pestSolved) {
      soundFx.harvest();
      setFarmVocabCard(res.learningWord);
      setPestQuiz(null);
    }
  };

  // Click / Tap bằng chuột trên Canvas Nông Trại — BẮT BUỘC NHÂN VẬT ĐỨNG GẦN MỚI CHO TƯƠNG TÁC!
  const handleFarmCanvasClick = (e) => {
    const cvs = farmCanvasRef.current;
    if (!cvs) return;
    const p = playerRef.current;
    const hit = screenToFarmWorld(e.clientX, e.clientY, cvs, p);

    // 1. Nếu click vào 1 trong 16 ô đất 4x4 -> CHỈ cho thao tác khi Hero đứng sát cạnh (<= 1.65 ô)!
    const clickedPlot = tileToPlotIndex(hit.col, hit.row);
    if (clickedPlot >= 0) {
      const center = plotIndexToCenter(clickedPlot);
      const dist = Math.hypot(p.x - center.x, p.y - center.y);
      if (dist > 1.65) {
        soundFx.hurt();
        setToast('Hãy đi lại gần ô đất đó hơn mới dùng chuột thao tác được!');
        return;
      }
      triggerFarmInteract(clickedPlot);
      return;
    }

    // 2. Nếu click vào Quầy Shop / Nhà Chính / Rương Gỗ / Cổng Hang -> BẮT BUỘC Hero đang đứng sát điểm đó!
    const clickedZone = INTERACT_ZONES.find(z => {
      const dy = z.id === 'chest' ? 0.65 : 1.4;
      const rad = z.id === 'chest' ? 1.2 : 1.75;
      return Math.hypot(hit.wx - z.x, hit.wy - (z.y - dy)) <= rad;
    });
    if (clickedZone) {
      const distToZone = Math.hypot(p.x - clickedZone.x, p.y - clickedZone.y);
      if (distToZone > clickedZone.r + 0.3) {
        soundFx.hurt();
        const zoneName = clickedZone.id === 'shop' ? 'Quầy Shop' : (clickedZone.id === 'house' ? 'Nhà Chính' : (clickedZone.id === 'chest' ? 'Rương Gỗ' : 'Cổng Hang'));
        setToast(`Bạn đang đứng quá xa! Hãy di chuyển lại sát ${zoneName} mới tương tác được.`);
        return;
      }
      soundFx.keyClick();
      if (clickedZone.id === 'shop') setActiveModal('shop');
      if (clickedZone.id === 'house') setActiveModal('book');
      if (clickedZone.id === 'chest') setActiveModal('chest');
      if (clickedZone.id === 'cave') setActiveModal('cave');
      return;
    }

    // Click chỗ đất trống gần chân: chỉ tương tác nếu đang đứng sát ô đất hoặc sát công trình
    triggerFarmInteract(null);
  };

  if (booting) return <div className="game-viewport" style={{ alignItems: 'center', justifyContent: 'center', color: '#f6dfba' }}>Đang tải Word Farm Pixel 2D...</div>;

  return (
    <div className="game-viewport">
      {/* LỚP PHỦ BẮT BUỘC XOAY NGANG KHI MỞ TRÊN ĐIỆN THOẠI CẦM DỌC */}
      <div className="rotate-landscape-overlay">
        <div className="rotate-icon">📱</div>
        <h2 style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '1.1rem', color: '#ffd54f' }}>XOAY NGANG ĐIỆN THOẠI ĐỂ CHƠI!</h2>
        <p style={{ fontSize: '1.15rem', maxWidth: '24rem' }}>Word Farm Pixel 2D được tối ưu toàn màn hình ngang chuẩn Stardew Valley, không thanh cuộn.</p>
      </div>

      {/* MÀN HÌNH ĐĂNG NHẬP / ĐĂNG KÝ 100% PIXEL */}
      {!snapshot && <AuthPixelModal onSuccess={(s) => setSnapshot(s)} />}

      {/* MÀN HÌNH SÂN KHẤU CHIẾN ĐẤU 10 MÀN MULTI-WAVE */}
      {snapshot && battleConfig && (
        <BattleStageView
          snapshot={snapshot}
          stageNumber={battleConfig.stageNumber}
          loadoutCrops={battleConfig.loadoutCrops}
          activeBagCodes={battleConfig.activeBagCodes}
          onMarkSeen={(code) => {
            wordFarmApi.markMonsterSeen(code);
            setSnapshot(prev => ({ ...prev, seenMonsters: [...new Set([...prev.seenMonsters, code])] }));
          }}
          onConsumeItem={async (code) => {
            const s = await wordFarmApi.consumeCombatItem(code);
            setSnapshot(s);
          }}
          onCompleteBattle={async (payload) => {
            const s = await wordFarmApi.completeBattle(payload);
            setSnapshot(s);
          }}
          onRetreat={() => setBattleConfig(null)}
        />
      )}

      {/* MÀN HÌNH NÔNG TRẠI 2.5D ZOOM STARDEW */}
      {snapshot && !battleConfig && (
        <>
          <canvas ref={farmCanvasRef} onClick={handleFarmCanvasClick} style={{ width: '100%', height: '100%', display: 'block' }} />

          {/* HUD GÓC TRÊN-TRÁI SÁNG ẤM */}
          <div className="pixel-panel farm-hud-top-left">
            <img src={heroSpritePath(snapshot.role, 'south-east')} alt="Hero" style={{ width: '2.5rem', height: '2.5rem' }} />
            <div>
              <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.76rem' }}>
                {snapshot.displayName} ({ROLES[snapshot.role]?.nameVi}) • Lv.{snapshot.level}
              </div>
              <div style={{ fontSize: '1rem', color: 'var(--ink-soft)' }}>
                💰 <strong>{snapshot.gold}G</strong> | 📖 <strong>{snapshot.masteredVocabCount}/{snapshot.totalVocabCount}</strong> | ⚔️ Màn {snapshot.unlockedStage}/10
              </div>
            </div>
          </div>

          {/* 3 NÚT GÓC TRÊN-PHẢI: [B] SỔ SÁCH, [SHOP], [CỔNG HANG] */}
          <div className="farm-hud-top-right">
            <button className="farm-icon-btn" onClick={() => setActiveModal('book')}>
              <img src="/assets/TemplateObject/Icons/scroll_ancient_hint.png" alt="Book" style={{ width: '1.7rem', height: '1.7rem' }} />
              <span>SỔ [B]</span>
            </button>
            <button className="farm-icon-btn" onClick={() => setActiveModal('shop')}>
              <img src="/assets/TemplateObject/Icons/coin_gold_giant.png" alt="Shop" style={{ width: '1.7rem', height: '1.7rem' }} />
              <span>SHOP</span>
            </button>
            <button className="farm-icon-btn" onClick={() => setActiveModal('cave')}>
              <img src="/assets/TemplateObject/Icons/arrow_piercing.png" alt="Cave" style={{ width: '1.7rem', height: '1.7rem' }} />
              <span>HANG [I]</span>
            </button>
          </div>

          {toast && (
            <div className="pixel-panel" style={{ position: 'absolute', top: '4.6rem', left: '50%', transform: 'translateX(-50%)', padding: '0.28rem 0.85rem', fontSize: '1rem', zIndex: 30 }}>
              {toast}
            </div>
          )}

          {/* KHUNG HỌC TỪ VỰNG MỀM MẠI KHI TRỒNG CÂY / THU HOẠCH / BẮT SÂU */}
          {farmVocabCard && (
            <div className="pixel-panel farm-vocab-toast">
              <div>
                <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#1f7a38' }}>
                  🌱 HỌC NHANH TỪ MỚI: {farmVocabCard.word} ({farmVocabCard.meaningVi})
                </div>
                <div style={{ fontSize: '0.98rem' }}>{farmVocabCard.clueVi}</div>
              </div>
              <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                <button className="px-btn px-btn--blue px-btn--sm" onClick={() => soundFx.speakEnglish(farmVocabCard.word)}>🔊 NGHE</button>
                <button className="px-btn px-btn--sm" onClick={() => setFarmVocabCard(null)}>OK</button>
              </div>
            </div>
          )}

          {/* THANH HOTBAR 8 Ô TRÊN NGƯỜI (PHÍM 1-8 — PHÂN BIỆT RÕ HẠT / QUẢ / VẬT PHẨM!) */}
          <div className="farm-hotbar-wrap">
            {(() => {
              const cur = snapshot.hotbarSlots?.[hotbarIdx];
              const cm = cur ? getInventoryItemMeta(cur.id) : null;
              return (
                <div className="hotbar-caption">
                  {cm
                    ? `[${hotbarIdx + 1}] ${cm.label} — ${
                        cm.kind === 'tool'
                          ? (cm.id === 'tool:hoe' ? 'Xới đất trồng' : 'Tưới cây để bắt đầu mọc')
                          : cm.kind === 'seed'
                            ? 'HẠT GIỐNG (Dùng để gieo trồng)'
                            : cm.kind === 'crop'
                              ? (cm.plantable ? `Vừa trồng vừa đem vào Hang (${cm.hp} HP)` : `QUẢ thu hoạch — Đem vào Hang (${cm.hp} HP) hoặc bán`)
                              : 'Vật phẩm chiến đấu (Cất vào Rương hoặc mang vào Hang)'
                      }`
                    : `[${hotbarIdx + 1}] Ô trống — Mua thêm ở Shop hoặc lấy đồ từ Rương cạnh nhà`}
                </div>
              );
            })()}
            <div className="pixel-panel farm-hotbar">
              {(snapshot.hotbarSlots || Array(8).fill(null)).map((slot, idx) => {
                const meta = slot ? getInventoryItemMeta(slot.id) : null;
                return (
                  <button
                    key={idx}
                    className={`hotbar-slot ${hotbarIdx === idx ? 'active' : ''}`}
                    onClick={() => { setHotbarIdx(idx); soundFx.keyClick(); }}
                    title={meta ? `${meta.label} (${meta.shortTag})` : `Ô trống #${idx + 1}`}
                  >
                    <span className="hotbar-key">{idx + 1}</span>
                    {meta && (
                      <>
                        {idx >= 2 && <span className={`slot-mini-tag slot-mini-tag--${meta.kind}`}>{meta.shortTag}</span>}
                        <img src={meta.icon} alt={meta.label} style={{ width: '2rem', height: '2rem' }} />
                        {idx >= 2 && <span className="hotbar-qty">{slot.qty}</span>}
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* POPUP BẮT SÂU BỆNH 4 ĐÁP ÁN PIXEL (ƯU TIÊN ÔN TỪ LÀM SAI TRONG CHIẾN TRƯỜNG!) */}
          {pestQuiz && (
            <div className="modal-backdrop">
              <div className="pixel-panel" style={{ width: 'min(34rem, 94vw)', padding: '1.1rem 1.3rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', marginBottom: '0.55rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <img src="/assets/TemplateObject/Icons/potion_toxic_acid.png" alt="Pest" style={{ width: '2.1rem', height: '2.1rem' }} />
                    <h3 style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.92rem', color: '#c92a2a' }}>
                      SÂU BỆNH TẤN CÔNG Ô ĐẤT!
                    </h3>
                  </div>
                  <span className={`tier-badge ${pestQuiz.fromBattleReview ? 'tier-SPlus' : 'tier-B'}`}>
                    {pestQuiz.fromBattleReview ? 'ÔN TỪ SAI CHIẾN TRƯỜNG' : 'ÔN TỪ VỰNG'}
                  </span>
                </div>

                <div style={{ background: '#fff4d6', border: '0.16rem solid #8b552b', padding: '0.65rem 0.8rem', fontSize: '1.12rem', lineHeight: 1.35 }}>
                  <div><strong>Nghĩa tiếng Việt:</strong> <span style={{ color: '#1b7333', fontWeight: 700 }}>{pestQuiz.wordObj.meaningVi}</span></div>
                  <div style={{ color: '#5c3c20', marginTop: '0.2rem' }}><strong>Gợi ý:</strong> {pestQuiz.wordObj.clueVi}</div>
                </div>

                <div className="pest-options-grid">
                  {pestQuiz.options.map((opt, idx) => {
                    const isWrong = pestQuiz.wrongIds.includes(opt.id);
                    const letter = ['A', 'B', 'C', 'D'][idx];
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isWrong}
                        onClick={() => handleChoosePestOption(opt)}
                        className={`pest-choice-btn ${isWrong ? 'wrong' : ''}`}
                      >
                        <span className="pest-choice-key">{letter}</span>
                        <span>{opt.word}</span>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.65rem', fontSize: '0.94rem', color: 'var(--ink-soft)' }}>
                  <span>Bấm chọn đáp án đúng (hoặc nhấn phím <strong>1–4</strong>) để bắt sạch sâu!</span>
                  <button type="button" className="px-btn px-btn--wood px-btn--sm" onClick={() => setPestQuiz(null)}>ĐỂ SAU</button>
                </div>
              </div>
            </div>
          )}

          {/* CÁC MODAL PIXEL: SỔ CUỐN SÁCH, CHỢ QUÊ, CỔNG HANG 10 MÀN */}
          {activeModal === 'book' && (
            <BookCodexModal
              snapshot={snapshot}
              onClose={() => setActiveModal(null)}
              onRoleChange={async (role) => setSnapshot(await wordFarmApi.changeRole(role))}
              onLogout={() => { wordFarmApi.logout(); setSnapshot(null); setActiveModal(null); }}
            />
          )}
          {activeModal === 'shop' && (
            <ShopPixelModal
              snapshot={snapshot}
              onClose={() => setActiveModal(null)}
              onBuySeed={async (k, q) => setSnapshot(await wordFarmApi.buySeed(k, q))}
              onBuyItem={async (k, q) => setSnapshot(await wordFarmApi.buyCombatItem(k, q))}
              onUnlockRole={async (roleId) => setSnapshot(await wordFarmApi.unlockRole(roleId))}
              onSellProduce={async (k, q) => setSnapshot(await wordFarmApi.sellProduce(k, q))}
            />
          )}
          {activeModal === 'chest' && (
            <ChestStorageModal
              snapshot={snapshot}
              onClose={() => setActiveModal(null)}
              onMoveToChest={async (slotIdx, qty) => setSnapshot(await wordFarmApi.moveHotbarToChest(slotIdx, qty))}
              onMoveToHotbar={async (chestIdx, qty, targetSlotIdx) => setSnapshot(await wordFarmApi.moveChestToHotbar(chestIdx, qty, targetSlotIdx))}
              onQuickTransferAll={async (fromSource, itemId) => {
                const res = await wordFarmApi.quickTransferAllStacks(fromSource, itemId);
                setSnapshot(res.snapshot);
                return res.moved;
              }}
              onSwapHotbar={async (fromIdx, toIdx, qty) => setSnapshot(await wordFarmApi.swapHotbarSlots(fromIdx, toIdx, qty))}
              onMoveFruitToHp={async (src, srcIdx, cropKey, hpIdx) => setSnapshot(await wordFarmApi.moveFruitToHpSlot(src, srcIdx, cropKey, hpIdx))}
              onRemoveFruitFromHp={async (hpIdx, dest, destSlotIdx) => setSnapshot(await wordFarmApi.removeFruitFromHpSlot(hpIdx, dest, destSlotIdx))}
              onMoveItemToBag={async (src, srcIdx, itemCode, qty, bagIdx) => setSnapshot(await wordFarmApi.moveCombatItemToBagSlot(src, srcIdx, itemCode, qty, bagIdx))}
              onRemoveItemFromBag={async (bagIdx, qty, dest, destSlotIdx) => setSnapshot(await wordFarmApi.removeCombatItemFromBagSlot(bagIdx, qty, dest, destSlotIdx))}
            />
          )}
          {activeModal === 'cave' && (
            <LoadoutStageModal
              snapshot={snapshot}
              onClose={() => setActiveModal(null)}
              onRoleChange={async (role) => setSnapshot(await wordFarmApi.changeRole(role))}
              onMoveFruitToHp={async (src, srcIdx, cropKey, hpIdx) => setSnapshot(await wordFarmApi.moveFruitToHpSlot(src, srcIdx, cropKey, hpIdx))}
              onRemoveFruitFromHp={async (hpIdx, dest, destSlotIdx) => setSnapshot(await wordFarmApi.removeFruitFromHpSlot(hpIdx, dest, destSlotIdx))}
              onMoveItemToBag={async (src, srcIdx, itemCode, qty, bagIdx) => setSnapshot(await wordFarmApi.moveCombatItemToBagSlot(src, srcIdx, itemCode, qty, bagIdx))}
              onRemoveItemFromBag={async (bagIdx, qty, dest, destSlotIdx) => setSnapshot(await wordFarmApi.removeCombatItemFromBagSlot(bagIdx, qty, dest, destSlotIdx))}
              onValidateStart={async () => {
                const s = await wordFarmApi.validateReadyForBattle();
                setSnapshot(s);
                return s;
              }}
              onEnterStage={(stageNumber, loadoutCrops, activeBagCodes) => {
                setActiveModal(null);
                setBattleConfig({ stageNumber, loadoutCrops, activeBagCodes });
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
