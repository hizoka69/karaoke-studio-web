/* ============================================================================
 * Kantora by Hizoka — Theme Toggle, Subtle Suggestions Box & Hidden HQ Easter Egg
 * Persists Dark/Light preference across landing, downloads, venue, legal & HQ.
 * ============================================================================ */
(function () {
  var STORAGE_KEY = "kantora_theme";
  var HQ_API_URL = "https://pbixrjtyjzhgmgjsagdm.supabase.co/functions/v1/hq-api";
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
    btn.setAttribute("aria-label", isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro");
    btn.setAttribute("title", isLight ? "Cambiar a modo oscuro" : "Cambiar a modo claro");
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

  // ─── Discreet Easter Egg to Hidden HQ Dashboard (/hq/) ───────
  // Trigger 1 (Desktop & Mobile): 5 quick taps on the footer copyright text within 2.5s
  // Trigger 2 (Desktop): Ctrl + Shift + H
  function mountHqEasterEgg() {
    var path = window.location.pathname || "";
    if (path.indexOf("/hq") === 0 || path.indexOf("/bar") === 0) return;

    var taps = 0;
    var timer = null;

    var footerCopy = document.querySelector(".footer-inner > div:first-child");
    if (footerCopy) {
      footerCopy.style.userSelect = "none";
      footerCopy.addEventListener("click", function () {
        taps += 1;
        if (timer) clearTimeout(timer);
        if (taps >= 5) {
          taps = 0;
          window.location.href = "/hq/";
          return;
        }
        timer = setTimeout(function () {
          taps = 0;
        }, 2500);
      });
    }

    document.addEventListener("keydown", function (e) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && String(e.key || "").toLowerCase() === "h") {
        var tag = (e.target && e.target.tagName ? e.target.tagName : "").toLowerCase();
        if (tag === "input" || tag === "textarea") return;
        e.preventDefault();
        window.location.href = "/hq/";
      }
    });
  }

  // ─── Subtle Suggestions Link & Modal (Public Pages Only) ─────
  function openSuggestionModal() {
    if (document.getElementById("kantora-suggest-overlay")) return;

    var styleId = "kantora-suggest-style";
    if (!document.getElementById(styleId)) {
      var st = document.createElement("style");
      st.id = styleId;
      st.textContent =
        "#kantora-suggest-overlay{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,0.68);" +
        "backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;}" +
        ".ks-modal{width:100%;max-width:440px;background:var(--bg-elev,#111114);color:var(--ink,#fafafa);" +
        "border:1px solid var(--line-strong,rgba(255,255,255,0.16));border-radius:14px;padding:22px;display:flex;flex-direction:column;gap:12px;}" +
        ".ks-head{display:flex;align-items:center;justify-content:space-between;gap:10px;}" +
        ".ks-title{font-size:1.05rem;font-weight:600;margin:0;}" +
        ".ks-close{background:transparent;border:1px solid var(--line,rgba(255,255,255,0.12));color:var(--ink-mid,#a1a1aa);" +
        "width:30px;height:30px;border-radius:8px;cursor:pointer;font-size:16px;line-height:1;}" +
        ".ks-sub{margin:0;font-size:0.84rem;color:var(--ink-mid,#a1a1aa);line-height:1.5;}" +
        ".ks-field{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:8px;border:1px solid var(--line-strong,rgba(255,255,255,0.15));" +
        "background:var(--bg,#09090b);color:var(--ink,#fafafa);font:inherit;font-size:0.88rem;outline:none;}" +
        ".ks-field:focus{border-color:var(--ink,#fafafa);}" +
        ".ks-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:4px;}" +
        ".ks-msg{margin:0;font-size:0.82rem;min-height:18px;}";
      document.head.appendChild(st);
    }

    var overlay = document.createElement("div");
    overlay.id = "kantora-suggest-overlay";
    overlay.innerHTML =
      '<form class="ks-modal" id="kantora-suggest-form">' +
      '  <div class="ks-head">' +
      '    <h3 class="ks-title">Buzón de sugerencias</h3>' +
      '    <button type="button" class="ks-close" id="ks-close" aria-label="Cerrar">×</button>' +
      "  </div>" +
      '  <p class="ks-sub">¿Tienes una idea para Kantora, encontraste un error o quieres proponer una mejora? Tu mensaje llega directo al creador.</p>' +
      '  <select class="ks-field" id="ks-cat">' +
      '    <option value="idea">Idea / nueva función</option>' +
      '    <option value="bug">Reportar un error</option>' +
      '    <option value="venue">Consulta Kantora Venue (Bares/Eventos)</option>' +
      '    <option value="otro">Otro comentario</option>' +
      "  </select>" +
      '  <textarea class="ks-field" id="ks-text" rows="4" required maxlength="1200" placeholder="Cuéntame tu idea o detalle..."></textarea>' +
      '  <input class="ks-field" id="ks-contact" maxlength="120" placeholder="Tu @instagram o correo (opcional)" />' +
      '  <p class="ks-msg" id="ks-msg"></p>' +
      '  <div class="ks-actions">' +
      '    <button type="button" class="btn btn-ghost btn-sm" id="ks-cancel">Cancelar</button>' +
      '    <button type="submit" class="btn btn-primary btn-sm" id="ks-send">Enviar sugerencia</button>' +
      "  </div>" +
      "</form>";

    document.body.appendChild(overlay);

    function close() {
      overlay.remove();
    }

    overlay.addEventListener("click", function (e) {
      if (e.target === overlay) close();
    });
    document.getElementById("ks-close").addEventListener("click", close);
    document.getElementById("ks-cancel").addEventListener("click", close);

    document.getElementById("kantora-suggest-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var sendBtn = document.getElementById("ks-send");
      var msgEl = document.getElementById("ks-msg");
      var category = document.getElementById("ks-cat").value;
      var message = document.getElementById("ks-text").value.trim();
      var contact = document.getElementById("ks-contact").value.trim();
      if (message.length < 3) return;

      sendBtn.disabled = true;
      sendBtn.textContent = "Enviando...";
      msgEl.textContent = "";

      fetch(HQ_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "suggest",
          category: category,
          message: message,
          contact: contact,
          source: "web",
        }),
      })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.ok) {
            msgEl.style.color = "#4ade80";
            msgEl.textContent = data.message || "¡Gracias! Recibido.";
            setTimeout(close, 1400);
          } else {
            msgEl.style.color = "#fb7185";
            msgEl.textContent = data.error || "No se pudo enviar.";
            sendBtn.disabled = false;
            sendBtn.textContent = "Enviar sugerencia";
          }
        })
        .catch(function () {
          msgEl.style.color = "#fb7185";
          msgEl.textContent = "Error de conexión. Intenta nuevamente.";
          sendBtn.disabled = false;
          sendBtn.textContent = "Enviar sugerencia";
        });
    });
  }

  function mountSuggestionLink() {
    var path = window.location.pathname || "";
    if (path.indexOf("/hq") === 0 || path.indexOf("/bar") === 0) return;
    var footerLinks = document.querySelector(".footer-links");
    if (!footerLinks || document.getElementById("kantora-suggest-link")) return;

    var link = document.createElement("a");
    link.id = "kantora-suggest-link";
    link.href = "#sugerencias";
    link.textContent = "Sugerencias";
    link.addEventListener("click", function (e) {
      e.preventDefault();
      openSuggestionModal();
    });
    footerLinks.appendChild(link);
  }

  // Track installer download clicks cleanly (zero PII)
  function mountDownloadTracker() {
    var path = window.location.pathname || "";
    if (path.indexOf("/hq") === 0 || path.indexOf("/bar") === 0) return;
    document.addEventListener("click", function (e) {
      var anchor = e.target && e.target.closest ? e.target.closest("a[href]") : null;
      if (!anchor) return;
      var href = String(anchor.getAttribute("href") || "").toLowerCase();
      var os = "";
      if (href.indexOf(".exe") !== -1 || href.indexOf("latest.exe") !== -1) os = "win";
      else if (href.indexOf(".dmg") !== -1) os = "mac";
      else if (href.indexOf(".appimage") !== -1 || href.indexOf(".deb") !== -1) os = "linux";
      if (!os) return;
      try {
        fetch(HQ_API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "download_click", os: os }),
          keepalive: true,
        }).catch(function () {});
      } catch (err) {}
    });
  }

  applyTheme(getSavedTheme());

  function onReady() {
    mountToggle();
    mountHqEasterEgg();
    mountSuggestionLink();
    mountDownloadTracker();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", onReady, { once: true });
  } else {
    onReady();
  }
})();
