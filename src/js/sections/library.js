"use strict";

  function stripHtml(text) {
    return String(text || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  }

  function extractDoiFromInput(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    const decoded = decodeURIComponent(raw);
    const match = decoded.match(/10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i);
    if (match) return match[0].replace(/[)>.,;]+$/, "");
    try {
      const url = new URL(decoded);
      if (/(\.|^)nature\.com$/i.test(url.hostname)) {
        const natureMatch = url.pathname.match(/\/articles\/([a-z0-9-]+)$/i);
        if (natureMatch) return "10.1038/" + natureMatch[1];
      }
    } catch (_) {}
    return "";
  }

  function normalizeSourceUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return "";
    if (/^https?:\/\//i.test(raw)) return raw;
    const doi = extractDoiFromInput(raw);
    if (doi) return "https://doi.org/" + doi;
    return "";
  }

  function detectPdfUrl(value) {
    const raw = normalizeSourceUrl(value) || String(value || "").trim();
    return /\.pdf([?#].*)?$/i.test(raw) ? raw : "";
  }

  async function fetchJson(url) {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
      },
    });
    if (!response.ok) {
      throw new Error("HTTP " + response.status + " while fetching metadata");
    }
    return response.json();
  }

  function crossrefAuthors(message) {
    return (message.author || []).map(function (author) {
      return [author.given, author.family].filter(Boolean).join(" ").trim();
    }).filter(Boolean).join(", ");
  }

  function openAlexAbstract(work) {
    const index = work && work.abstract_inverted_index;
    if (!index || typeof index !== "object") return "";
    const words = [];
    Object.keys(index).forEach(function (token) {
      (index[token] || []).forEach(function (position) {
        words[position] = token;
      });
    });
    return words.filter(Boolean).join(" ").trim();
  }

  async function fetchCrossrefWorkByDoi(doi) {
    const data = await fetchJson("https://api.crossref.org/works/" + encodeURIComponent(doi));
    return data && data.message ? data.message : null;
  }

  async function fetchCrossrefWorkByQuery(rawInput) {
    const data = await fetchJson("https://api.crossref.org/works?rows=1&query.bibliographic=" + encodeURIComponent(rawInput));
    return data && data.message && data.message.items && data.message.items[0] ? data.message.items[0] : null;
  }

  async function fetchOpenAlexByDoi(doi) {
    const data = await fetchJson("https://api.openalex.org/works?per-page=1&filter=doi:" + encodeURIComponent("https://doi.org/" + doi));
    return data && data.results && data.results[0] ? data.results[0] : null;
  }

  function buildImportedArticle(rawInput, crossref, openAlex) {
    const doi = extractDoiFromInput(rawInput) || (crossref && crossref.DOI) || "";
    const sourceUrl = normalizeSourceUrl(rawInput) || (crossref && crossref.URL) || "";
    const manualPdfUrl = detectPdfUrl(rawInput);
    const oa = openAlex && openAlex.best_oa_location ? openAlex.best_oa_location : null;
    const pdfUrl = manualPdfUrl || (oa && oa.pdf_url ? oa.pdf_url : "");
    const landingUrl = oa && oa.landing_page_url ? oa.landing_page_url : "";
    const title = (openAlex && openAlex.display_name) || (crossref && crossref.title && crossref.title[0]) || rawInput;
    const authors = (openAlex && openAlex.authorships ? openAlex.authorships.map(function (entry) {
      return entry.author && entry.author.display_name ? entry.author.display_name : "";
    }).filter(Boolean).join(", ") : "") || crossrefAuthors(crossref || {});
    const year = (openAlex && openAlex.publication_year) || (crossref && crossref.issued && crossref.issued["date-parts"] && crossref.issued["date-parts"][0] && crossref.issued["date-parts"][0][0]) || "";
    const abstractText = openAlexAbstract(openAlex) || stripHtml(crossref && crossref.abstract);
    const bodyParts = [];
    if (doi) bodyParts.push("DOI: " + doi);
    if (sourceUrl) bodyParts.push("Source URL: " + sourceUrl);
    if (landingUrl && landingUrl !== sourceUrl) bodyParts.push("Open Access Landing Page: " + landingUrl);
    if (pdfUrl) bodyParts.push("Open PDF: " + pdfUrl);
    if (openAlex && openAlex.id) bodyParts.push("OpenAlex: " + openAlex.id);
    if (abstractText) {
      bodyParts.push("");
      bodyParts.push(abstractText);
    }
    if (!pdfUrl) {
      bodyParts.push("");
      bodyParts.push("No legal open-access PDF link was found from OpenAlex.");
    }
    const tags = [];
    if (doi) tags.push("doi");
    if (pdfUrl) tags.push("oa-pdf");
    return seedRecord("articles", {
      title: title,
      authors: authors,
      year: year,
      url: pdfUrl || landingUrl || sourceUrl,
      source_url: sourceUrl,
      doi: doi,
      pdf_url: pdfUrl,
      manual_pdf_url: manualPdfUrl,
      status: pdfUrl ? "queued" : "skimmed",
      tags: tags,
      body: bodyParts.join("\n"),
    });
  }

  async function runMagicImport(rawInput) {
    const source = String(rawInput || window.prompt("Enter DOI, DOI URL, or article link", "") || "").trim();
    if (!source) return;
    let crossref = null;
    let openAlex = null;
    const doi = extractDoiFromInput(source);
    try {
      if (doi) {
        const results = await Promise.allSettled([
          fetchCrossrefWorkByDoi(doi),
          fetchOpenAlexByDoi(doi),
        ]);
        crossref = results[0].status === "fulfilled" ? results[0].value : null;
        openAlex = results[1].status === "fulfilled" ? results[1].value : null;
      } else {
        crossref = await fetchCrossrefWorkByQuery(source);
        if (crossref && crossref.DOI) {
          openAlex = await fetchOpenAlexByDoi(crossref.DOI);
        }
      }
      if (!crossref && !openAlex) {
        throw new Error("No metadata found for that DOI or link.");
      }
      const article = buildImportedArticle(source, crossref, openAlex);
      await maybeStoreArticlePdf(article);
      await DB.put("articles", article);
      switchTab("library");
      App.state.activeView = "articles";
      App.state.selectedStore = "articles";
      App.state.selectedId = article.id;
      App.state.mode = null;
      await renderApp();
      if (!article.pdf_url) {
        alert("Imported metadata, but no legal open-access PDF link was found.");
      }
    } catch (error) {
      alert("Magic import failed: " + error.message);
    }
  }

  async function maybeStoreArticlePdf(article) {
    const storage = getStorageConfig();
    if (!article || !article.pdf_url || storage.backend !== "local") return article;
    try {
      const response = await fetch(article.pdf_url);
      if (!response.ok) return article;
      const blob = await response.blob();
      const filename = slugifyFilePart(article.title || article.doi || "article") + ".pdf";
      const stored = await writeBlobToLocalStorage(filename, blob, "pdfs");
      article.local_pdf_subdir = stored.subdir;
      article.local_pdf_file = stored.filename;
    } catch (_) {}
    return article;
  }

  async function getArticleDisplayPdfUrl(article) {
    if (!article) return "";
    if (article.local_pdf_file) {
      try {
        const localUrl = await readLocalStorageFile(article.local_pdf_subdir || "pdfs", article.local_pdf_file);
        if (localUrl) return localUrl;
      } catch (_) {}
    }
    return article.manual_pdf_url || article.pdf_url || article.url || "";
  }

  async function runSimpleUrlImport(rawInput) {
    const source = String(rawInput || window.prompt("Enter URL", "") || "").trim();
    if (!source) return;
    const record = seedRecord("media", {
      title: source.replace(/^https?:\/\//i, "").slice(0, 140),
      url: normalizeSourceUrl(source) || source,
      body: "Source URL: " + (normalizeSourceUrl(source) || source),
      status: "queued",
      tags: ["url"],
    });
    await DB.put("media", record);
    switchTab("library");
    App.state.activeView = "media";
    App.state.selectedStore = "media";
    App.state.selectedId = record.id;
    App.state.mode = null;
    return renderApp();
  }

  async function runAddFile() {
    const storage = getStorageConfig();
    if (storage.backend !== "local") {
      alert("Add File currently requires Local Directory storage in Options.");
      return;
    }
    const linked = await getLocalStorageHandle();
    if (!linked) {
      alert("Select a Local Directory in Options before using Add File.");
      return;
    }
    const input = document.getElementById("libraryFileInput");
    if (input) input.click();
  }

  async function importSelectedLocalFile(file) {
    const stored = await writeBlobToLocalStorage(file.name, file, "attachments");
    const record = seedRecord("media", {
      title: file.name,
      url: (stored.subdir ? stored.subdir + "/" : "") + stored.filename,
      body: "Stored file: " + (stored.subdir ? stored.subdir + "/" : "") + stored.filename,
      status: "queued",
      tags: ["file"],
      local_file_subdir: stored.subdir,
      local_file_name: stored.filename,
    });
    await DB.put("media", record);
    switchTab("library");
    App.state.activeView = "media";
    App.state.selectedStore = "media";
    App.state.selectedId = record.id;
    App.state.mode = null;
    return renderApp();
  }

