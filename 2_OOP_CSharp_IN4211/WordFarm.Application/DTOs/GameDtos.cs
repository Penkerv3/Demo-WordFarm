// ============================================================================
// [MÔN 2: OOP C# - IN4211] Tầng Application — DTOs (Data Transfer Objects)
// Vận chuyển dữ liệu sạch giữa FrontEnd React (Môn 1) <-> BackEnd API (Môn 3).
// ============================================================================
using WordFarm.Domain.Enums;

namespace WordFarm.Application.DTOs;

// --- AUTH DTOs ---
public sealed record RegisterRequestDto(string Username, string Password, string ConfirmPassword);
public sealed record LoginRequestDto(string Username, string Password);
public sealed record RefreshTokenRequestDto(string RefreshToken);
public sealed record AuthResponseDto(string AccessToken, string RefreshToken, PlayerSnapshotDto Snapshot);

// --- SNAPSHOT TOÀN TRẠNG THÁI NGƯỜI CHƠI ---
public sealed record PlayerSnapshotDto(
    Guid UserId,
    string Username,
    string DisplayName,
    string Role,
    int Level,
    int Exp,
    int Gold,
    int UnlockedStage,
    int ScarecrowHp,
    double PosX,
    double PosY,
    string Facing,
    List<string> LoadoutCrops,
    List<string> ActiveBagItems,
    List<FarmPlotDto> Plots,
    List<CropInventoryDto> CropInventories,
    List<BackpackItemDto> BackpackItems,
    List<string> SeenMonsters,
    int MasteredVocabCount,
    int TotalVocabCount,
    List<int> NeedReviewVocabIds
);

public sealed record FarmPlotDto(int PlotIndex, string? CropKey, string State, bool IsWatered, int RemainingSeconds);
public sealed record CropInventoryDto(string CropKey, int SeedQty, int ProduceQty);
public sealed record BackpackItemDto(string ItemCode, int Quantity);

// --- FARM & SHOP DTOs ---
public sealed record SavePositionDto(double PosX, double PosY, string Facing);
public sealed record FarmActionDto(int PlotIndex, string Action, string? CropKey = null, string? AnswerWord = null, int? VocabId = null);
public sealed record FarmActionResultDto(FarmPlotDto Plot, PlayerSnapshotDto Snapshot, VocabCardDto? LearningWord, bool? PestSolved, string Message);
public sealed record ShopTradeDto(string ItemKey, int Quantity);

// --- LOADOUT & ROLE DTOs ---
public sealed record ChangeRoleDto(string Role);
public sealed record EquipLoadoutDto(List<string> CropKeys, List<string>? ActiveBagItems = null);

// --- BATTLE & CODEX DTOs ---
public sealed record StartStageDto(int StageNumber);
public sealed record BattleResultDto(int StageNumber, bool Victory, int GoldEarned, int ExpEarned, List<WordPracticeItemDto> PracticedWords, bool HasRustyKeyBonus = false, bool UsedEmeraldRing = false, List<string>? DestroyedCrops = null, List<string?>? SurvivingLoadout = null);
public sealed record WordPracticeItemDto(int VocabId, bool IsCorrect);
public sealed record UseItemRequestDto(string ItemCode);
public sealed record MarkSeenMonsterDto(string MonsterCode);
public sealed record VocabCardDto(int Id, string Word, string MeaningVi, string Category, string ClueVi, string Mastery);
public sealed record VocabPageDto(int Page, int PageSize, int TotalItems, int TotalPages, List<VocabCardDto> Items);
