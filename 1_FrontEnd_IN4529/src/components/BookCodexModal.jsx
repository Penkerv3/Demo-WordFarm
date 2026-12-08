// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 4] BookCodexModal.jsx — Sổ Bách Khoa Kiểu Pixel Grimoire
// - Phong cách sách mở cổ điển (Collection Book): bìa da nâu, trang giấy da kem,
//   dải tab icon gắn liền rìa phải (mục đang chọn sáng liền trang sách!).
// - Bố cục 2 trang TRÁI (Lưới chọn ô vuông có khung góc pixel) ↔ PHẢI (Bảng chi tiết nhân vật / quái / item / hiệu ứng)!
// - Từ điển 100 từ giữ đúng 10 từ/trang (5 trái + 5 phải), TUYỆT ĐỐI KHÔNG SCROLLBAR!
// ============================================================================
import React, { useEffect, useState } from 'react';
import { CROPS, ROLES, COMBAT_ITEMS, MONSTER_DEFS, EFFECT_GUIDE, heroSpritePath } from '../data/gameCatalog';
import { wordFarmApi, getConnectionMode } from '../services/wordFarmApi';
import { soundFx } from '../game/soundFx';

const BOOKMARKS = [
  { id: 'roles',    label: '5 ROLES',  icon: '/assets/Hero2D/Tanker/Tanker/rotations/south-east.png' },
  { id: 'monsters', label: 'QUÁI VẬT', icon: '/assets/TemplateObject/Icons/eyeball_true_sight.png' },
  { id: 'items',    label: '24 ITEMS', icon: '/assets/TemplateObject/Icons/potion_health_jar.png' },
  { id: 'effects',  label: 'HIỆU ỨNG', icon: '/assets/Effect/BuffsAndDebuffs/Buffs/attack_boost.png' },
  { id: 'vocab',    label: 'TỪ VỰNG',  icon: '/assets/TemplateObject/Icons/scroll_ancient_hint.png' },
  { id: 'settings', label: 'CÀI ĐẶT',  icon: '/assets/TemplateObject/Icons/key_rusty_bronze.png' },
];

const ROLE_DETAILS = {
  Farmer: {
    titleEn: 'Village Farmer',
    weaponType: 'Cận chiến • Chọt giáo',
    skillName: 'Spear Thrust & Scarecrow',
    skillIcon: '/assets/TemplateObject/RPG_Items_Tools/rpg_item_82.png',
    passive: 'Bù Nhìn Rơm đỡ hộ 2 HP đầu trận. Combo x2 hồi +1 HP. Thắng màn nhận +25% Vàng.',
    strategy: 'Không bị cấm bất kỳ quả nào — cực kỳ linh hoạt cho cả tân thủ lẫn cày vàng!',
  },
  Ranger: {
    titleEn: 'Forest Archer',
    weaponType: 'Tầm xa • Bắn tên xuyên rào',
    skillName: 'Double Shot & Eagle Eye',
    skillIcon: '/assets/TemplateObject/Icons/arrow_piercing.png',
    passive: 'Bỏ qua Khiêu Khích & bắn trúng 100% Quái Bay. +15% Chí Mạng/Cà Rốt (tối đa 45%). Tự mở chữ cái đầu!',
    strategy: 'Quả Tủ: Cà Rốt (+1 HP). Bị CẤM mang Bí Ngô — hãy kết hợp Cà Rốt + Dưa Hấu!',
  },
  Assassin: {
    titleEn: 'Shadow Assassin',
    weaponType: 'Cận chiến • Chém 2 nhát',
    skillName: 'Double Slash & 10s Blitz',
    skillIcon: '/assets/Effect/BuffsAndDebuffs/Buffs/swiftness.png',
    passive: 'Đòn đầu mỗi đợt x2 DMG, né đòn 30%. Giải đúng trong 10s Thần Tốc được thưởng thêm +1 lượt đánh!',
    strategy: 'Quả Tủ: Cà Chua (3 HP). Cấm Dưa Hấu, tối đa 2 Bí Ngô (-3s Thần Tốc mỗi quả).',
  },
  Paladin: {
    titleEn: 'Holy Guardian',
    weaponType: 'Cận chiến • Kiếm đơn vàng',
    skillName: 'Holy Aegis & Counter',
    skillIcon: '/assets/TemplateObject/Icons/turtle_shell_shield.png',
    passive: 'Combo x3 dựng Khiên Thánh chặn 100% sát thương đòn đánh tiếp theo và phản lại 1 DMG vào quái!',
    strategy: 'Quả Tủ: Bí Ngô (6 HP — trâu nhất game!). Bị CẤM mang Cà Chua.',
  },
  Mage: {
    titleEn: 'Elemental Mage',
    weaponType: 'Tầm xa • 5 Nguyên Tố',
    skillName: 'Five Elements Surge',
    skillIcon: '/assets/Effect/BuffsAndDebuffs/Buffs/element_boost.png',
    passive: 'Bỏ qua Khiêu Khích. Mỗi đòn tung 1 trong 5 hệ (20%/hệ): Lửa đốt, Điện lan, Thảo hồi máu, Băng làm chậm, Phép xuyên giáp (-2 HP). Combo ≥ 2 tự mở nghĩa VN!',
    strategy: 'Quả Tủ: Dưa Hấu (5 HP). Bị CẤM mang Khoai Tây.',
  },
};

