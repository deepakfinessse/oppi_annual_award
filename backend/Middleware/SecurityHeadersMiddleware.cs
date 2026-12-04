using Microsoft.AspNetCore.Http;
using System.Threading.Tasks;

namespace OppiInnovationApi.Middleware;

public class SecurityHeadersMiddleware
{
    private readonly RequestDelegate _next;

    public SecurityHeadersMiddleware(RequestDelegate next)
    {
        _next = next;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        var headers = context.Response.Headers;
        var isUploadRequest = context.Request.Path.StartsWithSegments("/uploads") ||
                              context.Request.Path.StartsWithSegments("/api/uploads");

        // Enforce HTTPS with HSTS (1 year, includeSubDomains, preload)
        headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains; preload";

        // Prevent clickjacking
        headers["X-Frame-Options"] = "DENY";

        // Prevent MIME-sniffing
        headers["X-Content-Type-Options"] = "nosniff";

        // Strict referrer policy
        headers["Referrer-Policy"] = "strict-origin-when-cross-origin";

        // Strict Content Security Policy (allow direct PDF/video viewing on /uploads without breaking playback)
        headers["Content-Security-Policy"] = isUploadRequest
            ? "default-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; object-src 'self'; frame-ancestors 'self'; base-uri 'self'; upgrade-insecure-requests;"
            : "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; upgrade-insecure-requests;";

        // Restrict browser features
        headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()";

        // Cross-origin isolation headers
        headers["Cross-Origin-Opener-Policy"] = "same-origin";
        headers["Cross-Origin-Resource-Policy"] = isUploadRequest ? "cross-origin" : "same-site";

        // Instruct search engines not to index or follow
        headers["X-Robots-Tag"] = "noindex, nofollow";

        // Strip server fingerprinting headers
        context.Response.OnStarting(() =>
        {
            context.Response.Headers.Remove("Server");
            context.Response.Headers.Remove("X-Powered-By");
            context.Response.Headers.Remove("X-XSS-Protection");
            return Task.CompletedTask;
        });

        await _next(context);
    }
}
