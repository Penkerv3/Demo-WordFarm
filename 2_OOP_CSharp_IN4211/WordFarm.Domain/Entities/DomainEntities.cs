// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Domain — Các Thực Thể Giàu Hành Vi (Rich Entities)
// Áp dụng triệt để Tính Đóng Gói (Encapsulation): private set, factory Create(),
// và State Machine (FarmPlot, BattleSession) chuẩn Câu 1 & Câu 2 Đề thi IN4211.
// ============================================================================
using System.Text.RegularExpressions;
using WordFarm.Domain.Enums;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.ValueObjects;

namespace WordFarm.Domain.Entities;

/// <summary>Thực thể Tài khoản người chơi (Auth & Security Chương 5 IN4211).</summary>
public class User
{
    public Guid Id { get; private set; }               // Khóa chính UUID
    public string Username { get; private set; } = ""; // Tên đăng nhập duy nhất (3-20 ký tự)
    public string PasswordHash { get; private set; } = ""; // Mật khẩu đã băm có muối (PBKDF2)
    public DateTime CreatedAtUtc { get; private set; } // Thời điểm tạo tài khoản chuẩn UTC

    protected User() { } // Constructor protected phục vụ EF Core materialize

    private User(Guid id, string username, string passwordHash, DateTime createdAtUtc)
    {
        Id = id;                       // Gán mã định danh UUID
        Username = username;           // Gán tên đăng nhập đã chuẩn hóa
        PasswordHash = passwordHash;   // Gán chuỗi mật khẩu đã băm
        CreatedAtUtc = createdAtUtc;   // Lưu thời điểm tạo chuẩn UTC
    }

    /// <summary>Factory Method khởi tạo User hợp lệ (kiểm tra luật nghiệp vụ trước khi tạo).</summary>
    public static User Create(string username, string passwordHash)
    {
        var clean = (username ?? "").Trim(); // Cắt khoảng trắng đầu cuối
        if (!Regex.IsMatch(clean, @"^[a-zA-Z0-9_]{3,20}$"))
            throw new DomainException("Username phải dài 3–20 ký tự (chỉ gồm chữ, số, dấu gạch dưới).", "INVALID_USERNAME", 400);
        if (string.IsNullOrWhiteSpace(passwordHash))
            throw new DomainException("PasswordHash không được rỗng.", "INVALID_PASSWORD_HASH", 400);

        return new User(Guid.NewGuid(), clean, passwordHash, DateTime.UtcNow); // Tạo thực thể hợp lệ
    }
}

/// <summary>Thực thể RefreshToken xoay vòng phiên đăng nhập an toàn (Chương 5 IN4211).</summary>
public class RefreshToken
{
    public Guid Id { get; private set; }             // Khóa chính
    public Guid UserId { get; private set; }         // Tham chiếu tới User sở hữu token
    public string Token { get; private set; } = "";  // Chuỗi token ngẫu nhiên mật mã học
    public DateTime ExpiresAtUtc { get; private set; } // Thời điểm hết hạn
    public bool IsRevoked { get; private set; }      // Cờ đã thu hồi (đăng xuất / đã xoay vòng)

    protected RefreshToken() { }

    public static RefreshToken Create(Guid userId, string token, TimeSpan lifetime)
    {
        if (userId == Guid.Empty) throw new ArgumentException("UserId không hợp lệ.");
        if (string.IsNullOrWhiteSpace(token)) throw new ArgumentException("Token không được trống.");
        return new RefreshToken
        {
            Id = Guid.NewGuid(),                      // Khởi tạo ID mới
            UserId = userId,                          // Gắn chủ sở hữu
            Token = token,                            // Gắn giá trị token
            ExpiresAtUtc = DateTime.UtcNow.Add(lifetime), // Thiết lập hạn sử dụng
            IsRevoked = false                         // Mặc định đang hoạt động
        };
    }

    /// <summary>Kiểm tra token còn hiệu lực sử dụng hay không.</summary>
    public bool IsActive(DateTime utcNow) => !IsRevoked && utcNow < ExpiresAtUtc;

