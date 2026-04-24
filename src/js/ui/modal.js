"use strict";

function renderStartupError(error) {
  return "<pre style='padding:16px'>Failed to start Rampung:\n\n" + escapeHtml(error && error.stack ? error.stack : String(error)) + "</pre>";
}
