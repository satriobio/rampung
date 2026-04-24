"use strict";

Plugins.research = {
  id: "research",
  name: "Research",
  version: "1.0.0",
  defaultEnabled: true,
  contributions: {
    submenu: {
      notebook: [
        { id: "results", label: "Results", store: "results" },
        { id: "decisions", label: "Decisions", store: "decisions" },
      ],
      library: [
        { id: "articles", label: "Articles", store: "articles" },
      ],
    },
    ribbon: {
      notebook: [
        { label: "Research Plugin", items: [
          { id: "new_result", label: "New Result", icon: "ic-new" },
          { id: "new_decision", label: "New Decision", icon: "ic-new" },
        ]},
      ],
      library: [
        { label: "Research Plugin - Import", items: [
          { id: "magic_import", label: "Magic", icon: "ic-magic" },
          { id: "add_bibtex", label: "Add BibTeX", icon: "ic-import" },
          { id: "add_rss", label: "Add RSS", icon: "ic-rss" },
        ]},
        { label: "Research Plugin - Export", items: [
          { id: "export_bibtex", label: "Export", icon: "ic-export" },
          { id: "export_bibtex", label: "Export Bibtex", icon: "ic-export" },
          { id: "export_ris", label: "Export RIS", icon: "ic-export" },
        ]},
      ],
    },
  },
};
