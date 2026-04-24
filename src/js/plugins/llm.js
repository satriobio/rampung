"use strict";

Plugins.llm = {
  id: "llm",
  name: "LLM",
  version: "1.0.0",
  defaultEnabled: true,
  contributions: {
    tabs: [{ id: "llm", label: "LLM Plugin" }],
    submenu: {
      llm: [
        { id: "overview", label: "Overview" },
        { id: "inbox", label: "Inbox", store: "inbox_entries" },
        { id: "chat", label: "Chat", store: "chat_sessions" },
        { id: "reviews", label: "Reviews", store: "inbox_entries" },
        { id: "recommendations", label: "Recommendations", store: "inbox_entries" },
        { id: "archive", label: "Archive", store: "inbox_entries" },
      ],
    },
    ribbon: {
      llm: [
        { label: "Convert", items: [
          { id: "voice_to_note", label: "Convert", icon: "ic-import" },
          { id: "voice_to_note", label: "Voice to Note", icon: "ic-import" },
          { id: "image_to_note", label: "Image to Note", icon: "ic-import" },
          { id: "pdf_to_note", label: "PDF to Note", icon: "ic-import" },
        ]},
        { label: "Chat", items: [
          { id: "new_chat", label: "Chat", icon: "ic-chat" },
          { id: "talk_chat", label: "Push to Talk", icon: "ic-thread" },
          { id: "clear_session", label: "Clear Session", icon: "ic-clear" },
        ]},
        { label: "Synthesis", items: [
          { id: "weekly_summary", label: "Synthesis", icon: "ic-synthesize" },
          { id: "project_review", label: "Data Summary", icon: "ic-summarize" },
          { id: "reading_digest", label: "Reading Digest", icon: "ic-recommend" },
        ]},
        { label: "Toolbox", items: [
          { id: "prompt_builder", label: "Builder", icon: "ic-tools" },
          { id: "mcp_server", label: "MCP Server", icon: "ic-tools" },
        ]},
      ],
    },
  },
};
