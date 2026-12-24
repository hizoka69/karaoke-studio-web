(function () {
  var KEY = "Joaquito547";
  var STORAGE = "hizoka_gate_ok";

  try {
    if (sessionStorage.getItem(STORAGE) === "1") return;
  } catch (e) {}

  var style = document.createElement("style");
  style.id = "hizoka-gate-style";
  style.textContent =
    "html,body{background:#000!important;overflow:hidden!important;}" +
    "body>*:not(#hizoka-gate){display:none!important;}" +
    "#hizoka-gate{position:fixed;inset:0;z-index:2147483647;background:#000;color:#fff;" +
    "display:flex;align-items:center;justify-content:center;font-family:system-ui,-apple-system,sans-serif;padding:24px;}" +
    "#hizoka-gate form{display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;max-width:300px;}" +
    "#hizoka-gate h1{margin:0;font-size:1.5rem;font-weight:700;letter-spacing:0.12em;text-align:center;color:#fff;}" +
    "#hizoka-gate input{width:100%;box-sizing:border-box;background:#000;color:#fff;border:1px solid #333;" +
    "border-radius:6px;padding:12px 14px;font-size:1rem;text-align:center;outline:none;}" +
    "#hizoka-gate input:focus{border-color:#fff;}" +
    "#hizoka-gate button{width:100%;background:#fff;color:#000;border:none;border-radius:6px;" +
    "padding:10px 14px;font-size:0.95rem;font-weight:600;cursor:pointer;}" +
    "#hizoka-gate button:hover{opacity:0.85;}" +
    "#hizoka-gate .gate-err{min-height:1.1em;font-size:0.85rem;color:#ef4444;margin:0;}";
  document.head.appendChild(style);

  function mount() {
    var gate = document.createElement("div");
    gate.id = "hizoka-gate";
    gate.innerHTML =
      '<form autocomplete="off">' +
      "<h1>ERES HIZOKA?</h1>" +
      '<input type="password" placeholder="Clave" autocomplete="off" autofocus />' +
      '<button type="submit">Entrar</button>' +
      '<p class="gate-err" aria-live="polite"></p>' +
      "</form>";

    var form = gate.querySelector("form");
    var input = gate.querySelector("input");
    var err = gate.querySelector(".gate-err");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (input.value === KEY) {
        try {
          sessionStorage.setItem(STORAGE, "1");
        } catch (ex) {}
        gate.remove();
        style.remove();
      } else {
        err.textContent = "Clave incorrecta";
        input.value = "";
        input.focus();
      }
    });

    document.body.prepend(gate);
    input.focus();
  }

  if (document.body) {
    mount();
  } else {
    document.addEventListener("DOMContentLoaded", mount);
  }
})();
