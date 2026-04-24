"use strict";

  function buildTimelineRows(tasks, events, range) {
    const rangeStart = range && range.start ? range.start : (App.state.timelineStart || todayYmd());
    const rangeEnd = range && range.end ? range.end : (App.state.timelineEnd || addMonthsYmd(rangeStart, 3));
    const rows = [];
    tasks.forEach(function (item) {
      if (!isItemInRange(item, rangeStart, rangeEnd)) return;
      if (!item.start_at && !item.due_at) return;
      rows.push({ type: "task", title: item.title, item: item, start: item.start_at || item.due_at, end: item.due_at || item.start_at });
    });
    events.forEach(function (item) {
      if (!isItemInRange(item, rangeStart, rangeEnd)) return;
      if (!item.start_at && !item.end_at) return;
      rows.push({ type: "event", title: item.title, item: item, start: item.start_at || item.end_at, end: item.end_at || item.start_at });
    });
    rows.sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
    if (!rows.length) return { rows: [], months: [], gridLines: [], todayPct: null };
    const first = new Date(rows[0].start);
    first.setHours(0, 0, 0, 0);
    const last = new Date(rows[rows.length - 1].end);
    last.setHours(23, 59, 59, 0);
    const totalDays = Math.max(1, Math.round((last - first) / 86400000) + 1);
    const months = [];
    const cur = new Date(first.getFullYear(), first.getMonth(), 1);
    while (cur <= last) {
      const daysFromStart = Math.round((cur - first) / 86400000);
      months.push({
        label: cur.toLocaleString(undefined, { month: "short", year: "2-digit" }),
        pct: Math.max(0, (daysFromStart / totalDays) * 100),
      });
      cur.setMonth(cur.getMonth() + 1);
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayDays = Math.round((today - first) / 86400000);
    const todayPct = (todayDays >= 0 && todayDays <= totalDays) ? (todayDays / totalDays) * 100 : null;
    return {
      rows: rows.map(function (row) {
        const start = new Date(row.start);
        const end = new Date(row.end);
        const offset = Math.max(0, Math.round((start - first) / 86400000));
        const width = Math.max(1, Math.round((end - start) / 86400000) + 1);
        return {
          type: row.type,
          item: row.item,
          title: row.title,
          startLabel: formatDate(row.start),
          endLabel: formatDate(row.end),
          offsetPct: (offset / totalDays) * 100,
          widthPct: Math.min((width / totalDays) * 100, 100 - (offset / totalDays) * 100),
        };
      }),
      months: months,
      todayPct: todayPct,
    };
  }

  async function renderWorkspace() {
    const store = getCurrentStore();
    const [items, selectedItem, projects, tasks, events] = await Promise.all([
      getItemsForView(store),
      getSelectedItem(),
      DB.all("projects"),
      DB.all("tasks"),
      DB.all("events"),
    ]);
    const visibleProjects = projects.filter(function (project) { return !isArchivedProject(project); });
    const projectMap = {};
    visibleProjects.forEach(function (project) { projectMap[project.id] = project; });
    const visibleProjectIds = new Set(visibleProjects.map(function (project) { return project.id; }));
    const visibleTasks = tasks.filter(function (task) { return projectVisible(visibleProjectIds, task); });
    const visibleEvents = events.filter(function (event) { return projectVisible(visibleProjectIds, event); });
    const taskCounts = {};
    visibleTasks.forEach(function (task) {
      if (task.project_id) taskCounts[task.project_id] = (taskCounts[task.project_id] || 0) + 1;
    });
    if (selectedItem && store === "articles") {
      selectedItem._pdf_display_url = await getArticleDisplayPdfUrl(selectedItem);
    }
    const detailVisible = App.state.mode || selectedItem;
    const detailStore = App.state.mode ? App.state.selectedStore : store;
    const formRecord = App.state.mode === "create" ? newRecordForStore(detailStore) : selectedItem;
    const listContent = App.state.activeView === "timeline"
      ? renderGantt(buildTimelineRows(visibleTasks, visibleEvents))
      : renderListRows(items, store, projectMap, taskCounts);
    let detailHtml = "";
    if (App.state.mode && formRecord) {
      detailHtml = renderForm(formRecord, detailStore, visibleProjects);
    } else if (selectedItem) {
      detailHtml = await renderRecordDetail(selectedItem, store, projectMap, taskCounts, visibleTasks);
    }
    const toolbarExtra = App.state.activeView === "timeline"
      ? '<input id="timelineStart" class="tcombo" type="date" value="' + escapeHtml(App.state.timelineStart || todayYmd()) + '">' +
        '<input id="timelineEnd" class="tcombo" type="date" value="' + escapeHtml(App.state.timelineEnd || addMonthsYmd(App.state.timelineStart || todayYmd(), 3)) + '">'
      : "";
    return '<div class="workspace-grid' + (App.state.activeTab === "llm" && App.state.activeView === "chat" ? " chat-grid" : "") + (App.state.cascadeView ? " cascade-grid" : "") + '">' +
      '<div class="webpart"><div class="subnav-list">' +
      getSubmenu(App.state.activeTab).map(function (item) {
        return '<a class="subnav-item' + (App.state.activeView === item.id ? " active" : "") + (item.pluginStart ? " plugin-sep" : "") + '" href="#" data-view="' + item.id + '">' + escapeHtml(item.label) + "</a>";
      }).join("") +
      '</div></div>' +
      '<div class="webpart' + (App.state.activeView === "timeline" ? " gantt-panel" : "") + '"><div class="webpart-header"><span>' + escapeHtml(getViewMeta(App.state.activeTab, App.state.activeView).label) + '</span></div><div class="list-toolbar"><select id="sortSelect" class="tcombo"><option value="latest">Latest</option><option value="status">Status</option><option value="name">Name</option></select><input id="searchInput" class="tsearch" value="' + escapeHtml(App.state.query) + '" placeholder="Search">' + toolbarExtra + '<button class="tbtn" type="button" data-action="toggle_cascade">' + (App.state.cascadeView ? "Split View" : "Cascade View") + '</button></div><div class="list-rows">' + listContent + "</div></div>" +
      (detailVisible && App.state.activeView !== "timeline" ? '<div class="webpart detail-pane"><div class="webpart-header"><span>' + escapeHtml(App.state.mode ? "Editor" : (selectedItem ? selectedItem.title : "Details")) + '</span><div class="wh-actions">' + renderDetailActions(selectedItem) + "</div></div>" + detailHtml + "</div>" : "") +
      "</div>";
  }

  function renderGantt(data) {
    if (!data.rows.length) return '<div class="gantt-empty">' + t("empty.gantt") + '</div>';
    const monthsHtml = data.months.map(function (m) {
      return '<div class="gantt-month-lbl" style="left:' + m.pct.toFixed(2) + '%">' + escapeHtml(m.label) + '</div>';
    }).join("");
    const gridLinesHtml = data.months.map(function (m) {
      return '<div class="gantt-gridline" style="left:' + m.pct.toFixed(2) + '%"></div>';
    }).join("");
    const todayHtml = data.todayPct !== null
      ? '<div class="gantt-today" style="left:' + data.todayPct.toFixed(2) + '%"></div>'
      : "";
    const rowsHtml = data.rows.map(function (row) {
      const store = row.type === "event" ? "events" : "tasks";
      const sel = App.state.selectedId === row.item.id ? " sel" : "";
      return '<a class="gantt-row' + sel + '" href="#" data-select-store="' + store + '" data-select-id="' + row.item.id + '">' +
        '<div class="gantt-label" title="' + escapeHtml(row.startLabel + " – " + row.endLabel) + '">' + escapeHtml(row.title) + '</div>' +
        '<div class="gantt-track">' + gridLinesHtml + todayHtml +
        '<div class="gantt-bar ' + row.type + '" style="left:' + row.offsetPct.toFixed(2) + '%;width:' + row.widthPct.toFixed(2) + '%">' +
        '<span class="gantt-bar-lbl">' + escapeHtml(row.title) + '</span></div>' +
        '</div></a>';
    }).join("");
    return '<div class="gantt-wrap">' +
      '<div class="gantt-head"><div class="gantt-head-spacer"></div><div class="gantt-head-months">' + monthsHtml + '</div></div>' +
      '<div class="gantt-body">' + rowsHtml + '</div></div>';
  }

  function renderDetailActions(selectedItem) {
    if (App.state.mode) return "";
    if (!selectedItem) return "";
    return '<button class="tbtn" data-action="edit_selected">Edit</button><button class="tbtn" data-action="delete_selected">Delete</button>';
  }
