"use strict";

  async function buildHomeContext() {
    const [projects, tasks, notes, media, articles, inbox, chats] = await Promise.all([
      DB.all("projects"),
      DB.all("tasks"),
      DB.all("notes"),
      DB.all("media"),
      DB.all("articles"),
      DB.all("inbox_entries"),
      DB.all("chat_sessions"),
    ]);
    const visibleProjectIds = getVisibleProjectIds(projects);
    const visibleProjects = projects.filter(function (project) { return visibleProjectIds.has(project.id); });
    const visibleTasks = tasks.filter(function (task) { return projectVisible(visibleProjectIds, task); });
    const rangeStart = todayYmd();
    const rangeEnd = addMonthsYmd(rangeStart, 3);
    const visibleInbox = inbox.filter(function (item) {
      return String(item.kind || "synthesis") === "synthesis" && String(item.status || "") !== "archived";
    });
    return {
      projects: visibleProjects.sort(byLatest).slice(0, 4),
      notes: notes.sort(byLatest).slice(0, 4),
      inbox: visibleInbox.sort(byLatest).slice(0, 4),
      library: media.concat(articles).sort(byLatest).slice(0, 4),
      visibleTasks: visibleTasks,
      dashboardRange: { start: rangeStart, end: rangeEnd },
      calendarItems: visibleTasks.concat(projects.filter(function () { return false; })),
      summary: {
        projects: visibleProjects.length,
        tasksOpen: visibleTasks.filter(function (item) { return item.status !== "done" && item.status !== "completed"; }).length,
        notes: notes.length,
        library: media.length + articles.length,
        inbox: visibleInbox.length,
        chats: chats.length,
      },
    };
  }

  async function renderHome() {
    if (App.state.activeView === "options") {
      return renderOptionsPage();
    }
    const home = await buildHomeContext();
    const calendar = await renderDashboardCalendar();
    const dashboardGantt = await renderDashboardGantt(home.dashboardRange.start, home.dashboardRange.end, home.visibleTasks);
    return '<div class="home-grid"><div class="home-row"><div class="webpart home-box wide"><div class="section-heading">Overview</div><div class="shelf">' +
      shelfCard("projects", home.summary.projects + " Projects", "projects", "projects") +
      shelfCard("tasks", home.summary.tasksOpen + " Open Tasks", "projects", "tasks") +
      shelfCard("notes", home.summary.notes + " Notes", "notebook", "notes") +
      shelfCard("library", home.summary.library + " Library", "library", "media") +
      shelfCard("inbox", home.summary.inbox + " Synthesis", "llm", "synthesis", "llm") +
      shelfCard("chat", home.summary.chats + " Chats", "llm", "chat", "llm") +
      '</div></div><div class="webpart home-box"><div class="section-heading">Status</div>' +
      '<div class="recent-row"><span>IndexedDB</span><span class="rr-date">online</span></div>' +
      '<div class="recent-row"><span>Theme</span><span class="rr-date">' + escapeHtml(THEMES.find(function (theme) { return theme.value === App.state.theme; }).label) + '</span></div>' +
      '<div class="recent-row"><span>Research Plugin</span><span class="rr-date">' + (isPluginEnabled("research") ? "enabled" : "disabled") + '</span></div>' +
      '<div class="recent-row"><span>LLM Plugin</span><span class="rr-date">' + (isPluginEnabled("llm") ? "enabled" : "disabled") + '</span></div></div></div>' +
      '<div class="home-row">' +
      renderHomeColumn("Projects", home.projects, "projects", "projects") +
      renderHomeColumn("Notebook", home.notes, "notebook", "notes") +
      renderHomeColumn("Synthesis", home.inbox, "llm", "synthesis", "llm") +
      renderHomeColumn("Library", home.library, "library", "media") +
      '<div class="webpart home-box wide"><div class="section-heading">Calendar</div>' + calendar + '</div>' +
      '<div class="webpart home-box wide"><div class="section-heading">Next 3 Months</div>' + dashboardGantt + '</div>' +
      '</div></div>';
  }

  function renderOptionsPage() {
    const sec = App.state.optionsSection || "appearance";
    const providerUrl = localStorage.getItem("kb2010.llm.url") || "";
    const providerKey = localStorage.getItem("kb2010.llm.key") || "";
    const providerModel = localStorage.getItem("kb2010.llm.model") || "";
    const providerSystem = localStorage.getItem("kb2010.llm.system") || "";
    const storage = getStorageConfig();
    const localLabel = App.state.pendingStorageLabel || App.state.storageLocalLabel;
    const localLinked = !!localLabel;
    const navItems = [
      { id: "appearance", label: "Appearance" },
      { id: "storage", label: "Storage" },
      { id: "llm", label: "LLM Provider" },
      { id: "plugins", label: "Plugins" },
    ];
    const themeOptions = THEMES.map(function (theme) {
      return '<option value="' + theme.value + '"' + (theme.value === App.state.theme ? " selected" : "") + ">" + theme.label + "</option>";
    }).join("");
    const pluginRows = Object.values(Plugins).map(function (plugin, index) {
      const enabled = isPluginEnabled(plugin.id);
      const separator = index === 2 ? '<div class="option-separator"></div>' : "";
      return separator + '<label class="plugin-row">' +
        '<input type="checkbox" name="plugin_' + plugin.id + '"' + (enabled ? " checked" : "") + ">" +
        '<span class="plugin-meta"><strong>' + escapeHtml(plugin.name) + "</strong>" +
        '<span>v' + escapeHtml(plugin.version) + " — " + (enabled ? "Enabled" : "Disabled") + "</span></span></label>";
    }).join("");
    const sections = {
      appearance: '<div class="section-heading">Appearance</div><div class="options-section-body">' +
        '<div class="ff"><label>Theme</label><select name="theme">' + themeOptions + "</select></div>" +
        "</div>",
      storage: '<div class="section-heading">Storage</div><div class="options-section-body">' +
        '<div class="ff"><label>Backend</label><select name="storage_backend">' +
        '<option value="browser"' + (storage.backend === "browser" ? " selected" : "") + '>Browser Only</option>' +
        '<option value="local"' + (storage.backend === "local" ? " selected" : "") + '>Local Directory</option>' +
        '<option value="s3"' + (storage.backend === "s3" ? " selected" : "") + '>S3</option>' +
        '</select></div>' +
        '<div class="ff"><label>Local Directory</label>' +
        '<div style="display:flex;gap:6px;align-items:center;"><input value="' + escapeHtml(localLinked ? localLabel : "No directory linked") + '" readonly><button class="tbtn" type="button" data-storage-action="choose-local-dir">Open</button></div>' +
        '<div style="font-size:10px;color:#666;margin-top:4px;">When local storage is active, legal OA PDFs and imported files can be copied here.</div></div>' +
        '<div class="option-separator"></div>' +
        '<div class="ff"><label>S3 Endpoint</label><input name="storage_s3_endpoint" value="' + escapeHtml(storage.s3Endpoint) + '" placeholder="https://s3.example.com"></div>' +
        '<div class="ff-row"><div class="ff"><label>S3 Bucket</label><input name="storage_s3_bucket" value="' + escapeHtml(storage.s3Bucket) + '" placeholder="bucket-name"></div><div class="ff"><label>Region</label><input name="storage_s3_region" value="' + escapeHtml(storage.s3Region) + '" placeholder="auto or us-east-1"></div></div>' +
        '<div class="ff-row"><div class="ff"><label>Access Key</label><input name="storage_s3_access_key" value="' + escapeHtml(storage.s3AccessKey) + '" placeholder="AKIA..."></div><div class="ff"><label>Secret Key</label><input type="password" name="storage_s3_secret_key" value="' + escapeHtml(storage.s3SecretKey) + '" placeholder="secret" autocomplete="new-password"></div></div>' +
        '<div style="font-size:10px;color:#666;padding-top:2px;">S3 credentials are stored locally in this browser. S3 upload/download is not wired yet; local directory storage is the active file path for this pass.</div>' +
        "</div>",
      llm: '<div class="section-heading">LLM Provider</div><div class="options-section-body">' +
        '<div class="ff"><label>Provider Base URL</label>' +
        '<input name="provider_url" value="' + escapeHtml(providerUrl) + '" placeholder="https://api.openai.com/v1  or  https://api.anthropic.com"></div>' +
        '<div class="ff"><label>API Key</label><input type="password" name="provider_key" value="' + escapeHtml(providerKey) + '" placeholder="sk-… or anthropic key" autocomplete="new-password"></div>' +
        '<div class="ff"><label>Model</label><input name="provider_model" value="' + escapeHtml(providerModel) + '" placeholder="gpt-4o · gpt-4o-mini · claude-sonnet-4-6 · etc."></div>' +
        '<div class="ff"><label>System Prompt <span style="font-weight:normal;text-transform:none;">(optional)</span></label>' +
        '<textarea name="provider_system" style="min-height:72px;">' + escapeHtml(providerSystem) + '</textarea></div>' +
        '<div style="font-size:10px;color:#666;padding:0 0 6px;">Detected provider: ' + (providerUrl.includes("anthropic") ? "<strong>Anthropic</strong> (Messages API)" : providerUrl ? "<strong>OpenAI-compatible</strong> (Chat Completions API)" : "none — enter a URL above") + '</div>' +
        "</div>",
      plugins: '<div class="section-heading">Plugins</div><div class="options-section-body">' +
        pluginRows +
        '<div class="plugin-note">Plugin toggles reload the app shell. All data is preserved in IndexedDB.</div>' +
        "</div>",
    };
    return '<form id="optionsForm"><div class="options-grid">' +
      '<div class="webpart"><div class="subnav-list">' +
      navItems.map(function (item) {
        return '<a class="subnav-item' + (item.id === sec ? " active" : "") + '" href="#" data-options-nav="' + item.id + '">' + item.label + "</a>";
      }).join("") +
      "</div></div>" +
      '<div class="webpart">' +
      '<div class="webpart-header"><span></span></div>' +
      '<div class="options-section">' + (sections[sec] || sections.appearance) + "</div>" +
      '<div class="wh-actions" style="padding:8px 12px;border-top:1px solid #e4e0d8;">' +
      '<button class="tbtn primary" type="submit">' + t("action.save") + ' Options</button>' +
      '<button class="tbtn" type="button" data-action="cancel_edit">' + t("action.cancel") + '</button>' +
      "</div></div></div></form>";
  }

  function shelfCard(iconText, title, tab, view, pluginId) {
    if (pluginId && !isPluginEnabled(pluginId)) return "";
    return '<a class="shelf-card" href="#" data-tab="' + tab + '" data-view="' + view + '"><span class="sc-ic">' + iconEmoji(iconText) + '</span><span class="sc-t">' + escapeHtml(title) + '</span></a>';
  }

  function iconEmoji(key) {
    return ({ projects: "📁", tasks: "✅", notes: "📝", library: "📚", inbox: "📥", chat: "💬" })[key] || "•";
  }

  function renderHomeColumn(title, items, tab, view, pluginId) {
    if (pluginId && !isPluginEnabled(pluginId)) return "";
    const rows = items.map(function (item) {
      return '<div class="recent-row"><a href="#" data-tab="' + tab + '" data-view="' + view + '" data-select-store="' + getViewMeta(tab, view).store + '" data-select-id="' + item.id + '">' + escapeHtml(item.title) + '</a><span class="rr-date">' + escapeHtml(formatDate(item.updated_at)) + '</span></div>';
    }).join("") || '<div class="recent-row"><span>None</span></div>';
    return '<div class="webpart home-box"><div class="section-heading">' + escapeHtml(title) + "</div>" + rows + "</div>";
  }

  async function renderDashboardCalendar() {
    const [tasks, events, projects] = await Promise.all([DB.all("tasks"), DB.all("events"), DB.all("projects")]);
    const visibleProjectIds = getVisibleProjectIds(projects);
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const startWeekday = first.getDay();
    const cells = [];
    const itemMap = {};
    tasks.concat(events).forEach(function (item) {
      if (!projectVisible(visibleProjectIds, item)) return;
      const key = item.start_at || item.due_at || item.end_at;
      if (!key) return;
      itemMap[key] = (itemMap[key] || 0) + 1;
    });
    for (let i = 0; i < startWeekday; i += 1) cells.push('<div class="calendar-cell empty"></div>');
    for (let day = 1; day <= last.getDate(); day += 1) {
      const key = new Date(year, month, day).toISOString().slice(0, 10);
      const hasItems = itemMap[key] || 0;
      cells.push('<div class="calendar-cell' + (key === todayYmd() ? ' today' : '') + '"><span class="calendar-date">' + day + '</span>' + (hasItems ? '<span class="calendar-dot">' + hasItems + '</span>' : '') + '</div>');
    }
    return '<div class="calendar-grid">' + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(function (label) {
      return '<div class="calendar-head">' + label + '</div>';
    }).join("") + cells.join("") + '</div>';
  }

  async function renderDashboardGantt(start, end, tasks) {
    const [events, projects] = await Promise.all([DB.all("events"), DB.all("projects")]);
    const visibleProjectIds = getVisibleProjectIds(projects);
    const filteredTasks = (tasks || []).filter(function (item) { return isItemInRange(item, start, end); });
    const filteredEvents = (events || []).filter(function (item) {
      return projectVisible(visibleProjectIds, item) && isItemInRange(item, start, end);
    });
    return renderGantt(buildTimelineRows(filteredTasks, filteredEvents, { start: start, end: end }));
  }

