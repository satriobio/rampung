"use strict";

  function getStorageConfig() {
    return {
      backend: (localStorage.getItem("rampung.storage.backend") || "browser").trim(),
      s3Endpoint: (localStorage.getItem("rampung.storage.s3.endpoint") || "").trim(),
      s3Bucket: (localStorage.getItem("rampung.storage.s3.bucket") || "").trim(),
      s3Region: (localStorage.getItem("rampung.storage.s3.region") || "").trim(),
      s3AccessKey: (localStorage.getItem("rampung.storage.s3.access_key") || "").trim(),
      s3SecretKey: (localStorage.getItem("rampung.storage.s3.secret_key") || "").trim(),
    };
  }

  function setStorageConfig(config) {
    localStorage.setItem("rampung.storage.backend", config.backend || "browser");
    localStorage.setItem("rampung.storage.s3.endpoint", config.s3Endpoint || "");
    localStorage.setItem("rampung.storage.s3.bucket", config.s3Bucket || "");
    localStorage.setItem("rampung.storage.s3.region", config.s3Region || "");
    localStorage.setItem("rampung.storage.s3.access_key", config.s3AccessKey || "");
    localStorage.setItem("rampung.storage.s3.secret_key", config.s3SecretKey || "");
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
    await setAppSetting("storage_local_dir_handle", handle);
    await setAppSetting("storage_local_dir_label", handle.name || "Selected Folder");
    return handle;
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
  async function exportSnapshot() {
    const snapshot = await allStoresSnapshot();
    downloadFile("kb2010-snapshot.json", JSON.stringify({
      app: "Rampung Browser",
      exported_at: nowIso(),
      stores: snapshot,
      plugins: getPluginState(),
    }, null, 2), "application/json");
  }

  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type: type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }

  async function importSnapshot(file) {
    const text = await file.text();
    const parsed = JSON.parse(text);
    if (!parsed.stores) throw new Error("Invalid snapshot file");
    for (const store of STORE_NAMES) {
      await DB.clear(store);
      await DB.bulkPut(store, parsed.stores[store] || []);
    }
  }

  function articleToBibtex(article) {
    const key = (article.authors || "author").split(/\s+/)[0].toLowerCase() + (article.year || "0000");
    return [
      "@article{" + key + ",",
      "  title = {" + (article.title || "") + "},",
      "  author = {" + (article.authors || "") + "},",
      "  year = {" + (article.year || "") + "},",
      "  url = {" + (article.url || "") + "}",
      "}",
    ].join("\n");
  }

  async function exportBibtex() {
    const articles = await getItemsForView("articles");
    const content = articles.map(articleToBibtex).join("\n\n");
    downloadFile("library-articles.bib", content || "% No article items available", "text/plain");
  }

  async function getExportItems() {
    const tab = App.state.activeTab;
    if (tab === "projects") {
      const [p, t, e] = await Promise.all([DB.all("projects"), DB.all("tasks"), DB.all("events")]);
      return { name: "projects", items: [...p, ...t, ...e] };
    }
    if (tab === "notebook") {
      const stores = ["notes"];
      if (isPluginEnabled("research")) stores.push("results", "decisions");
      const all = await Promise.all(stores.map(function (s) { return DB.all(s); }));
      return { name: "notebook", items: [].concat.apply([], all) };
    }
    if (tab === "library") {
      const stores = ["media"];
      if (isPluginEnabled("research")) stores.push("articles");
      const all = await Promise.all(stores.map(function (s) { return DB.all(s); }));
      return { name: "library", items: [].concat.apply([], all) };
    }
    const store = getCurrentStore() || "data";
    const items = store !== "data" ? await DB.all(store) : [];
    return { name: store, items: items };
  }

  async function exportCsv() {
    const { name, items } = await getExportItems();
    if (!items.length) {
      alert("No items available to export.");
      return;
    }
    const headers = ["id", "title", "status", "created_at", "updated_at", "tags"];
    const rows = items.map(function (item) {
      return headers.map(function (key) {
        const raw = key === "tags" ? (item.tags || []).join("|") : (item[key] || "");
        return '"' + String(raw).replace(/"/g, '""') + '"';
      }).join(",");
    });
    downloadFile(name + ".csv", headers.join(",") + "\n" + rows.join("\n"), "text/csv");
  }

  async function exportCurrentJson() {
    const { name, items } = await getExportItems();
    downloadFile(name + ".json", JSON.stringify(items, null, 2), "application/json");
  }

  async function exportMarkdown() {
    const { name, items } = await getExportItems();
    if (!items.length) {
      alert("No items available to export.");
      return;
    }
    const content = items.map(function (item) {
      return "# " + item.title + "\n\nStatus: " + (item.status || "") + "\n\n" + (item.body || "");
    }).join("\n\n---\n\n");
    downloadFile(name + ".md", content, "text/markdown");
  }

