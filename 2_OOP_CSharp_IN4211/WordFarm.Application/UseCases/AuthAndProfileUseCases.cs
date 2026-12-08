// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Application — Use Cases Auth, Profile & Loadout
// Triển khai UC-01, UC-02, UC-03, UC-04, UC-11, UC-12 chuẩn Clean Architecture.
// ============================================================================
using System.Text.Json;
using WordFarm.Application.DTOs;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Enums;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.Interfaces;
using WordFarm.Domain.Specifications;
using WordFarm.Domain.ValueObjects;

namespace WordFarm.Application.UseCases;

/// <summary>Dịch vụ dựng PlayerSnapshotDto tái sử dụng chung cho toàn bộ Use Cases.</summary>
public sealed class SnapshotBuilder
{
    private readonly IUserRepository _users;
    private readonly IHeroRepository _heroes;
    private readonly IFarmRepository _farms;
    private readonly IVocabRepository _vocabs;
    private readonly IBattleRepository _battles;

    public SnapshotBuilder(IUserRepository users, IHeroRepository heroes, IFarmRepository farms, IVocabRepository vocabs, IBattleRepository battles)
    {
        _users = users; _heroes = heroes; _farms = farms; _vocabs = vocabs; _battles = battles;
    }

    public async Task<PlayerSnapshotDto> BuildAsync(Guid userId, CancellationToken ct = default)
    {
        var user = await _users.FindByIdAsync(userId, ct) ?? throw new AuthenticationFailedException("Không tìm thấy người chơi.");
        var hero = await _heroes.GetByUserIdAsync(userId, false, ct) ?? throw new DomainException("Hồ sơ anh hùng chưa khởi tạo.");
        var plots = await _farms.GetPlotsByUserIdAsync(userId, ct);
        var crops = await _heroes.GetCropInventoriesAsync(userId, ct);
        var bag = await _heroes.GetBackpackItemsAsync(userId, ct);
        var seen = await _battles.GetSeenMonsterCodesAsync(userId, ct);
        var progress = await _vocabs.GetUserProgressAsync(userId, ct);
        var allWords = await _vocabs.GetAllWordsAsync(ct);

        var now = DateTime.UtcNow;
        var plotDtos = plots.OrderBy(p => p.PlotIndex).Select(p =>
        {
            p.RefreshMaturity(now); // Đồng bộ trạng thái chín theo giờ Server
            int rem = (p.State == PlotState.Growing && p.MatureAtUtc.HasValue)
                ? Math.Max(0, (int)Math.Ceiling((p.MatureAtUtc.Value - now).TotalSeconds))
                : 0;
            return new FarmPlotDto(p.PlotIndex, p.CropKey, p.State.ToString(), p.IsWatered, rem);
        }).ToList();

        var loadout = JsonSerializer.Deserialize<List<string>>(hero.LoadoutJson) ?? new() { "carrot", "tomato", "potato" };
        var activeBag = JsonSerializer.Deserialize<List<string>>(hero.ActiveBagJson) ?? new();

        var needReviewIds = progress
            .Where(p => p.Mastery == VocabMastery.NeedReview)
            .Select(p => p.VocabId)
            .ToList();

        return new PlayerSnapshotDto(
            user.Id, user.Username, hero.DisplayName, hero.Role.ToString(),
            hero.Level, hero.Exp, hero.Gold, hero.UnlockedStage, hero.ScarecrowHp,
            hero.PosX, hero.PosY, hero.Facing, loadout, activeBag, plotDtos,
            crops.Select(c => new CropInventoryDto(c.CropKey, c.SeedQty, c.ProduceQty)).ToList(),
            bag.Select(b => new BackpackItemDto(b.ItemCode, b.Quantity)).ToList(),
            seen, progress.Count(p => p.Mastery == VocabMastery.Mastered), allWords.Count, needReviewIds
        );
    }
}

/// <summary>UC-01: Đăng ký tài khoản mới (mặc định Nông Dân, 320G, 16 ô đất & hạt tân thủ).</summary>
public sealed class RegisterCommandHandler
{
    private readonly IUserRepository _users;
    private readonly IHeroRepository _heroes;
    private readonly IFarmRepository _farms;
    private readonly IUnitOfWork _uow;
    private readonly IPasswordHasher _hasher;
    private readonly IJwtTokenService _jwt;
    private readonly SnapshotBuilder _snapshot;

    public RegisterCommandHandler(IUserRepository users, IHeroRepository heroes, IFarmRepository farms, IUnitOfWork uow, IPasswordHasher hasher, IJwtTokenService jwt, SnapshotBuilder snapshot)
    {
        _users = users; _heroes = heroes; _farms = farms; _uow = uow; _hasher = hasher; _jwt = jwt; _snapshot = snapshot;
    }

