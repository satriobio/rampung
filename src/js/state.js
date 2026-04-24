"use strict";

const App = {
  db: null,
  state: {
    theme: localStorage.getItem(STORAGE_KEYS.theme) || "classic",
    activeTab: localStorage.getItem(STORAGE_KEYS.tab) || "home",
    activeView: "overview",
    selectedStore: null,
    selectedId: null,
    mode: null,
    query: "",
    sort: "latest",
    compact: localStorage.getItem(STORAGE_KEYS.compact) === "true",
    lang: localStorage.getItem(STORAGE_KEYS.lang) || "en",
    pluginPanelOpen: false,
    optionsSection: "appearance",
    workspaceId: null,
    workspaceName: "",
    storageLocalLabel: "",
    pendingStorageHandle: null,
    pendingStorageLabel: "",
    showSplash: false,
    timelineStart: "",
    timelineEnd: "",
    cascadeView: false,
  },
};

Plugins.duck = {
  id: "duck",
  name: "Duck Walk",
  version: "1.0.0",
  defaultEnabled: false,
  contributions: {},
};

Plugins.pet = {
  id: "pet",
  name: "Pet (Bakemono)",
  version: "1.0.0",
  defaultEnabled: false,
  contributions: {},
};
