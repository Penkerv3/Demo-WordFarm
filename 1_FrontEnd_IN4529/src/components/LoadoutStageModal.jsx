// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] LoadoutStageModal.jsx — Cổng Hang 10 Màn
// ĐỒNG BỘ 100% KHO VẬT LÝ VỚI RƯƠNG GỖ (KHÔNG SAO CHÉP!):
// - Bấm quả ở Kho -> RÚT THẬT 1 quả vào ô HP#1..3; bấm ô HP#1..3 -> TRẢ THẬT về Rương!
// - Bấm vật phẩm ở Kho -> RÚT THẬT sang 6 ô Túi Hang; bấm ô Túi Hang -> TRẢ THẬT về Rương!
// ============================================================================
import React, { useState } from 'react';
import { CROPS, ROLES, STAGES, COMBAT_ITEMS, heroSpritePath, getEffectiveCropHp } from '../data/gameCatalog';
import { soundFx } from '../game/soundFx';

export default function LoadoutStageModal({
  snapshot, onRoleChange, onMoveFruitToHp, onRemoveFruitFromHp,
  onMoveItemToBag, onRemoveItemFromBag, onValidateStart, onEnterStage, onClose
}) {
  const [activeSlotIdx, setActiveSlotIdx] = useState(0);
  const [selectedStage, setSelectedStage] = useState(snapshot.unlockedStage || 1);
  const [error, setError] = useState('');

  const role = ROLES[snapshot.role] || ROLES.Farmer;
  const slots = snapshot.loadoutCrops || [null, null, null];
  const combatBagSlots = snapshot.combatBagSlots || [null, null, null, null, null, null];
  const freeStockOf = (k) => snapshot.cropInventories.find(c => c.cropKey === k)?.produceQty || 0;
  const totalHp = slots.reduce((s, k) => s + (k ? getEffectiveCropHp(snapshot.role, k) : 0), 0);

  // Bấm ô HP#1..3: nếu có quả -> trả thật 1 quả về Rương gỗ; nếu trống -> chọn ô đó
  const handleSlotClick = async (idx) => {
    setError('');
    setActiveSlotIdx(idx);
    if (slots[idx]) {
      try {
        await onRemoveFruitFromHp(idx, 'chest', null);
        soundFx.keyClick();
      } catch (e) { soundFx.hurt(); setError(e.message); }
    } else {
      soundFx.keyClick();
    }
  };

  // Bấm 1 loại quả trong kho tự do -> rút thật 1 quả lắp vào ô HP trống (hoặc ô đang chọn)
  const equipCropToSlot = async (cropKey) => {
    setError('');
    let targetIdx = slots[activeSlotIdx] === null ? activeSlotIdx : slots.findIndex(x => x === null);
    if (targetIdx < 0) targetIdx = activeSlotIdx;
    try {
      await onMoveFruitToHp('any', 0, cropKey, targetIdx);
      soundFx.keyClick();
      setActiveSlotIdx((targetIdx + 1) % 3);
    } catch (e) {
      soundFx.hurt();
      setError(e.message);
    }
  };

  // Bấm vật phẩm trong kho tự do -> chuyển thật vào ô trống đầu tiên trong 6 ô Túi Hang
  const equipFreeItem = async (itemCode, qty) => {
    setError('');
    let bagIdx = combatBagSlots.findIndex(s => s?.code === itemCode);
    if (bagIdx < 0) bagIdx = combatBagSlots.findIndex(s => !s);
    if (bagIdx < 0) { soundFx.hurt(); setError('6 ô Túi Hang đã đầy! Bấm vào 1 món đang lắp để trả về Rương.'); return; }
    try {
      await onMoveItemToBag('any', 0, itemCode, qty, bagIdx);
      soundFx.keyClick();
    } catch (e) { soundFx.hurt(); setError(e.message); }
  };

  // Bấm vật phẩm đang nằm trong 6 ô Túi Hang -> trả thật về Rương gỗ
  const unequipBagSlot = async (bagIdx) => {
    setError('');
    try {
      await onRemoveItemFromBag(bagIdx, null, 'chest', null);
      soundFx.keyClick();
    } catch (e) { soundFx.hurt(); setError(e.message); }
  };

  const handleStart = async () => {
    setError('');
    try {
      const snap = await onValidateStart();
      const bagCodes = (snap.combatBagSlots || []).filter(Boolean).map(s => s.code);
      onEnterStage(selectedStage, snap.loadoutCrops, bagCodes);
    } catch (e) {
      soundFx.hurt();
      setError(e.message || 'Chưa đủ 3 quả máu hợp lệ để vào Hang!');
    }
  };

  const freeCombatItems = (snapshot.backpackItems || []).filter(b => b.quantity > 0).slice(0, 6);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="pixel-panel" style={{ width: 'min(62rem, 96vw)', padding: '0.9rem 1.15rem' }} onClick={e => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
          <h2 style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.98rem' }}>CỔNG HANG CHIẾN ĐẤU — CHUẨN BỊ & CHỌN 10 MÀN</h2>
          <button className="px-btn px-btn--red px-btn--sm" onClick={onClose}>ĐÓNG [ESC]</button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '0.85rem' }}>
          {/* CỘT TRÁI */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.42rem' }}>
            <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>BƯỚC 1: CHỌN CHỨC VỤ (MỞ KHÓA TẠI SHOP)</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.35rem' }}>
              {Object.values(ROLES).map(r => {
                const unlocked = (snapshot.unlockedRoles || ['Farmer']).includes(r.id);
                return (
                  <button
                    key={r.id}
                    disabled={!unlocked}
                    onClick={() => { soundFx.keyClick(); setError(''); onRoleChange(r.id); }}
                    style={{
                      padding: '0.28rem',
                      background: !unlocked ? '#c2b39d' : (snapshot.role === r.id ? '#fff1b3' : '#e4c390'),
                      border: snapshot.role === r.id ? '0.2rem solid #d93829' : '0.15rem solid #4b2d18',
                      opacity: unlocked ? 1 : 0.65,
                      display: 'flex', flexDirection: 'column', alignItems: 'center'
                    }}
                  >
                    <img src={heroSpritePath(r.id, 'south-east')} alt={r.id}
                      style={{ width: '2.2rem', height: '2.2rem', filter: unlocked ? 'none' : 'brightness(0) opacity(0.7)' }} />
                    <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.56rem' }}>
                      {unlocked ? r.nameVi : `${r.price}G`}
                    </span>
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: '0.92rem', background: '#fff3d6', padding: '0.3rem 0.5rem', border: '0.12rem solid #8b552b' }}>
              <strong>{role.nameVi}:</strong> {role.skillShort}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem' }}>BƯỚC 2: 3 QUẢ MÁU (RÚT THẬT TỪ KHO)</span>
              <span className="tier-badge tier-S">TỔNG MÁU: {totalHp} HP</span>
            </div>

            {/* 3 Ô MÁU THẬT */}
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              {slots.map((k, i) => {
                const c = k ? CROPS.find(x => x.key === k) : null;
                return (
                  <button key={i} type="button" onClick={() => handleSlotClick(i)}
                    title={c ? 'Bấm để tháo & trả quả về Rương gỗ' : 'Bấm rồi chọn quả bên dưới'}
                    style={{
                      flex: 1, height: '2.7rem', background: !c ? '#dfc293' : '#fff3d6',
                      border: activeSlotIdx === i ? '0.2rem solid #d93829' : '0.16rem solid #4b2d18',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.32rem', position: 'relative'
                    }}>
                    <span style={{ position: 'absolute', top: '0.06rem', left: '0.2rem', fontFamily: 'var(--font-pixel-title)', fontSize: '0.52rem', color: '#7a441e' }}>#{i + 1}</span>
                    {c ? (
                      <>
                        <img src={c.icon} alt={c.nameEn} style={{ width: '1.7rem', height: '1.7rem' }} />
                        <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem', color: '#c43232' }}>{getEffectiveCropHp(snapshot.role, k)} HP</span>
                        <span style={{ fontSize: '0.72rem', color: '#991b1b', fontWeight: 700 }}>✕</span>
                      </>
                    ) : <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.6rem', color: '#7a441e' }}>TRỐNG</span>}
                  </button>
                );
              })}
            </div>

            {/* KHO QUẢ TỰ DO (Rương + Túi 8 Ô — đã trừ các quả lắp ở trên!) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.3rem' }}>
              {CROPS.map(c => {
                const banned = role.banned?.includes(c.key);
                const isFav = role.favorite === c.key;
                const avail = freeStockOf(c.key);
                const effHp = getEffectiveCropHp(snapshot.role, c.key);
                return (
                  <button key={c.key} disabled={banned || avail <= 0} onClick={() => equipCropToSlot(c.key)}
                    style={{
                      padding: '0.26rem 0.2rem', background: banned ? '#f5b8b8' : (isFav ? '#fff0a8' : '#f7e5c2'),
                      border: isFav ? '0.16rem solid #c97a10' : '0.14rem solid #4b2d18',
                      opacity: (banned || avail <= 0) ? 0.5 : 1,
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.06rem'
                    }}>
                    <img src={c.icon} alt={c.nameEn} style={{ width: '1.6rem', height: '1.6rem' }} />
                    <span style={{ fontSize: '0.76rem', fontWeight: 700, color: banned ? '#991b1b' : '#2c1507' }}>
                      {banned ? 'CẤM' : `Kho: ${avail}`}
                    </span>
                    <span style={{ fontSize: '0.68rem', color: isFav ? '#a15207' : '#5e391b' }}>
                      {isFav ? `★ ${effHp} HP` : `${effHp} HP`}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* 6 Ô VẬT PHẨM ĐANG MANG VÀO HANG + VẬT PHẨM CÒN TRONG KHO */}
            <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>
              TÚI VẬT PHẨM ĐANG MANG VÀO HANG ({combatBagSlots.filter(Boolean).length}/6 — Bấm để trả về Rương)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '0.28rem' }}>
              {combatBagSlots.map((slot, i) => {
                const spec = slot ? COMBAT_ITEMS.find(x => x.code === slot.code) : null;
                return (
                  <button key={i} disabled={!spec} onClick={() => unequipBagSlot(i)}
                    title={spec ? `${spec.nameEn} x${slot.qty} (Bấm trả về Rương)` : 'Ô trống'}
                    style={{
                      height: '2.85rem', background: spec ? '#d2f5d0' : '#e0c79c',
                      border: spec ? '0.16rem solid #2fa34b' : '0.12rem solid #6e4522',
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
                    }}>
                    {spec ? (
                      <>
                        <img src={spec.icon} alt={spec.nameEn} style={{ width: '1.5rem', height: '1.5rem' }} />
                        <span style={{ fontSize: '0.72rem', fontWeight: 700 }}>x{slot.qty}</span>
                      </>
                    ) : <span style={{ fontSize: '0.68rem', color: '#7a5a34' }}>—</span>}
                  </button>
                );
              })}
            </div>

            {freeCombatItems.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem', flexWrap: 'nowrap' }}>
                <span style={{ fontSize: '0.82rem', color: '#5c3818', flexShrink: 0 }}>Trong kho:</span>
                {freeCombatItems.map(b => {
                  const spec = COMBAT_ITEMS.find(i => i.code === b.itemCode);
                  if (!spec) return null;
                  return (
                    <button key={b.itemCode} onClick={() => equipFreeItem(b.itemCode, b.quantity)}
                      title={`Rút ${spec.nameEn} x${b.quantity} từ kho lắp vào Túi Hang`}
                      style={{ padding: '0.16rem 0.3rem', background: '#f5dfb6', border: '0.12rem solid #6e4522', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                      <img src={spec.icon} alt="" style={{ width: '1.25rem', height: '1.25rem' }} />
                      <span style={{ fontSize: '0.74rem' }}>x{b.quantity}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* CỘT PHẢI: CHỌN 10 MÀN ĐẤU */}
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '0.5rem' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem', marginBottom: '0.4rem' }}>BƯỚC 3: CHỌN MÀN ĐẤU (1 → 10)</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.38rem' }}>
                {STAGES.map(st => {
                  const locked = st.id > snapshot.unlockedStage;
                  const active = selectedStage === st.id;
                  return (
                    <button key={st.id} disabled={locked} onClick={() => { soundFx.keyClick(); setSelectedStage(st.id); }}
                      style={{
                        padding: '0.4rem 0.55rem', textAlign: 'left',
                        background: locked ? '#b8a58e' : (active ? '#ffe899' : '#fff3d6'),
                        border: active ? '0.2rem solid #d93829' : '0.14rem solid #4b2d18',
                        opacity: locked ? 0.55 : 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center'
                      }}>
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.7rem' }}>
                        {locked ? '🔒' : (st.id === 10 ? '🐉' : '⚔️')} MÀN {st.id}
                      </span>
                      <span style={{ fontSize: '0.88rem', color: st.id >= 9 ? '#b81d1d' : '#5e391b' }}>
                        {st.tier} ({st.waves.length} đợt)
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && <div style={{ background: '#ffd6d6', border: '0.14rem solid #d64242', color: '#8f1b1b', padding: '0.35rem 0.5rem', fontSize: '0.94rem' }}>{error}</div>}

            <button className="px-btn" style={{ padding: '0.7rem', fontSize: '0.92rem' }} onClick={handleStart}>
              VÀO MÀN {selectedStage} CHIẾN ĐẤU! [ENTER]
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