    /// <summary>Thu hồi token (dùng khi Logout hoặc Rotation).</summary>
    public void Revoke() => IsRevoked = true;
}

/// <summary>Thực thể Hồ sơ Anh hùng Trình (Aggregate Root của tiến trình người chơi).</summary>
public class HeroProfile
{
    public Guid UserId { get; private set; }           // Khóa chính 1-1 với User
    public string DisplayName { get; private set; } = "Trình"; // Tên hiển thị mặc định: Trình
    public HeroRole Role { get; private set; } = HeroRole.Farmer; // Role mặc định khi đăng ký: Nông Dân
    public int Level { get; private set; } = 1;        // Cấp độ hiện tại
    public int Exp { get; private set; } = 0;          // Kinh nghiệm (100 EXP lên 1 cấp)
    public int Gold { get; private set; } = 320;       // Vàng khởi đầu: 320G
    public int UnlockedStage { get; private set; } = 1;// Màn cao nhất đã mở (1..10, thắng màn trước mở màn sau)
    public int ScarecrowHp { get; private set; } = 2;  // Bù Nhìn Rơm 2 HP độc quyền Nông Dân
    public string LoadoutJson { get; private set; } = "[\"carrot\",\"tomato\",\"potato\"]"; // 3 ô nông sản làm máu
    public string ActiveBagJson { get; private set; } = "[\"small_health_potion\",\"green_antidote\",\"iron_bear_trap\",\"ancient_hint_scroll\",\"espresso_shot\",\"frost_freeze_vial\"]"; // 6 món mang ra trận
    public double PosX { get; private set; } = 12.0;   // Tọa độ X trên bản đồ Nông Trại 2.5D
    public double PosY { get; private set; } = 8.0;    // Tọa độ Y trên bản đồ Nông Trại 2.5D
    public string Facing { get; private set; } = "south"; // Hướng nhìn 8 chiều hiện tại
    public DateTime UpdatedAtUtc { get; private set; } // Thời điểm cập nhật cuối

    protected HeroProfile() { }

    /// <summary>Factory khởi tạo hồ sơ tân thủ (mặc định Nông Dân, Lv.1, 320G, Màn 1).</summary>
    public static HeroProfile CreateDefault(Guid userId, string username)
    {
        if (userId == Guid.Empty) throw new ArgumentException("UserId không được rỗng.");
        return new HeroProfile
        {
            UserId = userId,                   // Liên kết khóa ngoại User
            DisplayName = string.IsNullOrWhiteSpace(username) ? "Trình" : username, // Tên nhân vật
            Role = HeroRole.Farmer,            // Mặc định Nông Dân
            Level = 1,                         // Cấp 1
            Exp = 0,                           // 0 EXP
            Gold = 320,                        // 320 Vàng khởi đầu
            UnlockedStage = 1,                 // Mở sẵn Màn 1
            ScarecrowHp = 2,                   // Bù Nhìn 2 HP
            UpdatedAtUtc = DateTime.UtcNow     // Thời điểm khởi tạo
        };
    }

    /// <summary>Trừ tiền vàng an toàn (bảo vệ bất biến Gold >= 0).</summary>
    public void SpendGold(int amount)
    {
        if (amount <= 0) throw new DomainException("Số vàng chi tiêu phải lớn hơn 0.");
        if (Gold < amount) throw new InsufficientGoldException(amount, Gold); // Chặn âm tiền
        Gold -= amount;                        // Trừ vàng hợp lệ
        UpdatedAtUtc = DateTime.UtcNow;        // Cập nhật dấu thời gian
    }

