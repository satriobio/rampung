"use strict";

  function renderListRows(items, store, projectsMap, taskCounts) {
    if (!items.length) return '<div class="list-empty">' + t("empty.list") + '</div>';
    return items.map(function (item) {
      let meta = "";
      if (item.project_id && projectsMap[item.project_id]) meta += escapeHtml(projectsMap[item.project_id].title) + " ";
      if (store === "projects") meta += '<span>' + ((taskCounts && taskCounts[item.id]) || 0) + ' tasks</span> ';
      if (item.authors) meta += escapeHtml(item.authors) + " ";
      if (item.kind) meta += escapeHtml(item.kind) + " ";
      if (item.status) meta += '<span class="loz ' + classForStatus(item.status) + '">' + escapeHtml(item.status) + "</span>";
      return '<a class="list-row' + (App.state.selectedId === item.id ? " sel" : "") + '" href="#" data-select-store="' + store + '" data-select-id="' + item.id + '">' +
        '<span class="lr-title">' + escapeHtml(item.title) + "</span>" +
        '<span class="lr-meta">' + meta + "</span></a>";
    }).join("");
  }

  function renderForm(record, store, projects) {
    const tags = (record.tags || []).join(", ");
    const commonTop = '<div class="ff"><label>Title</label><input name="title" value="' + escapeHtml(record.title) + '" required></div>';
    const projectOptions = ['<option value="">No project</option>'].concat(projects.map(function (project) {
      return '<option value="' + project.id + '"' + (record.project_id === project.id ? " selected" : "") + ">" + escapeHtml(project.title) + "</option>";
    })).join("");
    let fields = commonTop;
    if (store === "projects") {
      fields += '<div class="ff"><label>Status</label><select name="status">' + selectOptions(["active", "planned", "on_hold", "archived"], record.status) + "</select></div>";
    }
    if (store === "tasks") {
      fields += '<div class="ff-row"><div class="ff"><label>Status</label><select name="status">' + selectOptions(["open", "in_progress", "done", "blocked"], record.status) + '</select></div><div class="ff"><label>Project</label><select name="project_id">' + projectOptions + "</select></div></div>";
      fields += '<div class="ff-row"><div class="ff"><label>Start</label><input type="date" name="start_at" value="' + escapeHtml(record.start_at || "") + '"></div><div class="ff"><label>Due</label><input type="date" name="due_at" value="' + escapeHtml(record.due_at || "") + '"></div></div>';
    }
    if (store === "events") {
      fields += '<div class="ff-row"><div class="ff"><label>Status</label><select name="status">' + selectOptions(["scheduled", "completed", "cancelled"], record.status) + '</select></div><div class="ff"><label>Project</label><select name="project_id">' + projectOptions + "</select></div></div>";
      fields += '<div class="ff-row"><div class="ff"><label>Start</label><input type="date" name="start_at" value="' + escapeHtml(record.start_at || "") + '"></div><div class="ff"><label>End</label><input type="date" name="end_at" value="' + escapeHtml(record.end_at || "") + '"></div></div>';
    }
    if (["notes", "results", "decisions"].includes(store)) {
      fields += '<div class="ff"><label>Status</label><select name="status">' + selectOptions(["draft", "final", "archived"], record.status) + "</select></div>";
    }
    if (["media"].includes(store)) {
      fields += '<div class="ff-row"><div class="ff"><label>Status</label><select name="status">' + selectOptions(["queued", "completed", "archived"], record.status) + '</select></div><div class="ff"><label>URL / File Ref</label><input name="url" value="' + escapeHtml(record.url || "") + '"></div></div>';
    }
    if (store === "articles") {
      fields += '<div class="ff-row"><div class="ff"><label>Authors</label><input name="authors" value="' + escapeHtml(record.authors || "") + '"></div><div class="ff"><label>Year</label><input name="year" value="' + escapeHtml(record.year || "") + '"></div></div>';
      fields += '<div class="ff-row"><div class="ff"><label>Status</label><select name="status">' + selectOptions(["queued", "skimmed", "read", "archived"], record.status) + '</select></div><div class="ff"><label>URL</label><input name="url" value="' + escapeHtml(record.url || "") + '"></div></div>';
      fields += '<div class="ff"><label>Embedded PDF URL</label><input name="manual_pdf_url" value="' + escapeHtml(record.manual_pdf_url || "") + '" placeholder="https://.../paper.pdf"></div>';
    }
    if (store === "inbox_entries") {
      fields += '<div class="ff-row"><div class="ff"><label>Kind</label><select name="kind">' + selectOptions(["synthesis", "recommendation", "review"], record.kind || "synthesis") + '</select></div><div class="ff"><label>Status</label><select name="status">' + selectOptions(["open", "archived"], record.status) + "</select></div></div>";
    }
    if (store === "chat_sessions") {
      fields += '<div class="ff"><label>Status</label><select name="status">' + selectOptions(["open", "archived"], record.status) + "</select></div>";
    }
    if (store !== "chat_sessions") {
      fields += '<div class="ff"><label>Tags</label><input name="tags" value="' + escapeHtml(tags) + '"></div>';
      fields += '<div class="ff"><label>Body</label><textarea name="body">' + escapeHtml(record.body || "") + "</textarea></div>";
    }
    return '<form id="recordForm" data-store="' + store + '" data-record-id="' + escapeHtml(record.id) + '">' +
      '<div class="form-body">' + fields +
      '<div class="wh-actions"><button class="tbtn primary" type="submit">' + t("action.save") + '</button><button class="tbtn" type="button" data-action="cancel_edit">' + t("action.cancel") + '</button></div></div></form>';
  }

  function selectOptions(options, selected) {
    return options.map(function (option) {
      return '<option value="' + option + '"' + (option === selected ? " selected" : "") + ">" + option + "</option>";
    }).join("");
  }

  function renderRecordDetail(item, store, projectMap, taskCounts, tasks) {
    if (store === "chat_sessions") return renderChatDetail(item);
    const meta = [];
    if (item.status) meta.push('<span class="loz ' + classForStatus(item.status) + '">' + escapeHtml(item.status) + "</span>");
    if (item.kind) meta.push("<span>" + escapeHtml(item.kind) + "</span>");
    if (item.authors) meta.push("<span>" + escapeHtml(item.authors) + "</span>");
    if (item.project_id && projectMap[item.project_id]) meta.push("<span>" + escapeHtml(projectMap[item.project_id].title) + "</span>");
    meta.push("<span>Updated " + escapeHtml(formatDate(item.updated_at)) + "</span>");
    let extra = "";
    if (store === "projects") {
      const linkedTasks = (tasks || []).filter(function (task) {
        return task.project_id === item.id && projectMap[item.id];
      }).sort(byLatest);
      extra = '<div class="page-body" style="padding-top:0;"><div class="section-heading">Tasks</div>' +
        (linkedTasks.length
          ? linkedTasks.map(function (task) {
              return '<div class="recent-row"><a href="#" data-tab="projects" data-view="tasks" data-select-store="tasks" data-select-id="' + task.id + '">' + escapeHtml(task.title) + '</a><span class="rr-date">' + escapeHtml(task.status || "") + '</span></div>';
            }).join("")
          : '<div class="detail-empty">No visible tasks for this project.</div>') +
        '</div>';
      meta.push("<span>" + (((taskCounts && taskCounts[item.id]) || 0)) + " tasks</span>");
    }
    if (store === "articles") {
      const pdfSrc = item._pdf_display_url || item.manual_pdf_url || item.pdf_url || item.url || "";
      if (pdfSrc) {
        extra = '<div class="page-body" style="padding-top:0;"><div class="ff" style="margin-bottom:0;"><label>Open PDF</label><div style="height:420px;border:1px solid #9a9a9a;background:#f6f6f6;"><iframe src="' + escapeHtml(pdfSrc) + '" style="width:100%;height:100%;border:0;" loading="lazy"></iframe></div></div></div>';
      }
    }
    return '<div class="page-head"><h1>' + escapeHtml(item.title) + "</h1><div class=\"ph-meta\">" + meta.join("") + "</div></div>" +
      '<div class="page-body"><p>' + bodyToHtml(item.body || "") + "</p></div>" + extra;
  }

