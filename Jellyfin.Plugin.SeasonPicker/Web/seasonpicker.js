(function () {
    'use strict';

    var SP = 'sp:';
    var fetching = false;
    var debounceTimer = null;
    var pendingSeasonId = null;

    function apiClient() { return window.ApiClient; }

    function getDetailItemId() {
        var hash = window.location.hash || '';
        if (!hash.includes('detail')) return null;
        var match = hash.match(/[?&]id=([^&]+)/);
        return match ? decodeURIComponent(match[1]) : null;
    }

    function getVisibleNameContainer() {
        var candidates = document.querySelectorAll('.nameContainer');
        var visible = [];
        for (var i = 0; i < candidates.length; i++) {
            if (candidates[i].offsetParent !== null) visible.push(candidates[i]);
        }
        if (visible.length !== 1) return null;
        return visible[0];
    }

    function lsGet(key) {
        try { var v = localStorage.getItem(SP + key); return v ? JSON.parse(v) : null; }
        catch (e) { return null; }
    }

    function lsSet(key, value) {
        try { localStorage.setItem(SP + key, JSON.stringify(value)); } catch (e) {}
    }

    async function fetchJson(url) {
        var client = apiClient();
        var sep = url.includes('?') ? '&' : '?';
        var resp = await fetch(url + sep + 'api_key=' + encodeURIComponent(client.accessToken()));
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
    }

    // Synchronous: tries to build the dropdown from localStorage.
    // Returns true if it succeeded (or dropdown already correct), false on cache miss.
    function tryBuild(itemId) {
        var nameContainer = getVisibleNameContainer();
        if (!nameContainer) return false;

        var existing = nameContainer.querySelector('.sp-select');
        var targetId = pendingSeasonId || itemId;

        // Check the live selected value, not data-sp-item-id, to catch stale DOM state
        // left by Jellyfin's SPA keeping old page nodes around.
        if (existing && existing.value === targetId) {
            pendingSeasonId = null;
            return true;
        }

        var seriesId = lsGet('series:' + itemId);
        var seasons  = seriesId ? lsGet('seasons:' + seriesId) : null;
        if (!seasons) return false;

        if (existing) {
            var w = existing.closest('.sp-wrapper') || existing.parentNode;
            if (w && w.parentNode) w.parentNode.removeChild(w);
        }

        var subtitleEl = nameContainer.querySelector('h3') || nameContainer.querySelector('.subtitle');
        if (!subtitleEl) return false;

        buildDropdown(subtitleEl, targetId, seasons);
        pendingSeasonId = null;
        return true;
    }

    // Async: fetches missing data, caches it, then calls tryBuild.
    async function fetchAndBuild(itemId) {
        if (fetching) return;
        fetching = true;
        try {
            var client = apiClient();
            if (!client) { fetching = false; return; }

            var userId = client.getCurrentUserId();
            var base   = client.serverAddress();

            var item = await fetchJson(base + '/Users/' + userId + '/Items/' + itemId);
            if (getDetailItemId() !== itemId) { fetching = false; return; }
            if (item.Type !== 'Season' || !item.SeriesId) { fetching = false; return; }

            lsSet('series:' + itemId, item.SeriesId);

            if (!lsGet('seasons:' + item.SeriesId)) {
                var result = await fetchJson(
                    base + '/Shows/' + item.SeriesId + '/Seasons?UserId=' + userId
                );
                if (getDetailItemId() !== itemId) { fetching = false; return; }
                var seasons = (result && result.Items) || [];
                if (seasons.length <= 1) { fetching = false; return; }
                lsSet('seasons:' + item.SeriesId, seasons);
            }
        } catch (e) {
            fetching = false;
            return;
        }
        fetching = false;

        var currentId = getDetailItemId();
        if (currentId) tryBuild(currentId);
    }

    function ensurePicker() {
        var itemId = getDetailItemId();
        if (!itemId) return;
        if (!tryBuild(itemId)) fetchAndBuild(itemId);
    }

    function onDomChange() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(ensurePicker, 150);
    }

    function buildDropdown(subtitleEl, currentId, seasons) {
        var select = document.createElement('select');
        select.className = 'sp-select';
        select.dataset.spItemId = currentId;
        select.setAttribute('aria-label', 'Select season');
        Object.assign(select.style, {
            background: '#101010',
            color: 'inherit',
            border: 'none',
            borderBottom: '1px solid rgba(255,255,255,0.35)',
            font: 'inherit',
            fontSize: 'inherit',
            fontWeight: 'inherit',
            cursor: 'pointer',
            outline: 'none',
            padding: '2px 4px 2px 0',
            appearance: 'none',
            WebkitAppearance: 'none',
            maxWidth: '220px',
        });

        var matched = false;
        seasons.forEach(function (season) {
            var opt = document.createElement('option');
            opt.value = season.Id;
            opt.textContent = season.Name || ('Season ' + season.IndexNumber);
            if (season.Id === currentId) { opt.selected = true; matched = true; }
            select.appendChild(opt);
        });

        // Fallback: case-insensitive match in case Jellyfin varies ID casing in the URL.
        if (!matched) {
            var lc = currentId.toLowerCase();
            for (var i = 0; i < select.options.length; i++) {
                if (select.options[i].value.toLowerCase() === lc) {
                    select.selectedIndex = i;
                    break;
                }
            }
        }

        var chevron = document.createElement('span');
        chevron.textContent = ' ▾';
        chevron.setAttribute('aria-hidden', 'true');
        Object.assign(chevron.style, {
            fontSize: '0.75em',
            opacity: '0.65',
            pointerEvents: 'none',
            userSelect: 'none',
        });

        var wrapper = document.createElement('span');
        wrapper.className = 'sp-wrapper';
        Object.assign(wrapper.style, { display: 'inline-flex', alignItems: 'center', cursor: 'pointer' });
        wrapper.appendChild(select);
        wrapper.appendChild(chevron);

        select.addEventListener('change', function () {
            var selectedId = this.value;
            if (selectedId === getDetailItemId()) return;
            pendingSeasonId = selectedId;
            // Purge all SP dropdowns so stale DOM nodes on old pages can't flash
            // the wrong season during the page transition.
            document.querySelectorAll('.sp-wrapper').forEach(function (w) {
                if (w.parentNode) w.parentNode.removeChild(w);
            });
            var newHash = window.location.hash.replace(/([?&]id=)[^&]+/, '$1' + selectedId);
            window.location.hash = newHash;
        });

        var bdi = subtitleEl.querySelector('bdi');
        if (bdi) { bdi.innerHTML = ''; bdi.appendChild(wrapper); }
        else      { subtitleEl.innerHTML = ''; subtitleEl.appendChild(wrapper); }
    }

    function init() {
        var observer = new MutationObserver(onDomChange);
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });

        window.addEventListener('hashchange', function () {
            // Scatter a few retries to handle slow DOM transitions.
            setTimeout(ensurePicker, 300);
            setTimeout(ensurePicker, 800);
            setTimeout(ensurePicker, 1500);
        });

        setTimeout(ensurePicker, 1000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
