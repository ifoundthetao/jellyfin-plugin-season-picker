#!/usr/bin/env bash
set -euo pipefail

PLUGIN="Jellyfin.Plugin.SeasonPicker"
VERSION="1.0.0.0"
OUT="dist/${PLUGIN}_${VERSION}"

echo "Building ${PLUGIN} v${VERSION}..."

dotnet publish "${PLUGIN}/${PLUGIN}.csproj" \
    --configuration Release \
    --output "${OUT}"

# Remove files that Jellyfin doesn't need (Jellyfin SDK DLLs ship with the server)
find "${OUT}" -name "Jellyfin.*.dll" ! -name "${PLUGIN}.dll" -delete 2>/dev/null || true
find "${OUT}" -name "MediaBrowser.*.dll" -delete 2>/dev/null || true
find "${OUT}" -name "Microsoft.*.dll" -delete 2>/dev/null || true
find "${OUT}" -name "*.pdb" -delete 2>/dev/null || true

# Create zip for distribution / manual install
ZIP="dist/${PLUGIN}_${VERSION}.zip"
(cd dist && zip -r "../${ZIP}" "${PLUGIN}_${VERSION}/")
# Move to dist folder properly
mv "${ZIP}" "dist/" 2>/dev/null || true

echo ""
echo "Done! Plugin DLL is at: ${OUT}/${PLUGIN}.dll"
echo ""
echo "To install:"
echo "  1. Copy '${OUT}/${PLUGIN}.dll' to your Jellyfin plugins directory"
echo "     (e.g. /var/lib/jellyfin/plugins/SeasonPicker/)"
echo "  2. Restart Jellyfin"
echo "  3. Refresh your browser — the season detail page will have a dropdown"
