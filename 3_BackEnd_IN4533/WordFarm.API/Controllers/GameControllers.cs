// ============================================================================
// [MÔN 3: BACK-END IN4533] RESTful API Controllers (6 Nhóm Endpoints đầy đủ)
// Kết nối trực tiếp FrontEnd React Axios <-> Application Use Cases <-> PostgreSQL.
// ============================================================================
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using WordFarm.Application.DTOs;
using WordFarm.Application.UseCases;
using WordFarm.Domain.Exceptions;
using WordFarm.Domain.ValueObjects;

namespace WordFarm.API.Controllers;

/// <summary>Lớp cơ sở giúp trích xuất UserId an toàn từ JWT Claim "sub".</summary>
public abstract class BaseApiController : ControllerBase
{
    protected Guid CurrentUserId
    {
        get
        {
            var raw = User.FindFirstValue(JwtRegisteredClaimNames.Sub) ?? User.FindFirstValue(ClaimTypes.NameIdentifier);
            return Guid.TryParse(raw, out var id) ? id : throw new AuthenticationFailedException("JWT Token không hợp lệ.");
        }
    }
}

/// <summary>1. AuthController — Đăng ký (201), Đăng nhập (200), Refresh Token (Rate Limited).</summary>
[ApiController, Route("api/auth"), EnableRateLimiting("auth")]
public sealed class AuthController : BaseApiController
{
    private readonly RegisterCommandHandler _register;
    private readonly LoginCommandHandler _login;
    public AuthController(RegisterCommandHandler register, LoginCommandHandler login) { _register = register; _login = login; }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponseDto>> Register([FromBody] RegisterRequestDto req, CancellationToken ct)
        => Created("/api/player/snapshot", await _register.HandleAsync(req, ct)); // HTTP 201 Created

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponseDto>> Login([FromBody] LoginRequestDto req, CancellationToken ct)
        => Ok(await _login.HandleLoginAsync(req, ct)); // HTTP 200 OK

    [HttpPost("refresh")]
    public async Task<ActionResult<AuthResponseDto>> Refresh([FromBody] RefreshTokenRequestDto req, CancellationToken ct)
        => Ok(await _login.HandleRefreshAsync(req.RefreshToken, ct));
}

/// <summary>2. PlayerController — Snapshot Cloud, Lưu tọa độ 2.5D, Đổi Role & Trang bị Loadout.</summary>
[ApiController, Authorize, Route("api/player")]
public sealed class PlayerController : BaseApiController
{
    private readonly SnapshotBuilder _snapshot;
    private readonly HeroLoadoutCommandHandler _loadout;
    public PlayerController(SnapshotBuilder snapshot, HeroLoadoutCommandHandler loadout) { _snapshot = snapshot; _loadout = loadout; }

    [HttpGet("snapshot")]
    public async Task<ActionResult<PlayerSnapshotDto>> GetSnapshot(CancellationToken ct)
        => Ok(await _snapshot.BuildAsync(CurrentUserId, ct));

    [HttpPut("position")]
    public async Task<IActionResult> SavePosition([FromBody] SavePositionDto dto, CancellationToken ct)
    {
        await _loadout.SavePositionAsync(CurrentUserId, dto, ct); // Lưu tọa độ đi lại WASD trên Nông Trại
        return Ok(new { saved = true });
    }

    [HttpPut("role")]
    public async Task<ActionResult<PlayerSnapshotDto>> ChangeRole([FromBody] ChangeRoleDto dto, CancellationToken ct)
        => Ok(await _loadout.ChangeRoleAsync(CurrentUserId, dto.Role, ct));

    [HttpPut("loadout")]
    public async Task<ActionResult<PlayerSnapshotDto>> EquipLoadout([FromBody] EquipLoadoutDto dto, CancellationToken ct)
        => Ok(await _loadout.EquipLoadoutAsync(CurrentUserId, dto, ct));
}

