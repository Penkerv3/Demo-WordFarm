// ============================================================================
// [MÔN 3: BACK-END IN4533 & MÔN 2 CHƯƠNG 5] Bảo mật PBKDF2 có muối + JWT HS256
// + Tự động nạp đủ 100 từ vựng nông sản từ database/vocab_100.json vào DB.
// ============================================================================
using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using WordFarm.Application.UseCases;
using WordFarm.Domain.Entities;
using WordFarm.Domain.Interfaces;
using WordFarm.Infrastructure.Persistence;

namespace WordFarm.Infrastructure.Security;

/// <summary>Băm mật khẩu an toàn bằng PBKDF2-HMACSHA256 kèm 16-byte muối ngẫu nhiên (100,000 vòng).</summary>
public sealed class Pbkdf2PasswordHasher : IPasswordHasher
{
    public string Hash(string plainPassword)
    {
        byte[] salt = RandomNumberGenerator.GetBytes(16); // Sinh muối ngẫu nhiên 128-bit
        byte[] key = Rfc2898DeriveBytes.Pbkdf2(plainPassword, salt, 100_000, HashAlgorithmName.SHA256, 32);
        return $"{Convert.ToBase64String(salt)}.{Convert.ToBase64String(key)}"; // Lưu dạng salt.hash
    }

    public bool Verify(string plainPassword, string passwordHash)
    {
        var parts = (passwordHash ?? "").Split('.');
        if (parts.Length != 2) return false;
        byte[] salt = Convert.FromBase64String(parts[0]);
        byte[] expected = Convert.FromBase64String(parts[1]);
        byte[] actual = Rfc2898DeriveBytes.Pbkdf2(plainPassword, salt, 100_000, HashAlgorithmName.SHA256, 32);
        return CryptographicOperations.FixedTimeEquals(expected, actual); // So sánh hằng thời gian chống Timing Attack
    }
}

/// <summary>Ký JWT Bearer Access Token (Stateless) & sinh Refresh Token mật mã học.</summary>
public sealed class JwtTokenService : IJwtTokenService
{
    private readonly string _secret;
    private readonly string _issuer;
    private readonly string _audience;

    public JwtTokenService(IConfiguration cfg)
    {
        _secret = cfg["Jwt:Secret"] ?? "WordFarm_Pixel2DST_SuperSecretKey_IN4533_IN4211_2026_Min32Chars!";
        _issuer = cfg["Jwt:Issuer"] ?? "WordFarmPixel2D.API";
        _audience = cfg["Jwt:Audience"] ?? "WordFarmPixel2D.Client";
    }

    public string GenerateAccessToken(User user, HeroProfile profile)
    {
        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, user.Id.ToString()), // Định danh UserId
            new Claim(JwtRegisteredClaimNames.UniqueName, user.Username),
            new Claim("hero_role", profile.Role.ToString())
        };
        var creds = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_secret)), SecurityAlgorithms.HmacSha256);
        var token = new JwtSecurityToken(_issuer, _audience, claims, expires: DateTime.UtcNow.AddHours(6), signingCredentials: creds);
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    public string GenerateRefreshTokenValue() => Convert.ToBase64String(RandomNumberGenerator.GetBytes(48));
}

/// <summary>Tự động Seed đủ 100 Từ vựng từ vocab_100.json nếu bảng vocab_words đang trống.</summary>
public static class VocabDbSeeder
{
    private sealed record VocabJsonRow(int id, string word, string meaningVi, string category, string clueVi);

    public static async Task SeedAsync(WordFarmDbContext db, string? jsonPath = null)
    {
        if (await db.VocabularyWords.AnyAsync()) return; // Đã có dữ liệu thì bỏ qua

        string[] candidates = {
            jsonPath ?? "",
            Path.Combine(AppContext.BaseDirectory, "vocab_100.json"),
            Path.Combine(Directory.GetCurrentDirectory(), "..", "database", "vocab_100.json"),
            Path.Combine(Directory.GetCurrentDirectory(), "database", "vocab_100.json")
        };

        var file = candidates.FirstOrDefault(p => !string.IsNullOrWhiteSpace(p) && File.Exists(p));
        if (file == null) return;

        var rows = JsonSerializer.Deserialize<List<VocabJsonRow>>(await File.ReadAllTextAsync(file)) ?? new();
        foreach (var r in rows)
            db.VocabularyWords.Add(VocabularyWord.Create(r.id, r.word, r.meaningVi, r.category, r.clueVi));
        await db.SaveChangesAsync();
    }
}

/// <summary>Đăng ký toàn bộ DI cho tầng Infrastructure & Application (Chuẩn Câu 5d IN4211).</summary>
public static class DependencyInjection
{
    public static IServiceCollection AddWordFarmCore(this IServiceCollection services, IConfiguration cfg)
    {
        services.AddMemoryCache(); // Cache-Aside 10 phút cho Sổ 100 từ vựng
        var conn = cfg.GetConnectionString("PostgreSql");
        if (!string.IsNullOrWhiteSpace(conn))
            services.AddDbContext<WordFarmDbContext>(opt => opt.UseNpgsql(conn)); // PostgreSQL thật!

        // Đăng ký Scoped đúng chuẩn vòng đời Request cho EF Core & Repositories
        services.AddScoped<IUserRepository, EfUserRepository>();
        services.AddScoped<IHeroRepository, EfHeroRepository>();
        services.AddScoped<IFarmRepository, EfFarmRepository>();
        services.AddScoped<IVocabRepository, CachedVocabRepository>();
        services.AddScoped<IBattleRepository, EfBattleRepository>();
        services.AddScoped<IUnitOfWork, EfUnitOfWork>();

        // Dịch vụ bảo mật Stateless dùng Singleton/Scoped
        services.AddSingleton<IPasswordHasher, Pbkdf2PasswordHasher>();
        services.AddSingleton<IJwtTokenService, JwtTokenService>();

        // Đăng ký toàn bộ Application Use Case Handlers
        services.AddScoped<SnapshotBuilder>();
        services.AddScoped<RegisterCommandHandler>();
        services.AddScoped<LoginCommandHandler>();
        services.AddScoped<HeroLoadoutCommandHandler>();
        services.AddScoped<FarmCommandHandler>();
        services.AddScoped<ShopCommandHandler>();
        services.AddScoped<BattleCommandHandler>();
        services.AddScoped<CodexQueryHandler>();
        return services;
    }
}
