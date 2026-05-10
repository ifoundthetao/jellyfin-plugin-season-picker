using System.Text.RegularExpressions;
using MediaBrowser.Common.Configuration;
using MediaBrowser.Common.Plugins;
using MediaBrowser.Model.Serialization;

namespace Jellyfin.Plugin.SeasonPicker;

public class Plugin : BasePlugin<PluginConfiguration>
{
    private const string StartMarker = "<!-- season-picker-start -->";
    private const string EndMarker = "<!-- season-picker-end -->";

    private readonly IApplicationPaths _appPaths;

    public Plugin(IApplicationPaths applicationPaths, IXmlSerializer xmlSerializer)
        : base(applicationPaths, xmlSerializer)
    {
        Instance = this;
        _appPaths = applicationPaths;
    }

    public static Plugin? Instance { get; private set; }

    public override string Name => "Season Picker";

    public override Guid Id => new Guid("7e6e8da2-5b9c-4f2a-b8d3-1a2c3d4e5f60");

    public override string Description => "Adds a season picker dropdown to the season detail page.";

    public override void OnUninstalling()
    {
        RemoveInjection();
        base.OnUninstalling();
    }

    internal static string StartComment => StartMarker;
    internal static string EndComment => EndMarker;

    private void RemoveInjection()
    {
        var indexPath = Path.Combine(_appPaths.WebPath, "index.html");
        if (!File.Exists(indexPath)) return;

        var html = File.ReadAllText(indexPath);
        html = Regex.Replace(
            html,
            $@"{Regex.Escape(StartMarker)}[\s\S]*?{Regex.Escape(EndMarker)}",
            string.Empty);
        File.WriteAllText(indexPath, html);
    }
}
