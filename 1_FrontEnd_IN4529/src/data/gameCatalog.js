// ============================================================================
// [MÔN 1: FRONT-END IN4529] Danh Mục Chuẩn Game Pixel2DST (Đồng bộ 100% với OOP C#)
// Gồm: 5 Nông sản Máu, 5 Role cân bằng, 24 Vật phẩm Tier D->SS (Tiếng Anh),
// 12 Chủng tộc Quái + Biến thể màu + Boss Rồng Đá, 10 Màn Multi-Wave & Từ điển Hiệu Ứng!
// ============================================================================

// 5 Nông sản chuẩn: ĐỒNG BỘ 100% CẢ 5 LOẠI đều có Gói Hạt Giống (seed_*.png) riêng để trồng,
// thu hoạch ra Quả/Củ (icon) riêng để mang vào Hang làm máu HP hoặc bán!
export const CROPS = [
  {
    key: 'carrot', nameEn: 'Carrot', nameVi: 'Cà Rốt', hp: 1, growSec: 15, seedPrice: 10, sellPrice: 12,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/vegetable_carrot.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_carrot.png',
    growth: '/assets/TemplateObject/crops/carrot/growth_basic/carrot_16x16_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 16, frameH: 16,
  },
  {
    key: 'tomato', nameEn: 'Tomato', nameVi: 'Cà Chua', hp: 2, growSec: 30, seedPrice: 25, sellPrice: 30,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/vegetable_tomato.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_tomato.png',
    growth: '/assets/TemplateObject/crops/tomato/growth_basic/tomato_16x32_23frames.png',
    growthFrames: [0, 1, 3, 6, 9, 19], frameW: 16, frameH: 32,
  },
  {
    key: 'potato', nameEn: 'Potato', nameVi: 'Khoai Tây', hp: 3, growSec: 45, seedPrice: 50, sellPrice: 60,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/vegetable_potato.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_potato.png',
    growth: '/assets/TemplateObject/crops/potato/growth_basic/potato_16x32_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 16, frameH: 32,
  },
  {
    key: 'watermelon', nameEn: 'Watermelon', nameVi: 'Dưa Hấu', hp: 4, growSec: 60, seedPrice: 90, sellPrice: 110,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/fruit_watermelon.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_watermelon.png',
    growth: '/assets/TemplateObject/crops/pumpkin/growth_basic/pumpkin_16x16_7frames.png',
    growthFrames: [0, 1, 2, 2, 3, 4], frameW: 16, frameH: 16,
  },
  {
    key: 'pumpkin', nameEn: 'Pumpkin', nameVi: 'Bí Ngô', hp: 5, growSec: 90, seedPrice: 150, sellPrice: 180,
    requiresSeed: true,
    icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/vegetable_pumpkin.png',
    seedIcon: '/assets/TemplateObject/Icons/seed_pumpkin.png',
    growth: '/assets/TemplateObject/crops/pumpkin/growth_basic/pumpkin_16x16_7frames.png',
    growthFrames: [0, 1, 2, 3, 4, 5], frameW: 16, frameH: 16,
  },
];

export const TOOL_ITEMS = {
  'tool:hoe':   { id: 'tool:hoe',   kind: 'tool', label: 'Cuốc Đất',  shortTag: 'CUỐC', icon: '/assets/TemplateObject/RPG_Items_Tools/rpg_item_82.png' },
  'tool:water': { id: 'tool:water', kind: 'tool', label: 'Bình Tưới', shortTag: 'TƯỚI', icon: '/assets/TemplateObject/RPG_Items_Tools/rpg_item_83.png' },
};

/** Tra cứu thông tin hiển thị chuẩn cho mọi vật phẩm trong Hotbar 8 ô & Rương gỗ */
export function getInventoryItemMeta(itemId) {
  if (!itemId) return null;
  if (TOOL_ITEMS[itemId]) return TOOL_ITEMS[itemId];
  if (itemId.startsWith('crop:')) {
    const key = itemId.slice(5);
    const c = CROPS.find(x => x.key === key);
    if (!c) return null;
    return {
      id: itemId, kind: 'crop', cropKey: c.key,
      plantable: !c.requiresSeed, // Cà rốt, Cà chua, Khoai tây vừa trồng vừa đem đánh!
      battleFruit: true,
      label: c.nameVi, nameEn: c.nameEn,
      shortTag: c.requiresSeed ? 'QUẢ' : 'TRỒNG/HP',
      icon: c.icon, hp: c.hp,
    };
  }
  if (itemId.startsWith('seed:')) {
    const key = itemId.slice(5);
    const c = CROPS.find(x => x.key === key);
    if (!c) return null;
    return {
      id: itemId, kind: 'seed', cropKey: c.key,
      plantable: true, battleFruit: false,
      label: `Hạt ${c.nameVi}`, nameEn: `${c.nameEn} Seed`,
      shortTag: 'HẠT',
      icon: c.seedIcon, hp: c.hp,
    };
  }
  if (itemId.startsWith('item:')) {
    const code = itemId.slice(5);
    const it = COMBAT_ITEMS.find(x => x.code === code);
    if (!it) return null;
    return {
      id: itemId, kind: 'combat', itemCode: it.code,
      plantable: false, battleFruit: false,
      label: it.nameEn, nameEn: it.nameEn,
      shortTag: it.tier === 'SPlus' ? 'S+' : it.tier,
      tier: it.tier, icon: it.icon, descEn: it.descEn,
    };
  }
  return null;
}

