"use strict";

  function parseWorkspaceFromHash() {
    const match = String(window.location.hash || "").match(/^#\/([^/]+)\/?$/);
    return match ? match[1] : "";
  }

  function setWorkspaceHash(workspaceId) {
    window.location.hash = "#/" + workspaceId + "/";
  }

  function getWorkspaceRegistry() {
    try {
      return JSON.parse(localStorage.getItem(WORKSPACE_REGISTRY_KEY) || "[]");
    } catch (error) {
      return [];
    }
  }

  function saveWorkspaceRegistry(items) {
    localStorage.setItem(WORKSPACE_REGISTRY_KEY, JSON.stringify(items));
  }

  function touchWorkspaceRecord(id, name) {
    const items = getWorkspaceRegistry();
    const found = items.find(function (item) { return item.id === id; });
    if (found) {
      found.name = name || found.name;
      found.updated_at = nowIso();
    } else {
      items.push({ id: id, name: name || "Knowledge Base", updated_at: nowIso() });
    }
    saveWorkspaceRegistry(items);
  }

  function getWorkspaceName(id) {
    const found = getWorkspaceRegistry().find(function (item) { return item.id === id; });
    return found ? found.name : "Knowledge Base";
  }
