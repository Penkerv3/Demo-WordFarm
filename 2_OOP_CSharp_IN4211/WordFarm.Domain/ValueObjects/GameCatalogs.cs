// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Value Objects & Danh Mục Chuẩn
// Định nghĩa bất biến (Immutable Record) cho 5 Nông sản Máu & 24 Vật phẩm Tier D→SS.
// ============================================================================
using WordFarm.Domain.Enums;

namespace WordFarm.Domain.ValueObjects;

/// <summary>Value Object bất biến mô tả 1 trong 5 loại Nông sản trồng làm Máu.</summary>
public sealed record CropSpec(
    string CropKey,       // Mã khóa (carrot, tomato, potato, watermelon, pumpkin)
    string NameEn,        // Tên tiếng Anh hiển thị trong game
    string NameVi,        // Tên tiếng Việt chú thích
    int BaseHp,           // Máu gốc 1..5 HP
    int GrowSeconds,      // Thời gian lớn trên Nông Trại (15s..90s)
    int SeedPrice,        // Giá mua hạt giống tại Shop
    int SellPrice         // Giá bán nông sản thừa lấy vàng
);

/// <summary>Value Object bất biến mô tả 1 trong 24 Vật phẩm Balo Chiến Đấu (Tier D→SS).</summary>
public sealed record CombatItemSpec(
    string ItemCode,      // Mã khóa vật phẩm
    string NameEn,        // Tên tiếng Anh chuẩn hiển thị trong game
    ItemTier Tier,        // Bậc độ hiếm D, C, B, A, S, SPlus, SS
    int BuyPrice,         // Giá mua tại Shop
    string IconPath,      // Đường dẫn icon 16x16 pixel
    string VfxKey,        // Mã hiệu ứng pixelfx bung ra khi dùng
    string ShortEffectEn  // Mô tả kỹ năng tiếng Anh ngắn cho Tooltip khi hover
);

/// <summary>Danh mục bất biến chứa chính xác 5 Nông sản máu & 24 Vật phẩm chiến đấu.</summary>
public static class GameCatalogs
{
    // 5 loại Nông sản làm máu (tách biệt hoàn toàn với 24 vật phẩm chiến đấu)
    public static readonly IReadOnlyDictionary<string, CropSpec> Crops = new Dictionary<string, CropSpec>(StringComparer.OrdinalIgnoreCase)
    {
        ["carrot"]     = new("carrot",     "Carrot",     "Cà Rốt",    1, 15, 10,  12),
        ["tomato"]     = new("tomato",     "Tomato",     "Cà Chua",   2, 30, 25,  30),
        ["potato"]     = new("potato",     "Potato",     "Khoai Tây", 3, 45, 50,  60),
        ["watermelon"] = new("watermelon", "Watermelon", "Dưa Hấu",   4, 60, 90,  110),
        ["pumpkin"]    = new("pumpkin",    "Pumpkin",    "Bí Ngô",    5, 90, 150, 180)
    };

