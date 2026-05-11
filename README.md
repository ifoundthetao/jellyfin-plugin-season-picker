# Season Picker — Jellyfin Plugin

A Jellyfin plugin that replaces the static "Season X" label on the season detail page with an interactive dropdown, letting you jump between seasons without navigating back to the series page.

## What it does

When you open a season's detail page, the static season label in the page header is replaced with a `<select>` dropdown listing every season in the series. Choosing a different season navigates you there instantly.

## How it works

On startup, the plugin injects a small JavaScript file into Jellyfin's `index.html`. The script registers a DOM observer that watches for season detail pages. When one is detected, it calls the Jellyfin API to fetch the series' season list and builds the dropdown in place of the existing label. The injection is idempotent — restarting the server removes the old block and re-injects a fresh one. Uninstalling the plugin removes the injection entirely.

## Installation via the custom repository

1. Open your Jellyfin dashboard and go to **Plugins → Repositories**.
2. Click **Add** and paste the manifest URL:
   ```
   https://raw.githubusercontent.com/ifoundthetao/jellyfin-plugin-season-picker/main/manifest.json
   ```
3. Save, then go to **Plugins → Catalog**.
4. Find **Season Picker** and click **Install**.
5. Restart Jellyfin when prompted.

## Building from source

Requirements: [.NET 9.0 SDK](https://dotnet.microsoft.com/download/dotnet/9.0)

```bash
git clone https://github.com/ifoundthetao/jellyfin-plugin-season-picker.git
cd jellyfin-plugin-season-picker/Jellyfin.Plugin.SeasonPicker
dotnet build -c Release
```

The compiled `.dll` will be in `bin/Release/net9.0/`. Copy it into your Jellyfin plugins directory and restart the server.

## Compatibility

| Jellyfin | .NET |
|----------|------|
| 10.11+   | 9.0  |

## License

[MIT](LICENSE)
