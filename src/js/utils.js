"use strict";

  function escapeHtml(value) {
    return String(value || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function nowIso() {
    return new Date().toISOString();
  }
  function t(key) {
    const langDef = LANG[App.state.lang] || LANG.en;
    return langDef.s[key] || LANG.en.s[key] || key;
  }

  function formatDate(value) {
    if (!value) return "";
    const date = new Date(value);
    return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  }

  function formatChatTime(value) {
    if (!value) return "";
    const d = new Date(value);
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    return sameDay ? time : d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " " + time;
  }

  function uid(prefix) {
    return prefix + "_" + Math.random().toString(36).slice(2, 10);
  }
  function applyTheme() {
    const theme = App.state.theme || "classic";
    document.documentElement.setAttribute("data-theme", theme);
    const custom = getCustomThemes().find(function (th) { return th.value === theme; });
    const root = document.documentElement;
    if (custom && custom.vars) {
      Object.keys(custom.vars).forEach(function (k) { root.style.setProperty(k, custom.vars[k]); });
    } else {
      root.removeAttribute("style");
    }
    const langDef = LANG[App.state.lang] || LANG.en;
    document.documentElement.setAttribute("dir", langDef.dir || "ltr");
  }

  function getCustomThemes() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEYS.customThemes) || "[]"); } catch (_) { return []; }
  }

  function installCustomTheme(themeObj) {
    const list = getCustomThemes().filter(function (th) { return th.value !== themeObj.value; });
    list.push(themeObj);
    localStorage.setItem(STORAGE_KEYS.customThemes, JSON.stringify(list));
  }