    // 24 Vật phẩm Balo chiến đấu chia 7 bậc D → C → B → A → S → S+ → SS
    public static readonly IReadOnlyDictionary<string, CombatItemSpec> CombatItems = new Dictionary<string, CombatItemSpec>(StringComparer.OrdinalIgnoreCase)
    {
        // --- TIER D (Troll / Phế vui) ---
        ["empty_water_vial"]    = new("empty_water_vial",    "Empty Water Vial",    ItemTier.D,     10,  "TemplateObject/Icons/vial_empty_water.png",            "smoke_bomb",       "0 DMG, confuses enemy (+2s think time)."),
        ["rusty_bronze_key"]    = new("rusty_bronze_key",    "Rusty Bronze Key",    ItemTier.D,     15,  "TemplateObject/Icons/key_rusty_bronze.png",            "coin_spin",        "Passive: Keep to earn +30G bonus on Victory."),
        // --- TIER C (Cơ bản / Đánh cược) ---
        ["small_health_potion"] = new("small_health_potion", "Small Health Potion", ItemTier.C,     25,  "TemplateObject/Icons/potion_health_small.png",         "heal_aoe",         "Restores +1 HP to an injured crop."),
        ["espresso_shot"]       = new("espresso_shot",       "Espresso Shot",       ItemTier.C,     35,  "TemplateObject/Free_pixel_food_16x16/Icons/coffee_espresso.png", "charge_up", "Adds +20s to the current 60s word timer."),
        ["spotted_mushroom"]    = new("spotted_mushroom",    "Spotted Mushroom",    ItemTier.C,     30,  "TemplateObject/Icons/mushroom_red_spotted.png",        "smoke_bomb",       "50% Heal +3 HP & x2 DMG; 50% Self-Poison -1 HP."),
        ["mystery_pink_berry"]  = new("mystery_pink_berry",  "Mystery Pink Berry",  ItemTier.C,     30,  "TemplateObject/Icons/mystery_pink_fruit.png",          "smoke_bomb",       "Triggers 1 random effect (Heal, Bomb, Freeze, Swap)."),
        // --- TIER B (Chuyên trị khắc chế) ---
        ["green_antidote"]      = new("green_antidote",      "Green Antidote",      ItemTier.B,     45,  "TemplateObject/Icons/potion_antidote_green.png",       "rain_blue",        "Cures Poison/Burn & grants 2-turn debuff immunity."),
        ["iron_bear_trap"]      = new("iron_bear_trap",      "Iron Bear Trap",      ItemTier.B,     50,  "TemplateObject/Icons/bear_trap_iron.png",              "ground_slam",      "Roots enemy 2 turns: disables Taunt & grounds Flyers."),
        ["true_sight_eye"]      = new("true_sight_eye",      "True Sight Eye",      ItemTier.B,     50,  "TemplateObject/Icons/eyeball_true_sight.png",          "arcane_beam_gold", "Reveals all Stealth Ghosts & clears Hidden Letters."),
        ["ancient_hint_scroll"] = new("ancient_hint_scroll", "Ancient Hint Scroll", ItemTier.B,     45,  "TemplateObject/Icons/scroll_ancient_hint.png",         "arcane_missiles",  "Auto-fills 1 next letter & reveals Vietnamese meaning."),
        ["sparkling_tonic"]     = new("sparkling_tonic",     "Sparkling Tonic",     ItemTier.B,     55,  "TemplateObject/Icons/bottle_sparkling_water.png",      "heal_aoe",         "Restores +1 HP and adds +1 Combo immediately."),
        ["orange_haste_vial"]   = new("orange_haste_vial",   "Orange Haste Vial",   ItemTier.B,     55,  "TemplateObject/Icons/potion_orange_haste.png",         "charge_up",        "Resets Assassin's 10s Blitz timer & +10s turn time."),
        // --- TIER A (Chiến thuật cao) ---
        ["health_jar"]          = new("health_jar",          "Health Jar",          ItemTier.A,     75,  "TemplateObject/Icons/potion_health_jar.png",           "heal_aoe",         "Restores +3 HP to injured crops or Scarecrow."),
        ["frost_freeze_vial"]   = new("frost_freeze_vial",   "Frost Freeze Vial",   ItemTier.A,     80,  "TemplateObject/Icons/potion_frost_freeze.png",         "blizzard_vortex",  "Freezes all enemies: +2 turns delay (+1 for Boss)."),
        ["piercing_arrow"]      = new("piercing_arrow",      "Piercing Arrow",      ItemTier.A,     85,  "TemplateObject/Icons/arrow_piercing.png",              "arrow_green",      "Bypasses Taunt & shatters ALL Boss Stone Armor!"),
        ["iron_thorn_ring"]     = new("iron_thorn_ring",     "Iron Thorn Ring",     ItemTier.A,     80,  "TemplateObject/Icons/ring_iron_thorn.png",             "shield_block",     "For 2 turns, reflects 2 DMG back to attacking enemies."),
        ["toxic_acid_flask"]    = new("toxic_acid_flask",    "Toxic Acid Flask",    ItemTier.A,     85,  "TemplateObject/Icons/potion_toxic_acid.png",           "toxic_puddle",     "Applies permanent Acid: enemy loses 1 HP every turn."),
        ["turtle_shell_shield"] = new("turtle_shell_shield", "Turtle Shell Shield", ItemTier.A,     90,  "TemplateObject/Icons/turtle_shell_shield.png",         "shield_block",     "Grants 2 Shield stacks blocking 100% of next 2 hits."),
        // --- TIER S (Rất hiếm) ---
        ["crimson_fire_bomb"]   = new("crimson_fire_bomb",   "Crimson Fire Bomb",   ItemTier.S,     120, "TemplateObject/Icons/bomb_crimson_orb.png",            "nuke",             "AoE Explosion dealing 2 DMG to ALL enemies on stage!"),
        ["void_hourglass"]      = new("void_hourglass",      "Void Hourglass",      ItemTier.S,     115, "TemplateObject/Icons/potion_void_hourglass.png",       "charge_up",        "Freezes the 60s word timer completely for this turn!"),
        ["emerald_gold_ring"]   = new("emerald_gold_ring",   "Emerald Gold Ring",   ItemTier.S,     110, "TemplateObject/Icons/ring_emerald_gold.png",           "coin_spin",        "Doubles (x2) Gold & EXP rewards upon winning stage!"),
        // --- TIER S+ (Siêu hiếm) ---
        ["blood_rage_flask"]    = new("blood_rage_flask",    "Blood Rage Flask",    ItemTier.SPlus, 150, "TemplateObject/Icons/flask_blood_rage.png",            "lightning_pink",   "Sacrifice 1 HP to make your next attack deal x3 DMG!"),
        ["master_quill_ink"]    = new("master_quill_ink",    "Master Quill & Ink",  ItemTier.SPlus, 165, "TemplateObject/Icons/quill_ink_reveal.png",            "arcane_missiles",  "Instantly solves 100% of the word & lands a Crit!"),
        // --- TIER SS (Huyền thoại) ---
        ["angel_wings_elixir"]  = new("angel_wings_elixir",  "Angel Wings Elixir",  ItemTier.SS,    220, "TemplateObject/Icons/potion_angel_wings.png",          "angel_revive",     "Revives & heals ALL 3 crops to 100% HP + clears debuffs!")
    };

    /// <summary>Tính máu thực tế của 1 quả nông sản khi trang bị cho 1 Role (cộng +1 HP Quả Tủ).</summary>
    public static int GetEffectiveCropHp(HeroRole role, string cropKey)
    {
        if (!Crops.TryGetValue(cropKey, out var spec)) return 1; // Dự phòng nếu key lạ
        bool isFavorite = (role == HeroRole.Ranger   && spec.CropKey == "carrot")     // Xạ Thủ tủ Cà Rốt
                       || (role == HeroRole.Assassin && spec.CropKey == "tomato")     // Sát Thủ tủ Cà Chua
                       || (role == HeroRole.Paladin  && spec.CropKey == "pumpkin")    // Hộ Vệ tủ Bí Ngô
                       || (role == HeroRole.Mage     && spec.CropKey == "watermelon");// Pháp Sư tủ Dưa Hấu
        return spec.BaseHp + (isFavorite ? 1 : 0); // Cộng thêm +1 HP nếu đúng quả tủ
    }
}
