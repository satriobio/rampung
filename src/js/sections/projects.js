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

  function shouldUseArchivedList(tab, view) {
    return ["projects", "notes", "results", "decisions", "media", "articles", "chat", "synthesis"].includes(view);
  }

  function getWorkspaceLayout(tab, view) {
    if (tab === "projects" && view === "projects") return { left: "dual", right: "project" };
    if (tab === "projects" && ["tasks", "events"].includes(view)) return { left: "single", right: "notes" };
    if (tab === "projects" && view === "timeline") return { left: "none", right: "none", timeline: true };
    if (tab === "notebook" && ["notes", "results", "decisions"].includes(view)) return { left: "dual", right: "none" };
    if (tab === "library" && ["media", "articles"].includes(view)) return { left: "dual", right: "notes" };
    if (tab === "llm" && ["chat", "synthesis"].includes(view)) return { left: "dual", right: "none" };
    return { left: "single", right: "none" };
  }

  function renderWorkspaceSectionTabs() {
    return '<div class="project-section-tabs">' +
      getSubmenu(App.state.activeTab).map(function (item) {
        return '<a class="project-section-tab' + (App.state.activeView === item.id ? " active" : "") + (item.pluginStart ? " plugin-sep" : "") + '" href="#" data-view="' + item.id + '">' + escapeHtml(item.label) + "</a>";
      }).join("") +
      '</div>';
  }

  function renderListWindow(title, store, items, options) {
    const opts = options || {};
    const body = opts.customRows || renderListRows(items, store, opts.projectMap || {}, opts.taskCounts || {});
    return '<div class="webpart widget-window">' +
      '<div class="webpart-header"><span>' + escapeHtml(title) + '</span></div>' +
      (opts.showToolbar ? renderListToolbar(opts.toolbarExtra || "") : "") +
      '<div class="list-rows">' + body + '</div>' +
      '</div>';
  }

  function renderListToolbar(extra) {
    return '<div class="list-toolbar"><select id="sortSelect" class="tcombo"><option value="latest">Latest</option><option value="status">Status</option><option value="name">Name</option></select><input id="searchInput" class="tsearch" value="' + escapeHtml(App.state.query) + '" placeholder="Search">' + (extra || "") + '</div>';
  }

  function renderMainWindow(title, detailHtml, selectedItem, options) {
    const opts = options || {};
    return '<div class="webpart detail-pane' + (opts.extraClass ? " " + opts.extraClass : "") + '">' +
      '<div class="webpart-header"><span>' + escapeHtml(title) + '</span>' + (opts.showActions ? '<div class="wh-actions">' + renderDetailActions(selectedItem) + '</div>' : "") + '</div>' +
      detailHtml +
      '</div>';
  }

  function renderEmptyRail() {
    return '<div class="workspace-rail workspace-rail-empty" aria-hidden="true"></div>';
  }

  function renderNotesWindow(notes) {
    const rows = (notes || []).length
      ? notes.map(function (note) {
          return '<a class="list-row" href="#" data-tab="notebook" data-view="notes" data-select-store="notes" data-select-id="' + note.id + '">' +
            '<span class="lr-title">' + escapeHtml(note.title) + '</span>' +
            '<span class="lr-meta"><span class="loz ' + classForStatus(note.status) + '">' + escapeHtml(note.status || "") + '</span><span>' + escapeHtml(formatDate(note.updated_at)) + '</span></span>' +
            '</a>';
        }).join("")
      : '<div class="list-empty">' + t("empty.list") + '</div>';
    return renderListWindow("Notes", "notes", notes, { customRows: rows });
  }

  function renderRelatedTasksWindow(tasks, projectMap, selectedProjectId) {
    const relatedTasks = (tasks || []).filter(function (task) {
      return task.project_id === selectedProjectId;
    }).sort(byLatest);
    const rows = relatedTasks.length
      ? relatedTasks.map(function (task) {
          const projectTitle = task.project_id && projectMap[task.project_id] ? projectMap[task.project_id].title : "No project";
          return '<a class="list-row" href="#" data-tab="projects" data-view="tasks" data-select-store="tasks" data-select-id="' + task.id + '">' +
            '<span class="lr-title">' + escapeHtml(task.title) + '</span>' +
            '<span class="lr-meta"><span>' + escapeHtml(projectTitle) + '</span><span class="loz ' + classForStatus(task.status) + '">' + escapeHtml(task.status || "") + '</span></span>' +
            '</a>';
        }).join("")
      : '<div class="list-empty">' + t("empty.list") + '</div>';
    return renderListWindow("Tasks", "tasks", relatedTasks, { customRows: rows });
  }

  function renderTimelineWindow(tasks, events) {
    const start = App.state.timelineStart || todayYmd();
    const end = App.state.timelineEnd || addMonthsYmd(start, 3);
    const toolbarExtra = '<input id="timelineStart" class="tcombo" type="date" value="' + escapeHtml(start) + '">' +
      '<input id="timelineEnd" class="tcombo" type="date" value="' + escapeHtml(end) + '">';
    return '<div class="webpart detail-pane gantt-panel">' +
      '<div class="webpart-header"><span>' + escapeHtml(getViewMeta(App.state.activeTab, App.state.activeView).label) + '</span></div>' +
      renderListToolbar(toolbarExtra) +
      '<div class="list-rows">' + renderGantt(buildTimelineRows(tasks, events, { start: start, end: end })) + '</div>' +
      '</div>';
  }

  function getMainTitle(selectedItem) {
    if (App.state.mode) return "Editor";
    if (selectedItem && selectedItem.title) return selectedItem.title;
    return getViewMeta(App.state.activeTab, App.state.activeView).label;
  }

  async function renderWorkspace() {
    const tab = App.state.activeTab;
    const view = App.state.activeView;
    const store = getCurrentStore();
    const layout = getWorkspaceLayout(tab, view);
    const [selectedItem, projects, tasks, events, notes, currentItems] = await Promise.all([
      getSelectedItem(),
      DB.all("projects"),
      DB.all("tasks"),
      DB.all("events"),
      DB.all("notes"),
      store ? DB.all(store) : Promise.resolve([]),
    ]);
    const visibleProjects = projects.filter(function (project) { return !isArchivedProject(project); });
    const visibleProjectIds = getVisibleProjectIds(projects);
    const projectMap = {};
    visibleProjects.forEach(function (project) { projectMap[project.id] = project; });
    const visibleTasks = filterItemsForWorkspace(tasks, "tasks", "tasks", { visibleProjectIds: visibleProjectIds, includeArchived: false });
    const visibleEvents = filterItemsForWorkspace(events, "events", "events", { visibleProjectIds: visibleProjectIds, includeArchived: false });
    const visibleNotes = filterItemsForWorkspace(notes, "notes", "notes", { includeArchived: false });
    const taskCounts = {};
    visibleTasks.forEach(function (task) {
      if (task.project_id) taskCounts[task.project_id] = (taskCounts[task.project_id] || 0) + 1;
    });
    const activeItems = filterItemsForWorkspace(currentItems, store, view, {
      visibleProjectIds: visibleProjectIds,
      includeArchived: false,
    });
    const archivedItems = shouldUseArchivedList(tab, view)
      ? filterItemsForWorkspace(currentItems, store, view, {
          visibleProjectIds: visibleProjectIds,
          includeArchived: true,
        })
      : [];
    if (selectedItem && store === "articles") {
      selectedItem._pdf_display_url = await getArticleDisplayPdfUrl(selectedItem);
    }

    const detailStore = App.state.mode ? App.state.selectedStore : store;
    const formRecord = App.state.mode === "create" ? newRecordForStore(detailStore) : selectedItem;
    let detailHtml = '<div class="detail-empty">Select an item to continue.</div>';
    if (layout.timeline) {
      detailHtml = "";
    } else if (App.state.mode && formRecord) {
      detailHtml = renderForm(formRecord, detailStore, visibleProjects);
    } else if (selectedItem) {
      detailHtml = await renderRecordDetail(selectedItem, store, projectMap, taskCounts, visibleTasks);
    }

    const leftRailParts = [];
    const headerLabel = getViewMeta(tab, view).label;
    if (layout.left === "single") {
      leftRailParts.push(renderListWindow(headerLabel, store, activeItems, {
        showToolbar: true,
        projectMap: projectMap,
        taskCounts: taskCounts,
      }));
    } else if (layout.left === "dual") {
      leftRailParts.push(renderListWindow(headerLabel, store, activeItems, {
        showToolbar: true,
        projectMap: projectMap,
        taskCounts: taskCounts,
      }));
      leftRailParts.push(renderListWindow(headerLabel + " Archived", store, archivedItems, {
        projectMap: projectMap,
        taskCounts: taskCounts,
      }));
    }

    let rightRailHtml = "";
    if (layout.right === "project") {
      if (!App.state.mode && selectedItem && store === "projects" && !isArchivedProject(selectedItem)) {
        rightRailHtml = '<div class="workspace-rail workspace-right-rail">' +
          renderRelatedTasksWindow(visibleTasks, projectMap, selectedItem.id) +
          renderNotesWindow(visibleNotes) +
          '</div>';
      } else {
        rightRailHtml = renderEmptyRail();
      }
    } else if (layout.right === "notes") {
      if (App.state.mode) rightRailHtml = renderEmptyRail();
      else rightRailHtml = '<div class="workspace-rail workspace-right-rail">' + renderNotesWindow(visibleNotes) + '</div>';
    }

    const shellClass = [
      "workspace-shell",
      layout.left !== "none" ? "has-left-rail" : "no-left-rail",
      layout.right !== "none" ? "has-right-rail" : "no-right-rail",
    ].join(" ");

    let frameHtml = "";
    if (layout.timeline) {
      frameHtml = '<div class="workspace-frame timeline-frame">' + renderTimelineWindow(visibleTasks, visibleEvents) + '</div>';
    } else {
      frameHtml = '<div class="' + shellClass + '">' +
        (layout.left !== "none" ? '<div class="workspace-rail workspace-left-rail">' + leftRailParts.join("") + '</div>' : "") +
        renderMainWindow(getMainTitle(selectedItem), detailHtml, selectedItem, { showActions: !App.state.mode && !!selectedItem }) +
        rightRailHtml +
        '</div>';
    }

    return '<div class="project-workspace-shell">' +
      renderWorkspaceSectionTabs() +
      frameHtml +
      '</div>';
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
