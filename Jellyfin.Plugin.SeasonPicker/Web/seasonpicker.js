(function () {
    'use strict';

    var cache = null;
    var fetching = false;
    var debounceTimer = null;

    function apiClient() { return window.ApiClient; }

    function getVisibleNameContainer() {
        var candidates = document.querySelectorAll('.nameContainer');
        for (var i = 0; i < candidates.length; i++) {
            if (candidates[i].offsetParent !== null) return candidates[i];
        }
        return null;
    }

    function getDetailItemId() {
        var hash = window.location.hash || '';
        if (!hash.includes('detail')) return null;
        var match = hash.match(/[?&]id=([^&]+)/);
        return match ? decodeURIComponent(match[1]) : null;
    }

    async function fetchJson(url) {
        var client = apiClient();
        var sep = url.includes('?') ? '&' : '?';
        var resp = await fetch(url + sep + 'api_key=' + encodeURIComponent(client.accessToken()));
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        return resp.json();
    }

    async function ensurePicker() {
        if (fetching) return;

        var itemId = getDetailItemId();
        if (!itemId) return;

        var nameContainer = getVisibleNameContainer();
        if (!nameContainer) return;

        var existing = nameContainer.querySelector('.sp-select');
        if (existing && existing.dataset.spItemId === itemId) return;

        if (!cache || cache.itemId !== itemId) {
            fetching = true;
            try {
                var client = apiClient();
                if (!client) { fetching = false; return; }

                var userId = client.getCurrentUserId();
                var base   = client.serverAddress();

                var item = await fetchJson(base + '/Users/' + userId + '/Items/' + itemId);
                if (item.Type !== 'Season' || !item.SeriesId) { fetching = false; return; }
                if (getDetailItemId() !== itemId) { fetching = false; return; }

                var seasonsResult = await fetchJson(
                    base + '/Shows/' + item.SeriesId + '/Seasons?UserId=' + userId
                );
                var seasons = (seasonsResult && seasonsResult.Items) || [];
                if (seasons.length <= 1) { fetching = false; return; }

                cache = { itemId: itemId, item: item, seasons: seasons };
            } catch (e) {
                fetching = false;
                return;
            }
            fetching = false;
        }

        if (getDetailItemId() !== itemId) return;

        nameContainer = getVisibleNameContainer();
        if (!nameContainer) return;

        var stale = nameContainer.querySelector('.sp-select');
        if (stale) {
            var w = stale.closest('.sp-wrapper') || stale.parentNode;
            if (w && w.parentNode) w.parentNode.removeChild(w);
        }

        var subtitleEl = nameContainer.querySelector('h3') ||
                         nameContainer.querySelector('.subtitle');
        if (!subtitleEl) return;

        buildDropdown(subtitleEl, cache.item, cache.seasons);
    }

    function onDomChange() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(ensurePicker, 150);
    }

    function buildDropdown(subtitleEl, currentItem, seasons) {
        var select = document.createElement('select');
        select.className = 'sp-select';
        select.dataset.spItemId = currentItem.Id;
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

        seasons.forEach(function (season) {
            var opt = document.createElement('option');
            opt.value = season.Id;
            opt.textContent = season.Name || ('Season ' + season.IndexNumber);
            if (season.Id === currentItem.Id) opt.selected = true;
            select.appendChild(opt);
        });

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
        Object.assign(wrapper.style, {
            display: 'inline-flex',
            alignItems: 'center',
            cursor: 'pointer',
        });
        wrapper.appendChild(select);
        wrapper.appendChild(chevron);

        select.addEventListener('change', function () {
            var selectedId = this.value;
            if (selectedId === currentItem.Id) return;
            cache = null;
            var newHash = window.location.hash
                .replace(/^#!/, '#')
                .replace(/([?&]id=)[^&]+/, '$1' + selectedId);
            window.location.hash = newHash;
        });

        var bdi = subtitleEl.querySelector('bdi');
        if (bdi) {
            bdi.innerHTML = '';
            bdi.appendChild(wrapper);
        } else {
            subtitleEl.innerHTML = '';
            subtitleEl.appendChild(wrapper);
        }
    }

    function init() {
        var observer = new MutationObserver(onDomChange);
        observer.observe(document.body, { childList: true, subtree: true, characterData: true });

        window.addEventListener('hashchange', function () {
            cache = null;
            setTimeout(ensurePicker, 300);
            setTimeout(ensurePicker, 800);
            setTimeout(ensurePicker, 1500);
            setTimeout(ensurePicker, 3000);
        });

        setTimeout(ensurePicker, 1000);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
