"use strict";

  async function renderApp() {
    if (!App.state.workspaceId) {
      applyTheme();
      renderLauncher();
      return;
    }
    ensureActiveTab();
    localStorage.setItem(STORAGE_KEYS.tab, App.state.activeTab);
    localStorage.setItem(STORAGE_KEYS.theme, App.state.theme);
    localStorage.setItem(STORAGE_KEYS.lang, App.state.lang);
    localStorage.setItem(STORAGE_KEYS.compact, String(App.state.compact));
    applyTheme();
    document.body.classList.toggle("compact", App.state.compact);

    const tabs = getTabs();
    const shell = document.getElementById("app");
    const bodyHtml = App.state.activeTab === "home" ? await renderHome() : await renderWorkspace();
    const totalCount = await getWorkspaceTotalCount();
    const storageCfg = getStorageConfig();
    const storageLabel = storageCfg.backend === "local" ? "Local" : storageCfg.backend === "s3" ? "S3" : "Browser";
    shell.innerHTML = iconDefs() +
      '<div id="shell">' +
      renderSplash() +
      '<div id="topstrip"><div class="ts-brand"><svg class="ts-logo-icon" viewBox="0 0 20 20" aria-hidden="true"><use href="#ic-logo"></use></svg><div class="ts-brand-text"><span class="ts-title">Rampung</span></div></div><div class="ts-right">' +
      '<select id="themeSelect" class="ts-sel" title="Theme">' +
      THEMES.concat(getCustomThemes()).map(function (th) { return '<option value="' + th.value + '"' + (th.value === App.state.theme ? " selected" : "") + ">" + escapeHtml(th.label) + "</option>"; }).join("") +
      '</select>' +
      '<select id="langSelect" class="ts-sel" title="Language">' +
      Object.keys(LANG).map(function (k) { return '<option value="' + k + '"' + (k === App.state.lang ? " selected" : "") + ">" + escapeHtml(LANG[k].name) + "</option>"; }).join("") +
      '</select>' +
      '</div></div>' +
      '<div id="subnav"><details class="appmenu"><summary class="appbutton">File</summary><div class="appmenu-panel"><a href="#" data-file-action="new">New</a><a href="#" data-file-action="open">Open</a><a href="#" data-file-action="options">Options</a><a href="#" data-file-action="about">About</a></div></details>' + tabs.map(function (tab) {
        return '<a class="tab' + (tab.id === App.state.activeTab ? " active" : "") + '" href="#" data-tab="' + tab.id + '">' + escapeHtml(tab.label) + "</a>";
      }).join("") + "</div>" +
      '<div id="ribbon">' + renderRibbon(getRibbon(App.state.activeTab)) + "</div>" +
      '<div id="body">' + bodyHtml + "</div>" +
      '<div id="statusbar"><div class="sb-status"><span class="sb-dot ready"></span><span class="sb-item">Status: Ready</span></div><div class="sr"><span class="sb-item">Database: ' + escapeHtml(App.state.workspaceName || "Knowledge Base") + '</span><span class="sb-item">Storage: ' + escapeHtml(storageLabel) + '</span><span class="sb-item">Active Plugins: ' + getEnabledPlugins().length + '</span><span class="sb-item">Total: ' + totalCount + '</span><span class="sb-item">Version: 6.1</span></div></div>' +
      renderPluginPanel() +
      renderBakemono() +
      renderDuck() +
      "</div>";

    const sortSelect = document.getElementById("sortSelect");
    if (sortSelect) sortSelect.value = App.state.sort;
    if (App.state.activeTab === "llm" && App.state.activeView === "chat") {
      setTimeout(function () {
        const sc = document.querySelector(".chat-scroll");
        if (sc) sc.scrollTop = sc.scrollHeight;
      }, 0);
    }
  }

  function renderPluginPanel() {
    return '<div id="pluginPanel" class="plugin-panel' + (App.state.pluginPanelOpen ? "" : " hidden") + '">' +
      Object.values(Plugins).map(function (plugin) {
        return '<label class="plugin-row"><input type="checkbox" data-plugin-toggle="' + plugin.id + '"' + (isPluginEnabled(plugin.id) ? " checked" : "") + '><span class="plugin-meta"><strong>' + escapeHtml(plugin.name) + '</strong><span>v' + escapeHtml(plugin.version) + '</span></span></label>';
      }).join("") +
      '<div class="plugin-note">Plugin changes reload the app shell. Data stays in IndexedDB even when UI contributions are disabled.</div></div>';
  }

  function renderSplash() {
    const hidden = !App.state.showSplash && localStorage.getItem(STORAGE_KEYS.splash) === "true";
    return '<div id="splashOverlay" class="splash-overlay' + (hidden ? " hidden" : "") + '">' +
      '<div class="splash-window">' +
      '<button id="splashClose" class="splash-close" type="button" aria-label="Close splash screen">×</button>' +
      '<div class="splash-ribbon"><span class="sr-title">Rampung</span><span class="sr-sub">Personal Knowledge Portal</span></div>' +
      '<div class="splash-content">' +
      '<div class="splash-copy">' +
      '<div class="app-name">Rampung</div>' +
      '<div class="app-edition">Professional Edition · Year 2010 Styling Pack</div>' +
      '<div class="splash-meta">' +
      '<div><b>Version:</b> 6.1</div>' +
      '<div><b>Build:</b> Mock Portal Refresh</div>' +
      '<div><b>Platform:</b> Late-2000s boringpunk UI</div>' +
      '<div><b>Storage:</b> IndexedDB (browser-local)</div>' +
      '</div>' +
      '<div class="splash-foot">Loading workspace… splash closes automatically in 3 seconds.</div>' +
      '</div>' +
      '<div class="splash-art" aria-hidden="true">' +
      '<div class="splash-glow"></div><div class="splash-swoosh"></div><div class="splash-swoosh2"></div><div class="splash-swoosh3"></div><div class="splash-orb"></div>' +
      '<div class="splash-badge">Rampung · v6.1</div>' +
      '</div>' +
      '</div></div></div>';
  }

  function renderLauncher() {
    const items = getWorkspaceRegistry().sort(function (a, b) { return String(b.updated_at || "").localeCompare(String(a.updated_at || "")); });
    const storageLabel = escapeHtml(getStorageConfig().backend === "local" ? "Local" : getStorageConfig().backend === "s3" ? "S3" : "Browser");
    const listContent = items.length
      ? items.map(function (item) {
          return '<div class="workspace-row' + (App.state.selectedId === item.id ? ' selected' : '') + '">' +
            '<div class="workspace-meta">' +
            '<strong>' + escapeHtml(item.name || "Knowledge Base") + "</strong>" +
            '<div class="workspace-meta-sub">' +
            '<span class="workspace-id">#/' + escapeHtml(item.id) + '/</span>' +
            '<span class="workspace-date">' + escapeHtml(formatDate(item.updated_at)) + "</span>" +
            "</div></div>" +
            '<div class="workspace-actions">' +
            '<button class="tbtn primary" data-workspace-open="' + item.id + '">Open</button>' +
            '<button class="tbtn danger" data-workspace-delete="' + item.id + '">Delete</button>' +
            "</div></div>";
        }).join("")
      : '<div class="workspace-empty"><strong>No databases found</strong>Create a new database to get started.</div>';
    document.getElementById("app").innerHTML = iconDefs() +
      '<div class="launcher-shell">' +
      '<div class="launcher-window">' +
      '<div class="launcher-head">' +
      '<div class="ts-brand"><svg class="ts-logo-icon" viewBox="0 0 20 20" aria-hidden="true"><use href="#ic-logo"></use></svg><div class="launcher-head-text"><span class="launcher-head-title">Rampung</span></div></div>' +
      '<div class="ts-right"></div>' +
      "</div>" +
      '<div class="launcher-body">' +
      '<div class="launcher-side">' +
      '<div class="launcher-section-label">Get Started</div>' +
      '<div class="launcher-copy">Select an existing local database or create a new one. Each database is stored in your browser via IndexedDB and identified by a UUID in the URL hash.</div>' +
      '<div class="launcher-divider"></div>' +
      '<div class="launcher-section-label">Actions</div>' +
      '<div class="launcher-actions">' +
      '<button class="tbtn primary" data-launcher-action="new">New Database…</button>' +
      '<button class="tbtn" data-launcher-action="import">Open from Snapshot…</button>' +
      "</div></div>" +
      '<div class="launcher-main">' +
      '<div class="launcher-section-label" style="margin-bottom:8px;">Available Databases</div>' +
      '<div class="workspace-list">' + listContent + "</div>" +
      "</div></div>" +
      '<div class="launcher-foot">' +
      '<div class="sr"><span class="sb-item">Database: none</span><span class="sb-item">Storage: ' + storageLabel + '</span><span class="sb-item">Active Plugins: ' + getEnabledPlugins().length + '</span><span class="sb-item">Total: 0</span><span class="sb-item">Version: 6.1</span></div>' +
      "</div></div></div>";
  }

  function renderBakemono() {
    return '<div id="bakemonoWrap" class="bakemono-wrap' + (isPluginEnabled("pet") ? "" : " hidden") + '"><div class="bake-tip"><span><strong>Bakemono</strong><br>' + escapeHtml(getBakemonoText()) + '</span></div><div class="bakemono"><span class="horn left"></span><span class="horn right"></span><span class="body"></span><span class="eye left"></span><span class="eye right"></span><span class="mouth"></span><span class="foot left"></span><span class="foot right"></span></div></div>';
  }

  function renderDuck() {
    if (!isPluginEnabled("duck")) return '<div id="duckWrap" class="duck-wrap hidden"></div>';
    return '<div id="duckWrap" class="duck-wrap"><div class="duck">' +
      '<span class="d-head"></span><span class="d-beak"></span><span class="d-eye"></span>' +
      '<span class="d-body"></span><span class="d-wing"></span>' +
      '<span class="d-foot l"></span><span class="d-foot r"></span>' +
      '</div></div>';
  }

  function getBakemonoText() {
    if (App.state.activeTab === "home") return "The dashboard stays cleaner when the chrome is dense and the widgets stay small.";
    if (App.state.activeTab === "library") return "Articles and media are separate record types now. Disabling the research plugin only hides the article UI.";
    if (App.state.activeTab === "llm") return "This chat is mock-only. Messages stay local and the assistant reply is static.";
    return "Use the left submenu for subtype navigation and the ribbon for create and export actions.";
  }

  function iconDefs() {
    return '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs><linearGradient id="g-paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"></stop><stop offset="1" stop-color="#e8e4d8"></stop></linearGradient><linearGradient id="g-folder" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f5d98a"></stop><stop offset="1" stop-color="#d9a84a"></stop></linearGradient><linearGradient id="g-prism" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b8d4f0"></stop><stop offset="0.5" stop-color="#7fa8d8"></stop><stop offset="1" stop-color="#4a6f9e"></stop></linearGradient><linearGradient id="g-spark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4b8"></stop><stop offset="1" stop-color="#e8b840"></stop></linearGradient><linearGradient id="g-logo-blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#66a2e8"></stop><stop offset="0.55" stop-color="#2f6fc0"></stop><stop offset="1" stop-color="#1c4f97"></stop></linearGradient></defs><symbol id="ic-new" viewBox="0 0 24 24"><path d="M5.5 3h9l4.5 4.5V21h-13.5z" fill="url(#g-paper)" stroke="#5a6878" stroke-width="1.1"></path><path d="M14.5 3v4.5h4.5" fill="none" stroke="#5a6878" stroke-width="1.1"></path><circle cx="17" cy="17" r="4.5" fill="#eaf4d8" stroke="#5a8a2a" stroke-width="1.1"></circle><path d="M17 14.5v5M14.5 17h5" stroke="#2d7a1e" stroke-width="1.4" stroke-linecap="round"></path></symbol><symbol id="ic-edit" viewBox="0 0 24 24"><path d="M3.5 20.5l1.2-4.2 11-11 3 3-11 11z" fill="url(#g-spark)" stroke="#8a6a1e" stroke-width="1.1"></path><path d="M13.5 6.5l3 3" stroke="#8a6a1e" stroke-width="1.1"></path></symbol><symbol id="ic-delete" viewBox="0 0 24 24"><path d="M6.5 7.5h11l-1 13.5h-9z" fill="#ece7dc" stroke="#6a4a4a" stroke-width="1.1"></path><path d="M4.5 7.5h15" stroke="#6a4a4a" stroke-width="1.3" stroke-linecap="round"></path><path d="M9.5 4.5h5v3h-5z" fill="#d8a8a8" stroke="#6a4a4a" stroke-width="1.1"></path></symbol><symbol id="ic-duplicate" viewBox="0 0 24 24"><rect x="7.5" y="6.5" width="11" height="14" fill="url(#g-paper)" stroke="#5a6878" stroke-width="1.1"></rect><rect x="4.5" y="3.5" width="11" height="14" fill="url(#g-paper)" stroke="#5a6878" stroke-width="1.1"></rect></symbol><symbol id="ic-archive" viewBox="0 0 24 24"><path d="M3.5 6.5h17v3h-17z" fill="#cfb878" stroke="#6a5020" stroke-width="1.1"></path><path d="M4.5 9.5h15V20h-15z" fill="#e8d8a0" stroke="#6a5020" stroke-width="1.1"></path></symbol><symbol id="ic-export" viewBox="0 0 24 24"><path d="M4.5 14v5.5h15V14" fill="none" stroke="#5a6878" stroke-width="1.2"></path><path d="M12 3.5v11" stroke="#2860b0" stroke-width="1.6" stroke-linecap="round"></path><path d="M7.5 9l4.5-5.5 4.5 5.5" fill="none" stroke="#2860b0" stroke-width="1.6"></path></symbol><symbol id="ic-import" viewBox="0 0 24 24"><path d="M4.5 14v5.5h15V14" fill="none" stroke="#5a6878" stroke-width="1.2"></path><path d="M12 14.5v-11" stroke="#2860b0" stroke-width="1.6" stroke-linecap="round"></path><path d="M7.5 9l4.5 5.5 4.5-5.5" fill="none" stroke="#2860b0" stroke-width="1.6"></path></symbol><symbol id="ic-organize" viewBox="0 0 24 24"><path d="M3.5 5.5h7l1.5 2h9v12h-17.5z" fill="url(#g-folder)" stroke="#6a5020" stroke-width="1.1"></path></symbol><symbol id="ic-tag" viewBox="0 0 24 24"><path d="M3.5 3.5h8l9 9-8 8-9-9z" fill="#d8c898" stroke="#6a5020" stroke-width="1.1"></path><circle cx="7.5" cy="7.5" r="1.5" fill="#f5eed0" stroke="#6a5020" stroke-width="1"></circle></symbol><symbol id="ic-move" viewBox="0 0 24 24"><path d="M12 3.5v17M3.5 12h17" stroke="#5a6878" stroke-width="1.2"></path></symbol><symbol id="ic-chat" viewBox="0 0 24 24"><path d="M3.5 5.5h17v11h-10l-4 4v-4h-3z" fill="url(#g-paper)" stroke="#4a6f9e" stroke-width="1.1"></path><path d="M15 8.5l2.5 2.5-2.5 2.5-2.5-2.5z" fill="url(#g-prism)" stroke="#2d4a6e" stroke-width="0.8"></path></symbol><symbol id="ic-thread" viewBox="0 0 24 24"><path d="M3.5 4.5h13v10h-7l-3.5 3.5v-3.5h-2.5z" fill="url(#g-paper)" stroke="#4a6f9e" stroke-width="1.1"></path><circle cx="17.5" cy="17.5" r="4" fill="#eaf4d8" stroke="#5a8a2a" stroke-width="1.1"></circle><path d="M17.5 15.5v4M15.5 17.5h4" stroke="#2d7a1e" stroke-width="1.3"></path></symbol><symbol id="ic-synthesize" viewBox="0 0 24 24"><path d="M3 6h6M3 12h6M3 18h6" stroke="#5a6878" stroke-width="1.2" stroke-linecap="round"></path><path d="M14 7l6 5-6 5z" fill="url(#g-prism)" stroke="#2d4a6e" stroke-width="1"></path></symbol><symbol id="ic-summarize" viewBox="0 0 24 24"><path d="M5 3.5h9l4.5 4.5V20.5h-13.5z" fill="url(#g-paper)" stroke="#5a6878" stroke-width="1.1"></path><path d="M7.5 11h8M7.5 13.5h6M7.5 16h4M7.5 18h2" stroke="#4a6f9e" stroke-width="1" stroke-linecap="round"></path></symbol><symbol id="ic-recommend" viewBox="0 0 24 24"><path d="M8 5l7 7-7 7-5-7z" fill="url(#g-prism)" stroke="#2d4a6e" stroke-width="1"></path></symbol><symbol id="ic-tools" viewBox="0 0 24 24"><path d="M14.5 3.5a4 4 0 0 0-3 6.8l-7.5 7.5 2.2 2.2 7.5-7.5a4 4 0 0 0 4.8-5.5l-2.5 2.5-2-2 2.5-2.5a4 4 0 0 0-2-1z" fill="#c8ccd4" stroke="#4a5668" stroke-width="1"></path></symbol><symbol id="ic-history" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="url(#g-paper)" stroke="#4a6f9e" stroke-width="1.2"></circle><path d="M12 7v5l3.5 2.5" fill="none" stroke="#2d4a6e" stroke-width="1.3"></path></symbol><symbol id="ic-clear" viewBox="0 0 24 24"><path d="M14 3l6 6-9 9-3 1 1-3z" fill="url(#g-spark)" stroke="#8a6a1e" stroke-width="1.1"></path></symbol><symbol id="ic-magic" viewBox="0 0 24 24"><ellipse cx="12" cy="20" rx="7.5" ry="2" fill="#c8a8f0" stroke="#7030b0" stroke-width="1"></ellipse><path d="M12 20 L7.5 5 Q12 3 16.5 5 Z" fill="url(#g-prism)" stroke="#5828a0" stroke-width="1"></path><path d="M11 10 l.5 1.2 1.2.5-1.2.5-.5 1.2-.5-1.2-1.2-.5 1.2-.5z" fill="#ffe060" stroke="none"></path><path d="M14 7 l.3.8.8.3-.8.3-.3.8-.3-.8-.8-.3.8-.3z" fill="#ffffa0" stroke="none"></path><path d="M9.5 15 l.25.6.6.25-.6.25-.25.6-.25-.6-.6-.25.6-.25z" fill="#ffe060" stroke="none"></path></symbol><symbol id="ic-rss" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4" fill="#f06818" stroke="#b84808" stroke-width="1"></rect><circle cx="6.5" cy="17.5" r="2.2" fill="#fff"></circle><path d="M6.5 12.5a5 5 0 0 1 5 5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"></path><path d="M6.5 8a9 9 0 0 1 9 9" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"></path></symbol><symbol id="ic-logo" viewBox="0 0 20 20"><path d="M2.4 3.2h10.5c2.7 0 4.7.6 4.7 3.5 0 1.9-.9 2.9-2.3 3.4 1.9.5 3 1.8 3 4 0 3.3-2.4 4.6-5.7 4.6H2.4z" fill="url(#g-logo-blue)" stroke="#143e80" stroke-width="0.8"></path><path d="M4.8 5.2h6.1c2.2 0 3.5.7 3.5 2.3 0 1.8-1.3 2.5-3.5 2.5H7.1v4.7H4.8z" fill="#ffffff"></path><path d="M7.1 10.1l4.8 5.1h-2.9l-4.2-4.6z" fill="#ffffff"></path><path d="M4.2 3.7h1.1v12.6H4.2z" fill="rgba(255,255,255,.34)"></path><path d="M3.1 4.1h10.4c2.8 0 3.8.4 4.2 1.1-.2-1.5-1.5-2-4.8-2H2.4v13.1h1.3V4.1z" fill="rgba(255,255,255,.16)"></path></symbol></svg>';
  }

  function switchTab(tabId) {
    App.state.activeTab = tabId;
    App.state.activeView = getSubmenu(tabId)[0].id;
    App.state.selectedStore = null;
    App.state.selectedId = null;
    App.state.mode = null;
    App.state.query = "";
    App.state.sort = "latest";
  }

  function viewToStore(tab, view) {
    const meta = getViewMeta(tab, view);
    return meta.store || null;
  }

  function openCreateForStore(store) {
    if (!store) return;
    App.state.selectedStore = store;
    App.state.selectedId = null;
    App.state.mode = "create";
  }