    public async Task<AuthResponseDto> HandleAsync(RegisterRequestDto req, CancellationToken ct = default)
    {
        if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 8)
            throw new DomainException("Mật khẩu bắt buộc dài tối thiểu 8 ký tự.", "WEAK_PASSWORD", 400);
        if (req.Password != req.ConfirmPassword)
            throw new DomainException("Xác nhận mật khẩu không trùng khớp.", "PASSWORD_MISMATCH", 400);
        if (await _users.ExistsByUsernameAsync(req.Username, ct))
            throw new DuplicateUsernameException(req.Username); // HTTP 409 Conflict

        var user = User.Create(req.Username, _hasher.Hash(req.Password));
        var hero = HeroProfile.CreateDefault(user.Id, user.Username);
        var refresh = RefreshToken.Create(user.Id, _jwt.GenerateRefreshTokenValue(), TimeSpan.FromDays(7));

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            await _users.AddAsync(user, ct);
            await _heroes.AddAsync(hero, ct);
            await _users.AddRefreshTokenAsync(refresh, ct);

            // Tạo sẵn 16 ô đất Nông Trại (0..15)
            var plots = Enumerable.Range(0, 16).Select(i => FarmPlot.CreateEmpty(user.Id, i));
            await _farms.AddRangeAsync(plots, ct);

            // Cấp hạt giống + nông sản tân thủ đủ chơi ngay
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "carrot", ct)).AddSeeds(6);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "carrot", ct)).AddProduce(2);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "tomato", ct)).AddSeeds(4);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "tomato", ct)).AddProduce(2);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "potato", ct)).AddSeeds(2);
            (await _heroes.GetOrCreateCropInventoryAsync(user.Id, "potato", ct)).AddProduce(1);

            // Cấp sẵn 1 bộ vật phẩm cơ bản trong Túi đồ chiến đấu
            (await _heroes.GetOrCreateBackpackItemAsync(user.Id, "small_health_potion", ct)).Add(2);
            (await _heroes.GetOrCreateBackpackItemAsync(user.Id, "green_antidote", ct)).Add(2);
            (await _heroes.GetOrCreateBackpackItemAsync(user.Id, "iron_bear_trap", ct)).Add(1);
            (await _heroes.GetOrCreateBackpackItemAsync(user.Id, "ancient_hint_scroll", ct)).Add(2);
            (await _heroes.GetOrCreateBackpackItemAsync(user.Id, "espresso_shot", ct)).Add(1);
            (await _heroes.GetOrCreateBackpackItemAsync(user.Id, "frost_freeze_vial", ct)).Add(1);

            await _uow.SaveChangesAsync(ct);
        }, ct);

        var accessToken = _jwt.GenerateAccessToken(user, hero);
        var snap = await _snapshot.BuildAsync(user.Id, ct);
        return new AuthResponseDto(accessToken, refresh.Token, snap);
    }
}

/// <summary>UC-02 & UC-03: Đăng nhập, tải tiến trình Cloud & Xoay vòng RefreshToken.</summary>
public sealed class LoginCommandHandler
{
    private readonly IUserRepository _users;
    private readonly IHeroRepository _heroes;
    private readonly IUnitOfWork _uow;
    private readonly IPasswordHasher _hasher;
    private readonly IJwtTokenService _jwt;
    private readonly SnapshotBuilder _snapshot;

    public LoginCommandHandler(IUserRepository users, IHeroRepository heroes, IUnitOfWork uow, IPasswordHasher hasher, IJwtTokenService jwt, SnapshotBuilder snapshot)
    {
        _users = users; _heroes = heroes; _uow = uow; _hasher = hasher; _jwt = jwt; _snapshot = snapshot;
    }

    public async Task<AuthResponseDto> HandleLoginAsync(LoginRequestDto req, CancellationToken ct = default)
    {
        var user = await _users.FindByUsernameAsync(req.Username ?? "", ct);
        if (user == null || !_hasher.Verify(req.Password ?? "", user.PasswordHash))
            throw new AuthenticationFailedException(); // HTTP 401 chung không lộ user/pass

        var hero = await _heroes.GetByUserIdAsync(user.Id, false, ct) ?? throw new DomainException("Thiếu hồ sơ anh hùng.");
        var refresh = RefreshToken.Create(user.Id, _jwt.GenerateRefreshTokenValue(), TimeSpan.FromDays(7));
        await _users.AddRefreshTokenAsync(refresh, ct);
        await _uow.SaveChangesAsync(ct);

        var snap = await _snapshot.BuildAsync(user.Id, ct);
        return new AuthResponseDto(_jwt.GenerateAccessToken(user, hero), refresh.Token, snap);
    }

