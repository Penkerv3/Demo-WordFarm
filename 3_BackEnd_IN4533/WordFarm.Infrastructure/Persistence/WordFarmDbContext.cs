// ============================================================================
// [MÔN 3: BACK-END IN4533] WordFarmDbContext — Ánh xạ EF Core <-> PostgreSQL 3NF
// Cấu hình Fluent API chuẩn xác từng bảng, khóa kép, enum string & JSONB!
// ============================================================================
using Microsoft.EntityFrameworkCore;
using WordFarm.Domain.Entities;

namespace WordFarm.Infrastructure.Persistence;

public class WordFarmDbContext : DbContext
{
    public WordFarmDbContext(DbContextOptions<WordFarmDbContext> options) : base(options) { }

    public DbSet<User> Users => Set<User>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<HeroProfile> HeroProfiles => Set<HeroProfile>();
    public DbSet<FarmPlot> FarmPlots => Set<FarmPlot>();
    public DbSet<CropInventory> CropInventories => Set<CropInventory>();
    public DbSet<BackpackItem> BackpackItems => Set<BackpackItem>();
    public DbSet<VocabularyWord> VocabularyWords => Set<VocabularyWord>();
    public DbSet<UserVocabProgress> UserVocabProgress => Set<UserVocabProgress>();
    public DbSet<SeenMonster> SeenMonsters => Set<SeenMonster>();
    public DbSet<BattleSession> BattleSessions => Set<BattleSession>();

    protected override void OnModelCreating(ModelBuilder mb)
    {
        // 1. users
        mb.Entity<User>(e =>
        {
            e.ToTable("users");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.Username).HasColumnName("username").HasMaxLength(32).IsRequired();
            e.Property(x => x.PasswordHash).HasColumnName("password_hash").IsRequired();
            e.Property(x => x.CreatedAtUtc).HasColumnName("created_at_utc");
        });

        // 2. refresh_tokens
        mb.Entity<RefreshToken>(e =>
        {
            e.ToTable("refresh_tokens");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.Token).HasColumnName("token").IsRequired();
            e.Property(x => x.ExpiresAtUtc).HasColumnName("expires_at_utc");
            e.Property(x => x.IsRevoked).HasColumnName("is_revoked");
        });

        // 3. hero_profiles
        mb.Entity<HeroProfile>(e =>
        {
            e.ToTable("hero_profiles");
            e.HasKey(x => x.UserId);
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.DisplayName).HasColumnName("display_name").HasMaxLength(32);
            e.Property(x => x.Role).HasColumnName("role").HasConversion<string>().HasMaxLength(16);
            e.Property(x => x.Level).HasColumnName("level");
            e.Property(x => x.Exp).HasColumnName("exp");
            e.Property(x => x.Gold).HasColumnName("gold");
            e.Property(x => x.UnlockedStage).HasColumnName("unlocked_stage");
            e.Property(x => x.ScarecrowHp).HasColumnName("scarecrow_hp");
            e.Property(x => x.LoadoutJson).HasColumnName("loadout_json");
            e.Property(x => x.ActiveBagJson).HasColumnName("active_bag_json");
            e.Property(x => x.PosX).HasColumnName("pos_x");
            e.Property(x => x.PosY).HasColumnName("pos_y");
            e.Property(x => x.Facing).HasColumnName("facing").HasMaxLength(16);
            e.Property(x => x.UpdatedAtUtc).HasColumnName("updated_at_utc");
        });

        // 4. farm_plots (khóa kép user_id + plot_index)
        mb.Entity<FarmPlot>(e =>
        {
            e.ToTable("farm_plots");
            e.HasKey(x => new { x.UserId, x.PlotIndex });
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.PlotIndex).HasColumnName("plot_index");
            e.Property(x => x.CropKey).HasColumnName("crop_key").HasMaxLength(24);
            e.Property(x => x.State).HasColumnName("state").HasConversion<string>().HasMaxLength(16);
            e.Property(x => x.IsWatered).HasColumnName("is_watered");
            e.Property(x => x.PlantedAtUtc).HasColumnName("planted_at_utc");
            e.Property(x => x.MatureAtUtc).HasColumnName("mature_at_utc");
            e.Property(x => x.PestPausedAtUtc).HasColumnName("pest_paused_at_utc");
        });

        // 5. crop_inventories
        mb.Entity<CropInventory>(e =>
        {
            e.ToTable("crop_inventories");
            e.HasKey(x => new { x.UserId, x.CropKey });
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.CropKey).HasColumnName("crop_key").HasMaxLength(24);
            e.Property(x => x.SeedQty).HasColumnName("seed_qty");
            e.Property(x => x.ProduceQty).HasColumnName("produce_qty");
        });

        // 6. backpack_items
        mb.Entity<BackpackItem>(e =>
        {
            e.ToTable("backpack_items");
            e.HasKey(x => new { x.UserId, x.ItemCode });
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.ItemCode).HasColumnName("item_code").HasMaxLength(36);
            e.Property(x => x.Quantity).HasColumnName("quantity");
        });

        // 7. vocab_words (100 từ nông sản)
        mb.Entity<VocabularyWord>(e =>
        {
            e.ToTable("vocab_words");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id").ValueGeneratedNever();
            e.Property(x => x.Word).HasColumnName("word").HasMaxLength(32);
            e.Property(x => x.MeaningVi).HasColumnName("meaning_vi").HasMaxLength(128);
            e.Property(x => x.Category).HasColumnName("category").HasMaxLength(32);
            e.Property(x => x.ClueVi).HasColumnName("clue_vi");
        });

        // 8. user_vocab_progress
        mb.Entity<UserVocabProgress>(e =>
        {
            e.ToTable("user_vocab_progress");
            e.HasKey(x => new { x.UserId, x.VocabId });
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.VocabId).HasColumnName("vocab_id");
            e.Property(x => x.Mastery).HasColumnName("mastery").HasConversion<string>().HasMaxLength(16);
            e.Property(x => x.LastPracticedUtc).HasColumnName("last_practiced_utc");
        });

        // 9. seen_monsters
        mb.Entity<SeenMonster>(e =>
        {
            e.ToTable("seen_monsters");
            e.HasKey(x => new { x.UserId, x.MonsterCode });
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.MonsterCode).HasColumnName("monster_code").HasMaxLength(48);
            e.Property(x => x.FirstSeenUtc).HasColumnName("first_seen_utc");
        });

        // 10. battle_sessions
        mb.Entity<BattleSession>(e =>
        {
            e.ToTable("battle_sessions");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.StageNumber).HasColumnName("stage_number");
            e.Property(x => x.CurrentWave).HasColumnName("current_wave");
            e.Property(x => x.TotalWaves).HasColumnName("total_waves");
            e.Property(x => x.State).HasColumnName("state").HasConversion<string>().HasMaxLength(16);
            e.Property(x => x.GoldEarned).HasColumnName("gold_earned");
            e.Property(x => x.ExpEarned).HasColumnName("exp_earned");
            e.Property(x => x.StartedAtUtc).HasColumnName("started_at_utc");
            e.Property(x => x.FinishedAtUtc).HasColumnName("finished_at_utc");
        });
    }
}
