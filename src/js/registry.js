"use strict";

  function getPluginState() {
    const saved = localStorage.getItem(STORAGE_KEYS.plugins);
    if (!saved) {
      const defaults = {};
      Object.values(Plugins).forEach(function (plugin) {
        defaults[plugin.id] = plugin.defaultEnabled;
      });
      localStorage.setItem(STORAGE_KEYS.plugins, JSON.stringify(defaults));
      return defaults;
    }
    try {
      return JSON.parse(saved);
    } catch (error) {
      return {};
    }
  }

  function isPluginEnabled(id) {
    const state = getPluginState();
    if (!(id in state)) return !!Plugins[id].defaultEnabled;
    return !!state[id];
  }

  function setPluginEnabled(id, enabled) {
    const state = getPluginState();
    state[id] = enabled;
    localStorage.setItem(STORAGE_KEYS.plugins, JSON.stringify(state));
  }
  function getEnabledPlugins() {
    return Object.values(Plugins).filter(function (plugin) { return isPluginEnabled(plugin.id); });
  }

  function getTabs() {
    const tabs = Core.tabs.slice();
    getEnabledPlugins().forEach(function (plugin) {
      const extra = plugin.contributions.tabs || [];
      extra.forEach(function (tab) { tabs.push(tab); });
    });
    return tabs.map(function (tab) {
      const translated = t("tab." + tab.id);
      return Object.assign({}, tab, { label: translated === "tab." + tab.id ? tab.label : translated });
    });
  }

  function getSubmenu(tabId) {
    const base = (Core.submenus[tabId] || []).slice();
    getEnabledPlugins().forEach(function (plugin) {
      const contrib = plugin.contributions.submenu && plugin.contributions.submenu[tabId];
      if (contrib) contrib.forEach(function (item, index) { base.push(Object.assign({}, item, { pluginOwner: plugin.id, pluginStart: index === 0 })); });
    });
    return base.map(function (item) {
      const translated = t("view." + item.id);
      return Object.assign({}, item, { label: translated === "view." + item.id ? item.label : translated });
    });
  }

  function getRibbon(tabId) {
    const groups = (Core.ribbons[tabId] || []).map(function (group) { return JSON.parse(JSON.stringify(group)); });
    getEnabledPlugins().forEach(function (plugin) {
      const contrib = plugin.contributions.ribbon && plugin.contributions.ribbon[tabId];
      if (contrib) contrib.forEach(function (group, index) { groups.push(Object.assign(JSON.parse(JSON.stringify(group)), { pluginOwner: plugin.id, pluginStart: index === 0 })); });
    });
    return groups;
  }

  function ensureActiveTab() {
    const tabs = getTabs().map(function (tab) { return tab.id; });
    if (!tabs.includes(App.state.activeTab)) App.state.activeTab = "home";
    const submenu = getSubmenu(App.state.activeTab);
    if (!submenu.find(function (item) { return item.id === App.state.activeView; })) {
      App.state.activeView = submenu.length ? submenu[0].id : "overview";
    }
  }

  function getViewMeta(tabId, viewId) {
    return getSubmenu(tabId).find(function (item) { return item.id === viewId; }) || { id: "overview", label: "Overview" };
  }

  function getCurrentStore() {
    const meta = getViewMeta(App.state.activeTab, App.state.activeView);
    return meta.store || null;
  }

