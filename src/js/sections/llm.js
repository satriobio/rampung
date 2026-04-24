"use strict";

  async function renderChatDetail(session) {
    const messages = (await DB.all("chat_messages"))
      .filter(function (message) { return message.session_id === session.id; })
      .sort(byLatest)
      .reverse();
    const list = messages.length ? messages.map(function (message) {
      const role = message.role === "user" ? "user" : "assistant";
      const name = role === "user" ? t("chat.you") : t("chat.assistant");
      return '<div class="chat-msg ' + role + '">' +
        '<div class="chat-msg-hd"><span class="chat-msg-name">' + name + '</span><span class="chat-msg-ts">' + escapeHtml(formatChatTime(message.created_at)) + '</span></div>' +
        '<div class="chat-msg-text">' + bodyToHtml(message.body || "") + '</div></div>';
    }).join("") : '<div class="detail-empty">' + t("empty.chat") + '</div>';
    const cfg = getLlmConfig();
    const providerLabel = cfg.url.includes("anthropic") ? "Anthropic" : cfg.url ? "OpenAI-compatible" : "";
    const statusHtml = isLlmConfigured()
      ? '<div class="llm-status connected">Connected · ' + escapeHtml(providerLabel) + ' · ' + escapeHtml(cfg.model || "default model") + '</div>'
      : '<div class="llm-status">LLM not configured — <a href="#" data-file-action="options">File → Options</a> to add your API key</div>';
    const pendingHtml = session.pending_action
      ? '<span style="color:#7a4f00;">Pending: ' + escapeHtml(describeChatAction(session.pending_action)) + ' · reply "yes" or "cancel"</span>'
      : '<span>' + escapeHtml(session.title) + '</span>';
    const toolbarHtml = '<div class="chat-toolbar">' + pendingHtml + '</div>';
    return '<div class="chat-shell">' + statusHtml + toolbarHtml +
      '<div class="chat-scroll">' + list + '</div>' +
      '<div class="chat-entrybar"><form id="chatMessageForm" data-session-id="' + session.id + '"><div class="chat-entryrow">' +
      '<textarea class="chat-input" name="body" placeholder="' + escapeHtml(t("chat.placeholder")) + '" required></textarea>' +
      '<button class="tbtn primary" type="submit">Send</button></div></form></div></div>';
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

