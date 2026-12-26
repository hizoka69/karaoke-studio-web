/* ============================================================================
 * Kantora by Hizoka — Subtle Theme Toggle (Dark / Light)
 * Persists preference across landing, downloads, venue and legal pages.
 * ============================================================================ */
(function () {
  var STORAGE_KEY = "kantora_theme";
  var root = document.documentElement;

  function getSavedTheme() {
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (e) {}
    return "dark";
  }

  function applyTheme(theme) {
    var next = theme === "light" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    root.style.colorScheme = next;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", next === "light" ? "#f6f6f4" : "#09090b");
    }
    updateToggleUI(next);
  }

  function sunIcon() {
    return (
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<circle cx="12" cy="12" r="4"></circle>' +
      '<path d="M12 2v2"></path><path d="M12 20v2"></path>' +
      '<path d="m4.93 4.93 1.41 1.41"></path><path d="m17.66 17.66 1.41 1.41"></path>' +
      '<path d="M2 12h2"></path><path d="M20 12h2"></path>' +
      '<path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path>' +
      "</svg>"
    );
  }

  function moonIcon() {
    return (
      '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>' +
      "</svg>"
    );
  }

  function updateToggleUI(theme) {
    var btn = document.getElementById("kantora-theme-toggle");
    if (!btn) return;
    var isLight = theme === "light";
    btn.setAttribute("aria-pressed", String(isLight));
    btn.setAttribute(
      "aria-label",
      isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro"
    );
    btn.setAttribute(
      "title",
      isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro"
    );
    btn.innerHTML =
      (isLight ? moonIcon() : sunIcon()) +
      '<span class="theme-toggle-label">' +
      (isLight ? "Oscuro" : "Claro") +
      "</span>";
  }

  function mountToggle() {
    if (document.getElementById("kantora-theme-toggle")) return;
    var btn = document.createElement("button");
    btn.id = "kantora-theme-toggle";
    btn.type = "button";
    btn.className = "theme-toggle-fab";
    btn.addEventListener("click", function () {
      var current = root.getAttribute("data-theme") === "light" ? "light" : "dark";
      var next = current === "light" ? "dark" : "light";
      try {
        localStorage.setItem(STORAGE_KEY, next);
      } catch (e) {}
      applyTheme(next);
    });
    document.body.appendChild(btn);
    updateToggleUI(root.getAttribute("data-theme") || "dark");
  }

  // Apply immediately to prevent flash of wrong theme
  applyTheme(getSavedTheme());

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountToggle, { once: true });
  } else {
    mountToggle();
  }
})();