export const ROLES = {
  Farmer: {
    id: 'Farmer', nameVi: 'Nông Dân', folder: 'Farmer 2/Farmer', price: 0,
    banned: [], favorite: null,
    skillShort: 'Chọt giáo thẳng. Bù Nhìn 2 HP, Combo x2 hồi +1 HP, +25% Vàng.',
    vfxKey: 'spear_thrust',
  },
  Ranger: {
    id: 'Ranger', nameVi: 'Xạ Thủ', folder: 'Archer 3/Archer', price: 250,
    banned: ['pumpkin'], favorite: 'carrot',
    skillShort: 'Bắn tên bỏ qua Khiêu Khích & Quái Bay. +15% Crit/Cà Rốt, mở chữ đầu.',
    vfxKey: 'arrow_original',
  },
  Assassin: {
    id: 'Assassin', nameVi: 'Sát Thủ', folder: 'Assasin/Assasin', price: 350,
    banned: ['watermelon'], maxPumpkins: 2, favorite: 'tomato',
    skillShort: 'Chém 2 nhát liên hoàn. Đòn đầu x2, né 30%, 10s Thần Tốc (+1 lượt).',
    vfxKey: 'double_slash',
  },
  Paladin: {
    id: 'Paladin', nameVi: 'Hộ Vệ', folder: 'Tanker/Tanker', price: 450,
    banned: ['tomato'], favorite: 'pumpkin',
    skillShort: 'Kiếm đơn vàng rực. Bí Ngô 6 HP, Combo x3 dựng Khiên Thánh đỡ 100% & phản 1 DMG.',
    vfxKey: 'sword_gold',
  },
  Mage: {
    id: 'Mage', nameVi: 'Pháp Sư', folder: 'Mage/Mage', price: 550,
    banned: ['potato'], favorite: 'watermelon',
    skillShort: 'Phép xa bỏ qua Khiêu Khích. 5 hệ (20%/hệ): Lửa, Điện, Thảo, Băng, Phép thuần.',
    vfxKey: 'arcane_missiles',
  },
};

export const heroSpritePath = (roleId, dir = 'south-east') => {
  const r = ROLES[roleId] || ROLES.Farmer;
  return `/assets/Hero2D/${r.folder}/rotations/${dir}.png`;
};

