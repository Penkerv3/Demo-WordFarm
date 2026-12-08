// ============================================================================
// [MÔN 3: BACK-END IN4533] Program.cs — Cấu hình Pipeline 6 Trạm Chuẩn RESTful
// CORS -> Rate Limiting -> RFC 9457 Middleware -> JWT Auth -> Controllers -> Swagger
// ============================================================================
using System.Text;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using WordFarm.API.Middleware;
using WordFarm.Infrastructure.Persistence;
using WordFarm.Infrastructure.Security;

var builder = WebApplication.CreateBuilder(args);

// 1. Nạp dịch vụ lõi (Clean Architecture DI + PostgreSQL + Cache-Aside)
builder.Services.AddWordFarmCore(builder.Configuration);
builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

// 2. Cấu hình CORS cho FrontEnd React Vite (Môn 1)
builder.Services.AddCors(opt => opt.AddPolicy("PixelFrontEnd", p =>
    p.WithOrigins("http://localhost:5173", "http://localhost:5174", "http://localhost:5175", "http://127.0.0.1:5173")
     .AllowAnyHeader().AllowAnyMethod()));

// 3. Cấu hình Rate Limiter chống spam đăng nhập Brute-Force (429 Too Many Requests)
builder.Services.AddRateLimiter(opt =>
{
    opt.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    opt.AddFixedWindowLimiter("auth", o => { o.PermitLimit = 30; o.Window = TimeSpan.FromMinutes(1); });
});

// 4. Xác thực JWT Bearer Stateless (ClockSkew = Zero)
var jwtSecret = builder.Configuration["Jwt:Secret"] ?? "WordFarm_Pixel2DST_SuperSecretKey_IN4533_IN4211_2026_Min32Chars!";
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(opt =>
    {
        opt.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "WordFarmPixel2D.API",
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "WordFarmPixel2D.Client",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtSecret)),
            ClockSkew = TimeSpan.Zero
        };
    });

var app = builder.Build();

// Tự động đảm bảo bảng & nạp 100 từ vựng khi kết nối DB sẵn sàng
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetService<WordFarmDbContext>();
    if (db != null)
    {
        try
        {
            await db.Database.EnsureCreatedAsync();
            await VocabDbSeeder.SeedAsync(db);
        }
        catch (Exception ex)
        {
            Console.WriteLine($"[DB Warning] Chưa kết nối được PostgreSQL: {ex.Message}");
        }
    }
}

app.UseSwagger();
app.UseSwaggerUI();
app.UseCors("PixelFrontEnd");
app.UseRateLimiter();
app.UseMiddleware<GlobalExceptionMiddleware>(); // Bắt mọi lỗi Domain -> RFC 9457
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
