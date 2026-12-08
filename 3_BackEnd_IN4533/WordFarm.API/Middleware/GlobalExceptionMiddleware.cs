// ============================================================================
// [MÔN 3: BACK-END IN4533] GlobalExceptionMiddleware — Chuẩn RFC 9457 Problem Details
// Bắt toàn bộ DomainException / InvalidOperationException và trả application/problem+json!
// ============================================================================
using System.Text.Json;
using WordFarm.Domain.Exceptions;

namespace WordFarm.API.Middleware;

public sealed class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    public GlobalExceptionMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext ctx)
    {
        try
        {
            await _next(ctx); // Cho phép Request đi tiếp vào Controller
        }
        catch (DomainException dex)
        {
            await WriteProblemAsync(ctx, dex.SuggestedHttpStatus, dex.ErrorCode, dex.Message);
        }
        catch (InvalidOperationException iex)
        {
            await WriteProblemAsync(ctx, StatusCodes.Status422UnprocessableEntity, "INVALID_STATE_TRANSITION", iex.Message);
        }
        catch (Exception ex)
        {
            await WriteProblemAsync(ctx, StatusCodes.Status500InternalServerError, "INTERNAL_ERROR", ex.Message);
        }
    }

    private static async Task WriteProblemAsync(HttpContext ctx, int status, string code, string detail)
    {
        ctx.Response.StatusCode = status;
        ctx.Response.ContentType = "application/problem+json; charset=utf-8"; // Chuẩn quốc tế RFC 9457
        var payload = new
        {
            type = $"https://wordfarm.pixel2d/errors/{code.ToLowerInvariant()}",
            title = code,
            status,
            detail,
            instance = ctx.Request.Path.Value
        };
        await ctx.Response.WriteAsync(JsonSerializer.Serialize(payload));
    }
}