// 24 Vật phẩm chiến đấu Tier D -> SS (100% tên & mô tả tiếng Anh chuẩn trong game!)
export const COMBAT_ITEMS = [
  { code: 'empty_water_vial',    nameEn: 'Empty Water Vial',    tier: 'D',     price: 10,  icon: '/assets/TemplateObject/Icons/vial_empty_water.png',            vfx: 'smoke_bomb',      descEn: '0 DMG, confuses enemy (+2s timer).' },
  { code: 'rusty_bronze_key',    nameEn: 'Rusty Bronze Key',    tier: 'D',     price: 15,  icon: '/assets/TemplateObject/Icons/key_rusty_bronze.png',            vfx: 'coin_spin',       descEn: 'Passive: Keep to earn +30G on Victory.' },
  { code: 'small_health_potion', nameEn: 'Small Health Potion', tier: 'C',     price: 25,  icon: '/assets/TemplateObject/Icons/potion_health_small.png',         vfx: 'heal_aoe',        descEn: 'Restores +1 HP to an injured crop.' },
  { code: 'espresso_shot',       nameEn: 'Espresso Shot',       tier: 'C',     price: 35,  icon: '/assets/TemplateObject/Free_pixel_food_16x16/Icons/coffee_espresso.png', vfx: 'charge_up', descEn: 'Adds +20s to current 60s word timer.' },
  { code: 'spotted_mushroom',    nameEn: 'Spotted Mushroom',    tier: 'C',     price: 30,  icon: '/assets/TemplateObject/Icons/mushroom_red_spotted.png',        vfx: 'smoke_bomb',      descEn: '50% Heal +3 HP & x2 DMG; 50% Poison -1 HP.' },
  { code: 'mystery_pink_berry',  nameEn: 'Mystery Pink Berry',  tier: 'C',     price: 30,  icon: '/assets/TemplateObject/Icons/mystery_pink_fruit.png',          vfx: 'smoke_bomb',      descEn: 'Random effect: Heal, Bomb, Freeze, or Swap.' },
  { code: 'green_antidote',      nameEn: 'Green Antidote',      tier: 'B',     price: 45,  icon: '/assets/TemplateObject/Icons/potion_antidote_green.png',       vfx: 'rain_blue',       descEn: 'Cures Poison/Burn & 2-turn debuff immunity.' },
  { code: 'iron_bear_trap',      nameEn: 'Iron Bear Trap',      tier: 'B',     price: 50,  icon: '/assets/TemplateObject/Icons/bear_trap_iron.png',              vfx: 'ground_slam',     descEn: 'Disables Taunt & grounds Flying enemies.' },
  { code: 'true_sight_eye',      nameEn: 'True Sight Eye',      tier: 'B',     price: 50,  icon: '/assets/TemplateObject/Icons/eyeball_true_sight.png',          vfx: 'arcane_beam_gold',descEn: 'Reveals Stealth Ghosts & clears Hidden Letters.' },
  { code: 'ancient_hint_scroll', nameEn: 'Ancient Hint Scroll', tier: 'B',     price: 45,  icon: '/assets/TemplateObject/Icons/scroll_ancient_hint.png',         vfx: 'arcane_missiles', descEn: 'Auto-fills 1 next letter & shows VN meaning.' },
  { code: 'sparkling_tonic',     nameEn: 'Sparkling Tonic',     tier: 'B',     price: 55,  icon: '/assets/TemplateObject/Icons/bottle_sparkling_water.png',      vfx: 'heal_aoe',        descEn: 'Restores +1 HP & grants +1 Combo immediately.' },
  { code: 'orange_haste_vial',   nameEn: 'Orange Haste Vial',   tier: 'B',     price: 55,  icon: '/assets/TemplateObject/Icons/potion_orange_haste.png',         vfx: 'charge_up',       descEn: 'Resets Assassin 10s Blitz & +10s turn time.' },
  { code: 'health_jar',          nameEn: 'Health Jar',          tier: 'A',     price: 75,  icon: '/assets/TemplateObject/Icons/potion_health_jar.png',           vfx: 'heal_aoe',        descEn: 'Restores +3 HP to injured crops or Scarecrow.' },
  { code: 'frost_freeze_vial',   nameEn: 'Frost Freeze Vial',   tier: 'A',     price: 80,  icon: '/assets/TemplateObject/Icons/potion_frost_freeze.png',         vfx: 'blizzard_vortex', descEn: 'Freezes all enemies: +2 turns (+1 for Boss).' },
  { code: 'piercing_arrow',      nameEn: 'Piercing Arrow',      tier: 'A',     price: 85,  icon: '/assets/TemplateObject/Icons/arrow_piercing.png',              vfx: 'arrow_green',     descEn: 'Bypasses Taunt & shatters ALL Boss Armor!' },
  { code: 'iron_thorn_ring',     nameEn: 'Iron Thorn Ring',     tier: 'A',     price: 80,  icon: '/assets/TemplateObject/Icons/ring_iron_thorn.png',             vfx: 'shield_block',    descEn: 'Reflects 2 DMG to attackers for 2 turns.' },
  { code: 'toxic_acid_flask',    nameEn: 'Toxic Acid Flask',    tier: 'A',     price: 85,  icon: '/assets/TemplateObject/Icons/potion_toxic_acid.png',           vfx: 'toxic_puddle',    descEn: 'Permanent Acid: enemy loses 1 HP every turn.' },
  { code: 'turtle_shell_shield', nameEn: 'Turtle Shell Shield', tier: 'A',     price: 90,  icon: '/assets/TemplateObject/Icons/turtle_shell_shield.png',         vfx: 'shield_block',    descEn: 'Grants 2 Shield stacks blocking next 2 hits.' },
  { code: 'crimson_fire_bomb',   nameEn: 'Crimson Fire Bomb',   tier: 'S',     price: 120, icon: '/assets/TemplateObject/Icons/bomb_crimson_orb.png',            vfx: 'nuke',            descEn: 'AoE Explosion dealing 2 DMG to ALL enemies!' },
  { code: 'void_hourglass',      nameEn: 'Void Hourglass',      tier: 'S',     price: 115, icon: '/assets/TemplateObject/Icons/potion_void_hourglass.png',       vfx: 'charge_up',       descEn: 'Freezes the 60s word timer for this turn!' },
  { code: 'emerald_gold_ring',   nameEn: 'Emerald Gold Ring',   tier: 'S',     price: 110, icon: '/assets/TemplateObject/Icons/ring_emerald_gold.png',           vfx: 'coin_spin',       descEn: 'Doubles (x2) Gold & EXP rewards on Victory!' },
  { code: 'blood_rage_flask',    nameEn: 'Blood Rage Flask',    tier: 'SPlus', price: 150, icon: '/assets/TemplateObject/Icons/flask_blood_rage.png',            vfx: 'lightning_pink',  descEn: 'Sacrifice 1 HP -> next attack deals x3 DMG!' },
  { code: 'master_quill_ink',    nameEn: 'Master Quill & Ink',  tier: 'SPlus', price: 165, icon: '/assets/TemplateObject/Icons/quill_ink_reveal.png',            vfx: 'arcane_missiles', descEn: 'Instantly solves 100% of word & Crits!' },
  { code: 'angel_wings_elixir',  nameEn: 'Angel Wings Elixir',  tier: 'SS',    price: 220, icon: '/assets/TemplateObject/Icons/potion_angel_wings.png',          vfx: 'angel_revive',    descEn: 'Revives & heals ALL 3 crops 100% + cleanse!' },
];

