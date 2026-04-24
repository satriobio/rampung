"use strict";

  const DB_NAME = "kb2010_browser";
  const DB_VERSION = 1;
  const WORKSPACE_REGISTRY_KEY = "kb2010.workspaces";
  const STORE_NAMES = [
    "meta",
    "projects",
    "tasks",
    "events",
    "notes",
    "media",
    "results",
    "decisions",
    "articles",
    "inbox_entries",
    "chat_sessions",
    "chat_messages",
    "app_settings",
    "plugins_state",
  ];
  const STORAGE_KEYS = {
    theme: "kb2010.theme",
    plugins: "kb2010.plugins",
    tab: "kb2010.lastTab",
    bakemono: "kb2010.bakemono",
    compact: "kb2010.compact",
    splash: "kb2010.splashSeen",
    lang: "kb2010.lang",
    customThemes: "kb2010.customThemes",
  };

  const LANG = {
    id: { name: "Bahasa Indonesia", dir: "ltr", s: {
      "tab.home":"Beranda","tab.projects":"Proyek","tab.notebook":"Catatan","tab.library":"Pustaka","tab.llm":"LLM",
      "view.overview":"Ikhtisar","view.options":"Opsi","view.projects":"Proyek","view.tasks":"Tugas","view.events":"Acara","view.timeline":"Linimasa","view.archive":"Arsip","view.notes":"Catatan","view.recent":"Terbaru","view.tags":"Tag","view.results":"Hasil","view.decisions":"Keputusan","view.media":"Media","view.queue":"Antrean","view.completed":"Selesai","view.imports":"Impor","view.articles":"Artikel","view.inbox":"Kotak Masuk","view.chat":"Obrolan","view.reviews":"Ulasan","view.recommendations":"Rekomendasi",
      "chat.you":"Anda","chat.assistant":"Asisten","chat.placeholder":"Ketik pesan… (Ctrl+Enter untuk kirim)",
      "action.save":"Simpan","action.cancel":"Batal","action.edit":"Ubah","action.delete":"Hapus",
      "empty.list":"Tidak ada item dalam tampilan ini.","empty.gantt":"Tidak ada item bertanggal untuk Gantt.","empty.chat":"Belum ada pesan. Ketik di bawah untuk mulai.",
    }},
    su: { name: "Basa Sunda", dir: "ltr", s: {
      "tab.home":"Imah","tab.projects":"Proyék","tab.notebook":"Buku Catetan","tab.library":"Perpustakaan","tab.llm":"LLM",
      "view.overview":"Ikhtisar","view.options":"Pilihan","view.projects":"Proyék","view.tasks":"Tugas","view.events":"Acara","view.timeline":"Linimasa","view.archive":"Arsip","view.notes":"Catetan","view.recent":"Panganyarna","view.tags":"Tag","view.results":"Hasil","view.decisions":"Kaputusan","view.media":"Média","view.queue":"Antrean","view.completed":"Réngsé","view.imports":"Impor","view.articles":"Artikel","view.inbox":"Kotak Asup","view.chat":"Obrolan","view.reviews":"Ulasan","view.recommendations":"Rekomendasi",
      "chat.you":"Anjeun","chat.assistant":"Asistén","chat.placeholder":"Ketik pesen… (Ctrl+Enter pikeun kirim)",
      "action.save":"Simpen","action.cancel":"Batal","action.edit":"Édit","action.delete":"Hapus",
      "empty.list":"Teu aya item dina tampilan ieu.","empty.gantt":"Teu aya item bertanggal pikeun Gantt.","empty.chat":"Acan aya pesen. Ketik di handap pikeun ngamimitian.",
    }},
    jv: { name: "Basa Jawa", dir: "ltr", s: {
      "tab.home":"Ngarsa","tab.projects":"Proyek","tab.notebook":"Buku Cathetan","tab.library":"Perpustakaan","tab.llm":"LLM",
      "view.overview":"Ikhtisar","view.options":"Pilihan","view.projects":"Proyek","view.tasks":"Tugas","view.events":"Acara","view.timeline":"Linimasa","view.archive":"Arsip","view.notes":"Cathetan","view.recent":"Paling Anyar","view.tags":"Tag","view.results":"Asil","view.decisions":"Kaputusan","view.media":"Media","view.queue":"Antrean","view.completed":"Rampung","view.imports":"Impor","view.articles":"Artikel","view.inbox":"Kothak Mlebu","view.chat":"Obrolan","view.reviews":"Ulasan","view.recommendations":"Rekomendasi",
      "chat.you":"Sampeyan","chat.assistant":"Asisten","chat.placeholder":"Ketik pesen… (Ctrl+Enter kanggo kirim)",
      "action.save":"Simpen","action.cancel":"Batal","action.edit":"Sunting","action.delete":"Busak",
      "empty.list":"Ora ana item ing tampilan iki.","empty.gantt":"Ora ana item kanthi tanggal kanggo Gantt.","empty.chat":"Durung ana pesen. Ketik ing ngisor kanggo miwiti.",
    }},
    en: { name: "English", dir: "ltr", s: {
      "tab.home":"Home","tab.projects":"Projects","tab.notebook":"Notebook","tab.library":"Library","tab.llm":"LLM",
      "view.overview":"Overview","view.options":"Options","view.projects":"Projects","view.tasks":"Tasks","view.events":"Events","view.timeline":"Timeline","view.archive":"Archive","view.notes":"Notes","view.recent":"Recent","view.tags":"Tags","view.results":"Results","view.decisions":"Decisions","view.media":"Media","view.queue":"Queue","view.completed":"Completed","view.imports":"Imports","view.articles":"Articles","view.inbox":"Inbox","view.chat":"Chat","view.reviews":"Reviews","view.recommendations":"Recommendations",
      "chat.you":"You","chat.assistant":"Assistant","chat.placeholder":"Type a message… (Ctrl+Enter to send)",
      "action.save":"Save","action.cancel":"Cancel","action.edit":"Edit","action.delete":"Delete",
      "empty.list":"No items available in this view.","empty.gantt":"No dated items available for the Gantt chart.","empty.chat":"No messages yet. Type below to start.",
    }},
    es: { name: "Español", dir: "ltr", s: {
      "tab.home":"Inicio","tab.projects":"Proyectos","tab.notebook":"Cuaderno","tab.library":"Biblioteca","tab.llm":"LLM",
      "view.overview":"Resumen","view.options":"Opciones","view.projects":"Proyectos","view.tasks":"Tareas","view.events":"Eventos","view.timeline":"Cronograma","view.archive":"Archivo","view.notes":"Notas","view.recent":"Reciente","view.tags":"Etiquetas","view.results":"Resultados","view.decisions":"Decisiones","view.media":"Medios","view.queue":"Cola","view.completed":"Completado","view.imports":"Importar","view.articles":"Artículos","view.inbox":"Bandeja","view.chat":"Chat","view.reviews":"Reseñas","view.recommendations":"Recomendaciones",
      "chat.you":"Tú","chat.assistant":"Asistente","chat.placeholder":"Escribe un mensaje… (Ctrl+Enter para enviar)",
      "action.save":"Guardar","action.cancel":"Cancelar","action.edit":"Editar","action.delete":"Eliminar",
      "empty.list":"No hay elementos en esta vista.","empty.gantt":"No hay elementos con fecha para el Gantt.","empty.chat":"Sin mensajes. Escribe abajo para empezar.",
    }},
    fr: { name: "Français", dir: "ltr", s: {
      "tab.home":"Accueil","tab.projects":"Projets","tab.notebook":"Bloc-notes","tab.library":"Bibliothèque","tab.llm":"LLM",
      "view.overview":"Aperçu","view.options":"Options","view.projects":"Projets","view.tasks":"Tâches","view.events":"Événements","view.timeline":"Chronologie","view.archive":"Archive","view.notes":"Notes","view.recent":"Récent","view.tags":"Étiquettes","view.results":"Résultats","view.decisions":"Décisions","view.media":"Médias","view.queue":"File","view.completed":"Terminé","view.imports":"Importer","view.articles":"Articles","view.inbox":"Boîte de réception","view.chat":"Discussion","view.reviews":"Revues","view.recommendations":"Recommandations",
      "chat.you":"Vous","chat.assistant":"Assistant","chat.placeholder":"Tapez un message… (Ctrl+Entrée pour envoyer)",
      "action.save":"Enregistrer","action.cancel":"Annuler","action.edit":"Modifier","action.delete":"Supprimer",
      "empty.list":"Aucun élément dans cette vue.","empty.gantt":"Aucun élément daté pour le Gantt.","empty.chat":"Pas de messages. Écrivez ci-dessous.",
    }},
    de: { name: "Deutsch", dir: "ltr", s: {
      "tab.home":"Start","tab.projects":"Projekte","tab.notebook":"Notizbuch","tab.library":"Bibliothek","tab.llm":"LLM",
      "view.overview":"Übersicht","view.options":"Optionen","view.projects":"Projekte","view.tasks":"Aufgaben","view.events":"Ereignisse","view.timeline":"Zeitstrahl","view.archive":"Archiv","view.notes":"Notizen","view.recent":"Zuletzt","view.tags":"Schlagwörter","view.results":"Ergebnisse","view.decisions":"Entscheidungen","view.media":"Medien","view.queue":"Warteschlange","view.completed":"Erledigt","view.imports":"Importieren","view.articles":"Artikel","view.inbox":"Posteingang","view.chat":"Chat","view.reviews":"Bewertungen","view.recommendations":"Empfehlungen",
      "chat.you":"Sie","chat.assistant":"Assistent","chat.placeholder":"Nachricht eingeben… (Strg+Enter zum Senden)",
      "action.save":"Speichern","action.cancel":"Abbrechen","action.edit":"Bearbeiten","action.delete":"Löschen",
      "empty.list":"Keine Einträge in dieser Ansicht.","empty.gantt":"Keine datierten Einträge für das Gantt.","empty.chat":"Noch keine Nachrichten. Tippen Sie unten.",
    }},
    pt: { name: "Português", dir: "ltr", s: {
      "tab.home":"Início","tab.projects":"Projetos","tab.notebook":"Caderno","tab.library":"Biblioteca","tab.llm":"LLM",
      "view.overview":"Visão geral","view.options":"Opções","view.projects":"Projetos","view.tasks":"Tarefas","view.events":"Eventos","view.timeline":"Cronograma","view.archive":"Arquivo","view.notes":"Notas","view.recent":"Recente","view.tags":"Etiquetas","view.results":"Resultados","view.decisions":"Decisões","view.media":"Mídia","view.queue":"Fila","view.completed":"Concluído","view.imports":"Importar","view.articles":"Artigos","view.inbox":"Caixa de entrada","view.chat":"Chat","view.reviews":"Revisões","view.recommendations":"Recomendações",
      "chat.you":"Você","chat.assistant":"Assistente","chat.placeholder":"Digite uma mensagem… (Ctrl+Enter para enviar)",
      "action.save":"Salvar","action.cancel":"Cancelar","action.edit":"Editar","action.delete":"Excluir",
      "empty.list":"Nenhum item nesta visualização.","empty.gantt":"Nenhum item com data para o Gantt.","empty.chat":"Sem mensagens. Digite abaixo para começar.",
    }},
    zh: { name: "中文", dir: "ltr", s: {
      "tab.home":"首页","tab.projects":"项目","tab.notebook":"笔记本","tab.library":"图书馆","tab.llm":"LLM",
      "view.overview":"概览","view.options":"选项","view.projects":"项目","view.tasks":"任务","view.events":"事件","view.timeline":"时间轴","view.archive":"归档","view.notes":"笔记","view.recent":"最近","view.tags":"标签","view.results":"结果","view.decisions":"决策","view.media":"媒体","view.queue":"队列","view.completed":"已完成","view.imports":"导入","view.articles":"文章","view.inbox":"收件箱","view.chat":"聊天","view.reviews":"评论","view.recommendations":"推荐",
      "chat.you":"你","chat.assistant":"助手","chat.placeholder":"输入消息…（Ctrl+Enter 发送）",
      "action.save":"保存","action.cancel":"取消","action.edit":"编辑","action.delete":"删除",
      "empty.list":"此视图中没有项目。","empty.gantt":"没有带日期的项目用于甘特图。","empty.chat":"暂无消息，在下方输入开始聊天。",
    }},
    ko: { name: "한국어", dir: "ltr", s: {
      "tab.home":"홈","tab.projects":"프로젝트","tab.notebook":"노트북","tab.library":"라이브러리","tab.llm":"LLM",
      "view.overview":"개요","view.options":"옵션","view.projects":"프로젝트","view.tasks":"작업","view.events":"이벤트","view.timeline":"타임라인","view.archive":"보관","view.notes":"노트","view.recent":"최근","view.tags":"태그","view.results":"결과","view.decisions":"결정","view.media":"미디어","view.queue":"대기열","view.completed":"완료","view.imports":"가져오기","view.articles":"기사","view.inbox":"받은편지함","view.chat":"채팅","view.reviews":"리뷰","view.recommendations":"추천",
      "chat.you":"나","chat.assistant":"어시스턴트","chat.placeholder":"메시지 입력… (Ctrl+Enter로 전송)",
      "action.save":"저장","action.cancel":"취소","action.edit":"편집","action.delete":"삭제",
      "empty.list":"이 보기에는 항목이 없습니다.","empty.gantt":"간트 차트에 날짜 항목이 없습니다.","empty.chat":"메시지가 없습니다. 아래에 입력하세요.",
    }},
    ja: { name: "日本語", dir: "ltr", s: {
      "tab.home":"ホーム","tab.projects":"プロジェクト","tab.notebook":"ノート","tab.library":"ライブラリ","tab.llm":"LLM",
      "view.overview":"概要","view.options":"設定","view.projects":"プロジェクト","view.tasks":"タスク","view.events":"イベント","view.timeline":"タイムライン","view.archive":"アーカイブ","view.notes":"ノート","view.recent":"最近","view.tags":"タグ","view.results":"結果","view.decisions":"決定","view.media":"メディア","view.queue":"キュー","view.completed":"完了","view.imports":"インポート","view.articles":"記事","view.inbox":"受信トレイ","view.chat":"チャット","view.reviews":"レビュー","view.recommendations":"おすすめ",
      "chat.you":"あなた","chat.assistant":"アシスタント","chat.placeholder":"メッセージを入力… (Ctrl+Enterで送信)",
      "action.save":"保存","action.cancel":"キャンセル","action.edit":"編集","action.delete":"削除",
      "empty.list":"このビューにアイテムはありません。","empty.gantt":"ガントチャート用の日付付きアイテムがありません。","empty.chat":"メッセージはまだありません。",
    }},
    ar: { name: "العربية", dir: "rtl", s: {
      "tab.home":"الرئيسية","tab.projects":"المشاريع","tab.notebook":"الملاحظات","tab.library":"المكتبة","tab.llm":"LLM",
      "view.overview":"نظرة عامة","view.options":"الخيارات","view.projects":"المشاريع","view.tasks":"المهام","view.events":"الأحداث","view.timeline":"الجدول الزمني","view.archive":"الأرشيف","view.notes":"الملاحظات","view.recent":"الأخيرة","view.tags":"العلامات","view.results":"النتائج","view.decisions":"القرارات","view.media":"الوسائط","view.queue":"قائمة الانتظار","view.completed":"مكتمل","view.imports":"استيراد","view.articles":"المقالات","view.inbox":"صندوق الوارد","view.chat":"الدردشة","view.reviews":"المراجعات","view.recommendations":"التوصيات",
      "chat.you":"أنت","chat.assistant":"المساعد","chat.placeholder":"اكتب رسالة… (Ctrl+Enter للإرسال)",
      "action.save":"حفظ","action.cancel":"إلغاء","action.edit":"تعديل","action.delete":"حذف",
      "empty.list":"لا توجد عناصر في هذا العرض.","empty.gantt":"لا توجد عناصر مؤرخة لمخطط غانت.","empty.chat":"لا رسائل بعد. اكتب أدناه للبدء.",
    }},
  };
  const THEMES = [
    { value: "classic", label: "Office Blue" },
    { value: "silverlight", label: "Silverlight" },
    { value: "olive", label: "Olive XP" },
    { value: "midnight", label: "Midnight Slate" },
    { value: "plum", label: "Vista Plum" },
    { value: "teal", label: "Teal Portal" },
  ];

  const STORE_CONFIG = {
    projects: { type: "project", owner: "core", label: "Project" },
    tasks: { type: "task", owner: "core", label: "Task" },
    events: { type: "event", owner: "core", label: "Event" },
    notes: { type: "note", owner: "core", label: "Note" },
    media: { type: "media", owner: "core", label: "Media" },
    results: { type: "result", owner: "research", label: "Result" },
    decisions: { type: "decision", owner: "research", label: "Decision" },
    articles: { type: "article", owner: "research", label: "Article" },
    inbox_entries: { type: "inbox_entry", owner: "llm", label: "Inbox Entry" },
    chat_sessions: { type: "chat_session", owner: "llm", label: "Chat Session" },
    chat_messages: { type: "chat_message", owner: "llm", label: "Chat Message" },
  };

  const Core = {
    tabs: [
      { id: "home", label: "Home" },
      { id: "projects", label: "Projects" },
      { id: "notebook", label: "Notebook" },
      { id: "library", label: "Library" },
    ],
    submenus: {
      home: [
        { id: "overview", label: "Overview" },
        { id: "options", label: "Options" },
      ],
      projects: [
        { id: "overview", label: "Overview" },
        { id: "projects", label: "Projects", store: "projects" },
        { id: "tasks", label: "Tasks", store: "tasks" },
        { id: "events", label: "Events", store: "events" },
        { id: "timeline", label: "Timeline", store: "tasks" },
        { id: "archive", label: "Archive", store: "projects" },
      ],
      notebook: [
        { id: "overview", label: "Overview" },
        { id: "notes", label: "Notes", store: "notes" },
        { id: "recent", label: "Recent", store: "notes" },
        { id: "tags", label: "Tags", store: "notes" },
      ],
      library: [
        { id: "overview", label: "Overview" },
        { id: "media", label: "Media", store: "media" },
        { id: "queue", label: "Queue", store: "media" },
        { id: "completed", label: "Completed", store: "media" },
        { id: "imports", label: "Imports", store: "media" },
      ],
    },
    ribbons: {
      home: [
        { label: "Workspace", items: [
          { id: "new_project", label: "Project", icon: "ic-new" },
          { id: "new_task", label: "New Task", icon: "ic-new" },
          { id: "new_note", label: "New Note", icon: "ic-new" },
          { id: "new_chat", label: "New Chat", icon: "ic-thread", plugin: "llm" },
        ]},
        { label: "View", items: [
          { id: "refresh", label: "Refresh", icon: "ic-history" },
          { id: "compact_mode", label: "Compact Mode", icon: "ic-organize" },
          { id: "toggle_assistant", label: "Toggle Assistant", icon: "ic-chat" },
        ]},
        { label: "Data", items: [
          { id: "export_snapshot", label: "Snapshot", icon: "ic-export" },
          { id: "export_snapshot", label: "Export Snapshot", icon: "ic-export" },
          { id: "import_snapshot", label: "Import Snapshot", icon: "ic-import" },
          // { id: "backup_snapshot", label: "Backup", icon: "ic-export" },
        ]},
      ],
      projects: [
        { label: "New", items: [
          { id: "new_project", label: "Project", icon: "ic-new" },
          { id: "new_task", label: "New Task", icon: "ic-new" },
          { id: "new_event", label: "New Event", icon: "ic-new" },
        ]},
        { label: "Manage", requiresSelection: true, items: [
          { id: "edit_selected", label: "Edit", icon: "ic-edit" },
          { id: "archive_selected", label: "Archive", icon: "ic-archive" },
          { id: "delete_selected", label: "Delete", icon: "ic-delete" },
        ]},
        { label: "Export", items: [
          { id: "export_current", label: "Export", icon: "ic-export" },
          { id: "export_markdown", label: "Export MD", icon: "ic-export" },
          { id: "export_csv", label: "Export CSV", icon: "ic-export" },
          { id: "export_json_current", label: "Export JSON", icon: "ic-export" },
        ]},
      ],
      notebook: [
        { label: "New", items: [
          { id: "new_note", label: "Note", icon: "ic-new" },
        ]},
        { label: "Manage", requiresSelection: true, items: [
          { id: "edit_selected", label: "Edit", icon: "ic-edit" },
          { id: "archive_selected", label: "Archive", icon: "ic-archive" },
          { id: "delete_selected", label: "Delete", icon: "ic-delete" },
        ]},
        { label: "Export", items: [
          { id: "export_current", label: "Export", icon: "ic-export" },
          { id: "export_markdown", label: "Export MD", icon: "ic-export" },
          { id: "export_csv", label: "Export CSV", icon: "ic-export" },
          { id: "export_json_current", label: "Export JSON", icon: "ic-export" },
        ]},
      ],
      library: [
        { label: "Import", items: [
          { id: "import_library", label: "Import", icon: "ic-import" },
          { id: "add_url", label: "Add URL", icon: "ic-import" },
          { id: "add_file", label: "Add File", icon: "ic-import" },
        ]},
        { label: "Export", items: [
          { id: "export_current", label: "Export", icon: "ic-export" },
          { id: "export_markdown", label: "Export MD", icon: "ic-export" },
          { id: "export_csv", label: "Export CSV", icon: "ic-export" },
          { id: "export_json_current", label: "Export JSON", icon: "ic-export" },
        ]},
      ],
    },
  };


const Plugins = {};
