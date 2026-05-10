using System.Text.RegularExpressions;
using MediaBrowser.Common.Configuration;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace Jellyfin.Plugin.SeasonPicker;

public class StartupService : IHostedService
{
    private readonly IApplicationPaths _appPaths;
    private readonly ILogger<StartupService> _logger;

    public StartupService(IApplicationPaths appPaths, ILogger<StartupService> logger)
    {
        _appPaths = appPaths;
        _logger = logger;
    }

    public Task StartAsync(CancellationToken cancellationToken)
    {
        try
        {
            InjectScript();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "[SeasonPicker] Failed to inject script into index.html");
        }

        return Task.CompletedTask;
    }

    public Task StopAsync(CancellationToken cancellationToken) => Task.CompletedTask;

    private void InjectScript()
    {
        var indexPath = Path.Combine(_appPaths.WebPath, "index.html");
        if (!File.Exists(indexPath))
        {
            _logger.LogWarning("[SeasonPicker] index.html not found at {Path}", indexPath);
            return;
        }

        var html = File.ReadAllText(indexPath);

        // Remove any existing injection (idempotent on restart)
        html = Regex.Replace(
            html,
            $@"{Regex.Escape(Plugin.StartComment)}[\s\S]*?{Regex.Escape(Plugin.EndComment)}",
            string.Empty);

        var js = GetEmbeddedScript();
        var injection = $"{Plugin.StartComment}\n<script>\n{js}\n</script>\n{Plugin.EndComment}";
        html = html.Replace("</body>", $"{injection}\n</body>", StringComparison.OrdinalIgnoreCase);

        File.WriteAllText(indexPath, html);
        _logger.LogInformation("[SeasonPicker] Script injected into index.html");
    }

    private static string GetEmbeddedScript()
    {
        var assembly = typeof(StartupService).Assembly;
        var resourceName = assembly
            .GetManifestResourceNames()
            .FirstOrDefault(x => x.EndsWith("seasonpicker.js", StringComparison.OrdinalIgnoreCase))
            ?? throw new InvalidOperationException("[SeasonPicker] Embedded resource seasonpicker.js not found");

        using var stream = assembly.GetManifestResourceStream(resourceName)!;
        using var reader = new StreamReader(stream);
        return reader.ReadToEnd();
    }
}
