"use strict";

  async function handleRibbonAction(action) {
    switch (action) {
      case "refresh":
        return renderApp();
      case "compact_mode":
        App.state.compact = !App.state.compact;
        return renderApp();
      case "toggle_cascade":
        App.state.cascadeView = !App.state.cascadeView;
        return renderApp();
      case "toggle_assistant":
        setPluginEnabled("pet", !isPluginEnabled("pet"));
        return renderApp();
      case "export_snapshot":
      case "backup_snapshot":
        return exportSnapshot();
      case "import_snapshot":
        return document.getElementById("snapshotInput").click();
      case "export_csv":
        return exportCsv();
      case "export_current":
        return exportCurrentJson();
      case "export_json_current":
        return exportCurrentJson();
      case "export_markdown":
        return exportMarkdown();
      case "export_bibtex":
        return exportBibtex();
      case "export_ris":
      case "add_bibtex":
      case "add_rss":
      case "voice_to_note":
      case "image_to_note":
      case "pdf_to_note":
      case "prompt_builder":
      case "mcp_server":
        return alert("This command is stubbed for now.");
      case "import_library":
      case "add_url":
        return runSimpleUrlImport();
      case "magic_import":
        return runMagicImport();
      case "add_file":
        return runAddFile();
      case "new_project":
        switchTab("projects"); App.state.activeView = "projects"; return openCreateForStore("projects"), renderApp();
      case "new_task":
        switchTab("projects"); App.state.activeView = "tasks"; return openCreateForStore("tasks"), renderApp();
      case "new_event":
        switchTab("projects"); App.state.activeView = "events"; return openCreateForStore("events"), renderApp();
      case "new_note":
        switchTab("notebook"); App.state.activeView = "notes"; return openCreateForStore("notes"), renderApp();
      case "new_result":
        switchTab("notebook"); App.state.activeView = "results"; return openCreateForStore("results"), renderApp();
      case "new_decision":
        switchTab("notebook"); App.state.activeView = "decisions"; return openCreateForStore("decisions"), renderApp();
      case "new_chat":
        if (!isPluginEnabled("llm")) return;
        switchTab("llm"); App.state.activeView = "chat"; return openCreateForStore("chat_sessions"), renderApp();
      case "talk_chat":
        if (!isPluginEnabled("llm")) return;
        switchTab("llm"); App.state.activeView = "chat"; return renderApp();
      case "new_inbox_entry":
        if (!isPluginEnabled("llm")) return;
        switchTab("llm"); App.state.activeView = "synthesis"; return openCreateForStore("inbox_entries"), renderApp();
      case "edit_selected":
      case "rename_session":
        if (App.state.selectedStore && App.state.selectedId) {
          App.state.mode = "edit";
          return renderApp();
        }
        return;
      case "delete_selected":
        return deleteSelected();
      case "archive_selected":
      case "archive_session":
        return archiveSelected();
      case "duplicate_selected":
        return duplicateSelected();
      case "mark_draft":
        return updateSelectedStatus("draft");
      case "mark_final":
        return updateSelectedStatus("final");
      case "weekly_summary":
        return synthesizeInbox("Weekly Summary", "synthesis");
      case "project_review":
        return synthesizeInbox("Project Review", "synthesis");
      case "reading_digest":
        return synthesizeInbox("Reading Digest", "synthesis");
      case "clear_session":
        return clearSelectedChat();
      case "set_status":
      case "add_tag":
        return alert("Use the edit form for this phase.");
      default:
        break;
    }
    App.state.selectedId = null;
    App.state.mode = null;
    App.state.selectedStore = viewToStore(App.state.activeTab, App.state.activeView);
    return renderApp();
  }

  async function deleteSelected() {
    if (!App.state.selectedStore || !App.state.selectedId) return;
    if (!window.confirm("Delete this item?")) return;
    await DB.delete(App.state.selectedStore, App.state.selectedId);
    if (App.state.selectedStore === "chat_sessions") {
      const messages = await DB.all("chat_messages");
      const deleteOps = messages.filter(function (message) { return message.session_id === App.state.selectedId; }).map(function (message) {
        return DB.delete("chat_messages", message.id);
      });
      await Promise.all(deleteOps);
    }
    App.state.selectedId = null;
    App.state.mode = null;
    return renderApp();
  }

  async function archiveSelected() {
    const item = await getSelectedItem();
    if (!item) return;
    item.status = "archived";
    item.updated_at = nowIso();
    await DB.put(App.state.selectedStore, item);
    if (App.state.selectedStore === "projects") {
      const [tasks, events] = await Promise.all([DB.all("tasks"), DB.all("events")]);
      await Promise.all(tasks.filter(function (task) {
        return task.project_id === item.id;
      }).map(function (task) {
        task.status = "archived";
        task.updated_at = nowIso();
        return DB.put("tasks", task);
      }).concat(events.filter(function (event) {
        return event.project_id === item.id;
      }).map(function (event) {
        event.status = "archived";
        event.updated_at = nowIso();
        return DB.put("events", event);
      })));
    }
    return renderApp();
  }

  async function duplicateSelected() {
    const item = await getSelectedItem();
    if (!item) return;
    const copy = Object.assign({}, item, {
      id: uid(App.state.selectedStore),
      title: item.title + " Copy",
      created_at: nowIso(),
      updated_at: nowIso(),
    });
    await DB.put(App.state.selectedStore, copy);
    App.state.selectedId = copy.id;
    return renderApp();
  }

  async function updateSelectedStatus(status) {
    const item = await getSelectedItem();
    if (!item) return;
    item.status = status;
    item.updated_at = nowIso();
    await DB.put(App.state.selectedStore, item);
    return renderApp();
  }

  async function synthesizeInbox(title, kind) {
    if (!isPluginEnabled("llm")) return;
    const record = seedRecord("inbox_entries", {
      title: title,
      body: "Static synthesis placeholder. Real LLM integration is not enabled in this build.",
      kind: kind,
      status: "open",
      tags: ["generated"],
    });
    await DB.put("inbox_entries", record);
    switchTab("llm");
    App.state.activeView = "synthesis";
    App.state.selectedStore = "inbox_entries";
    App.state.selectedId = record.id;
    return renderApp();
  }

  async function clearSelectedChat() {
    const session = await getSelectedItem();
    if (!session) return;
    if (!window.confirm("Clear all messages in this session?")) return;
    const messages = await DB.all("chat_messages");
    const ops = messages.filter(function (message) { return message.session_id === session.id; }).map(function (message) {
      return DB.delete("chat_messages", message.id);
    });
    await Promise.all(ops);
    return renderApp();
  }

  async function handleRecordSave(form) {
    const store = form.getAttribute("data-store");
    const recordId = form.getAttribute("data-record-id");
    const source = App.state.mode === "edit" ? await DB.get(store, recordId) : newRecordForStore(store);
    const data = new FormData(form);
    source.title = String(data.get("title") || "").trim();
    source.body = String(data.get("body") || "").trim();
    source.status = String(data.get("status") || source.status || "").trim();
    source.tags = String(data.get("tags") || "").split(",").map(function (part) { return part.trim(); }).filter(Boolean);
    source.updated_at = nowIso();
    if ("project_id" in source || data.has("project_id")) source.project_id = String(data.get("project_id") || "");
    if (data.has("start_at")) source.start_at = String(data.get("start_at") || "");
    if (data.has("due_at")) source.due_at = String(data.get("due_at") || "");
    if (data.has("end_at")) source.end_at = String(data.get("end_at") || "");
    if (data.has("url")) source.url = String(data.get("url") || "");
    if (data.has("manual_pdf_url")) source.manual_pdf_url = String(data.get("manual_pdf_url") || "");
    if (data.has("authors")) source.authors = String(data.get("authors") || "");
    if (data.has("year")) source.year = String(data.get("year") || "");
    if (data.has("kind")) source.kind = String(data.get("kind") || "");
    await DB.put(store, source);
    App.state.mode = null;
    App.state.selectedStore = store;
    App.state.selectedId = source.id;
    return renderApp();
  }

  function getLlmConfig() {
    return {
      url: (localStorage.getItem("kb2010.llm.url") || "").trim(),
      key: (localStorage.getItem("kb2010.llm.key") || "").trim(),
      model: (localStorage.getItem("kb2010.llm.model") || "").trim(),
      system: (localStorage.getItem("kb2010.llm.system") || "").trim(),
    };
  }

  function isLlmConfigured() {
    const cfg = getLlmConfig();
    return !!(cfg.url && cfg.key);
  }

  async function streamLlmResponse(sessionId) {
    const cfg = getLlmConfig();
    const history = (await DB.all("chat_messages"))
      .filter(function (m) { return m.session_id === sessionId; })
      .sort(byLatest).reverse();

    const apiMsgs = history.map(function (m) {
      return { role: m.role === "assistant" ? "assistant" : "user", content: m.body };
    });

    const isAnthropic = cfg.url.includes("anthropic");
    let fetchUrl, headers, payload;

    if (isAnthropic) {
      fetchUrl = cfg.url.replace(/\/$/, "").replace(/\/messages$/, "") + "/messages";
      headers = {
        "Content-Type": "application/json",
        "x-api-key": cfg.key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-allow-browser": "true",
      };
      payload = { model: cfg.model || "claude-sonnet-4-6", max_tokens: 4096, messages: apiMsgs, stream: true };
      if (cfg.system) payload.system = cfg.system;
    } else {
      fetchUrl = cfg.url.replace(/\/$/, "") + "/chat/completions";
      const openAiMsgs = cfg.system ? [{ role: "system", content: cfg.system }].concat(apiMsgs) : apiMsgs;
      headers = { "Content-Type": "application/json", "Authorization": "Bearer " + cfg.key };
      payload = { model: cfg.model || "gpt-4o", messages: openAiMsgs, stream: true };
    }

    const resp = await fetch(fetchUrl, { method: "POST", headers: headers, body: JSON.stringify(payload) });
    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error("HTTP " + resp.status + " — " + errText.slice(0, 300));
    }

    const reader = resp.body.getReader();
    const dec = new TextDecoder();
    let buf = "", full = "";

    function patchBubble(text) {
      const el = document.getElementById("llm-stream-bubble");
      if (el) {
        el.innerHTML = text
          ? text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>")
          : '<span class="llm-dot"></span><span class="llm-dot"></span><span class="llm-dot"></span>';
        const sc = document.querySelector(".chat-scroll");
        if (sc) sc.scrollTop = sc.scrollHeight;
      }
    }

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (data === "[DONE]") continue;
        try {
          const parsed = JSON.parse(data);
          let token = "";
          if (isAnthropic) {
            if (parsed.type === "content_block_delta" && parsed.delta) token = parsed.delta.text || "";
          } else {
            token = (parsed.choices && parsed.choices[0] && parsed.choices[0].delta && parsed.choices[0].delta.content) || "";
          }
          if (token) { full += token; patchBubble(full); }
        } catch (_) {}
      }
    }
    return full || "(empty response)";
  }

  function isConfirmText(text) {
    return /^(yes|y|ok|okay|confirm|do it|run it|proceed)$/i.test(String(text || "").trim());
  }

  function isCancelText(text) {
    return /^(no|n|cancel|stop|never mind|nevermind)$/i.test(String(text || "").trim());
  }

  function parseNaturalDueDate(text) {
    const value = String(text || "");
    const today = new Date();
    if (/\btomorrow\b/i.test(value)) {
      const d = new Date(today);
      d.setDate(d.getDate() + 1);
      return d.toISOString().slice(0, 10);
    }
    if (/\btoday\b/i.test(value)) {
      return today.toISOString().slice(0, 10);
    }
    const explicit = value.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
    return explicit ? explicit[1] : "";
  }

  function cleanTaskTitle(text) {
    return String(text || "")
      .replace(/^(create|add|make)\s+(a\s+)?task\s*/i, "")
      .replace(/\s+(for|by|due)\s+(today|tomorrow|\d{4}-\d{2}-\d{2}).*$/i, "")
      .replace(/^[:\-]\s*/, "")
      .trim();
  }

  function cleanNoteTitle(text) {
    return String(text || "")
      .replace(/^(create|add|make)\s+(a\s+)?note\s*/i, "")
      .replace(/^[:\-]\s*/, "")
      .trim();
  }

  function parseChatAppAction(text) {
    const input = String(text || "").trim();
    if (!input) return null;
    if (/^(show|list|what are|what's|read)\s+(my\s+)?(article|articles|library)\b/i.test(input)) {
      return { kind: "read", tool: "list_articles", args: {} };
    }
    if (/^(show|list|what are|what's|read)\s+(my\s+)?tasks?\b/i.test(input)) {
      return { kind: "read", tool: "list_tasks", args: {} };
    }
    if (/^(show|list)\s+(my\s+)?notes?\b/i.test(input)) {
      return { kind: "read", tool: "list_notes", args: {} };
    }
    if (/^(create|add|make)\s+(a\s+)?task\b/i.test(input)) {
      const title = cleanTaskTitle(input);
      return { kind: "write", tool: "create_task", args: { title: title || "New Task", due_at: parseNaturalDueDate(input), content: "" } };
    }
    if (/^(create|add|make)\s+(a\s+)?note\b/i.test(input)) {
      const title = cleanNoteTitle(input);
      return { kind: "write", tool: "create_note", args: { title: title || "New Note", body: "" } };
    }
    if (/^(add|import|save)\s+.+\b(article|paper|doi)\b/i.test(input) || /10\.\d{4,9}\//i.test(input) || /\/articles\/[a-z0-9-]+/i.test(input)) {
      return { kind: "write", tool: "magic_import_article", args: { input: input } };
    }
    return null;
  }

  function describeChatAction(action) {
    if (!action) return "";
    if (action.tool === "create_task") {
      return 'Create task "' + (action.args.title || "New Task") + '"' + (action.args.due_at ? " due " + action.args.due_at : "");
    }
    if (action.tool === "create_note") {
      return 'Create note "' + (action.args.title || "New Note") + '"';
    }
    if (action.tool === "magic_import_article") {
      return 'Import article metadata from "' + String(action.args.input || "").slice(0, 140) + '"';
    }
    return action.tool;
  }

  async function executeChatReadTool(action) {
    if (action.tool === "list_articles") {
      const items = (await DB.all("articles")).sort(byLatest).slice(0, 8);
      if (!items.length) return "No articles in the library.";
      return "Articles:\n" + items.map(function (item) {
        return "- " + item.title + (item.year ? " (" + item.year + ")" : "");
      }).join("\n");
    }
    if (action.tool === "list_tasks") {
      const items = (await DB.all("tasks")).sort(byLatest).slice(0, 8);
      if (!items.length) return "No tasks found.";
      return "Tasks:\n" + items.map(function (item) {
        return "- " + item.title + (item.status ? " [" + item.status + "]" : "") + (item.due_at ? " due " + item.due_at : "");
      }).join("\n");
    }
    if (action.tool === "list_notes") {
      const items = (await DB.all("notes")).sort(byLatest).slice(0, 8);
      if (!items.length) return "No notes found.";
      return "Notes:\n" + items.map(function (item) { return "- " + item.title; }).join("\n");
    }
    return "That read action is not implemented.";
  }

  async function executeChatWriteTool(action) {
    if (action.tool === "create_task") {
      const record = seedRecord("tasks", {
        title: action.args.title || "New Task",
        body: action.args.content || "",
        status: "open",
        due_at: action.args.due_at || "",
      });
      await DB.put("tasks", record);
      return 'Created task "' + record.title + '"' + (record.due_at ? " due " + record.due_at : "") + ".";
    }
    if (action.tool === "create_note") {
      const record = seedRecord("notes", {
        title: action.args.title || "New Note",
        body: action.args.body || "",
        status: "draft",
      });
      await DB.put("notes", record);
      return 'Created note "' + record.title + '".';
    }
    if (action.tool === "magic_import_article") {
      await runMagicImport(action.args.input);
      return "Article import requested.";
    }
    return "That write action is not implemented.";
  }

  async function appendAssistantChatMessage(session, text) {
    const msg = seedRecord("chat_messages", {
      session_id: session.id,
      role: "assistant",
      body: text,
      created_at: nowIso(),
      updated_at: nowIso(),
    });
    session.updated_at = nowIso();
    await Promise.all([DB.put("chat_messages", msg), DB.put("chat_sessions", session)]);
  }

  async function handleChatMessage(form) {
    if (form.dataset.sending === "1") return;
    const sessionId = form.getAttribute("data-session-id");
    const body = String(new FormData(form).get("body") || "").trim();
    if (!body) return;

    form.dataset.sending = "1";
    const btn = form.querySelector("[type=submit]");
    if (btn) btn.disabled = true;
    form.reset();

    const created = nowIso();
    const userMsg = seedRecord("chat_messages", { session_id: sessionId, role: "user", body: body, created_at: created, updated_at: created });
    const session = await DB.get("chat_sessions", sessionId);
    session.updated_at = nowIso();
    await Promise.all([DB.put("chat_messages", userMsg), DB.put("chat_sessions", session)]);

    if (session.pending_action) {
      if (isConfirmText(body)) {
        const resultText = await executeChatWriteTool(session.pending_action);
        session.pending_action = null;
        await DB.put("chat_sessions", session);
        await appendAssistantChatMessage(session, resultText);
        form.dataset.sending = "0";
        if (btn) btn.disabled = false;
        return renderApp();
      }
      if (isCancelText(body)) {
        session.pending_action = null;
        await DB.put("chat_sessions", session);
        await appendAssistantChatMessage(session, "Cancelled.");
        form.dataset.sending = "0";
        if (btn) btn.disabled = false;
        return renderApp();
      }
      await appendAssistantChatMessage(session, 'A write action is waiting for confirmation: ' + describeChatAction(session.pending_action) + '. Reply "yes" to run it or "cancel" to discard it.');
      form.dataset.sending = "0";
      if (btn) btn.disabled = false;
      return renderApp();
    }

    const appAction = parseChatAppAction(body);
    if (appAction) {
      if (appAction.kind === "read") {
        const result = await executeChatReadTool(appAction);
        await appendAssistantChatMessage(session, result);
      } else {
        session.pending_action = appAction;
        await DB.put("chat_sessions", session);
        await appendAssistantChatMessage(session, 'Proposed action: ' + describeChatAction(appAction) + '. Reply "yes" to confirm or "cancel" to discard.');
      }
      form.dataset.sending = "0";
      if (btn) btn.disabled = false;
      return renderApp();
    }

    if (!isLlmConfigured()) {
      const noConfig = seedRecord("chat_messages", { session_id: sessionId, role: "assistant", body: "LLM not configured. Go to File → Options → LLM Provider.", created_at: nowIso(), updated_at: nowIso() });
      await DB.put("chat_messages", noConfig);
      form.dataset.sending = "0";
      if (btn) btn.disabled = false;
      return renderApp();
    }

    const scroll = document.querySelector(".chat-scroll");
    if (scroll) {
      const nowStr = escapeHtml(formatChatTime(new Date().toISOString()));
      const userBubble = document.createElement("div");
      userBubble.className = "chat-msg user";
      userBubble.innerHTML = '<div class="chat-msg-hd"><span class="chat-msg-name">' + escapeHtml(t("chat.you")) + '</span><span class="chat-msg-ts">' + nowStr + '</span></div>' +
        '<div class="chat-msg-text">' + escapeHtml(body).replace(/\n/g, "<br>") + '</div>';
      const streamBubble = document.createElement("div");
      streamBubble.className = "chat-msg assistant";
      streamBubble.innerHTML = '<div class="chat-msg-hd"><span class="chat-msg-name">' + escapeHtml(t("chat.assistant")) + '</span><span class="chat-msg-ts">' + nowStr + '</span></div>' +
        '<div class="chat-msg-text" id="llm-stream-bubble"><span class="llm-dot"></span><span class="llm-dot"></span><span class="llm-dot"></span></div>';
      scroll.appendChild(userBubble);
      scroll.appendChild(streamBubble);
      scroll.scrollTop = scroll.scrollHeight;
    }

    let responseText = "";
    try {
      responseText = await streamLlmResponse(sessionId);
    } catch (err) {
      responseText = "Error: " + err.message;
    }

    const assistantMsg = seedRecord("chat_messages", { session_id: sessionId, role: "assistant", body: responseText, created_at: nowIso(), updated_at: nowIso() });
    session.updated_at = nowIso();
    await Promise.all([DB.put("chat_messages", assistantMsg), DB.put("chat_sessions", session)]);
    form.dataset.sending = "0";
    if (btn) btn.disabled = false;
    return renderApp();
  }

  function bindEvents() {
    document.addEventListener("click", function (event) {
      const fileAction = event.target.closest("[data-file-action]");
      if (fileAction) {
        event.preventDefault();
        const value = fileAction.getAttribute("data-file-action");
        if (value === "new") {
          const name = window.prompt("Database name", "Knowledge Base");
          if (name) {
            const workspaceId = uid("db");
            touchWorkspaceRecord(workspaceId, name);
            setWorkspaceHash(workspaceId);
          }
          return;
        }
        if (value === "open") {
          window.location.hash = "";
          return;
        }
        if (value === "options") {
          switchTab("home");
          App.state.activeView = "options";
          renderApp();
          return;
        }
        if (value === "about") {
          App.state.showSplash = true;
          renderApp();
          return;
        }
      }
      const launcherAction = event.target.closest("[data-launcher-action]");
      if (launcherAction) {
        event.preventDefault();
        const value = launcherAction.getAttribute("data-launcher-action");
        if (value === "new") {
          const name = window.prompt("Database name", "Knowledge Base");
          if (name) {
            const workspaceId = uid("db");
            touchWorkspaceRecord(workspaceId, name);
            setWorkspaceHash(workspaceId);
          }
          return;
        }
        if (value === "import") {
          document.getElementById("snapshotInput").click();
          return;
        }
      }
      const workspaceOpen = event.target.closest("[data-workspace-open]");
      if (workspaceOpen) {
        event.preventDefault();
        App.state.selectedId = workspaceOpen.getAttribute("data-workspace-open");
        setWorkspaceHash(workspaceOpen.getAttribute("data-workspace-open"));
        return;
      }
      const workspaceDelete = event.target.closest("[data-workspace-delete]");
      if (workspaceDelete) {
        event.preventDefault();
        const workspaceId = workspaceDelete.getAttribute("data-workspace-delete");
        const items = getWorkspaceRegistry();
        const found = items.find(function (item) { return item.id === workspaceId; });
        if (!window.confirm('Delete database "' + (found ? found.name : workspaceId) + '"? This removes the IndexedDB workspace from this browser.')) return;
        deleteWorkspaceDatabase(workspaceId).then(function () {
          saveWorkspaceRegistry(items.filter(function (item) { return item.id !== workspaceId; }));
          App.state.selectedId = null;
          renderLauncher();
        }).catch(function (error) {
          alert("Database delete failed: " + error.message);
        });
        return;
      }
      const tab = event.target.closest("[data-tab]");
      if (tab) {
        event.preventDefault();
        switchTab(tab.getAttribute("data-tab"));
        if (tab.getAttribute("data-view")) App.state.activeView = tab.getAttribute("data-view");
        if (tab.getAttribute("data-select-store")) {
          App.state.selectedStore = tab.getAttribute("data-select-store");
          App.state.selectedId = tab.getAttribute("data-select-id");
        }
        renderApp();
        return;
      }
      const view = event.target.closest("[data-view]");
      if (view && !view.hasAttribute("data-tab")) {
        event.preventDefault();
        App.state.activeView = view.getAttribute("data-view");
        App.state.selectedStore = viewToStore(App.state.activeTab, App.state.activeView);
        App.state.selectedId = null;
        App.state.mode = null;
        renderApp();
        return;
      }
      const select = event.target.closest("[data-select-id]");
      if (select && !select.hasAttribute("data-tab")) {
        event.preventDefault();
        App.state.selectedStore = select.getAttribute("data-select-store");
        App.state.selectedId = select.getAttribute("data-select-id");
        App.state.mode = null;
        renderApp();
        return;
      }
      const optNav = event.target.closest("[data-options-nav]");
      if (optNav) {
        event.preventDefault();
        App.state.optionsSection = optNav.getAttribute("data-options-nav");
        renderApp();
        return;
      }
      const storageAction = event.target.closest("[data-storage-action]");
      if (storageAction) {
        event.preventDefault();
        if (storageAction.getAttribute("data-storage-action") === "choose-local-dir") {
          chooseLocalStorageDir().then(function (result) {
            App.state.pendingStorageHandle = result.handle;
            App.state.pendingStorageLabel = result.label;
            renderApp();
          }).catch(function (error) {
            alert(error.message);
          });
        }
        return;
      }
      const action = event.target.closest("[data-action]");
      if (action) {
        event.preventDefault();
        if (action.getAttribute("data-action") === "cancel_edit") {
          App.state.mode = null;
          renderApp();
          return;
        }
        handleRibbonAction(action.getAttribute("data-action"));
        return;
      }
      if (event.target.id === "splashClose") {
        localStorage.setItem(STORAGE_KEYS.splash, "true");
        App.state.showSplash = false;
        renderApp();
      }
    });

    document.addEventListener("change", function (event) {
      if (event.target.id === "sortSelect") {
        App.state.sort = event.target.value;
        renderApp();
        return;
      }
      if (event.target.id === "timelineStart") {
        App.state.timelineStart = event.target.value || todayYmd();
        if (!App.state.timelineEnd || App.state.timelineEnd < App.state.timelineStart) {
          App.state.timelineEnd = addMonthsYmd(App.state.timelineStart, 3);
        }
        renderApp();
        return;
      }
      if (event.target.id === "timelineEnd") {
        App.state.timelineEnd = event.target.value || addMonthsYmd(App.state.timelineStart || todayYmd(), 3);
        renderApp();
        return;
      }
      if (event.target.id === "themeSelect") {
        App.state.theme = event.target.value;
        renderApp();
        return;
      }
      if (event.target.id === "langSelect") {
        App.state.lang = event.target.value;
        localStorage.setItem(STORAGE_KEYS.lang, event.target.value);
        renderApp();
        return;
      }
      if (event.target.id === "snapshotInput" && event.target.files && event.target.files[0]) {
        importSnapshot(event.target.files[0]).then(function () {
          if (!App.state.workspaceId) {
            const workspaceId = uid("db");
            touchWorkspaceRecord(workspaceId, "Imported Database");
            setWorkspaceHash(workspaceId);
            return;
          }
          App.state.selectedStore = null;
          App.state.selectedId = null;
          App.state.mode = null;
          renderApp();
        }).catch(function (error) {
          alert("Snapshot import failed: " + error.message);
        }).finally(function () {
          event.target.value = "";
        });
      }
      if (event.target.id === "libraryFileInput" && event.target.files && event.target.files[0]) {
        importSelectedLocalFile(event.target.files[0]).catch(function (error) {
          alert("File import failed: " + error.message);
        }).finally(function () {
          event.target.value = "";
        });
      }
    });

    document.addEventListener("input", function (event) {
      if (event.target.id === "searchInput") {
        App.state.query = event.target.value;
        renderApp();
      }
    });

    document.addEventListener("keydown", function (event) {
      if (event.target.classList.contains("chat-input") && event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        const form = event.target.closest("form");
        if (form) form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
        return;
      }
      const form = event.target.closest("form");
      if (!form || !["recordForm", "optionsForm"].includes(form.id) || event.key !== "Enter") return;
      if (event.target.tagName === "TEXTAREA") {
        if (!(event.ctrlKey || event.metaKey)) return;
      } else if (event.target.tagName === "BUTTON") {
        return;
      }
      event.preventDefault();
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    document.addEventListener("submit", async function (event) {
      if (event.target.id === "optionsForm") {
        event.preventDefault();
        const data = new FormData(event.target);
        if (data.get("theme") !== null) App.state.theme = String(data.get("theme") || "classic");
        if (App.state.pendingStorageHandle) {
          await saveLocalStorageDir(App.state.pendingStorageHandle, App.state.pendingStorageLabel);
          App.state.storageLocalLabel = App.state.pendingStorageLabel;
          App.state.pendingStorageHandle = null;
          App.state.pendingStorageLabel = "";
        }
        setStorageConfig({
          backend: String(data.get("storage_backend") || "browser"),
          s3Endpoint: String(data.get("storage_s3_endpoint") || ""),
          s3Bucket: String(data.get("storage_s3_bucket") || ""),
          s3Region: String(data.get("storage_s3_region") || ""),
          s3AccessKey: String(data.get("storage_s3_access_key") || ""),
          s3SecretKey: String(data.get("storage_s3_secret_key") || ""),
        });
        if (data.get("provider_url") !== null) localStorage.setItem("kb2010.llm.url", String(data.get("provider_url") || ""));
        if (data.get("provider_key") !== null) localStorage.setItem("kb2010.llm.key", String(data.get("provider_key") || ""));
        if (data.get("provider_model") !== null) localStorage.setItem("kb2010.llm.model", String(data.get("provider_model") || ""));
        if (data.get("provider_system") !== null) localStorage.setItem("kb2010.llm.system", String(data.get("provider_system") || ""));
        Object.keys(Plugins).forEach(function (pluginId) {
          setPluginEnabled(pluginId, data.get("plugin_" + pluginId) === "on");
        });
        renderApp();
        return;
      }
      if (event.target.id === "recordForm") {
        event.preventDefault();
        handleRecordSave(event.target);
        return;
      }
      if (event.target.id === "chatMessageForm") {
        event.preventDefault();
        handleChatMessage(event.target);
      }
    });
  }

  async function init() {
    App.state.workspaceId = parseWorkspaceFromHash();
    if (!App.state.workspaceId) {
      bindEvents();
      renderLauncher();
      window.addEventListener("hashchange", function () { window.location.reload(); });
      return;
    }
    App.db = await openDb();
    App.state.workspaceName = getWorkspaceName(App.state.workspaceId);
    App.state.storageLocalLabel = await getLocalStorageLabel();
    await ensureSeedData();
    touchWorkspaceRecord(App.state.workspaceId, App.state.workspaceName || "Knowledge Base");
    ensureActiveTab();
    bindEvents();
    window.addEventListener("hashchange", function () { window.location.reload(); });
    await renderApp();
  }

  init().catch(function (error) {
    document.getElementById("app").innerHTML = "<pre style='padding:16px'>Failed to start Rampung:\n\n" + escapeHtml(error && error.stack ? error.stack : String(error)) + "</pre>";
  });
