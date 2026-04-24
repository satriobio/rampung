"use strict";

  function renderRibbon(groups) {
    const hasSelection = !!App.state.selectedId;
    return groups.map(function (group) {
      const groupDisabled = !!group.requiresSelection && !hasSelection;
      return '<div class="ribbon-group' + (groupDisabled ? ' disabled' : '') + (group.pluginStart ? ' plugin-sep' : '') + '">' +
        '<div class="ribbon-tools">' +
        group.items.map(function (item, index) {
          const itemDisabled = groupDisabled || (item.plugin && !isPluginEnabled(item.plugin)) || (item.requiresSelection && !hasSelection);
          if (index === 0) {
            const closing = group.items.length === 1 ? "</div>" : "";
            return '<button class="rbtn rbtn-large" data-action="' + item.id + '" ' + (itemDisabled ? 'disabled' : '') + '>' +
              icon(item.icon) + '<span>' + escapeHtml(item.label) + '</span></button><div class="ribbon-smallstack">' + closing;
          }
          const tail = index === group.items.length - 1 ? "</div>" : "";
          return '<button class="rbtn rbtn-small" data-action="' + item.id + '" ' + (itemDisabled ? 'disabled' : '') + '>' +
            icon(item.icon, true) + '<span>' + escapeHtml(item.label) + '</span></button>' + tail;
        }).join("") +
        '</div><div class="ribbon-label">' + escapeHtml(group.label) + "</div></div>";
    }).join("");
  }

  function icon(id, small) {
    const cls = small ? "rbtn-ic-sm" : "rbtn-ic";
    return '<svg class="' + cls + '" viewBox="0 0 24 24" aria-hidden="true"><use href="#' + id + '"></use></svg>';
  }