// Từ điển 24 Hiệu Ứng Buff / Debuff / Trạng Thái (100% đường dẫn PNG thật đã kiểm chứng — 0 ảnh lỗi!)
export const EFFECT_GUIDE = [
  // --- TRANG 1: 12 BUFFS & ĐẶC TÍNH CHIẾN ĐẤU ---
  { key: 'shield',        type: 'Buff',   name: 'Holy / Shell Shield',  icon: '/assets/Effect/BuffsAndDebuffs/Buffs/defense_boost.png',                         desc: 'Chặn 100% sát thương đòn đánh tiếp theo (Khiên Thánh Hộ Vệ phản thêm 1 DMG).' },
  { key: 'atk_boost',     type: 'Buff',   name: 'Power Surge (x2/x3)',  icon: '/assets/Effect/BuffsAndDebuffs/Buffs/attack_boost.png',                          desc: 'Nhân sát thương đòn đánh kế tiếp (Blood Rage x3 / Mushroom x2 / Đòn đầu Sát Thủ).' },
  { key: 'crit_up',       type: 'Buff',   name: 'Eagle Crit (+15%)',    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/critical_boost.png',                        desc: 'Tăng +15% tỉ lệ nổ Chí Mạng Double Shot của Xạ Thủ theo mỗi quả Cà Rốt.' },
  { key: 'swiftness',     type: 'Buff',   name: 'Blitz Speed (10s)',    icon: '/assets/Effect/BuffsAndDebuffs/Buffs/swiftness.png',                             desc: 'Ám Sát Thần Tốc: giải đúng từ trong 10s được thưởng thêm +1 lượt đánh.' },
  { key: 'regen',         type: 'Buff',   name: 'Nature Regen',         icon: '/assets/Effect/BuffsAndDebuffs/Buffs/regeneration.png',                          desc: 'Hồi máu nông sản (Nông Dân Combo x2, Pháp Sư hệ Thảo, hoặc Đom Đóm Wisp).' },
  { key: 'immunity',      type: 'Buff',   name: 'Antidote Resistance',  icon: '/assets/Effect/BuffsAndDebuffs/Buffs/negative_status_resistance.png',            desc: 'Miễn nhiễm hoàn toàn Độc, Thiêu Đốt, Băng & Mù gợi ý trong 2 lượt.' },
  { key: 'element_boost', type: 'Buff',   name: 'Five Elements Surge',  icon: '/assets/Effect/BuffsAndDebuffs/Buffs/element_boost.png',                         desc: 'Pháp Sư kích hoạt ngẫu nhiên 5 hệ (20%/hệ): Lửa, Điện, Thảo, Băng, Phép thuần.' },
  { key: 'lucky_boost',   type: 'Buff',   name: 'Fortune Bonus (Gold)', icon: '/assets/Effect/BuffsAndDebuffs/Buffs/lucky_boost.png',                           desc: 'Tăng Vàng/EXP thưởng (Nông Dân +25%, Nhẫn Vàng Lục Bảo x2, Chìa Đồng +30G).' },
  { key: 'thorns_buff',   type: 'Buff',   name: 'Thorn / Shock Guard',  icon: '/assets/Effect/BuffsAndDebuffs/Spells/thorn_vine_spell.png',                     desc: 'Phản sát thương lại kẻ tấn công cận chiến (Iron Thorn Ring -2 DMG / Sứa Điện -1 DMG).' },
  { key: 'divine_guard',  type: 'Buff',   name: 'Scarecrow / Angel',    icon: '/assets/Effect/BuffsAndDebuffs/Spells/divine_protection_spell.png',              desc: 'Bù Nhìn Rơm đỡ hộ 2 HP cho Nông Dân hoặc Thiên Thần hồi sinh 100% 3 quả.' },
  { key: 'taunt',         type: 'Enemy',  name: 'Taunt (Khiêu Khích)',  icon: '/assets/Effect/BuffsAndDebuffs/Buffs/knockback_resistance.png',                  desc: 'Xương Kiếm Sĩ buộc đòn cận chiến đánh nó trước (Xạ Thủ/Pháp Sư xuyên qua).' },
  { key: 'stealth',       type: 'Enemy',  name: 'Stealth (Tàng Hình)',  icon: '/assets/Effect/BuffsAndDebuffs/Buffs/ghost_form_(physical_damage_immunity).png', desc: 'Bóng Ma tàng hình không thể chọn khi ⏱️ > 1. Dùng True Sight Eye hoặc Sét lan!' },

  // --- TRANG 2: 12 DEBUFFS & NGUYÊN TỐ LỬA / BĂNG / ĐIỆN / ĐỘC ---
  { key: 'burning',       type: 'Debuff', name: 'Burning (Thiêu Đốt)',  icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/on_fire_(burning).png',                   desc: 'Lửa thiêu đốt gây -1 HP đầu lượt (Pháp Sư Cầu Lửa, Nấm Nổ, Boss Rồng Đá)!' },
  { key: 'frozen',        type: 'Debuff', name: 'Frozen (Đóng Băng)',   icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/frozen.png',                              desc: 'Đóng băng cứng toàn thân: hoãn +1/+2 lượt đánh của quái (Pháp Sư Băng / Frost Vial)!' },
  { key: 'slowed',        type: 'Debuff', name: 'Frost Chill (-5/10s)', icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/slowed.png',                              desc: 'Hơi lạnh băng giá từ Slime/Ếch/Ma Băng cắt -5s đến -10s lượt ghép từ kế tiếp!' },
  { key: 'poison',        type: 'Debuff', name: 'Poisoned (Trúng Độc)', icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/poisoned.png',                            desc: 'Trúng độc từ Nhện Hang / Slime Độc: mất -1 HP cuối lượt. Giải bằng Antidote!' },
  { key: 'acid',          type: 'Debuff', name: 'Acid Bleed (-1/turn)', icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/bleeding.png',                            desc: 'Bình Axit ăn mòn vĩnh viễn -1 HP mỗi lượt lên quái cho tới khi bị tiêu diệt!' },
  { key: 'paralyzed',     type: 'Debuff', name: 'Shocked (Sốc Điện)',   icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/paralyzed.png',                           desc: 'Sét đánh lan giật tê liệt quái kế bên (-1 HP & ép Bóng Ma lộ hình ngay)!' },
  { key: 'blind',         type: 'Debuff', name: 'Blinded Clue',         icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/blinded.png',                             desc: 'Mắt Quỷ làm mờ gợi ý tiếng Việt 1 lượt. Bấm Gợi ý VN hoặc uống Antidote.' },
  { key: 'hidden_char',   type: 'Debuff', name: 'Shadow Confused',      icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/confused.png',                            desc: 'Pháp Sư Bóng Tối che ẩn 1 ký tự trên ô đáp án (vẫn giữ khung để tự đoán).' },
  { key: 'stunned',       type: 'Debuff', name: 'Bear Trap Stun',       icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/stunned.png',                             desc: 'Bị Bẫy Gấu Sắt trói chặt: vô hiệu hóa Khiêu Khích & kéo Quái Bay xuống đất!' },
  { key: 'armor_break',   type: 'Debuff', name: 'Armor Shattered',      icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/defense_down.png',                        desc: 'Phá vỡ Giáp Vàng / Giáp Nham Thạch Boss bằng Piercing Arrow hoặc Phép Thuần!' },
  { key: 'cursed',        type: 'Enemy',  name: 'Boss Rage Curse',      icon: '/assets/Effect/BuffsAndDebuffs/Debuffs/cursed_(disarmed+silenced).png',          desc: 'Rồng Đá Cổ Đại dưới 40% HP nổi Cuồng Nộ: đánh mỗi lượt (1T) & cắt còn 30s!' },
  { key: 'time_freeze',   type: 'Buff',   name: 'Void Time Freeze',     icon: '/assets/Effect/BuffsAndDebuffs/Spells/ice_spell.png',                            desc: 'Đồng Hồ Hư Không đóng băng tuyệt đối đồng hồ đếm ngược 60s suốt lượt hiện tại!' },
];

// Danh mục 12 Chủng tộc Quái & Biến thể Màu (khớp Monster2D/ & Effect/Combat/)
export const MONSTER_DEFS = {
  slime:                { code: 'slime',                name: 'Slime Hang',        hp: 2, timer: 2, dmg: 1, img: '/assets/Monster2D/Slime/slime.png',                 json: '/assets/Monster2D/Slime/slime.json',                 vfx: 'ground_slam',      skill: 'Quái cơ bản nhảy húc 1 DMG.', counter: 'Đánh thường bằng mọi chức vụ.' },
  'slime-glacial-blue': { code: 'slime-glacial-blue',   name: 'Slime Băng',        hp: 3, timer: 2, dmg: 1, img: '/assets/Monster2D/Slime/slime-glacial-blue.png',    json: '/assets/Monster2D/Slime/slime-glacial-blue.json',    vfx: 'snowflake_burst',  cutSec: 5, skill: 'Nhầy băng gây 1 DMG & cắt 5s lượt kế.', counter: 'Dùng Espresso Shot hoặc kết liễu nhanh.' },
  'slime-golden-hour':  { code: 'slime-golden-hour',    name: 'Slime Giáp Vàng',   hp: 3, timer: 2, dmg: 1, armor: 1, img: '/assets/Monster2D/Slime/slime-golden-hour.png', json: '/assets/Monster2D/Slime/slime-golden-hour.json', vfx: 'ground_slam', skill: 'Có 1 tầng Giáp Vàng; hạ xong +50% Vàng.', counter: 'Phá giáp bằng 1 đòn rồi dồn sát thương.' },
  'slime-toxic-green':  { code: 'slime-toxic-green',    name: 'Slime Độc',         hp: 3, timer: 2, dmg: 1, poison: true, img: '/assets/Monster2D/Slime/slime-toxic-green.png', json: '/assets/Monster2D/Slime/slime-toxic-green.json', vfx: 'toxic_puddle', skill: 'Gây 1 DMG + Trúng Độc (-1 HP lượt sau).', counter: 'Uống Green Antidote giải độc.' },
  'slime-neon-pink':    { code: 'slime-neon-pink',      name: 'Slime Hút Máu',     hp: 3, timer: 2, dmg: 1, lifesteal: true, img: '/assets/Monster2D/Slime/slime-neon-pink.png', json: '/assets/Monster2D/Slime/slime-neon-pink.json', vfx: 'arcane_beam_pink', skill: 'Đánh trúng tự hút máu hồi +1 HP.', counter: 'Dồn Combo hạ dứt điểm trong 1–2 lượt.' },
  frog:                 { code: 'frog',                 name: 'Ếch Đầm Lầy',       hp: 2, timer: 1, dmg: 1, img: '/assets/Monster2D/Frog/frog.png',                   json: '/assets/Monster2D/Frog/frog.json',                   vfx: 'sword_slash_green',skill: 'Cực nhanh — đánh liên tục mỗi lượt (⏱️ 1).', counter: 'Ưu tiên hạ trước hoặc dùng Frost Freeze.' },
  'frog-glacial-blue':  { code: 'frog-glacial-blue',    name: 'Ếch Băng Tốc',      hp: 3, timer: 1, dmg: 1, cutSec: 10, img: '/assets/Monster2D/Frog/frog-glacial-blue.png', json: '/assets/Monster2D/Frog/frog-glacial-blue.json', vfx: 'ice_spikes', skill: 'Đánh mỗi lượt (⏱️ 1) & cắt 10s lượt kế.', counter: 'Dùng Iron Thorn Ring phản 2 DMG hoặc hạ sớm.' },
  skeleton_swordsman:   { code: 'skeleton_swordsman',   name: 'Xương Kiếm Sĩ',     hp: 3, timer: 2, dmg: 1, taunt: true, img: '/assets/Monster2D/skeleton_swordsman/idle.png', vfx: 'sword_slash_blue', skill: 'Khiêu Khích (Taunt) buộc cận chiến đánh trước.', counter: 'Dùng Xạ Thủ/Pháp Sư bắn xuyên hoặc Iron Bear Trap.' },
  cave_spider:          { code: 'cave_spider',          name: 'Nhện Hang Độc',     hp: 2, timer: 2, dmg: 1, poison: true, img: '/assets/Monster2D/cave_spider/cave_spider.png', vfx: 'toxic_puddle', skill: 'Cắn gây Trúng Độc (-1 HP lượt sau).', counter: 'Dùng Green Antidote hoặc hạ nhanh.' },
  explosive_shroom:     { code: 'explosive_shroom',     name: 'Nấm Cảm Tử',        hp: 2, timer: 3, dmg: 2, bomb: true, burn: true, img: '/assets/Monster2D/explosive_shroom/explosive_shroom.png', vfx: 'small_explosion', skill: 'Hết 3 lượt tự nổ lửa AoE gây 2 DMG + Thiêu Đốt!', counter: 'Dồn sát thương gỡ bom trước khi ⏱️ về 0.' },
  ghost:                { code: 'ghost',                name: 'Bóng Ma Hang',      hp: 2, timer: 2, dmg: 1, stealth: true, img: '/assets/Monster2D/Ghost/ghost.png',          json: '/assets/Monster2D/Ghost/ghost.json',                 vfx: 'smoke_bomb',       skill: 'Tàng Hình không chọn được khi ⏱️ > 1.', counter: 'Chờ lộ diện (⏱️ 1), True Sight Eye, hoặc Sét lan.' },
  'ghost-glacial-blue': { code: 'ghost-glacial-blue',   name: 'Bóng Ma Băng',      hp: 3, timer: 2, dmg: 1, stealth: true, cutSec: 10, img: '/assets/Monster2D/Ghost/ghost-glacial-blue.png', json: '/assets/Monster2D/Ghost/ghost-glacial-blue.json', vfx: 'smoke_bomb', skill: 'Tàng Hình & cắt 10s khi tấn công.', counter: 'Dùng True Sight Eye ép hiện hình.' },
  'ghost-neon-pink':    { code: 'ghost-neon-pink',      name: 'Bóng Ma Hút Hồn',   hp: 3, timer: 2, dmg: 1, stealth: true, lifesteal: true, img: '/assets/Monster2D/Ghost/ghost-neon-pink.png', json: '/assets/Monster2D/Ghost/ghost-neon-pink.json', vfx: 'smoke_bomb', skill: 'Tàng Hình & hút máu hồi +1 HP.', counter: 'Dùng True Sight Eye rồi dồn sát thương.' },
  jellyfish:            { code: 'jellyfish',            name: 'Sứa Điện',          hp: 3, timer: 2, dmg: 1, thorns: true, img: '/assets/Monster2D/Jellyfish/jellyfish.png',  json: '/assets/Monster2D/Jellyfish/jellyfish.json',         vfx: 'zap_hit',          skill: 'Phản Sốc Điện (-1 HP với đòn cận chiến).', counter: 'Xạ Thủ/Pháp Sư đánh xa hoặc Khiên Thánh Hộ Vệ.' },
  'jellyfish-glacial-blue': { code: 'jellyfish-glacial-blue', name: 'Sứa Điện Băng', hp: 4, timer: 2, dmg: 1, thorns: true, cutSec: 10, img: '/assets/Monster2D/Jellyfish/jellyfish-glacial-blue.png', json: '/assets/Monster2D/Jellyfish/jellyfish-glacial-blue.json', vfx: 'thunderclap', skill: 'Phản Điện cận chiến & đóng băng cắt 10s.', counter: 'Đánh tầm xa hoặc bật Khiên Mai Rùa.' },
  eyeball:              { code: 'eyeball',              name: 'Mắt Quỷ',           hp: 3, timer: 2, dmg: 1, blind: true, pierceScarecrow: true, img: '/assets/Monster2D/Eye/eyeball.png', json: '/assets/Monster2D/Eye/eyeball.json', vfx: 'arcane_beam', skill: 'Bắn laser xuyên Bù Nhìn & làm mờ gợi ý 1 lượt.', counter: 'Uống Antidote hoặc bấm nút Gợi ý VN [H].' },
  wisp:                 { code: 'wisp',                 name: 'Đom Đóm Hồi Sinh',  hp: 2, timer: 2, dmg: 0, healer: true, img: '/assets/Monster2D/Wisp/wisp.png',            json: '/assets/Monster2D/Wisp/wisp.json',                   vfx: 'heal_aoe',         skill: 'Hồi +1 HP cho đồng minh bị thương nặng nhất.', counter: 'Bắn tỉa hạ Đom Đóm đầu tiên!' },
  'flying-skull':       { code: 'flying-skull',         name: 'Đầu Lâu Bay',       hp: 3, timer: 2, dmg: 1, flying: true, img: '/assets/Monster2D/Skull/flying-skull.png',   json: '/assets/Monster2D/Skull/flying-skull.json',          vfx: 'meteor',           skill: 'Trên không né 50% cận chiến (hạ cánh 1 lượt sau khi đánh).', counter: 'Xạ Thủ/Pháp Sư bắn trúng 100%, hoặc Iron Bear Trap.' },
  'flying-skull-glacial-blue': { code: 'flying-skull-glacial-blue', name: 'Đầu Lâu Băng', hp: 3, timer: 2, dmg: 1, flying: true, cutSec: 10, img: '/assets/Monster2D/Skull/flying-skull-glacial-blue.png', json: '/assets/Monster2D/Skull/flying-skull-glacial-blue.json', vfx: 'icicle_fall', skill: 'Bay né 50% cận chiến & cắt 10s.', counter: 'Dùng Xạ Thủ, Pháp Sư hoặc Bear Trap.' },
  'flying-skull-toxic-green':  { code: 'flying-skull-toxic-green',  name: 'Đầu Lâu Độc',  hp: 4, timer: 2, dmg: 1, flying: true, poison: true, img: '/assets/Monster2D/Skull/flying-skull-toxic-green.png', json: '/assets/Monster2D/Skull/flying-skull-toxic-green.json', vfx: 'meteor_green', skill: 'Bay né 50% & phun độc (-1 HP).', counter: 'Bắn xa & mang Green Antidote.' },
  'flying-skull-arcane-violet':{ code: 'flying-skull-arcane-violet',name: 'Đầu Lâu Tím',  hp: 4, timer: 2, dmg: 1, flying: true, hideChar: true, img: '/assets/Monster2D/Skull/flying-skull-arcane-violet.png', json: '/assets/Monster2D/Skull/flying-skull-arcane-violet.json', vfx: 'meteor_purple', skill: 'Bay né 50% & ẩn 1 ký tự ô chữ.', counter: 'True Sight Eye hoặc bắn xa hạ nhanh.' },
  shadow_mage:          { code: 'shadow_mage',          name: 'Pháp Sư Bóng Tối',  hp: 4, timer: 2, dmg: 1, hideChar: true, img: '/assets/Monster2D/shadow_mage/shadow_mage.png', vfx: 'implosion', skill: 'Che biến mất ký tự trên 1 ô chữ (vẫn giữ khung).', counter: 'Đoán theo ngữ cảnh hoặc dùng True Sight Eye.' },
  stone_dragon_boss:    { code: 'stone_dragon_boss',    name: 'Rồng Đá Cổ Đại',    hp: 25, timer: 2, dmg: 2, boss: true, burn: true, img: '/assets/Monster2D/stone_dragon_boss/stone_dragon_boss.png', vfx: 'fire_breath', skill: 'Thổi Lửa & Địa Chấn (2 DMG). 70%/35% HP bật Giáp Đá. <40% HP Cuồng Nộ (⏱️ 1, 30s)!', counter: 'Mang Bí Ngô/Dưa Hấu, Piercing Arrow phá giáp & Blood Rage dồn!' },
};

// 10 Màn Đấu Multi-Wave tăng dần 4 bậc (khớp 100% MonsterFactory.cs — 100% nền hang đơn chuẩn Stardew)
export const STAGES = [
  { id: 1,  tier: 'Dễ',         bg: '/assets/CaveRef/cave_bg_03.png', gold: 60,  exp: 30,  waves: [['slime'], ['slime-glacial-blue', 'frog']] },
  { id: 2,  tier: 'Dễ',         bg: '/assets/CaveRef/cave_bg_02.png', gold: 80,  exp: 40,  waves: [['skeleton_swordsman', 'slime-glacial-blue'], ['skeleton_swordsman', 'explosive_shroom']] },
  { id: 3,  tier: 'Dễ',         bg: '/assets/CaveRef/cave_bg_11.png', gold: 100, exp: 50,  waves: [['cave_spider', 'slime'], ['explosive_shroom', 'frog'], ['skeleton_swordsman', 'explosive_shroom']] },
  { id: 4,  tier: 'Trung bình', bg: '/assets/CaveRef/cave_bg_04.png', gold: 130, exp: 60,  waves: [['ghost', 'slime-glacial-blue'], ['jellyfish', 'frog'], ['skeleton_swordsman', 'ghost', 'jellyfish']] },
  { id: 5,  tier: 'Trung bình', bg: '/assets/CaveRef/cave_bg_05.png', gold: 160, exp: 75,  waves: [['skeleton_swordsman', 'wisp'], ['eyeball', 'cave_spider', 'slime-golden-hour'], ['skeleton_swordsman', 'wisp', 'eyeball']] },
  { id: 6,  tier: 'Trung bình', bg: '/assets/CaveRef/cave_bg_06.png', gold: 190, exp: 90,  waves: [['flying-skull', 'frog-glacial-blue'], ['flying-skull', 'jellyfish', 'explosive_shroom'], ['skeleton_swordsman', 'flying-skull', 'ghost-neon-pink']] },
  { id: 7,  tier: 'Khó',        bg: '/assets/CaveRef/cave_bg_07.png', gold: 230, exp: 110, waves: [['shadow_mage', 'slime-toxic-green', 'frog-glacial-blue'], ['skeleton_swordsman', 'wisp', 'eyeball'], ['skeleton_swordsman', 'shadow_mage', 'flying-skull-glacial-blue']] },
  { id: 8,  tier: 'Khó',        bg: '/assets/CaveRef/cave_bg_08.png', gold: 280, exp: 130, waves: [['jellyfish-glacial-blue', 'cave_spider', 'explosive_shroom'], ['ghost-glacial-blue', 'eyeball', 'wisp'], ['skeleton_swordsman', 'shadow_mage', 'explosive_shroom'], ['shadow_mage', 'flying-skull-toxic-green', 'jellyfish-glacial-blue']] },
  { id: 9,  tier: 'Siêu khó',   bg: '/assets/CaveRef/cave_bg_09.png', gold: 350, exp: 160, waves: [['skeleton_swordsman', 'cave_spider', 'explosive_shroom'], ['ghost-neon-pink', 'jellyfish-glacial-blue', 'eyeball', 'wisp'], ['skeleton_swordsman', 'shadow_mage', 'flying-skull-arcane-violet'], ['skeleton_swordsman', 'shadow_mage', 'wisp', 'explosive_shroom']] },
  { id: 10, tier: 'FINAL BOSS', bg: '/assets/CaveRef/cave_bg_10.png', gold: 600, exp: 300, waves: [['skeleton_swordsman', 'frog-glacial-blue', 'cave_spider'], ['jellyfish-glacial-blue', 'ghost-neon-pink', 'eyeball', 'explosive_shroom'], ['skeleton_swordsman', 'shadow_mage', 'wisp', 'flying-skull-arcane-violet'], ['stone_dragon_boss', 'wisp', 'flying-skull-arcane-violet']] },
];

export function getEffectiveCropHp(roleId, cropKey) {
  const c = CROPS.find(x => x.key === cropKey);
  if (!c) return 1;
  const fav = ROLES[roleId]?.favorite === cropKey;
  return c.hp + (fav ? 1 : 0);
}

export function validateRoleLoadout(roleId, cropKeys) {
  if (!cropKeys || cropKeys.length !== 3) return { ok: false, msg: 'Cần chọn đủ 3 ô nông sản làm máu!' };
  const role = ROLES[roleId] || ROLES.Farmer;
  let pumpkins = 0;
  for (const k of cropKeys) {
    if (k === 'pumpkin') pumpkins++;
    if (role.banned?.includes(k)) {
      const cName = CROPS.find(x => x.key === k)?.nameVi || k;
      return { ok: false, msg: `${role.nameVi} bị CẤM mang ${cName}!` };
    }
  }
  if (role.maxPumpkins && pumpkins > role.maxPumpkins)
    return { ok: false, msg: `${role.nameVi} chỉ được mang tối đa ${role.maxPumpkins} Bí Ngô!` };
  return { ok: true, msg: '' };
}
