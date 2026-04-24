"use strict";

  function openDb() {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.open(DB_NAME + "_" + App.state.workspaceId, DB_VERSION);
      request.onupgradeneeded = function (event) {
        const db = event.target.result;
        STORE_NAMES.forEach(function (name) {
          if (!db.objectStoreNames.contains(name)) {
            if (name === "meta") {
              db.createObjectStore(name, { keyPath: "key" });
            } else {
              db.createObjectStore(name, { keyPath: "id" });
            }
          }
        });
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error); };
    });
  }

  function txPromise(request) {
    return new Promise(function (resolve, reject) {
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error); };
    });
  }

  const DB = {
    all: function (store) {
      const tx = App.db.transaction(store, "readonly");
      return txPromise(tx.objectStore(store).getAll());
    },
    get: function (store, key) {
      const tx = App.db.transaction(store, "readonly");
      return txPromise(tx.objectStore(store).get(key));
    },
    put: function (store, value) {
      return new Promise(function (resolve, reject) {
        const tx = App.db.transaction(store, "readwrite");
        tx.objectStore(store).put(value);
        tx.oncomplete = function () { resolve(value); };
        tx.onerror = function () { reject(tx.error); };
      });
    },
    delete: function (store, key) {
      return new Promise(function (resolve, reject) {
        const tx = App.db.transaction(store, "readwrite");
        tx.objectStore(store).delete(key);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    },
    clear: function (store) {
      return new Promise(function (resolve, reject) {
        const tx = App.db.transaction(store, "readwrite");
        tx.objectStore(store).clear();
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    },
    bulkPut: function (store, values) {
      return new Promise(function (resolve, reject) {
        const tx = App.db.transaction(store, "readwrite");
        const objectStore = tx.objectStore(store);
        values.forEach(function (value) { objectStore.put(value); });
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    },
  };
  async function getAppSetting(id) {
    return DB.get("app_settings", id);
  }

  async function setAppSetting(id, value) {
    await DB.put("app_settings", { id: id, value: value, updated_at: nowIso() });
  }

  async function getLocalStorageHandle() {
    const record = await getAppSetting("storage_local_dir_handle");
    return record ? record.value : null;
  }

  async function getLocalStorageLabel() {
    const record = await getAppSetting("storage_local_dir_label");
    return record ? record.value : "";
  }

  async function verifyLocalHandlePermission(handle, writeable) {
    if (!handle || typeof handle.queryPermission !== "function") return false;
    const opts = writeable ? { mode: "readwrite" } : {};
    if (await handle.queryPermission(opts) === "granted") return true;
    if (await handle.requestPermission(opts) === "granted") return true;
    return false;
  }

  async function chooseLocalStorageDir() {
    if (typeof window.showDirectoryPicker !== "function") {
      throw new Error("Local directory storage requires a browser with the File System Access API.");
    }
    const handle = await window.showDirectoryPicker({ mode: "readwrite" });
    const granted = await verifyLocalHandlePermission(handle, true);
    if (!granted) throw new Error("Directory permission was not granted.");
    return { handle: handle, label: handle.name || "Selected Folder" };
  }

  async function saveLocalStorageDir(handle, label) {
    await setAppSetting("storage_local_dir_handle", handle);
    await setAppSetting("storage_local_dir_label", label || (handle && handle.name) || "Selected Folder");
  }

  async function ensureLocalSubdir(baseHandle, name) {
    return baseHandle.getDirectoryHandle(name, { create: true });
  }

  async function writeBlobToLocalStorage(filename, blob, subdir) {
    const root = await getLocalStorageHandle();
    if (!root) throw new Error("No local storage directory is linked.");
    const granted = await verifyLocalHandlePermission(root, true);
    if (!granted) throw new Error("Local storage directory permission is no longer available.");
    const targetDir = subdir ? await ensureLocalSubdir(root, subdir) : root;
    const fileHandle = await targetDir.getFileHandle(filename, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(blob);
    await writable.close();
    return { subdir: subdir || "", filename: filename };
  }

  async function readLocalStorageFile(subdir, filename) {
    const root = await getLocalStorageHandle();
    if (!root) return null;
    const granted = await verifyLocalHandlePermission(root, false);
    if (!granted) return null;
    const dir = subdir ? await root.getDirectoryHandle(subdir) : root;
    const handle = await dir.getFileHandle(filename);
    const file = await handle.getFile();
    return URL.createObjectURL(file);
  }

  function slugifyFilePart(value) {
    return String(value || "item").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || "item";
  }

  function todayYmd() {
    return new Date().toISOString().slice(0, 10);
  }

  function addMonthsYmd(value, months) {
    const date = value ? new Date(value + "T00:00:00") : new Date();
    date.setMonth(date.getMonth() + months);
    return date.toISOString().slice(0, 10);
  }

  function isArchivedProject(project) {
    return !!project && ["archived", "done", "completed", "on_hold"].includes(String(project.status || ""));
  }

  function getVisibleProjectIds(projects) {
    return new Set((projects || []).filter(function (project) {
      return !isArchivedProject(project);
    }).map(function (project) {
      return project.id;
    }));
  }

  function projectVisible(projectIds, item) {
    return !item.project_id || projectIds.has(item.project_id);
  }

  function isWithinRange(dateValue, start, end) {
    if (!dateValue) return false;
    if (start && dateValue < start) return false;
    if (end && dateValue > end) return false;
    return true;
  }

  function isItemInRange(item, start, end) {
    const itemStart = item.start_at || item.due_at || item.end_at || "";
    const itemEnd = item.end_at || item.due_at || item.start_at || itemStart;
    if (!start && !end) return !!(itemStart || itemEnd);
    if (start && itemEnd && itemEnd < start) return false;
    if (end && itemStart && itemStart > end) return false;
    return !!(itemStart || itemEnd);
  }

  function seedRecord(store, data) {
    const config = STORE_CONFIG[store] || { type: store, owner: "core" };
    return Object.assign({
      id: uid(store),
      type: config.type,
      plugin_owner: config.owner,
      created_at: nowIso(),
      updated_at: nowIso(),
      status: "",
      tags: [],
      body: "",
    }, data);
  }

  async function ensureSeedData() {
    const seeded = await DB.get("meta", "demo_seeded");
    if (seeded && seeded.value) return;

    const projects = [
      seedRecord("projects", { title: "Thesis Project", body: "Thesis workspace for literature review, draft chapters, and supervisor follow-ups.", status: "active", tags: ["thesis", "writing"] }),
      seedRecord("projects", { title: "Home Lab Project", body: "Small home lab modernization with backups, monitoring, and service cleanup.", status: "planned", tags: ["infra", "lab"] }),
    ];
    const tasks = [
      seedRecord("tasks", { title: "Literature Review", body: "Pull together core transformer references and related work notes.", status: "in_progress", project_id: projects[0].id, start_at: "2026-04-01", due_at: "2026-05-12", tags: ["research"] }),
      seedRecord("tasks", { title: "Zotero Export Cleanup", body: "Normalize citations before importing into the local library.", status: "open", project_id: projects[0].id, start_at: "2026-04-05", due_at: "2026-04-30", tags: ["citations"] }),
      seedRecord("tasks", { title: "Rack Power Audit", body: "Check the UPS load and review noisy devices.", status: "planned", project_id: projects[1].id, start_at: "2026-04-16", due_at: "2026-05-05", tags: ["ops"] }),
    ];
    const events = [
      seedRecord("events", { title: "Supervisor Meeting", body: "Review thesis plan and chapter structure.", status: "scheduled", project_id: projects[0].id, start_at: "2026-04-24", end_at: "2026-04-24", tags: ["meeting"] }),
      seedRecord("events", { title: "Home Lab Maintenance Window", body: "Short maintenance window for NAS updates.", status: "scheduled", project_id: projects[1].id, start_at: "2026-04-28", end_at: "2026-04-28", tags: ["maintenance"] }),
    ];
    const notes = [
      seedRecord("notes", { title: "Supervisor Note", body: "Need a tighter framing section before writing chapter two.\n\nKeep the literature grid practical and cite fewer survey papers.", status: "draft", tags: ["meeting", "thesis"] }),
      seedRecord("notes", { title: "Home Lab Scratchpad", body: "Next pass should simplify backups and move the monitoring stack off the old VM.", status: "draft", tags: ["lab"] }),
    ];
    const media = [
      seedRecord("media", { title: "NAS Rack Photo", body: "Reference image set for cable cleanup and labeling.", status: "queued", url: "file://nas-rack.jpg", tags: ["lab", "reference"] }),
      seedRecord("media", { title: "Supervisor Whiteboard Capture", body: "Phone photo of weekly planning sketch.", status: "completed", url: "file://whiteboard.png", tags: ["thesis"] }),
    ];
    const results = [
      seedRecord("results", { title: "Transformer Baseline Result", body: "Initial reproduction gives reasonable loss curves after tokenizer cleanup.", status: "draft", tags: ["experiment", "transformer"] }),
      seedRecord("results", { title: "Home Lab Backup Restore Check", body: "Restore path works for the media share and VM config backups.", status: "final", tags: ["ops", "backup"] }),
    ];
    const decisions = [
      seedRecord("decisions", { title: "Write Thesis in LaTeX", body: "Decision: keep the thesis draft in LaTeX to reduce formatting churn near submission.", status: "final", tags: ["writing", "thesis"] }),
      seedRecord("decisions", { title: "Postgres over SQLite for Shared Services", body: "Decision: use Postgres for the home lab services that need concurrent writes.", status: "final", tags: ["infra", "database"] }),
    ];
    const articles = [
      seedRecord("articles", { title: "Attention Is All You Need", body: "Core transformer paper and anchor citation for model architecture discussion.", status: "read", authors: "Vaswani et al.", year: 2017, url: "https://arxiv.org/abs/1706.03762", tags: ["transformer", "nlp"] }),
      seedRecord("articles", { title: "Scaling Laws for Neural Language Models", body: "Useful reference for framing model size and data scaling arguments.", status: "queued", authors: "Kaplan et al.", year: 2020, url: "https://arxiv.org/abs/2001.08361", tags: ["scaling"] }),
    ];
    const inboxEntries = [
      seedRecord("inbox_entries", { title: "Weekly Synthesis", body: "The thesis project is moving, but the citation workflow remains the main drag.", kind: "synthesis", status: "open", tags: ["weekly"] }),
      seedRecord("inbox_entries", { title: "Recommendation: Trim Reading Queue", body: "Cull low-value survey papers and prioritize methods with direct relevance.", kind: "recommendation", status: "open", tags: ["reading"] }),
    ];
    const chatSessions = [
      seedRecord("chat_sessions", { title: "Thesis Planning Chat", status: "open" }),
      seedRecord("chat_sessions", { title: "Home Lab Review", status: "open" }),
    ];
    const chatMessages = [
      seedRecord("chat_messages", { session_id: chatSessions[0].id, role: "user", body: "Summarize the current thesis bottlenecks." }),
      seedRecord("chat_messages", { session_id: chatSessions[0].id, role: "assistant", body: "Mock response. LLM integration not enabled yet." }),
      seedRecord("chat_messages", { session_id: chatSessions[1].id, role: "user", body: "What should I check before the maintenance window?" }),
      seedRecord("chat_messages", { session_id: chatSessions[1].id, role: "assistant", body: "Mock response. LLM integration not enabled yet." }),
    ];

    await Promise.all([
      DB.bulkPut("projects", projects),
      DB.bulkPut("tasks", tasks),
      DB.bulkPut("events", events),
      DB.bulkPut("notes", notes),
      DB.bulkPut("media", media),
      DB.bulkPut("results", results),
      DB.bulkPut("decisions", decisions),
      DB.bulkPut("articles", articles),
      DB.bulkPut("inbox_entries", inboxEntries),
      DB.bulkPut("chat_sessions", chatSessions),
      DB.bulkPut("chat_messages", chatMessages),
      DB.put("meta", { key: "demo_seeded", value: true, updated_at: nowIso() }),
      DB.put("meta", { key: "workspace_name", value: getWorkspaceName(App.state.workspaceId), updated_at: nowIso() }),
    ]);
  }
  async function allStoresSnapshot() {
    const snapshot = {};
    for (const store of STORE_NAMES) {
      snapshot[store] = await DB.all(store);
    }
    return snapshot;
  }

  async function getWorkspaceTotalCount() {
    const countStores = STORE_NAMES.filter(function (store) {
      return !["meta", "app_settings", "plugins_state"].includes(store);
    });
    let total = 0;
    for (const store of countStores) {
      total += (await DB.all(store)).length;
    }
    return total;
  }

  function classForStatus(status) {
    if (!status) return "";
    return "lz-" + String(status).toLowerCase().replace(/\s+/g, "_");
  }

  function bodyToHtml(text) {
    return escapeHtml(text || "").replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br>");
  }

  async function getItemsForView(store) {
    if (!store) return [];
    let items = await DB.all(store);
    const projects = await DB.all("projects");
    const visibleProjectIds = getVisibleProjectIds(projects);
    const view = App.state.activeView;
    if (store === "projects") {
      items = items.filter(function (item) {
        return view === "archive" ? isArchivedProject(item) : !isArchivedProject(item);
      });
    }
    if (["tasks", "events"].includes(store)) {
      items = items.filter(function (item) {
        return projectVisible(visibleProjectIds, item);
      });
    }
    if (store === "projects" && view === "archive") {
      items = items.filter(function (item) { return ["archived", "done", "completed", "on_hold"].includes(item.status); });
    }
    if (store === "notes" && view === "recent") {
      items = items.sort(byLatest).slice(0, 30);
    }
    if (store === "media" && view === "queue") {
      items = items.filter(function (item) { return ["queued", "unread", "skimmed"].includes(item.status); });
    }
    if (store === "media" && view === "completed") {
      items = items.filter(function (item) { return ["completed", "read"].includes(item.status); });
    }
    if (store === "inbox_entries" && view === "reviews") {
      items = items.filter(function (item) { return item.kind === "review"; });
    }
    if (store === "inbox_entries" && view === "recommendations") {
      items = items.filter(function (item) { return item.kind === "recommendation"; });
    }
    if (store === "inbox_entries" && view === "archive") {
      items = items.filter(function (item) { return item.status === "archived"; });
    }
    if (App.state.query) {
      const q = App.state.query.toLowerCase();
      items = items.filter(function (item) {
        return [item.title, item.body, item.authors, item.kind, item.status, (item.tags || []).join(" ")].join(" ").toLowerCase().includes(q);
      });
    }
    if (App.state.sort === "name") items.sort(byName);
    else if (App.state.sort === "status") items.sort(byStatus);
    else items.sort(byLatest);
    return items;
  }

  function byLatest(a, b) {
    return String(b.updated_at || "").localeCompare(String(a.updated_at || ""));
  }

  function byName(a, b) {
    return String(a.title || "").localeCompare(String(b.title || ""));
  }

  function byStatus(a, b) {
    const as = String(a.status || "");
    const bs = String(b.status || "");
    return as.localeCompare(bs) || byName(a, b);
  }

  async function getSelectedItem() {
    if (!App.state.selectedStore || !App.state.selectedId) return null;
    return DB.get(App.state.selectedStore, App.state.selectedId);
  }

  async function getProjectsMap() {
    const projects = await DB.all("projects");
    const map = {};
    projects.forEach(function (project) {
      if (!isArchivedProject(project)) map[project.id] = project;
    });
    return map;
  }

  async function getProjectTaskCounts() {
    const [projects, tasks] = await Promise.all([DB.all("projects"), DB.all("tasks")]);
    const visibleProjectIds = getVisibleProjectIds(projects);
    const counts = {};
    tasks.forEach(function (task) {
      if (!projectVisible(visibleProjectIds, task)) return;
      if (!task.project_id) return;
      counts[task.project_id] = (counts[task.project_id] || 0) + 1;
    });
    return counts;
  }

  async function deleteWorkspaceDatabase(workspaceId) {
    return new Promise(function (resolve, reject) {
      const request = indexedDB.deleteDatabase(DB_NAME + "_" + workspaceId);
      request.onsuccess = function () { resolve(); };
      request.onerror = function () { reject(request.error || new Error("Failed to delete database.")); };
      request.onblocked = function () { reject(new Error("Database deletion is blocked by another open tab.")); };
    });
  }

  function newRecordForStore(store) {
    const created = nowIso();
    const base = {
      id: uid(store),
      type: STORE_CONFIG[store].type,
      plugin_owner: STORE_CONFIG[store].owner,
      title: "",
      body: "",
      status: "",
      tags: [],
      created_at: created,
      updated_at: created,
    };
    if (store === "projects") return Object.assign(base, { status: "active" });
    if (store === "tasks") return Object.assign(base, { status: "open", project_id: "", start_at: "", due_at: "" });
    if (store === "events") return Object.assign(base, { status: "scheduled", project_id: "", start_at: "", end_at: "" });
    if (store === "notes") return Object.assign(base, { status: "draft" });
    if (store === "media") return Object.assign(base, { status: "queued", url: "" });
    if (store === "results") return Object.assign(base, { status: "draft" });
    if (store === "decisions") return Object.assign(base, { status: "draft" });
    if (store === "articles") return Object.assign(base, { status: "queued", authors: "", year: "", url: "" });
    if (store === "inbox_entries") return Object.assign(base, { status: "open", kind: "synthesis" });
    if (store === "chat_sessions") return Object.assign(base, { status: "open" });
    return base;
  }
