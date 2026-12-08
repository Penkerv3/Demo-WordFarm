// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] ShopPixelModal.jsx — Chợ Quê (KHÔNG SCROLLBAR)
// - Kích thước khung CỐ ĐỊNH đồng đều 100% giữa cả 3 Tab, tách rõ các phần (không dính chữ!).
// - Cả 5 loại cây đều có bịch HẠT GIỐNG Pixel đồng bộ (seed_carrot..seed_pumpkin.png).
// - Đầy 8/8 ô túi đồ trên người sẽ chặn mua và nhắc cất bớt vào Rương gỗ!
// ============================================================================
import React, { useState } from 'react';
import { CROPS, ROLES, COMBAT_ITEMS, heroSpritePath } from '../data/gameCatalog';
import { soundFx } from '../game/soundFx';

export default function ShopPixelModal({ snapshot, onBuySeed, onBuyItem, onUnlockRole, onSellProduce, onClose }) {
  const [tab, setTab] = useState('seeds'); // 'seeds' | 'items' | 'roles' | 'sell'
  const [page, setPage] = useState(1);
  const [hoverInfo, setHoverInfo] = useState('Rê chuột vào vật phẩm để xem kỹ năng chi tiết!');
  const [msg, setMsg] = useState('');

  const itemsPerPage = 8;
  const totalPages = Math.ceil(COMBAT_ITEMS.length / itemsPerPage);
  const pageItems = COMBAT_ITEMS.slice((page - 1) * itemsPerPage, page * itemsPerPage);

  const runAction = async (fn, okText) => {
    try {
      await fn();
      soundFx.harvest();
      setMsg(okText);
    } catch (e) {
      soundFx.hurt();
      setMsg(e.message || 'Giao dịch thất bại!');
    }
  };

  const getInv = (k) => snapshot.cropInventories.find(c => c.cropKey === k) || { seedQty: 0, produceQty: 0 };
  const getBagQty = (code) => snapshot.backpackItems.find(b => b.itemCode === code)?.quantity || 0;
  const usedSlots = snapshot.usedHotbarSlots || 2;
  const unlockedRoles = snapshot.unlockedRoles || ['Farmer'];
  const shopRoles = Object.values(ROLES).filter(r => r.id !== 'Farmer');

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="pixel-panel"
        style={{
          width: 'min(58rem, 95vw)',
          height: 'min(33rem, 90vh)',
          padding: '1rem 1.25rem',
          display: 'flex',
          flexDirection: 'column',
          gap: '0.75rem',
        }}
        onClick={e => e.stopPropagation()}
      >
        {/* HÀNG 1 HEADER: TIÊU ĐỀ (TRÁI) — VÀNG + TÚI 8 Ô + NÚT ĐÓNG (PHẢI), TÁCH RÕ RÀNG KHÔNG DÍNH! */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexShrink: 0 }}>
          <h2 style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '1.08rem', whiteSpace: 'nowrap' }}>
            CHỢ QUÊ NÔNG TRẠI
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexShrink: 0 }}>
            <span className="tier-badge tier-S" style={{ fontSize: '0.78rem', padding: '0.32rem 0.65rem', whiteSpace: 'nowrap' }}>
              VÀNG: {snapshot.gold}G
            </span>
            <span
              className={`tier-badge ${usedSlots >= 8 ? 'tier-SPlus' : 'tier-C'}`}
              style={{ fontSize: '0.76rem', padding: '0.32rem 0.65rem', whiteSpace: 'nowrap' }}
            >
              TÚI ĐỒ: {usedSlots}/8 Ô
            </span>
            <button className="px-btn px-btn--red px-btn--sm" style={{ padding: '0.36rem 0.7rem' }} onClick={onClose}>
              ĐÓNG [ESC]
            </button>
          </div>
        </div>

        {/* HÀNG 2 HEADER: 4 NÚT TAB BẰNG NHAU TUYỆT ĐỐI (Hạt Giống | Vật Phẩm | Nhân Vật | Bán Quả) */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.65rem', flexShrink: 0 }}>
          <button
            className={`px-btn ${tab === 'seeds' ? 'px-btn--gold' : 'px-btn--wood'}`}
            style={{ padding: '0.46rem', fontSize: '0.74rem' }}
            onClick={() => { soundFx.keyClick(); setTab('seeds'); setMsg(''); }}
          >
            5 BỊCH HẠT GIỐNG
          </button>
          <button
            className={`px-btn ${tab === 'items' ? 'px-btn--gold' : 'px-btn--wood'}`}
            style={{ padding: '0.46rem', fontSize: '0.74rem' }}
            onClick={() => { soundFx.keyClick(); setTab('items'); setPage(1); setMsg(''); }}
          >
            24 COMBAT ITEMS
          </button>
          <button
            className={`px-btn ${tab === 'roles' ? 'px-btn--gold' : 'px-btn--wood'}`}
            style={{ padding: '0.46rem', fontSize: '0.74rem' }}
            onClick={() => { soundFx.keyClick(); setTab('roles'); setMsg(''); }}
          >
            4 NHÂN VẬT ({unlockedRoles.length}/5)
          </button>
          <button
            className={`px-btn ${tab === 'sell' ? 'px-btn--gold' : 'px-btn--wood'}`}
            style={{ padding: '0.46rem', fontSize: '0.74rem' }}
            onClick={() => { soundFx.keyClick(); setTab('sell'); setMsg(''); }}
          >
            BÁN NÔNG SẢN
          </button>
        </div>

        {/* PHẦN THÂN CHÍNH (CHIỀU CAO ĐỒNG ĐỀU 100% GIỮA CẢ 3 TAB!) */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {/* TAB 1: MUA 5 BỊCH HẠT GIỐNG ĐỒNG BỘ */}
          {tab === 'seeds' && (
            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.7rem' }}>
              {CROPS.map(c => {
                const inv = getInv(c.key);
                return (
                  <div
                    key={c.key}
                    style={{
                      background: '#fff3d6',
                      border: '0.16rem solid #4b2d18',
                      padding: '0.85rem 0.65rem',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.4rem',
                    }}
                  >
                    <span className="slot-mini-tag slot-mini-tag--seed" style={{ position: 'static', fontSize: '0.52rem', padding: '0.14rem 0.36rem' }}>
                      HẠT GIỐNG
                    </span>
                    <img src={c.seedIcon} alt={`Hạt ${c.nameVi}`} style={{ width: '3.6rem', height: '3.6rem' }} />
                    <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem', lineHeight: 1.25 }}>
                      Hạt {c.nameVi}
                    </strong>
                    <div style={{ fontSize: '0.96rem', color: '#4b2d18' }}>
                      {c.hp} HP • {c.growSec}s
                    </div>
                    <div style={{ fontSize: '0.9rem', color: 'var(--ink-soft)' }}>
                      Hạt: <strong>{inv.seedQty}</strong> | Quả: <strong>{inv.produceQty}</strong>
                    </div>
                    <button
                      className="px-btn px-btn--sm"
                      style={{ width: '100%', padding: '0.45rem 0.4rem' }}
                      disabled={snapshot.gold < c.seedPrice}
                      onClick={() => runAction(() => onBuySeed(c.key, 1), `Đã mua +1 Bịch Hạt ${c.nameVi} vào Túi 8 Ô!`)}
                    >
                      MUA {c.seedPrice}G
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 2: MUA 24 VẬT PHẨM TIER D->SS (LƯỚI 4x2 ĐỒNG ĐỀU, 3 TRANG) */}
          {tab === 'items' && (
            <>
              <div style={{ flex: 1, minHeight: 0, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridTemplateRows: 'repeat(2, 1fr)', gap: '0.65rem' }}>
                {pageItems.map(it => (
                  <div
                    key={it.code}
                    onMouseEnter={() => setHoverInfo(`[${it.tier === 'SPlus' ? 'S+' : it.tier}] ${it.nameEn}: ${it.descEn}`)}
                    style={{
                      background: '#fff3d6',
                      border: '0.16rem solid #4b2d18',
                      padding: '0.5rem 0.6rem',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      textAlign: 'center',
                      gap: '0.22rem',
                    }}
                  >
                    <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className={`tier-badge tier-${it.tier}`}>{it.tier === 'SPlus' ? 'S+' : it.tier}</span>
                      <span style={{ fontSize: '0.86rem', color: '#5c3818' }}>Có: <strong>{getBagQty(it.code)}</strong></span>
                    </div>
                    <img src={it.icon} alt={it.nameEn} style={{ width: '2.45rem', height: '2.45rem' }} />
                    <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.62rem', lineHeight: 1.2 }}>
                      {it.nameEn}
                    </strong>
                    <button
                      className="px-btn px-btn--sm"
                      style={{ width: '100%', padding: '0.32rem' }}
                      disabled={snapshot.gold < it.price}
                      onClick={() => runAction(() => onBuyItem(it.code, 1), `Đã mua +1 ${it.nameEn} vào Túi 8 Ô!`)}
                    >
                      MUA {it.price}G
                    </button>
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexShrink: 0 }}>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>◀ TRƯỚC</button>
                <span style={{ fontSize: '0.98rem', fontWeight: 700, textAlign: 'center', flex: 1 }}>{hoverInfo}</span>
                <button className="px-btn px-btn--wood px-btn--sm" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>TRANG {page}/{totalPages} ▶</button>
              </div>
            </>
          )}

          {/* TAB 3: MUA MỞ KHÓA 4 NHÂN VẬT (Xạ Thủ / Sát Thủ / Hộ Vệ / Pháp Sư) */}
          {tab === 'roles' && (
            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.7rem' }}>
              {shopRoles.map(r => {
                const owned = unlockedRoles.includes(r.id);
                return (
                  <div
                    key={r.id}
                    style={{
                      background: owned ? '#e8f5e0' : '#fff3d6',
                      border: `0.16rem solid ${owned ? '#2e8b44' : '#4b2d18'}`,
                      padding: '0.75rem 0.65rem',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.35rem',
                    }}
                  >
                    <span className={`tier-badge ${owned ? 'tier-C' : 'tier-S'}`} style={{ fontSize: '0.58rem' }}>
                      {owned ? 'ĐÃ MỞ KHÓA' : 'CHƯA MỞ KHÓA'}
                    </span>
                    <img src={heroSpritePath(r.id, 'south-east')} alt={r.nameVi} style={{ width: '4.1rem', height: '4.1rem' }} />
                    <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.78rem' }}>
                      {r.nameVi} ({r.id})
                    </strong>
                    <div style={{ fontSize: '0.9rem', lineHeight: 1.25, color: '#4b2d18' }}>
                      {r.skillShort}
                    </div>
                    {owned ? (
                      <button className="px-btn px-btn--gold px-btn--sm" disabled style={{ width: '100%', padding: '0.42rem' }}>
                        ĐÃ SỞ HỮU
                      </button>
                    ) : (
                      <button
                        className="px-btn px-btn--sm"
                        style={{ width: '100%', padding: '0.42rem' }}
                        disabled={snapshot.gold < r.price}
                        onClick={() => runAction(() => onUnlockRole(r.id), `Chúc mừng! Đã mở khóa nhân vật ${r.nameVi} — vào Sổ [B] hoặc Cổng Hang để sử dụng!`)}
                      >
                        MUA {r.price}G
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* TAB 4: BÁN 5 NÔNG SẢN THU HOẠCH (ĐỒNG ĐỀU Y HỆT TAB 1!) */}
          {tab === 'sell' && (
            <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.7rem' }}>
              {CROPS.map(c => {
                const inv = getInv(c.key);
                return (
                  <div
                    key={c.key}
                    style={{
                      background: '#fff3d6',
                      border: '0.16rem solid #4b2d18',
                      padding: '0.85rem 0.65rem',
                      textAlign: 'center',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.4rem',
                    }}
                  >
                    <span className="slot-mini-tag slot-mini-tag--crop" style={{ position: 'static', fontSize: '0.52rem', padding: '0.14rem 0.36rem' }}>
                      QUẢ / CỦ
                    </span>
                    <img src={c.icon} alt={c.nameEn} style={{ width: '3.6rem', height: '3.6rem' }} />
                    <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.74rem', lineHeight: 1.25 }}>
                      {c.nameVi} ({c.nameEn})
                    </strong>
                    <div style={{ fontSize: '0.96rem', color: '#4b2d18' }}>
                      Máu Hang: <strong>{c.hp} HP</strong>
                    </div>
                    <div style={{ fontSize: '0.94rem', color: 'var(--ink-soft)' }}>
                      Trong kho: <strong>{inv.produceQty}</strong>
                    </div>
                    <button
                      className="px-btn px-btn--gold px-btn--sm"
                      style={{ width: '100%', padding: '0.45rem 0.4rem' }}
                      disabled={inv.produceQty < 1}
                      onClick={() => runAction(() => onSellProduce(c.key, 1), `Đã bán 1 ${c.nameVi} (+${c.sellPrice}G)!`)}
                    >
                      BÁN +{c.sellPrice}G
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* THANH THÔNG BÁO CỐ ĐỊNH CHIỀU CAO DƯỚI CÙNG (KHÔNG LÀM NHẢY KHUNG KHI BẤM MUA/BÁN!) */}
        <div
          style={{
            minHeight: '2.15rem',
            padding: '0.32rem 0.7rem',
            background: msg ? '#e8f5e9' : '#f1dab1',
            border: `0.14rem solid ${msg ? '#2fa34b' : '#9c6e3f'}`,
            fontSize: '0.96rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {msg || 'Mẹo: Bịch Hạt Giống dùng để trồng ngoài vườn — Quả/Củ thu hoạch dùng làm máu vào Hang hoặc bán kiếm Vàng!'}
        </div>
      </div>
    </div>
  );
}
