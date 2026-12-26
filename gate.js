/* ============================================================================
 * [PROVISORIO - BORRAR AL LANZAR]
 * Para quitar este bloqueo por completo:
 *   1. Borra este archivo (gate.js)
 *   2. Borra el bloque <!-- [PROVISORIO - BORRAR AL LANZAR] --> en:
 *      - index.html
 *      - downloads/index.html
 *      - venue/index.html
 *      - legal/terminos/index.html
 *      - legal/privacidad/index.html
 *      - legal/licencias/index.html
 * ============================================================================ */
(function () {
  var KEYS = ["Joaquito547", "TestNoHizoka"];
  var STORAGE = "hizoka_gate_ok";

  function isUnlocked() {
    try {
      return sessionStorage.getItem(STORAGE) === "1";
    } catch (e) {
      return false;
    }
  }

  function mountLogoutButton() {
    if (document.getElementById("hizoka-gate-logout")) return;

    var btnStyle = document.getElementById("hizoka-gate-logout-style");
    if (!btnStyle) {
      btnStyle = document.createElement("style");
      btnStyle.id = "hizoka-gate-logout-style";
      btnStyle.textContent =
        "#hizoka-gate-logout{position:fixed;right:18px;bottom:18px;z-index:2147483640;" +
        "display:inline-flex;align-items:center;gap:7px;padding:8px 13px;border-radius:999px;" +
        "background:rgba(9,9,11,0.82);color:rgba(244,244,245,0.78);border:1px solid rgba(255,255,255,0.14);" +
        "backdrop-filter:blur(10px);font-family:'JetBrains Mono',ui-monospace,monospace;font-size:11px;" +
        "letter-spacing:0.08em;text-transform:uppercase;cursor:pointer;" +
        "transition:border-color 0.2s ease,color 0.2s ease,background 0.2s ease,transform 0.15s ease;}" +
        "#hizoka-gate-logout:hover{color:#fff;border-color:rgba(34,211,238,0.6);background:rgba(15,15,20,0.95);}" +
        "#hizoka-gate-logout:active{transform:scale(0.95);}";
      document.head.appendChild(btnStyle);
    }

    var btn = document.createElement("button");
    btn.id = "hizoka-gate-logout";
    btn.type = "button";
    btn.title = "Cerrar sesión y bloquear acceso";
    btn.innerHTML =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>' +
      '<path d="M7 11V7a5 5 0 0 1 10 0v4"></path>' +
      "</svg>" +
      "<span>Salir</span>";

    btn.addEventListener("click", function () {
      try {
        sessionStorage.removeItem(STORAGE);
      } catch (e) {}
      btn.remove();
      showGate();
    });

    document.body.appendChild(btn);
  }

  function showGate() {
    if (document.getElementById("hizoka-gate")) return;

    var LOGO_SVG =
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" aria-label="Kantora by Hizoka">' +
      "<defs>" +
      '<mask id="hzz-gate-mask">' +
      '<rect width="512" height="512" fill="black" />' +
      '<path d="M 140 320 C 102 342, 84 376, 84 422 C 84 442, 94 450, 114 454 Q 256 476, 392 454 L 388 418 L 334 328 Z" fill="white" />' +
      '<path d="M 256 48 C 276 48, 294 58, 314 72 L 354 100 C 382 120, 396 146, 396 184 L 396 248 C 396 286, 376 312, 344 332 L 292 362 C 270 374, 242 374, 220 362 L 168 332 C 136 312, 116 286, 116 248 L 116 184 C 116 146, 130 120, 158 100 L 198 72 C 218 58, 236 48, 256 48 Z" fill="white" />' +
      '<path d="M 256 102 C 272 102, 286 110, 302 120 L 336 142 C 356 155, 366 174, 364 198 L 360 242 C 358 266, 344 282, 322 296 L 282 318 C 266 327, 246 327, 230 318 L 190 296 C 168 282, 154 266, 152 242 L 148 198 C 146 174, 156 155, 176 142 L 210 120 C 226 110, 240 102, 256 102 Z" fill="black" />' +
      '<path d="M 176 212 C 188 178, 224 176, 239 216 C 220 198, 196 198, 176 212 Z" fill="white" />' +
      '<path d="M 336 212 C 324 178, 288 176, 273 216 C 292 198, 316 198, 336 212 Z" fill="white" />' +
      '<path d="M 134 316 L 182 344" fill="none" stroke="black" stroke-width="18" stroke-linecap="round" />' +
      '<path d="M 216 348 L 256 412 L 296 348" fill="none" stroke="black" stroke-width="20" stroke-linecap="round" stroke-linejoin="round" />' +
      '<path d="M 102 428 L 111 428 L 117 417 L 113 439 C 115 430, 122 428, 130 428 L 134 417 L 130 439 C 133 434, 137 426, 141 425 L 154 425 L 142 438 L 156 438 C 159 435, 161 426, 164 425 L 177 425 L 165 438 L 179 438 L 183 433 L 187 437 L 199 435" fill="none" stroke="black" stroke-width="4.1" stroke-linecap="round" stroke-linejoin="round" />' +
      '<g transform="translate(360, 282) rotate(-27)">' +
      '<path d="M -36 40 L 36 40 L 28 172 Q 26 190, 0 190 Q -26 190, -28 172 Z" fill="black" />' +
      '<path d="M -27 46 L 27 46 L 20 164 Q 19 178, 0 178 Q -19 178, -20 164 Z" fill="white" />' +
      '<path d="M 28 96 L 11 104" fill="none" stroke="black" stroke-width="11" stroke-linecap="round" />' +
      '<rect x="-12" y="190" width="24" height="13" rx="6.5" fill="white" />' +
      '<circle cx="0" cy="0" r="56" fill="black" />' +
      '<circle cx="0" cy="0" r="44" fill="white" />' +
      "</g>" +
      '<path d="M 320 304 L 344 280 M 334 318 L 365 287" fill="none" stroke="black" stroke-width="11" stroke-linecap="round" />' +
      "</mask>" +
      "</defs>" +
      '<rect width="512" height="512" fill="#FFFFFF" mask="url(#hzz-gate-mask)" />' +
      "</svg>";

    var style = document.createElement("style");
    style.id = "hizoka-gate-style";
    style.textContent =
      "html,body{background:#000!important;overflow:hidden!important;}" +
      "body>*:not(#hizoka-gate){display:none!important;}" +
      "@keyframes gateFadeIn{from{opacity:0;transform:translateY(10px) scale(0.98);}to{opacity:1;transform:translateY(0) scale(1);}}" +
      "@keyframes gateRipple{0%{transform:scale(0.88);opacity:0.45;}100%{transform:scale(1.65);opacity:0;}}" +
      "@keyframes gateShake{0%,100%{transform:translateX(0);}20%{transform:translateX(-7px);}40%{transform:translateX(7px);}60%{transform:translateX(-5px);}80%{transform:translateX(4px);}}" +
      "@keyframes gatePulseDot{0%,100%{opacity:1;box-shadow:0 0 8px rgba(34,211,238,0.9);}50%{opacity:0.4;box-shadow:0 0 2px rgba(34,211,238,0.3);}}" +
      "#hizoka-gate{position:fixed;inset:0;z-index:2147483647;background:#000;color:#fff;" +
      "display:flex;align-items:center;justify-content:center;overflow:hidden;" +
      "font-family:'Space Grotesk','DM Sans',system-ui,-apple-system,sans-serif;" +
      "transition:opacity 0.55s cubic-bezier(0.22,1,0.36,1),transform 0.55s cubic-bezier(0.22,1,0.36,1);}" +
      "#hizoka-gate.gate-unlocking{opacity:0;transform:scale(1.04);pointer-events:none;}" +
      "#hizoka-gate-canvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;}" +
      "#hizoka-gate::after{content:'';position:absolute;inset:0;pointer-events:none;" +
      "background:radial-gradient(circle at 50% 48%,rgba(34,211,238,0.06) 0%,rgba(0,0,0,0.35) 45%,rgba(0,0,0,0.92) 100%);}" +
      "#hizoka-gate .gate-card{position:relative;z-index:2;width:100%;max-width:360px;padding:32px 24px;" +
      "display:flex;flex-direction:column;align-items:center;text-align:center;" +
      "animation:gateFadeIn 0.7s cubic-bezier(0.22,1,0.36,1) both;}" +
      "#hizoka-gate .gate-logo-wrap{position:relative;width:104px;height:104px;display:flex;align-items:center;justify-content:center;margin-bottom:26px;}" +
      "#hizoka-gate .gate-ring{position:absolute;inset:-4px;border-radius:50%;border:1px solid rgba(255,255,255,0.22);pointer-events:none;animation:gateRipple 3s cubic-bezier(0.16,1,0.3,1) infinite;}" +
      "#hizoka-gate .gate-ring:nth-child(2){animation-delay:1s;border-color:rgba(34,211,238,0.28);}" +
      "#hizoka-gate .gate-ring:nth-child(3){animation-delay:2s;border-color:rgba(255,255,255,0.14);}" +
      "#hizoka-gate .gate-logo-box{position:relative;width:88px;height:88px;border-radius:24px;" +
      "background:radial-gradient(circle at 50% 30%,rgba(255,255,255,0.09),rgba(8,8,10,0.95) 75%);" +
      "border:1px solid rgba(255,255,255,0.14);" +
      "box-shadow:0 0 40px rgba(34,211,238,0.12),inset 0 1px 0 rgba(255,255,255,0.18);" +
      "display:flex;align-items:center;justify-content:center;padding:14px;transition:transform 0.12s ease,box-shadow 0.25s ease,border-color 0.25s ease;}" +
      "#hizoka-gate .gate-logo-box svg{width:100%;height:100%;filter:drop-shadow(0 0 12px rgba(255,255,255,0.22));}" +
      "#hizoka-gate .gate-tag{display:inline-flex;align-items:center;gap:8px;margin-bottom:14px;" +
      "padding:4px 11px;border-radius:999px;border:1px solid rgba(255,255,255,0.1);background:rgba(255,255,255,0.03);" +
      "font-family:'JetBrains Mono',ui-monospace,monospace;font-size:10px;letter-spacing:0.2em;color:rgba(255,255,255,0.58);text-transform:uppercase;}" +
      "#hizoka-gate .gate-dot{width:6px;height:6px;border-radius:50%;background:#22d3ee;animation:gatePulseDot 2s ease-in-out infinite;}" +
      "#hizoka-gate h1{margin:0 0 24px;font-size:clamp(1.65rem,5vw,2.05rem);font-weight:700;letter-spacing:0.16em;" +
      "background:linear-gradient(180deg,#ffffff 0%,#a1a1aa 100%);-webkit-background-clip:text;-webkit-text-fill-color:transparent;" +
      "text-shadow:0 0 30px rgba(255,255,255,0.12);}" +
      "#hizoka-gate form{width:100%;display:flex;flex-direction:column;gap:12px;}" +
      "#hizoka-gate .gate-input-wrap{position:relative;width:100%;display:flex;align-items:center;}" +
      "#hizoka-gate input{width:100%;box-sizing:border-box;background:rgba(10,10,13,0.88);color:#fff;" +
      "border:1px solid rgba(255,255,255,0.14);border-radius:12px;padding:14px 48px 14px 18px;" +
      "font-family:'JetBrains Mono',ui-monospace,monospace;font-size:0.95rem;letter-spacing:0.12em;" +
      "outline:none;backdrop-filter:blur(12px);transition:border-color 0.2s ease,box-shadow 0.2s ease,background 0.2s ease;}" +
      "#hizoka-gate input::placeholder{color:rgba(255,255,255,0.28);letter-spacing:0.08em;}" +
      "#hizoka-gate input:focus{border-color:rgba(34,211,238,0.7);background:rgba(12,14,18,0.96);" +
      "box-shadow:0 0 0 3px rgba(34,211,238,0.12),0 0 28px rgba(34,211,238,0.14);}" +
      "#hizoka-gate .gate-submit{position:absolute;right:6px;width:36px;height:36px;border-radius:9px;" +
      "border:none;background:#fff;color:#000;display:flex;align-items:center;justify-content:center;" +
      "cursor:pointer;transition:transform 0.15s ease,background 0.2s ease,box-shadow 0.2s ease;}" +
      "#hizoka-gate .gate-submit:hover{background:#22d3ee;box-shadow:0 0 18px rgba(34,211,238,0.5);}" +
      "#hizoka-gate .gate-submit:active{transform:scale(0.93);}" +
      "#hizoka-gate .gate-input-wrap.gate-shake{animation:gateShake 0.36s ease;}" +
      "#hizoka-gate .gate-input-wrap.gate-shake input{border-color:rgba(239,68,68,0.85);box-shadow:0 0 0 3px rgba(239,68,68,0.16);}" +
      "#hizoka-gate .gate-err{min-height:18px;margin:2px 0 0;font-family:'JetBrains Mono',ui-monospace,monospace;" +
      "font-size:11px;letter-spacing:0.12em;color:#f87171;text-transform:uppercase;}" +
      "#hizoka-gate .gate-ok .gate-logo-box{border-color:rgba(34,211,238,0.9);box-shadow:0 0 60px rgba(34,211,238,0.55);transform:scale(1.06);}";
    document.head.appendChild(style);

    function mount() {
      var gate = document.createElement("div");
      gate.id = "hizoka-gate";
      gate.innerHTML =
        '<canvas id="hizoka-gate-canvas" aria-hidden="true"></canvas>' +
        '<div class="gate-card">' +
        '  <div class="gate-logo-wrap">' +
        '    <span class="gate-ring"></span>' +
        '    <span class="gate-ring"></span>' +
        '    <span class="gate-ring"></span>' +
        '    <div class="gate-logo-box">' +
        LOGO_SVG +
        "    </div>" +
        "  </div>" +
        '  <div class="gate-tag"><span class="gate-dot"></span><span>KANTORA // AUDIO GATE</span></div>' +
        "  <h1>ERES HIZOKA?</h1>" +
        '  <form autocomplete="off">' +
        '    <div class="gate-input-wrap">' +
        '      <input type="password" placeholder="Ingresa la clave..." autocomplete="off" autofocus />' +
        '      <button type="submit" class="gate-submit" aria-label="Entrar">' +
        '        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">' +
        '          <line x1="5" y1="12" x2="19" y2="12"></line>' +
        '          <polyline points="12 5 19 12 12 19"></polyline>' +
        "        </svg>" +
        "      </button>" +
        "    </div>" +
        '    <p class="gate-err" aria-live="polite"></p>' +
        "  </form>" +
        "</div>";

      document.body.prepend(gate);

      var canvas = gate.querySelector("#hizoka-gate-canvas");
      var ctx = canvas.getContext("2d");
      var card = gate.querySelector(".gate-card");
      var logoBox = gate.querySelector(".gate-logo-box");
      var form = gate.querySelector("form");
      var wrap = gate.querySelector(".gate-input-wrap");
      var input = gate.querySelector("input");
      var err = gate.querySelector(".gate-err");

      var rafId = 0;
      var width = 0;
      var height = 0;
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var energy = 0;
      var errorFlash = 0;
      var successFlash = 0;

      function resize() {
        width = window.innerWidth;
        height = window.innerHeight;
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }

      resize();
      window.addEventListener("resize", resize);

      var barCount = 72;
      var bars = new Array(barCount);
      for (var i = 0; i < barCount; i++) bars[i] = 0;

      function draw(now) {
        var t = now * 0.001;
        energy *= 0.92;
        errorFlash *= 0.9;
        if (successFlash > 0) successFlash = Math.min(1.8, successFlash + 0.08);

        ctx.fillStyle = "#000000";
        ctx.fillRect(0, 0, width, height);

        var midY = height * 0.5;
        var boost = 1 + energy * 1.4 + successFlash * 1.5;

        var bass =
          0.5 +
          0.5 * Math.sin(t * 2.4) * Math.cos(t * 1.15) +
          energy * 0.65;
        if (logoBox && successFlash === 0) {
          var sc = 1 + bass * 0.032;
          logoBox.style.transform = "scale(" + sc.toFixed(4) + ")";
        }

        var waveConfigs = [
          { amp: 34, freq: 0.0075, speed: 1.5, alpha: 0.14, width: 1.2 },
          { amp: 22, freq: 0.0125, speed: -2.1, alpha: 0.22, width: 1.5 },
          { amp: 14, freq: 0.019, speed: 2.9, alpha: 0.12, width: 1.0 }
        ];

        for (var w = 0; w < waveConfigs.length; w++) {
          var wc = waveConfigs[w];
          ctx.beginPath();
          for (var x = 0; x <= width; x += 6) {
            var normX = x / width;
            var env = Math.sin(normX * Math.PI);
            var y =
              midY +
              Math.sin(x * wc.freq + t * wc.speed) *
                Math.cos(x * wc.freq * 0.45 - t * 0.9) *
                wc.amp *
                env *
                boost;
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          if (errorFlash > 0.05) {
            ctx.strokeStyle =
              "rgba(239, 68, 68, " + (wc.alpha + errorFlash * 0.35) + ")";
          } else {
            ctx.strokeStyle =
              "rgba(34, 211, 238, " + (wc.alpha + successFlash * 0.25) + ")";
          }
          ctx.lineWidth = wc.width;
          ctx.stroke();
        }

        var totalW = Math.min(width * 0.92, 980);
        var startX = (width - totalW) * 0.5;
        var step = totalW / barCount;
        var barW = Math.max(2, step * 0.42);
        var maxBarH = Math.min(height * 0.24, 155);

        for (var b = 0; b < barCount; b++) {
          var u = b / (barCount - 1);
          var distCenter = Math.abs(u - 0.5) * 2;
          var envelope = Math.pow(1 - distCenter, 0.75);

          var f1 = Math.sin(t * 3.1 + b * 0.35);
          var f2 = Math.cos(t * 5.3 - b * 0.52);
          var f3 = Math.sin(t * 1.9 + b * 0.14);
          var raw = Math.abs(f1 * 0.45 + f2 * 0.35 + f3 * 0.2);
          var target = (0.08 + raw * 0.92) * envelope * maxBarH * boost;

          bars[b] += (target - bars[b]) * 0.18;
          var h = bars[b];
          var bx = startX + b * step + (step - barW) * 0.5;

          var grad = ctx.createLinearGradient(0, midY - h, 0, midY + h);
          if (errorFlash > 0.05) {
            grad.addColorStop(0, "rgba(239,68,68,0.05)");
            grad.addColorStop(0.5, "rgba(239,68,68," + (0.45 + errorFlash * 0.4) + ")");
            grad.addColorStop(1, "rgba(239,68,68,0.05)");
          } else {
            var peakAlpha = 0.22 + (1 - distCenter) * 0.28 + energy * 0.25 + successFlash * 0.3;
            grad.addColorStop(0, "rgba(34,211,238,0.02)");
            grad.addColorStop(0.35, "rgba(34,211,238," + (peakAlpha * 0.75).toFixed(3) + ")");
            grad.addColorStop(0.5, "rgba(255,255,255," + Math.min(0.85, peakAlpha).toFixed(3) + ")");
            grad.addColorStop(0.65, "rgba(34,211,238," + (peakAlpha * 0.75).toFixed(3) + ")");
            grad.addColorStop(1, "rgba(34,211,238,0.02)");
          }

          ctx.fillStyle = grad;
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(bx, midY - h, barW, h * 2, barW * 0.5);
          } else {
            ctx.rect(bx, midY - h, barW, h * 2);
          }
          ctx.fill();
        }

        rafId = requestAnimationFrame(draw);
      }

      rafId = requestAnimationFrame(draw);

      input.addEventListener("input", function () {
        energy = Math.min(1.1, energy + 0.45);
        if (err.textContent) err.textContent = "";
      });

      form.addEventListener("submit", function (e) {
        e.preventDefault();
        if (KEYS.indexOf(input.value) !== -1) {
          try {
            sessionStorage.setItem(STORAGE, "1");
          } catch (ex) {}
          successFlash = 0.25;
          energy = 1.2;
          card.classList.add("gate-ok");
          err.style.color = "#4ade80";
          err.textContent = "Acceso concedido";
          setTimeout(function () {
            gate.classList.add("gate-unlocking");
          }, 260);
          setTimeout(function () {
            cancelAnimationFrame(rafId);
            window.removeEventListener("resize", resize);
            gate.remove();
            style.remove();
            mountLogoutButton();
          }, 820);
        } else {
          errorFlash = 1;
          energy = 0.8;
          err.textContent = "Clave incorrecta";
          wrap.classList.remove("gate-shake");
          void wrap.offsetWidth;
          wrap.classList.add("gate-shake");
          input.value = "";
          input.focus();
        }
      });

      input.focus();
    }

    if (document.body) {
      mount();
    } else {
      document.addEventListener("DOMContentLoaded", mount);
    }
  }

  if (isUnlocked()) {
    if (document.body) {
      mountLogoutButton();
    } else {
      document.addEventListener("DOMContentLoaded", mountLogoutButton);
    }
  } else {
    showGate();
  }
})();