export default function BookCodexModal({ snapshot, onClose, onRoleChange, onLogout }) {
  const [tab, setTab] = useState('roles');
  const [vocabPage, setVocabPage] = useState(1);
  const [vocabFilter, setVocabFilter] = useState('all');
  const [vocabData, setVocabData] = useState({ page: 1, totalPages: 10, items: [] });

  // State chọn mục bên Trang Trái -> Hiển thị chi tiết bên Trang Phải!
  const [selectedRoleId, setSelectedRoleId] = useState(snapshot.role || 'Farmer');
  const [monsterPage, setMonsterPage] = useState(1);
  const monsterList = Object.values(MONSTER_DEFS);
  const [selectedMonsterCode, setSelectedMonsterCode] = useState(monsterList[0]?.code || 'slime');

  const [itemPage, setItemPage] = useState(1);
  const [selectedItemCode, setSelectedItemCode] = useState(COMBAT_ITEMS[0]?.code || 'empty_water_vial');
  const [effectPage, setEffectPage] = useState(1);
  const [selectedEffectKey, setSelectedEffectKey] = useState(EFFECT_GUIDE[0]?.key || 'shield');

  const [soundOn, setSoundOn] = useState(soundFx.enabled);
  const unlockedRoles = snapshot.unlockedRoles || ['Farmer'];

  useEffect(() => {
    if (tab === 'vocab') {
      wordFarmApi.getCodexPage(vocabPage, vocabFilter).then(setVocabData);
    }
  }, [tab, vocabPage, vocabFilter]);

  const switchTab = (id) => {
    soundFx.keyClick();
    setTab(id);
  };

  // Phân trang lưới 3x3 cho Quái Vật (9 con/trang -> 3 trang)
  const monstersPerPage = 9;
  const monsterTotalPages = Math.ceil(monsterList.length / monstersPerPage);
  const pagedMonsters = monsterList.slice((monsterPage - 1) * monstersPerPage, monsterPage * monstersPerPage);
  const activeMonster = MONSTER_DEFS[selectedMonsterCode] || monsterList[0];

  // Phân trang lưới 4x3 cho 24 Vật Phẩm (12 món/trang -> 2 trang)
  const itemsPerPage = 12;
  const itemTotalPages = Math.ceil(COMBAT_ITEMS.length / itemsPerPage);
  const pagedItems = COMBAT_ITEMS.slice((itemPage - 1) * itemsPerPage, itemPage * itemsPerPage);
  const activeItem = COMBAT_ITEMS.find(i => i.code === selectedItemCode) || COMBAT_ITEMS[0];

  // Phân trang lưới 4x3 cho 24 Hiệu Ứng Buff / Debuff (12 hiệu ứng/trang -> 2 trang)
  const effectsPerPage = 12;
  const effectTotalPages = Math.ceil(EFFECT_GUIDE.length / effectsPerPage);
  const pagedEffects = EFFECT_GUIDE.slice((effectPage - 1) * effectsPerPage, effectPage * effectsPerPage);

  const activeRole = ROLES[selectedRoleId] || ROLES.Farmer;
  const activeRoleUnlocked = unlockedRoles.includes(activeRole.id);
  const activeRoleDetail = ROLE_DETAILS[activeRole.id] || ROLE_DETAILS.Farmer;
  const activeEffect = EFFECT_GUIDE.find(e => e.key === selectedEffectKey) || EFFECT_GUIDE[0];

  const seenSet = new Set(snapshot.seenMonsters || []);
  const cropName = (key) => CROPS.find(c => c.key === key)?.nameVi || key;
  const cropIcon = (key) => CROPS.find(c => c.key === key)?.icon;
  const bagQtyOf = (code) => snapshot.backpackItems?.find(b => b.itemCode === code)?.quantity || 0;

  const tabHeading = {
    roles: 'COLLECTION • 5 NHÂN VẬT',
    monsters: 'COLLECTION • QUÁI VẬT & BOSS',
    items: 'COLLECTION • 24 VẬT PHẨM',
    effects: 'COLLECTION • HIỆU ỨNG',
    vocab: 'COLLECTION • 100 TỪ NÔNG SẢN',
    settings: 'COLLECTION • HỒ SƠ & CÀI ĐẶT',
  }[tab];

  const renderVocabRow = (w) => (
    <div key={w.id} className="grimoire-vocab-row">
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.4rem', flexWrap: 'wrap' }}>
          <strong style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.84rem', color: '#2f1c10' }}>
            {w.id}. {w.word}
          </strong>
          <span style={{ fontSize: '1.04rem', fontWeight: 700, color: '#6b4423' }}>({w.meaningVi})</span>
        </div>
        <div style={{ fontSize: '0.94rem', color: '#4f3822', lineHeight: 1.2 }}>{w.clueVi}</div>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem', flexShrink: 0 }}>
        <button className="px-btn px-btn--blue px-btn--sm" onClick={() => soundFx.speakEnglish(w.word)} title="Nghe phát âm">🔊</button>
        <span style={{
          fontFamily: 'var(--font-pixel-title)', fontSize: '0.6rem', padding: '0.2rem 0.36rem',
          background: w.mastery === 'Mastered' ? '#2e8b44' : (w.mastery === 'NeedReview' ? '#c93838' : '#8d7a5b'),
          color: '#fff', border: '0.12rem solid #3a2618', minWidth: '3.9rem', textAlign: 'center'
        }}>
          {w.mastery === 'Mastered' ? 'THUỘC' : (w.mastery === 'NeedReview' ? 'ÔN LẠI' : 'MỚI')}
        </span>
      </div>
    </div>
  );

  return (
    <div className="modal-backdrop grimoire-backdrop" onClick={onClose}>
      <div className="grimoire-shell" onClick={e => e.stopPropagation()}>
        {/* THANH TIÊU ĐỀ TRÊN CÙNG GIỐNG ẢNH MẪU: NÚT QUAY LẠI (TRÁI) + CHỮ COLLECTION (GIỮA) */}
        <div className="grimoire-topbar">
          <button className="grimoire-back-btn" onClick={onClose} title="Đóng Sổ (ESC)">
            ◀ ESC
          </button>
          <h2 className="grimoire-main-title">{tabHeading}</h2>
          <div style={{ width: '5.5rem' }} />
        </div>

        {/* THÂN CUỐN SÁCH MỞ + DẢI TAB ICON RÌA PHẢI */}
        <div className="grimoire-book-row">
          <div className="grimoire-leather-cover">
            <div className="grimoire-pages">

              {/* ================================================================= */}
              {/* TAB 1: 5 NHÂN VẬT — TRÁI: LƯỚI CHỌN NHÂN VẬT | PHẢI: THÔNG TIN    */}
              {/* ================================================================= */}
              {tab === 'roles' && (
                <>
                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">DANH SÁCH CHỨC VỤ (5)</span>
                      <span style={{ fontSize: '0.94rem', color: '#6b4b2a' }}>Bấm nhân vật để xem chi tiết</span>
                    </div>

                    <div className="grimoire-grid grimoire-grid--3x2">
                      {Object.values(ROLES).map(r => {
                        const isSelected = selectedRoleId === r.id;
                        const isEquipped = snapshot.role === r.id;
                        const isUnlocked = unlockedRoles.includes(r.id);
                        return (
                          <button
                            key={r.id}
                            type="button"
                            onClick={() => { soundFx.keyClick(); setSelectedRoleId(r.id); }}
                            className={`grimoire-cell ${isSelected ? 'selected' : ''}`}
                          >
                            {isEquipped && <span className="grimoire-cell-tag">ĐANG DÙNG</span>}
                            {!isUnlocked && <span className="grimoire-cell-tag grimoire-cell-tag--boss">KHÓA</span>}
                            <img
                              src={heroSpritePath(r.id, 'south-east')}
                              alt={r.nameVi}
                              style={{
                                width: '4.6rem', height: '4.6rem',
                                filter: isUnlocked ? 'none' : 'brightness(0) opacity(0.68)'
                              }}
                            />
                            <span className="grimoire-cell-name">{isUnlocked ? r.nameVi : `${r.nameVi} (${r.price}G)`}</span>
                          </button>
                        );
                      })}
                      {/* Ô thứ 6 để TRỐNG HOÀN TOÀN (không để chữ hay icon thừa!) */}
                      <div className="grimoire-cell grimoire-cell--locked" />
                    </div>

                    <div className="grimoire-pager">
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.72rem', color: '#5c4328' }}>
                        ĐANG TRANG BỊ: {ROLES[snapshot.role]?.nameVi.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  {/* TRANG PHẢI: THÔNG TIN CHI TIẾT NHÂN VẬT ĐANG CHỌN */}
                  <div className="grimoire-page grimoire-detail-page">
                    <div className="grimoire-name-header">
                      <div className="grimoire-name-banner">
                        {activeRole.nameVi} ({activeRole.id})
                      </div>
                      <div className="grimoire-skill-badge-box">
                        <img src={activeRoleDetail.skillIcon} alt="Skill" style={{ width: '2.4rem', height: '2.4rem' }} />
                      </div>
                    </div>

                    <div className="grimoire-profile-top">
                      <div className="grimoire-portrait-box">
                        <img
                          src={heroSpritePath(activeRole.id, 'south-east')}
                          alt={activeRole.id}
                          style={{ width: '5.4rem', height: '5.4rem', filter: activeRoleUnlocked ? 'none' : 'brightness(0) opacity(0.72)' }}
                        />
                      </div>
                      <div className="grimoire-stats-col">
                        <div className="grimoire-rank-line">★★★ {activeRoleDetail.titleEn}</div>
                        <div className="grimoire-type-line">{activeRoleDetail.weaponType}</div>
                        <div className="grimoire-stat-grid">
                          <div className="grimoire-stat-item">
                            <span style={{ color: '#207a36', fontWeight: 700 }}>Quả Tủ (+1 HP):</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem' }}>
                              {activeRole.favorite ? (
                                <>
                                  <img src={cropIcon(activeRole.favorite)} alt="" style={{ width: '1.25rem', height: '1.25rem' }} />
                                  <strong>{cropName(activeRole.favorite)}</strong>
                                </>
                              ) : <strong>Tự do</strong>}
                            </div>
                          </div>
                          <div className="grimoire-stat-item">
                            <span style={{ color: '#b92b2b', fontWeight: 700 }}>Quả Bị Cấm:</span>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.28rem' }}>
                              {activeRole.banned?.length ? (
                                <>
                                  <img src={cropIcon(activeRole.banned[0])} alt="" style={{ width: '1.25rem', height: '1.25rem' }} />
                                  <strong>{activeRole.banned.map(cropName).join(', ')}</strong>
                                </>
                              ) : <strong>Không cấm</strong>}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grimoire-skill-panel">
                      <div className="grimoire-skill-panel-head">
                        <div className="grimoire-mini-icon-box">
                          <img src={activeRoleDetail.skillIcon} alt="Skill" style={{ width: '2.2rem', height: '2.2rem' }} />
                        </div>
                        <div>
                          <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#2b180b' }}>
                            {activeRoleDetail.skillName}
                          </div>
                          <div style={{ fontSize: '0.92rem', color: '#8f4718' }}>Kỹ năng độc quyền chức vụ</div>
                        </div>
                      </div>
                      <p className="grimoire-skill-desc">{activeRoleDetail.passive}</p>
                      <p className="grimoire-skill-tip"><strong>Chiến thuật:</strong> {activeRoleDetail.strategy}</p>
                    </div>

                    <div className="grimoire-detail-footer">
                      {activeRoleUnlocked ? (
                        <button
                          className={`px-btn ${snapshot.role === activeRole.id ? 'px-btn--gold' : ''}`}
                          style={{ width: '100%', padding: '0.55rem' }}
                          onClick={() => { soundFx.harvest(); onRoleChange(activeRole.id); }}
                        >
                          {snapshot.role === activeRole.id ? '★ ĐANG SỬ DỤNG CHỨC VỤ NÀY' : `CHỌN CHỨC VỤ ${activeRole.nameVi.toUpperCase()}`}
                        </button>
                      ) : (
                        <button className="px-btn px-btn--wood" disabled style={{ width: '100%', padding: '0.55rem' }}>
                          CHƯA MỞ KHÓA — MUA TẠI CHỢ QUÊ ({activeRole.price}G)
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* ================================================================= */}
              {/* TAB 2: QUÁI VẬT & BOSS — TRÁI: LƯỚI 3x3 | PHẢI: CHI TIẾT QUÁI     */}
              {/* ================================================================= */}
              {tab === 'monsters' && (
                <>
                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">BÁCH KHOA QUÁI ({monsterList.length})</span>
                      <span style={{ fontSize: '0.92rem', color: '#6b4b2a' }}>Đã gặp: {seenSet.size}/{monsterList.length}</span>
                    </div>

                    <div className="grimoire-grid grimoire-grid--3x3">
                      {[...pagedMonsters, ...Array(Math.max(0, monstersPerPage - pagedMonsters.length)).fill(null)].map((m, idx) => {
                        if (!m) return <div key={`empty_m_${idx}`} className="grimoire-cell grimoire-cell--locked" />;
                        const isSelected = activeMonster.code === m.code;
                        const isSeen = seenSet.has(m.code);
                        return (
                          <button
                            key={m.code}
                            type="button"
                            onClick={() => { soundFx.keyClick(); setSelectedMonsterCode(m.code); }}
                            className={`grimoire-cell ${isSelected ? 'selected' : ''}`}
                          >
                            {m.boss && <span className="grimoire-cell-tag grimoire-cell-tag--boss">BOSS</span>}
                            <img
                              src={m.img}
                              alt={m.name}
                              style={{
                                width: m.boss ? '4.1rem' : '3.5rem',
                                height: m.boss ? '4.1rem' : '3.5rem',
                                objectFit: 'contain',
                                filter: isSeen || m.boss ? 'none' : 'brightness(0.82) contrast(1.05)'
                              }}
                            />
                            <span className="grimoire-cell-name">{m.name}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grimoire-pager">
                      <button className="grimoire-arrow-btn" disabled={monsterPage <= 1} onClick={() => { soundFx.keyClick(); setMonsterPage(p => p - 1); }}>◀</button>
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#4a321b' }}>{monsterPage} / {monsterTotalPages}</span>
                      <button className="grimoire-arrow-btn" disabled={monsterPage >= monsterTotalPages} onClick={() => { soundFx.keyClick(); setMonsterPage(p => p + 1); }}>▶</button>
                    </div>
                  </div>

                  {/* TRANG PHẢI: CHI TIẾT QUÁI ĐANG CHỌN */}
                  <div className="grimoire-page grimoire-detail-page">
                    <div className="grimoire-name-header">
                      <div className="grimoire-name-banner">{activeMonster.name}</div>
                      <div className="grimoire-skill-badge-box">
                        <span className={`tier-badge ${activeMonster.boss ? 'tier-SS' : 'tier-S'}`} style={{ fontSize: '0.68rem' }}>
                          {activeMonster.boss ? 'BOSS' : 'MOB'}
                        </span>
                      </div>
                    </div>

                    <div className="grimoire-profile-top">
                      <div className="grimoire-portrait-box grimoire-portrait-box--dark">
                        <img src={activeMonster.img} alt={activeMonster.name} style={{ width: '5.2rem', height: '5.2rem', objectFit: 'contain' }} />
                      </div>
                      <div className="grimoire-stats-col">
                        <div className="grimoire-rank-line">
                          {activeMonster.boss ? '★★★★★ Ancient Boss' : (activeMonster.hp >= 4 ? '★★★ Elite Monster' : '★★ Cave Monster')}
                        </div>
                        <div className="grimoire-type-line">
                          {seenSet.has(activeMonster.code) ? 'Trạng thái: Đã chạm trán' : 'Trạng thái: Chưa gặp trong hang'}
                        </div>
                        <div className="grimoire-stat-grid">
                          <div className="grimoire-stat-pill">
                            <img src="/assets/TemplateObject/Icons/potion_health_small.png" alt="HP" style={{ width: '1.2rem', height: '1.2rem' }} />
                            <span>HP: <strong>{activeMonster.hp}</strong></span>
                          </div>
                          <div className="grimoire-stat-pill">
                            <img src="/assets/Effect/BuffsAndDebuffs/Buffs/attack_boost.png" alt="DMG" style={{ width: '1.2rem', height: '1.2rem' }} />
                            <span>DMG: <strong>{activeMonster.dmg}</strong></span>
                          </div>
                          <div className="grimoire-stat-pill">
                            <img src="/assets/TemplateObject/Icons/potion_void_hourglass.png" alt="Timer" style={{ width: '1.2rem', height: '1.2rem' }} />
                            <span>Nhịp: <strong>{activeMonster.timer} lượt</strong></span>
                          </div>
                          <div className="grimoire-stat-pill">
                            <img src="/assets/Effect/BuffsAndDebuffs/Buffs/defense_boost.png" alt="Trait" style={{ width: '1.2rem', height: '1.2rem' }} />
                            <span>
                              <strong>
                                {activeMonster.taunt ? 'Khiêu Khích' : activeMonster.stealth ? 'Tàng Hình' : activeMonster.flying ? 'Bay' : activeMonster.thorns ? 'Phản Điện' : activeMonster.armor ? `Giáp ${activeMonster.armor}` : 'Thường'}
                              </strong>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grimoire-skill-panel">
                      <div className="grimoire-skill-panel-head">
                        <div className="grimoire-mini-icon-box">
                          <img src="/assets/TemplateObject/Icons/eyeball_true_sight.png" alt="Skill" style={{ width: '2.1rem', height: '2.1rem' }} />
                        </div>
                        <div>
                          <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#2b180b' }}>
                            KỸ NĂNG & ĐẶC TÍNH
                          </div>
                          <div style={{ fontSize: '0.92rem', color: '#8f4718' }}>Mã hệ thống: {activeMonster.code}</div>
                        </div>
                      </div>
                      <p className="grimoire-skill-desc">{activeMonster.skill}</p>
                      <p className="grimoire-skill-tip" style={{ color: '#1b6e32' }}>
                        <strong>Cách khắc chế:</strong> {activeMonster.counter}
                      </p>
                    </div>
                  </div>
                </>
              )}

              {/* ================================================================= */}
              {/* TAB 3: 24 VẬT PHẨM — TRÁI: LƯỚI 4x3 (2 TRANG) | PHẢI: CHI TIẾT    */}
              {/* ================================================================= */}
              {tab === 'items' && (
                <>
                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">24 COMBAT ITEMS (D → SS)</span>
                      <span style={{ fontSize: '0.92rem', color: '#6b4b2a' }}>Bấm vật phẩm để xem kỹ năng</span>
                    </div>

                    <div className="grimoire-grid grimoire-grid--4x3">
                      {pagedItems.map(it => {
                        const isSelected = activeItem.code === it.code;
                        const qty = bagQtyOf(it.code);
                        return (
                          <button
                            key={it.code}
                            type="button"
                            onClick={() => { soundFx.keyClick(); setSelectedItemCode(it.code); }}
                            className={`grimoire-cell ${isSelected ? 'selected' : ''}`}
                          >
                            <span className={`tier-badge tier-${it.tier} grimoire-cell-tier`}>
                              {it.tier === 'SPlus' ? 'S+' : it.tier}
                            </span>
                            <img src={it.icon} alt={it.nameEn} style={{ width: '2.7rem', height: '2.7rem' }} />
                            <span className="grimoire-cell-name">x{qty}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grimoire-pager">
                      <button className="grimoire-arrow-btn" disabled={itemPage <= 1} onClick={() => { soundFx.keyClick(); setItemPage(p => p - 1); }}>◀</button>
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#4a321b' }}>{itemPage} / {itemTotalPages}</span>
                      <button className="grimoire-arrow-btn" disabled={itemPage >= itemTotalPages} onClick={() => { soundFx.keyClick(); setItemPage(p => p + 1); }}>▶</button>
                    </div>
                  </div>

                  {/* TRANG PHẢI: CHI TIẾT VẬT PHẨM ĐANG CHỌN */}
                  <div className="grimoire-page grimoire-detail-page">
                    <div className="grimoire-name-header">
                      <div className="grimoire-name-banner">{activeItem.nameEn}</div>
                      <div className="grimoire-skill-badge-box">
                        <span className={`tier-badge tier-${activeItem.tier}`} style={{ fontSize: '0.78rem', padding: '0.2rem 0.45rem' }}>
                          {activeItem.tier === 'SPlus' ? 'S+' : activeItem.tier}
                        </span>
                      </div>
                    </div>

                    <div className="grimoire-profile-top">
                      <div className="grimoire-portrait-box">
                        <img src={activeItem.icon} alt={activeItem.nameEn} style={{ width: '4.8rem', height: '4.8rem' }} />
                      </div>
                      <div className="grimoire-stats-col">
                        <div className="grimoire-rank-line">Combat Item • Tier {activeItem.tier === 'SPlus' ? 'S+' : activeItem.tier}</div>
                        <div className="grimoire-type-line">Mua tại Quầy Shop ngoài Nông Trại</div>
                        <div className="grimoire-stat-grid">
                          <div className="grimoire-stat-pill">
                            <img src="/assets/TemplateObject/Icons/coin_gold_giant.png" alt="Gold" style={{ width: '1.2rem', height: '1.2rem' }} />
                            <span>Giá mua: <strong>{activeItem.price}G</strong></span>
                          </div>
                          <div className="grimoire-stat-pill">
                            <img src="/assets/FarmClean/chest.png" alt="Bag" style={{ width: '1.3rem', height: '1rem' }} />
                            <span>Đang có: <strong>x{bagQtyOf(activeItem.code)}</strong></span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grimoire-skill-panel">
                      <div className="grimoire-skill-panel-head">
                        <div className="grimoire-mini-icon-box">
                          <img src={activeItem.icon} alt="" style={{ width: '2.1rem', height: '2.1rem' }} />
                        </div>
                        <div>
                          <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#2b180b' }}>
                            ACTIVE / PASSIVE EFFECT
                          </div>
                          <div style={{ fontSize: '0.92rem', color: '#8f4718' }}>Hiệu ứng VFX: {activeItem.vfx}</div>
                        </div>
                      </div>
                      <p className="grimoire-skill-desc" style={{ fontSize: '1.14rem' }}>{activeItem.descEn}</p>
                      <p className="grimoire-skill-tip">
                        <strong>Mẹo chiến đấu:</strong> Mang tối đa 6 món vào Túi Đồ Hang. Vật phẩm gây sát thương (Fire Bomb, Piercing Arrow) hạ sạch quái sẽ kích hoạt Chiến Thắng ngay lập tức!
                      </p>
                    </div>
                  </div>
                </>
              )}

              {/* ================================================================= */}
              {/* TAB 4: 24 HIỆU ỨNG BUFF/DEBUFF — TRÁI: LƯỚI 4x3 (2 TRANG) | PHẢI: GIẢI THÍCH */}
              {/* ================================================================= */}
              {tab === 'effects' && (
                <>
                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">
                        {effectPage === 1 ? '12 HIỆU ỨNG BUFF & ĐẶC TÍNH' : '12 HIỆU ỨNG DEBUFF & LỬA / BĂNG'}
                      </span>
                      <span style={{ fontSize: '0.92rem', color: '#6b4b2a' }}>Tổng {EFFECT_GUIDE.length} hiệu ứng</span>
                    </div>

                    <div className="grimoire-grid grimoire-grid--4x3">
                      {[...pagedEffects, ...Array(Math.max(0, effectsPerPage - pagedEffects.length)).fill(null)].map((ef, idx) => {
                        if (!ef) return <div key={`empty_e_${idx}`} className="grimoire-cell grimoire-cell--locked" />;
                        const isSelected = activeEffect.key === ef.key;
                        return (
                          <button
                            key={ef.key}
                            type="button"
                            onClick={() => { soundFx.keyClick(); setSelectedEffectKey(ef.key); }}
                            className={`grimoire-cell ${isSelected ? 'selected' : ''}`}
                          >
                            <div style={{ width: '2.7rem', height: '2.7rem', background: '#271911', border: '0.14rem solid #4b2d18', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              <img src={ef.icon} alt={ef.name} style={{ width: '2.2rem', height: '2.2rem' }} />
                            </div>
                            <span className="grimoire-cell-name">{ef.type}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grimoire-pager">
                      <button className="grimoire-arrow-btn" disabled={effectPage <= 1} onClick={() => { soundFx.keyClick(); setEffectPage(p => p - 1); }}>◀</button>
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#4a321b' }}>{effectPage} / {effectTotalPages}</span>
                      <button className="grimoire-arrow-btn" disabled={effectPage >= effectTotalPages} onClick={() => { soundFx.keyClick(); setEffectPage(p => p + 1); }}>▶</button>
                    </div>
                  </div>

                  {/* TRANG PHẢI: CHI TIẾT HIỆU ỨNG */}
                  <div className="grimoire-page grimoire-detail-page">
                    <div className="grimoire-name-header">
                      <div className="grimoire-name-banner">{activeEffect.name}</div>
                      <div className="grimoire-skill-badge-box">
                        <span style={{
                          fontFamily: 'var(--font-pixel-title)', fontSize: '0.62rem', padding: '0.22rem 0.4rem',
                          background: activeEffect.type === 'Buff' ? '#2e9143' : (activeEffect.type === 'Debuff' ? '#c93b3b' : '#c98018'),
                          color: '#fff', border: '0.12rem solid #2c1507'
                        }}>
                          {activeEffect.type.toUpperCase()}
                        </span>
                      </div>
                    </div>

                    <div className="grimoire-profile-top">
                      <div className="grimoire-portrait-box grimoire-portrait-box--dark">
                        <img src={activeEffect.icon} alt={activeEffect.name} style={{ width: '4.4rem', height: '4.4rem' }} />
                      </div>
                      <div className="grimoire-stats-col">
                        <div className="grimoire-rank-line">Phân loại: {activeEffect.type}</div>
                        <div className="grimoire-type-line">
                          {activeEffect.type === 'Buff' ? 'Hiệu ứng có lợi cho Anh Hùng' : (activeEffect.type === 'Debuff' ? 'Bùa bất lợi cần hóa giải' : 'Đặc tính phòng thủ của Quái')}
                        </div>
                      </div>
                    </div>

                    <div className="grimoire-skill-panel">
                      <div className="grimoire-skill-panel-head">
                        <div className="grimoire-mini-icon-box" style={{ background: '#271911' }}>
                          <img src={activeEffect.icon} alt="" style={{ width: '2rem', height: '2rem' }} />
                        </div>
                        <div>
                          <div style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#2b180b' }}>
                            CƠ CHẾ HOẠT ĐỘNG
                          </div>
                          <div style={{ fontSize: '0.92rem', color: '#8f4718' }}>Status ID: {activeEffect.key}</div>
                        </div>
                      </div>
                      <p className="grimoire-skill-desc" style={{ fontSize: '1.14rem' }}>{activeEffect.desc}</p>
                    </div>
                  </div>
                </>
              )}

              {/* ================================================================= */}
              {/* TAB 5: TỪ ĐIỂN 100 TỪ (GIỮ ĐÚNG 10 TỪ/TRANG: 5 TRÁI + 5 PHẢI!)    */}
              {/* ================================================================= */}
              {tab === 'vocab' && (
                <>
                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">SỔ 100 TỪ ({snapshot.masteredVocabCount}/{snapshot.totalVocabCount})</span>
                      <div style={{ display: 'flex', gap: '0.24rem' }}>
                        {[['all', 'Tất cả'], ['Mastered', 'Thuộc'], ['NeedReview', 'Ôn lại']].map(([fk, fl]) => (
                          <button key={fk} className={`px-btn px-btn--sm ${vocabFilter === fk ? 'px-btn--gold' : 'px-btn--wood'}`}
                            onClick={() => { soundFx.keyClick(); setVocabFilter(fk); setVocabPage(1); }}>{fl}</button>
                        ))}
                      </div>
                    </div>
                    <div className="book-fill-grid" style={{ gridTemplateRows: 'repeat(5, 1fr)' }}>
                      {vocabData.items.slice(0, 5).map(renderVocabRow)}
                    </div>
                    <div className="grimoire-pager" style={{ justifyContent: 'space-between' }}>
                      <span style={{ fontSize: '0.95rem', color: '#5c4328' }}>Cần ôn (Bắt sâu): <strong style={{ color: '#c92a2a' }}>{(snapshot.needReviewVocabIds || []).length} từ</strong></span>
                      <span style={{ fontSize: '0.92rem', color: '#6b4b2a' }}>Bấm 🔊 nghe phát âm</span>
                    </div>
                  </div>

                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">
                        MỤC {(vocabData.page - 1) * 10 + 1} – {Math.min(vocabData.totalItems || 100, vocabData.page * 10)}
                      </span>
                      <span style={{ fontSize: '0.92rem', color: '#6b4b2a' }}>10 từ/trang • Không cuộn</span>
                    </div>
                    <div className="book-fill-grid" style={{ gridTemplateRows: 'repeat(5, 1fr)' }}>
                      {vocabData.items.slice(5, 10).map(renderVocabRow)}
                    </div>
                    <div className="grimoire-pager">
                      <button className="grimoire-arrow-btn" disabled={vocabPage <= 1} onClick={() => { soundFx.keyClick(); setVocabPage(p => p - 1); }}>◀</button>
                      <span style={{ fontFamily: 'var(--font-pixel-title)', fontSize: '0.82rem', color: '#4a321b' }}>TRANG {vocabData.page} / {vocabData.totalPages}</span>
                      <button className="grimoire-arrow-btn" disabled={vocabPage >= vocabData.totalPages} onClick={() => { soundFx.keyClick(); setVocabPage(p => p + 1); }}>▶</button>
                    </div>
                  </div>
                </>
              )}

              {/* ================================================================= */}
              {/* TAB 6: CÀI ĐẶT & HỒ SƠ — TRÁI: HỒ SƠ NHÂN VẬT | PHẢI: PHÍM TẮT   */}
              {/* ================================================================= */}
              {tab === 'settings' && (
                <>
                  <div className="grimoire-page grimoire-detail-page">
                    <div className="grimoire-name-header">
                      <div className="grimoire-name-banner">{snapshot.displayName} • Lv.{snapshot.level}</div>
                    </div>
                    <div className="grimoire-profile-top">
                      <div className="grimoire-portrait-box">
                        <img src={heroSpritePath(snapshot.role, 'south-east')} alt="Hero" style={{ width: '5.2rem', height: '5.2rem' }} />
                      </div>
                      <div className="grimoire-stats-col">
                        <div className="grimoire-rank-line">Chức vụ: {ROLES[snapshot.role]?.nameVi}</div>
                        <div className="grimoire-type-line">Lưu trữ: {getConnectionMode()}</div>
                        <div className="grimoire-stat-grid">
                          <div className="grimoire-stat-pill"><span>Vàng: <strong>{snapshot.gold}G</strong></span></div>
                          <div className="grimoire-stat-pill"><span>Màn mở: <strong>{snapshot.unlockedStage}/10</strong></span></div>
                        </div>
                      </div>
                    </div>
                    <div className="grimoire-detail-footer" style={{ display: 'flex', gap: '0.6rem', marginTop: 'auto' }}>
                      <button className="px-btn px-btn--blue" style={{ flex: 1 }} onClick={() => { soundFx.enabled = !soundFx.enabled; setSoundOn(soundFx.enabled); }}>
                        ÂM THANH: {soundOn ? 'BẬT' : 'TẮT'}
                      </button>
                      <button className="px-btn px-btn--red" style={{ flex: 1 }} onClick={onLogout}>ĐĂNG XUẤT</button>
                    </div>
                  </div>

                  <div className="grimoire-page">
                    <div className="grimoire-subbar">
                      <span className="grimoire-subbar-title">HƯỚNG DẪN ĐIỀU KHIỂN</span>
                    </div>
                    <div className="book-fill-grid" style={{ gridTemplateRows: 'repeat(4, 1fr)' }}>
                      <div className="grimoire-vocab-row"><strong>W A S D / Mũi tên</strong><span>Di chuyển 8 hướng quanh Nông Trại</span></div>
                      <div className="grimoire-vocab-row"><strong>Phím 1–7 / Click</strong><span>Chọn Cuốc, Tưới, 5 Hạt giống & thao tác ô đất</span></div>
                      <div className="grimoire-vocab-row"><strong>Space / E / B</strong><span>Mở Shop, Nhà Chính, Hang, Sổ Bách Khoa</span></div>
                      <div className="grimoire-vocab-row"><strong>Chiến đấu</strong><span>Bấm/gõ chữ xáo trộn • Enter đánh • Tab đổi quái</span></div>
                    </div>
                    <div className="grimoire-pager">
                      <span style={{ fontSize: '0.94rem', color: '#5c4328' }}>Word Farm Pixel 2D — 3 Môn KTHP (IN4529 • IN4211 • IN4533)</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* DẢI TAB ICON GIẤY DA GẮN LIỀN RÌA PHẢI CUỐN SÁCH (GIỐNG ẢNH MẪU COLLECTION!) */}
          <div className="grimoire-right-tabs">
            {BOOKMARKS.map(b => {
              const active = tab === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => switchTab(b.id)}
                  title={b.label}
                  className={`grimoire-tab ${active ? 'active' : ''}`}
                >
                  <img src={b.icon} alt={b.label} className="grimoire-tab-icon" />
                  <span className="grimoire-tab-label">{b.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