    /// <summary>Cộng tiền vàng thưởng / bán nông sản.</summary>
    public void AddGold(int amount)
    {
        if (amount <= 0) return;               // Bỏ qua nếu <= 0
        Gold += amount;                        // Cộng vàng
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Cộng kinh nghiệm và tự động lên cấp mỗi 100 EXP.</summary>
    public void AddExp(int amount)
    {
        if (amount <= 0) return;
        Exp += amount;                         // Cộng dồn EXP
        while (Exp >= 100)                     // Đủ 100 EXP tự động tăng cấp
        {
            Exp -= 100;
            Level += 1;
        }
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Đổi chức vụ chiến đấu (1 trong 5 Role).</summary>
    public void ChangeRole(HeroRole newRole)
    {
        Role = newRole;                        // Cập nhật chức vụ mới
        if (newRole == HeroRole.Farmer) ScarecrowHp = 2; // Phục hồi Bù Nhìn khi chọn Nông Dân
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Cập nhật 3 ô nông sản làm máu (đã qua RoleLoadoutSpecification kiểm duyệt).</summary>
    public void SetLoadoutJson(string loadoutJson)
    {
        LoadoutJson = loadoutJson;             // Lưu JSON 3 ô máu
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Cập nhật 6 ô vật phẩm mang vào Túi chiến đấu [I].</summary>
    public void SetActiveBagJson(string bagJson)
    {
        ActiveBagJson = bagJson;               // Lưu JSON 6 ô túi
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Mở khóa màn đấu tiếp theo sau khi thắng (tối đa Màn 10).</summary>
    public void UnlockNextStage(int clearedStage)
    {
        if (clearedStage >= UnlockedStage && UnlockedStage < 10)
            UnlockedStage = clearedStage + 1;  // Thắng màn trước mới mở màn sau
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Lưu vị trí & hướng di chuyển trên bản đồ Nông Trại 2.5D.</summary>
    public void UpdatePosition(double x, double y, string facing)
    {
        PosX = Math.Clamp(x, 0, 40);           // Ràng buộc tọa độ trong biên bản đồ
        PosY = Math.Clamp(y, 0, 30);
        Facing = string.IsNullOrWhiteSpace(facing) ? "south" : facing;
        UpdatedAtUtc = DateTime.UtcNow;
    }
}

/// <summary>
/// Thực thể Ô Đất Nông Trại (16 ô: 0..15) với State Machine nghiêm ngặt (Chuẩn Câu 2 Đề thi IN4211):
/// Empty --Till()--> Tilled --Plant()--> Growing <--CurePest()/TriggerPest()--> Pest
/// Growing --CheckMaturity()--> Harvestable --Harvest()--> Empty.
/// </summary>
public class FarmPlot
{
    public Guid UserId { get; private set; }           // Chủ sở hữu ô đất
    public int PlotIndex { get; private set; }         // Chỉ số ô đất (0..15)
    public string? CropKey { get; private set; }       // Loại cây đang trồng (null nếu trống)
    public PlotState State { get; private set; } = PlotState.Empty; // Trạng thái hiện tại
    public bool IsWatered { get; private set; }        // Đã tưới nước giảm 20% thời gian chưa
    public DateTime? PlantedAtUtc { get; private set; }// Mốc gieo hạt chuẩn giờ Server
    public DateTime? MatureAtUtc { get; private set; } // Mốc chín chuẩn giờ Server (chống hack giờ!)
    public DateTime? PestPausedAtUtc { get; private set; } // Mốc tạm dừng do sâu bệnh

    protected FarmPlot() { }

    public static FarmPlot CreateEmpty(Guid userId, int plotIndex)
    {
        if (userId == Guid.Empty) throw new ArgumentException("UserId rỗng.");
        if (plotIndex < 0 || plotIndex > 15) throw new ArgumentOutOfRangeException(nameof(plotIndex), "Chỉ hỗ trợ 16 ô đất (0..15).");
        return new FarmPlot { UserId = userId, PlotIndex = plotIndex, State = PlotState.Empty };
    }

    /// <summary>Chuyển trạng thái Empty -> Tilled (Cuốc đất).</summary>
    public void Till()
    {
        if (State != PlotState.Empty)
            throw new InvalidOperationException($"Chỉ ô đất trống (Empty) mới được cuốc. Hiện tại: {State}.");
        State = PlotState.Tilled;              // Đánh dấu đã cuốc
    }

    /// <summary>Chuyển trạng thái Tilled -> Growing (BẮT BUỘC đã cuốc đất bằng Cuốc [1]; chưa tưới nên CHƯA chạy thời gian!).</summary>
    public void Plant(string cropKey, DateTime utcNow)
    {
        if (State != PlotState.Tilled)
            throw new InvalidOperationException("Phải dùng Cuốc [1] tạo đất trồng trước rồi mới gieo hạt được!");
        if (!GameCatalogs.Crops.TryGetValue(cropKey, out var spec))
            throw new DomainException($"Loại cây '{cropKey}' không hợp lệ.", "INVALID_CROP", 400);

        CropKey = spec.CropKey;                // Ghi nhận loại cây
        State = PlotState.Growing;             // Đã gieo hạt (chờ tưới nước mới bắt đầu đếm giờ!)
        IsWatered = false;                     // Chưa tưới -> thời gian chưa chạy
        PlantedAtUtc = utcNow;                 // Mốc gieo chuẩn Server
        MatureAtUtc = null;                    // Chỉ gán mốc chín khi người chơi Tưới Nước [2]!
        PestPausedAtUtc = null;
    }

    /// <summary>Tưới nước (đồ vật [2]) -> BẮT ĐẦU chạy thời gian sinh trưởng của cây!</summary>
    public void Water(DateTime utcNow)
    {
        if (State != PlotState.Growing || string.IsNullOrEmpty(CropKey))
            throw new InvalidOperationException("Chỉ có thể tưới nước cho ô đã gieo hạt!");
        if (IsWatered) return;                 // Đã tưới rồi thì bỏ qua

        if (!GameCatalogs.Crops.TryGetValue(CropKey, out var spec))
            throw new DomainException($"Loại cây '{CropKey}' không hợp lệ.", "INVALID_CROP", 400);

        IsWatered = true;                      // Đánh dấu đã tưới ẩm đất
        MatureAtUtc = utcNow.AddSeconds(spec.GrowSeconds); // BẮT ĐẦU tính giờ chín chuẩn giờ Server!
    }

    /// <summary>Kích hoạt sự kiện sâu bệnh tấn công ô đất (Growing -> Pest).</summary>
    public void TriggerPest(DateTime utcNow)
    {
        if (State != PlotState.Growing) return;
        State = PlotState.Pest;                // Tạm ngừng sinh trưởng
        PestPausedAtUtc = utcNow;              // Lưu mốc bị sâu
    }

    /// <summary>Giải đúng câu đố từ vựng để bắt sâu (Pest -> Growing).</summary>
    public void CurePest(DateTime utcNow)
    {
        if (State != PlotState.Pest)
            throw new InvalidOperationException("Ô đất này hiện không có sâu bệnh.");
        if (PestPausedAtUtc.HasValue && MatureAtUtc.HasValue)
        {
            var paused = utcNow - PestPausedAtUtc.Value; // Thời gian bị ngưng do sâu
            MatureAtUtc = MatureAtUtc.Value.Add(paused); // Cộng bù thời gian bị dừng
        }
        PestPausedAtUtc = null;
        State = PlotState.Growing;             // Tiếp tục lớn
    }

    /// <summary>Đồng bộ kiểm tra chín theo giờ Server (chỉ chín khi ĐÃ TƯỚI NƯỚC và đủ giờ!).</summary>
    public void RefreshMaturity(DateTime utcNow)
    {
        if (State == PlotState.Growing && IsWatered && MatureAtUtc.HasValue && utcNow >= MatureAtUtc.Value)
            State = PlotState.Harvestable;     // Đủ giờ chuẩn Server -> Cho phép thu hoạch
    }

    /// <summary>Thu hoạch nông sản (Harvestable -> Empty) và trả về mã cây đã thu hoạch.</summary>
    public string Harvest(DateTime utcNow)
    {
        RefreshMaturity(utcNow);               // Cập nhật lại trạng thái chín theo giờ Server
        if (State != PlotState.Harvestable || string.IsNullOrEmpty(CropKey))
            throw new InvalidOperationException("Cây chưa chín hoặc ô đất đang trống, không thể thu hoạch!");

        var harvested = CropKey;               // Lưu lại loại cây vừa thu hoạch
        CropKey = null;                        // Làm sạch ô đất
        State = PlotState.Empty;               // Trả về trạng thái Empty
        IsWatered = false;
        PlantedAtUtc = null;
        MatureAtUtc = null;
        PestPausedAtUtc = null;
        return harvested;
    }
}

/// <summary>Thực thể Kho Hạt Giống & Nông Sản Thu Hoạch (liên kết tuyệt đối Nông Trại <-> Hang Động).</summary>
public class CropInventory
{
    public Guid UserId { get; private set; }           // Chủ sở hữu
    public string CropKey { get; private set; } = "";  // Mã cây (carrot..pumpkin)
    public int SeedQty { get; private set; }           // Số hạt giống trong túi
    public int ProduceQty { get; private set; }        // Số quả đã thu hoạch (dùng làm máu vào hang!)

    protected CropInventory() { }

    public static CropInventory Create(Guid userId, string cropKey, int seeds = 0, int produce = 0)
        => new() { UserId = userId, CropKey = cropKey, SeedQty = Math.Max(0, seeds), ProduceQty = Math.Max(0, produce) };

    public void AddSeeds(int qty) { if (qty > 0) SeedQty += qty; }
    public void ConsumeSeed(int qty = 1)
    {
        if (SeedQty < qty) throw new DomainException($"Không đủ hạt giống '{CropKey}' để gieo!", "OUT_OF_SEEDS", 400);
        SeedQty -= qty;
    }
    public void AddProduce(int qty) { if (qty > 0) ProduceQty += qty; }
    public void ConsumeProduce(int qty)
    {
        if (ProduceQty < qty) throw new DomainException($"Không đủ nông sản '{CropKey}' trong kho!", "OUT_OF_PRODUCE", 400);
        ProduceQty -= qty;
    }
}

/// <summary>Thực thể Vật phẩm Balo Chiến Đấu (thuộc 24 món Tier D→SS).</summary>
public class BackpackItem
{
    public Guid UserId { get; private set; }            // Chủ sở hữu
    public string ItemCode { get; private set; } = "";  // Mã vật phẩm trong GameCatalogs.CombatItems
    public int Quantity { get; private set; }           // Số lượng sở hữu

    protected BackpackItem() { }

    public static BackpackItem Create(Guid userId, string itemCode, int qty)
        => new() { UserId = userId, ItemCode = itemCode, Quantity = Math.Max(0, qty) };

    public void Add(int qty) { if (qty > 0) Quantity += qty; }
    public void Consume(int qty = 1)
    {
        if (Quantity < qty) throw new DomainException($"Hết vật phẩm '{ItemCode}' trong túi!", "OUT_OF_ITEM", 400);
        Quantity -= qty;
    }
}

/// <summary>Thực thể Từ vựng trong Kho 100 Nông sản Việt Nam.</summary>
public class VocabularyWord
{
    public int Id { get; private set; }                // Mã số 1..100
    public string Word { get; private set; } = "";     // Từ tiếng Anh viết hoa (VD: APPLE, CARROT)
    public string MeaningVi { get; private set; } = "";// Nghĩa tiếng Việt chuẩn
    public string Category { get; private set; } = ""; // Phân loại (Trái cây / Rau củ / Gia vị)
    public string ClueVi { get; private set; } = "";   // Câu gợi ý không để lộ từ tiếng Anh

    protected VocabularyWord() { }

    public static VocabularyWord Create(int id, string word, string meaningVi, string category, string clueVi)
        => new() { Id = id, Word = word.Trim().ToUpperInvariant(), MeaningVi = meaningVi, Category = category, ClueVi = clueVi };
}

/// <summary>Thực thể Tiến trình Học thuộc Từ vựng theo từng người chơi.</summary>
public class UserVocabProgress
{
    public Guid UserId { get; private set; }
    public int VocabId { get; private set; }
    public VocabMastery Mastery { get; private set; } = VocabMastery.Unseen; // Unseen / NeedReview / Mastered
    public DateTime LastPracticedUtc { get; private set; }

    protected UserVocabProgress() { }

    public static UserVocabProgress Create(Guid userId, int vocabId, VocabMastery mastery)
        => new() { UserId = userId, VocabId = vocabId, Mastery = mastery, LastPracticedUtc = DateTime.UtcNow };

    public void UpdateMastery(VocabMastery mastery)
    {
        Mastery = mastery;                     // Cập nhật Đã thuộc (Xanh) hoặc Cần ôn (Đỏ)
        LastPracticedUtc = DateTime.UtcNow;
    }
}

/// <summary>Thực thể ghi nhận loài Quái vật đã từng gặp (để Popup Cuộn Giấy chỉ bật 1 lần duy nhất).</summary>
public class SeenMonster
{
    public Guid UserId { get; private set; }
    public string MonsterCode { get; private set; } = ""; // Mã loài quái (VD: skeleton_swordsman, stone_dragon_boss)
    public DateTime FirstSeenUtc { get; private set; }

    protected SeenMonster() { }

    public static SeenMonster Create(Guid userId, string monsterCode)
        => new() { UserId = userId, MonsterCode = monsterCode, FirstSeenUtc = DateTime.UtcNow };
}

/// <summary>Thực thể Phiên Chiến Đấu 10 Màn Multi-Wave với State Machine nghiêm ngặt.</summary>
public class BattleSession
{
    public Guid Id { get; private set; }
    public Guid UserId { get; private set; }
    public int StageNumber { get; private set; }        // Màn 1..10
    public int CurrentWave { get; private set; } = 1;   // Đợt hiện tại (1..TotalWaves)
    public int TotalWaves { get; private set; } = 2;    // Tổng số đợt của màn
    public BattleState State { get; private set; } = BattleState.Preparing; // State Machine
    public int GoldEarned { get; private set; }         // Vàng thưởng sau trận
    public int ExpEarned { get; private set; }          // EXP thưởng sau trận
    public DateTime StartedAtUtc { get; private set; }
    public DateTime? FinishedAtUtc { get; private set; }

    protected BattleSession() { }

    public static BattleSession Create(Guid userId, int stageNumber, int totalWaves)
    {
        if (userId == Guid.Empty) throw new ArgumentException("UserId rỗng.");
        if (stageNumber < 1 || stageNumber > 10) throw new DomainException("Chỉ hỗ trợ Màn 1 đến Màn 10.", "INVALID_STAGE", 400);
        return new BattleSession
        {
            Id = Guid.NewGuid(),
            UserId = userId,
            StageNumber = stageNumber,
            CurrentWave = 1,
            TotalWaves = Math.Max(1, totalWaves),
            State = BattleState.InProgress,    // Vào thẳng trạng thái đang chiến đấu
            StartedAtUtc = DateTime.UtcNow
        };
    }

    /// <summary>Chuyển sang đợt quái kế tiếp (chỉ hợp lệ khi đang InProgress).</summary>
    public void AdvanceWave()
    {
        if (State != BattleState.InProgress)
            throw new InvalidOperationException($"Không thể chuyển đợt khi trận đang ở trạng thái {State}.");
        if (CurrentWave < TotalWaves) CurrentWave += 1;
    }

    /// <summary>Chốt Chiến Thắng (trạng thái kết thúc — không thể sửa đổi sau khi thắng).</summary>
    public void CompleteVictory(int goldEarned, int expEarned)
    {
        if (State != BattleState.InProgress)
            throw new InvalidOperationException($"Trận đấu đã kết thúc ({State}), không thể ghi đè kết quả.");
        State = BattleState.Victory;           // Đánh dấu Victory
        GoldEarned = Math.Max(0, goldEarned);
        ExpEarned = Math.Max(0, expEarned);
        FinishedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Chốt Thất Bại (trạng thái kết thúc).</summary>
    public void CompleteDefeat()
    {
        if (State != BattleState.InProgress)
            throw new InvalidOperationException($"Trận đấu đã kết thúc ({State}).");
        State = BattleState.Defeat;            // Đánh dấu Defeat
        FinishedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Người chơi rút lui về Nông Trại.</summary>
    public void Retreat()
    {
        if (State != BattleState.InProgress)
            throw new InvalidOperationException($"Không thể rút lui khi trận đang ở trạng thái {State}.");
        State = BattleState.Retreated;
        FinishedAtUtc = DateTime.UtcNow;
    }
}