    public async Task<AuthResponseDto> HandleRefreshAsync(string refreshTokenValue, CancellationToken ct = default)
    {
        var existing = await _users.FindRefreshTokenAsync(refreshTokenValue, ct);
        if (existing == null || !existing.IsActive(DateTime.UtcNow))
            throw new AuthenticationFailedException("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại.");

        existing.Revoke(); // Thu hồi token cũ (Token Rotation)
        var user = await _users.FindByIdAsync(existing.UserId, ct) ?? throw new AuthenticationFailedException();
        var hero = await _heroes.GetByUserIdAsync(user.Id, false, ct) ?? throw new AuthenticationFailedException();
        var next = RefreshToken.Create(user.Id, _jwt.GenerateRefreshTokenValue(), TimeSpan.FromDays(7));
        await _users.AddRefreshTokenAsync(next, ct);
        await _uow.SaveChangesAsync(ct);

        var snap = await _snapshot.BuildAsync(user.Id, ct);
        return new AuthResponseDto(_jwt.GenerateAccessToken(user, hero), next.Token, snap);
    }
}

/// <summary>UC-04, UC-11, UC-12: Lưu vị trí 2.5D, Đổi 5 Role & Kiểm duyệt Loadout bằng Specification Pattern.</summary>
public sealed class HeroLoadoutCommandHandler
{
    private readonly IHeroRepository _heroes;
    private readonly IUnitOfWork _uow;
    private readonly SnapshotBuilder _snapshot;
    private readonly RoleLoadoutSpecification _loadoutSpec = new();
    private readonly ActiveBagCapacitySpecification _bagSpec = new();

    public HeroLoadoutCommandHandler(IHeroRepository heroes, IUnitOfWork uow, SnapshotBuilder snapshot)
    {
        _heroes = heroes; _uow = uow; _snapshot = snapshot;
    }

    public async Task SavePositionAsync(Guid userId, SavePositionDto dto, CancellationToken ct = default)
    {
        var hero = await _heroes.GetByUserIdAsync(userId, false, ct) ?? throw new DomainException("Không thấy Hero.");
        hero.UpdatePosition(dto.PosX, dto.PosY, dto.Facing);
        await _uow.SaveChangesAsync(ct);
    }

    public async Task<PlayerSnapshotDto> ChangeRoleAsync(Guid userId, string roleName, CancellationToken ct = default)
    {
        if (!Enum.TryParse<HeroRole>(roleName, true, out var role))
            throw new DomainException($"Chức vụ '{roleName}' không hợp lệ.", "INVALID_ROLE", 400);

        var hero = await _heroes.GetByUserIdAsync(userId, true, ct) ?? throw new DomainException("Không thấy Hero.");
        hero.ChangeRole(role);
        await _uow.SaveChangesAsync(ct);
        return await _snapshot.BuildAsync(userId, ct);
    }

    public async Task<PlayerSnapshotDto> EquipLoadoutAsync(Guid userId, EquipLoadoutDto dto, CancellationToken ct = default)
    {
        var hero = await _heroes.GetByUserIdAsync(userId, true, ct) ?? throw new DomainException("Không thấy Hero.");

        // 1. Kiểm tra luật cấm quả & gánh nặng Bí Ngô của 5 Role qua Specification Pattern
        var (ok, code, msg) = _loadoutSpec.Validate(new LoadoutRequest(hero.Role, dto.CropKeys));
        if (!ok) throw new RoleConstraintViolationException(msg, code); // HTTP 422

        // 2. Kiểm tra tồn kho nông sản THẬT thu hoạch từ Nông Trại (liên kết tuyệt đối Nông Trại <-> Hang!)
        var stock = (await _heroes.GetCropInventoriesAsync(userId, ct)).ToDictionary(x => x.CropKey, x => x.ProduceQty);
        var needed = dto.CropKeys.GroupBy(k => k.ToLowerInvariant()).ToDictionary(g => g.Key, g => g.Count());
        foreach (var (cropKey, count) in needed)
        {
            int available = stock.GetValueOrDefault(cropKey, 0);
            if (available < count)
                throw new RoleConstraintViolationException($"Kho chỉ còn {available} {GameCatalogs.Crops[cropKey].NameEn}, không đủ mang {count} quả! Hãy ra Nông Trại trồng & thu hoạch thêm.", "INSUFFICIENT_PRODUCE_STOCK");
        }

        hero.SetLoadoutJson(JsonSerializer.Serialize(dto.CropKeys.Select(k => k.ToLowerInvariant()).ToList()));

        // 3. Nếu người chơi có cập nhật Túi 6 vật phẩm chiến đấu
        if (dto.ActiveBagItems != null)
        {
            var bagCheck = _bagSpec.Validate(dto.ActiveBagItems);
            if (!bagCheck.IsSatisfied) throw new RoleConstraintViolationException(bagCheck.ErrorMessage, bagCheck.ErrorCode);
            hero.SetActiveBagJson(JsonSerializer.Serialize(dto.ActiveBagItems));
        }

        await _uow.SaveChangesAsync(ct);
        return await _snapshot.BuildAsync(userId, ct);
    }
}