/// <summary>3. FarmController — Tương tác 16 ô đất (Cuốc, Gieo, Tưới, Bắt sâu, Thu hoạch).</summary>
[ApiController, Authorize, Route("api/farm")]
public sealed class FarmController : BaseApiController
{
    private readonly FarmCommandHandler _farm;
    public FarmController(FarmCommandHandler farm) => _farm = farm;

    [HttpPost("interact")]
    public async Task<ActionResult<FarmActionResultDto>> Interact([FromBody] FarmActionDto dto, CancellationToken ct)
        => Ok(await _farm.HandleAsync(CurrentUserId, dto, ct));
}

/// <summary>4. ShopController — Danh mục 5 cây + 24 Vật phẩm Tier D→SS & Giao dịch FOR UPDATE.</summary>
[ApiController, Authorize, Route("api/shop")]
public sealed class ShopController : BaseApiController
{
    private readonly ShopCommandHandler _shop;
    public ShopController(ShopCommandHandler shop) => _shop = shop;

    [HttpGet("catalog"), AllowAnonymous]
    public IActionResult GetCatalog() => Ok(new { crops = GameCatalogs.Crops.Values, items = GameCatalogs.CombatItems.Values });

    [HttpPost("buy-seed")]
    public async Task<ActionResult<PlayerSnapshotDto>> BuySeed([FromBody] ShopTradeDto dto, CancellationToken ct)
        => Ok(await _shop.BuySeedAsync(CurrentUserId, dto, ct));

    [HttpPost("buy-item")]
    public async Task<ActionResult<PlayerSnapshotDto>> BuyItem([FromBody] ShopTradeDto dto, CancellationToken ct)
        => Ok(await _shop.BuyCombatItemAsync(CurrentUserId, dto, ct));

    [HttpPost("sell-produce")]
    public async Task<ActionResult<PlayerSnapshotDto>> SellProduce([FromBody] ShopTradeDto dto, CancellationToken ct)
        => Ok(await _shop.SellProduceAsync(CurrentUserId, dto, ct));
}

/// <summary>5. BattleController — 10 Màn Multi-Wave, Popup Quái Mới, Tiêu hao vật phẩm & Chốt kết quả.</summary>
[ApiController, Authorize, Route("api/battle")]
public sealed class BattleController : BaseApiController
{
    private readonly BattleCommandHandler _battle;
    public BattleController(BattleCommandHandler battle) => _battle = battle;

    [HttpPost("start")]
    public async Task<IActionResult> StartStage([FromBody] StartStageDto dto, CancellationToken ct)
        => Ok(await _battle.StartStageAsync(CurrentUserId, dto.StageNumber, ct));

    [HttpPost("seen-monster")]
    public async Task<IActionResult> MarkSeen([FromBody] MarkSeenMonsterDto dto, CancellationToken ct)
    {
        await _battle.MarkMonsterSeenAsync(CurrentUserId, dto.MonsterCode, ct);
        return Ok(new { marked = true });
    }

    [HttpPost("use-item")]
    public async Task<ActionResult<PlayerSnapshotDto>> UseItem([FromBody] UseItemRequestDto dto, CancellationToken ct)
        => Ok(await _battle.ConsumeCombatItemAsync(CurrentUserId, dto.ItemCode, ct));

    [HttpPost("complete")]
    public async Task<ActionResult<PlayerSnapshotDto>> Complete([FromBody] BattleResultDto dto, CancellationToken ct)
        => Ok(await _battle.CompleteBattleAsync(CurrentUserId, dto, ct));
}

/// <summary>6. CodexController — Sổ Bách Khoa 100 Từ Vựng (Phân trang 10 từ/trang, Cache-Aside).</summary>
[ApiController, Authorize, Route("api/codex")]
public sealed class CodexController : BaseApiController
{
    private readonly CodexQueryHandler _codex;
    public CodexController(CodexQueryHandler codex) => _codex = codex;

    [HttpGet("words")]
    public async Task<ActionResult<VocabPageDto>> GetWords([FromQuery] int page = 1, [FromQuery] int pageSize = 10, [FromQuery] string? filter = null, CancellationToken ct = default)
        => Ok(await _codex.GetPageAsync(CurrentUserId, page, pageSize, filter, ct));
}
