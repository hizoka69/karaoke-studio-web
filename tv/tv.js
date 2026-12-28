/* ============================================================================
 * Kantora TV — Universal ES5 Smart TV Engine (Zero ES6 / Zero fetch-only)
 * Works on Onn Linux TV, LG webOS 3+, Samsung Tizen, Android TV, Google TV,
 * Master-G, Fire TV, and modern desktop browsers.
 * ============================================================================ */
(function () {
  var isKantorasing =
    window.location.hostname &&
    window.location.hostname.toLowerCase().indexOf("kantorasing.com") !== -1;
  var DIRECT_API_URL = "https://pbixrjtyjzhgmgjsagdm.supabase.co/functions/v1/tv-portal";
  var PROXY_API_URL = "/api/tv-portal";
  // Always talk directly to Supabase to avoid triggering Vercel Security Checkpoint on TV polling.
  // Falls back to same-origin /api/tv-portal only if a legacy TV fails direct CORS/TLS (status 0).
  var TV_API_URL = DIRECT_API_URL;
  var STORAGE_KEY = "kantora_tv_session_v1";

  function getQueryParam(name) {
    var search = String(window.location.search || "").replace(/^\?/, "");
    if (!search) return "";
    var parts = search.split("&");
    for (var i = 0; i < parts.length; i++) {
      var kv = parts[i].split("=");
      if (decodeURIComponent(kv[0] || "") === name) {
        return decodeURIComponent((kv[1] || "").replace(/\+/g, " "));
      }
    }
    return "";
  }

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function extend(target, src) {
    var out = {};
    var k;
    if (target) {
      for (k in target) {
        if (Object.prototype.hasOwnProperty.call(target, k)) out[k] = target[k];
      }
    }
    if (src) {
      for (k in src) {
        if (Object.prototype.hasOwnProperty.call(src, k)) out[k] = src[k];
      }
    }
    return out;
  }

  function hasCls(el, cls) {
    if (!el) return false;
    return (" " + (el.className || "") + " ").indexOf(" " + cls + " ") !== -1;
  }

  function addCls(el, cls) {
    if (!el || hasCls(el, cls)) return;
    el.className = (el.className ? el.className + " " : "") + cls;
  }

  function removeCls(el, cls) {
    if (!el) return;
    var parts = String(el.className || "").split(/\s+/);
    var keep = [];
    for (var i = 0; i < parts.length; i++) {
      if (parts[i] && parts[i] !== cls) keep.push(parts[i]);
    }
    el.className = keep.join(" ");
  }

  function setCls(el, cls, on) {
    if (on) addCls(el, cls);
    else removeCls(el, cls);
  }

  function findAncestorAction(el) {
    var cur = el;
    while (cur && cur !== document) {
      if (cur.getAttribute && cur.getAttribute("data-action")) return cur;
      cur = cur.parentNode;
    }
    return null;
  }

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatSec(sec) {
    if (!sec || isNaN(sec) || sec < 0) return "0:00";
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ":" + pad2(s);
  }

  // Classic XMLHttpRequest JSON POST (works on every Smart TV browser since 2013)
  function apiPost(payload, onOk, onErr, retriedProxy) {
    try {
      var xhr = new XMLHttpRequest();
      var done = false;
      xhr.open("POST", TV_API_URL, true);
      xhr.setRequestHeader("Content-Type", "application/json");
      xhr.timeout = 12000;
      function failOrFallback(err) {
        if (done) return;
        done = true;
        if (!retriedProxy && isKantorasing && TV_API_URL === DIRECT_API_URL && xhr.status === 0) {
          TV_API_URL = PROXY_API_URL;
          apiPost(payload, onOk, onErr, true);
          return;
        }
        if (onErr) onErr(err);
      }
      xhr.onreadystatechange = function () {
        if (xhr.readyState !== 4 || done) return;
        if (xhr.status >= 200 && xhr.status < 500) {
          done = true;
          try {
            var data = JSON.parse(xhr.responseText || "{}");
            if (onOk) onOk(data, xhr.status);
          } catch (parseErr) {
            if (onErr) onErr(parseErr);
          }
        } else {
          failOrFallback(new Error("HTTP " + xhr.status));
        }
      };
      xhr.onerror = function () {
        failOrFallback(new Error("Network error"));
      };
      xhr.ontimeout = function () {
        failOrFallback(new Error("Timeout"));
      };
      xhr.send(JSON.stringify(payload));
    } catch (err) {
      if (onErr) onErr(err);
    }
  }

  var appPlatform = getQueryParam("app").toLowerCase() || "web-tv";
  var isWebOs = appPlatform === "webos" || /Web0S|webOS/i.test(navigator.userAgent || "");
  if (isWebOs && document.body) {
    addCls(document.body, "tv-webos");
  }

  // Dedicated Audio Stream Backend (Render Docker: kantora-v2/services/tv-audio)
  // Enables 100% pure HTML5 <audio> playback + real Web Audio FFT MilkDrop reactivity
  // with ZERO YouTube iframe Error 5 / Error 150 / 44s BotGuard cutoffs on any Smart TV!
  var DEFAULT_AUDIO_API_BASE = "https://kantora-tv-audio.onrender.com";
  var AUDIO_STORAGE_KEY = "kantora_tv_audio_url_v1";
  var AUDIO_API_BASE = (function () {
    var qp = getQueryParam("audio").trim();
    if (qp === "off" || qp === "none") {
      try { if (window.localStorage) window.localStorage.removeItem(AUDIO_STORAGE_KEY); } catch (e) {}
      return "";
    }
    if (qp && /^https?:\/\//i.test(qp)) {
      var clean = qp.replace(/\/+$/, "");
      try { if (window.localStorage) window.localStorage.setItem(AUDIO_STORAGE_KEY, clean); } catch (e) {}
      return clean;
    }
    try {
      var stored = window.localStorage ? window.localStorage.getItem(AUDIO_STORAGE_KEY) : "";
      if (stored && /^https?:\/\//i.test(stored)) return stored.replace(/\/+$/, "");
    } catch (e) {}
    return DEFAULT_AUDIO_API_BASE;
  })();

  var state = {
    roomCode: "",
    hostSecret: "",
    pin: "",
    hostPin: "",
    qrUrl: "",
    qrSvg: "",
    room: null,
    activeSongId: null,
    currentSongObj: null,
    activeVideoId: "",
    playbackEngine: AUDIO_API_BASE ? "audio" : "youtube",
    prefetchedVid: "",
    triedVideoIds: [],
    fallbackQueue: [],
    fallbackFetched: false,
    fallbackInProgress: false,
    overrideThumbBySongId: {},
    error5RetriesByVid: {},
    lastGoodTimeSec: 0,
    recreateTimer: null,
    pendingSongForCountdown: null,
    countdownSec: 0,
    countdownTimer: null,
    showStageQr: true,
    dockVisible: true,
    dockTimer: null,
    infoDimTimer: null,
    drawerOpen: false,
    lastAckCmdSeq: 0,
    advancing: false,
    syncInFlight: false,
    syncTimer: null,
    isPlayingNow: false,
    ytReady: false,
    ytPlayer: null,
    pendingVideoToLoad: null,
    autoplayCheckTimer: null,
    errorSkipTimer: null,
    toastTimer: null,
    lyrics: null,
    lyricsLoading: false,
    lyricsEnabled: true,
    lyricsOffsetSec: 0,
    lastLyricIdx: -99,
    lastWordIdx: -99,
    lyricsTimer: null,
  };

  var lobbyEl = document.getElementById("tv-lobby");
  var stageEl = document.getElementById("tv-stage");
  var countdownEl = document.getElementById("tv-countdown");
  var drawerBackdropEl = document.getElementById("tv-drawer-backdrop");
  var drawerBodyEl = document.getElementById("tv-drawer-body");
  var toastEl = document.getElementById("tv-toast");
  var connPillEl = document.getElementById("tv-conn-pill");
  var connTextEl = document.getElementById("tv-conn-text");
  var clockEl = document.getElementById("tv-clock");
  var platformLabelEl = document.getElementById("tv-platform-label");

  var roomCodeEl = document.getElementById("tv-room-code");
  var guestPinEl = document.getElementById("tv-guest-pin");
  var hostPinEl = document.getElementById("tv-host-pin");
  var qrBoxEl = document.getElementById("tv-qr-box");
  var stageQrBoxEl = document.getElementById("tv-stage-qr-box");
  var qrShortUrlEl = document.getElementById("tv-qr-short-url");
  var lobbyQueueListEl = document.getElementById("tv-lobby-queue-list");
  var lobbyPendingBadgeEl = document.getElementById("tv-lobby-pending-badge");

  var btnStartQueue = document.getElementById("btn-start-queue");
  var btnOpenQueueLabel = document.getElementById("btn-open-queue-label");
  var btnFairLabel = document.getElementById("btn-fair-label");
  var btnApprovalLabel = document.getElementById("btn-approval-label");

  var stageInfoEl = document.getElementById("tv-stage-info");
  var stageThumbEl = document.getElementById("tv-stage-thumb");
  var artBgImgEl = document.getElementById("tv-art-bg-img");
  var milkdropCanvasEl = document.getElementById("tv-milkdrop-canvas");
  var audioEl = document.getElementById("tv-audio");
  var audioCenterEl = document.getElementById("tv-audio-center");
  var audioCenterImgEl = document.getElementById("tv-audio-center-img");
  var audioCenterTitleEl = document.getElementById("tv-audio-center-title");
  var audioCenterSubEl = document.getElementById("tv-audio-center-sub");
  var stageSingerEl = document.getElementById("tv-stage-singer");
  var stageSongEl = document.getElementById("tv-stage-song");
  var gateTitleEl = document.getElementById("tv-gate-title");
  var gateDescEl = document.getElementById("tv-gate-desc");
  var gateBtnEl = document.getElementById("tv-gate-btn");
  var stageQrEl = document.getElementById("tv-stage-qr");
  var stageQrCodeEl = document.getElementById("tv-stage-qr-code");
  var stageQrPinEl = document.getElementById("tv-stage-qr-pin");
  var stageNextEl = document.getElementById("tv-stage-next");
  var stageNextTextEl = document.getElementById("tv-stage-next-text");
  var stageDockEl = document.getElementById("tv-stage-dock");
  var autoplayGateEl = document.getElementById("tv-autoplay-gate");
  var lblStagePlayPause = document.getElementById("lbl-stage-playpause");
  var lblStageQueue = document.getElementById("lbl-stage-queue");
  var lblStageQr = document.getElementById("lbl-stage-qr");
  var lblStageLyrics = document.getElementById("lbl-stage-lyrics");
  var lblStageVisual = document.getElementById("lbl-stage-visual");

  var milkdrop = window.KantoraMilkdrop && milkdropCanvasEl ? new window.KantoraMilkdrop(milkdropCanvasEl) : null;
  if (lblStageVisual && milkdrop) {
    lblStageVisual.textContent = "Fondo: " + milkdrop.getPresetName();
  }

  var lyricsStageEl = document.getElementById("tv-lyrics-stage");
  var lyrPrevEl = document.getElementById("lyr-prev");
  var lyrCurrTextEl = document.getElementById("lyr-curr-text");
  var lyrNext1El = document.getElementById("lyr-next1");
  var lyrNext2El = document.getElementById("lyr-next2");
  var lyricsCueEl = document.getElementById("tv-lyrics-cue");
  var lyricsCueTextEl = document.getElementById("tv-lyrics-cue-text");
  var stageProgressEl = document.getElementById("tv-stage-progress");
  var progCurEl = document.getElementById("tv-prog-cur");
  var progDurEl = document.getElementById("tv-prog-dur");
  var progFillEl = document.getElementById("tv-prog-fill");
  var progSyncEl = document.getElementById("tv-prog-sync");

  var countdownNumEl = document.getElementById("tv-countdown-num");
  var countdownSingerEl = document.getElementById("tv-countdown-singer");
  var countdownSongEl = document.getElementById("tv-countdown-song");

  if (appPlatform === "android-tv") {
    platformLabelEl.textContent = "ANDROID TV · MODO AUTÓNOMO";
  } else if (appPlatform === "webos") {
    platformLabelEl.textContent = "LG WEBOS · MODO AUTÓNOMO";
  } else if (appPlatform === "tizen") {
    platformLabelEl.textContent = "SAMSUNG TIZEN · MODO AUTÓNOMO";
  }

  function showToast(msg, ms) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    removeCls(toastEl, "hidden");
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      addCls(toastEl, "hidden");
    }, ms || 3200);
  }

  function updateClock() {
    if (!clockEl) return;
    var now = new Date();
    clockEl.textContent = pad2(now.getHours()) + ":" + pad2(now.getMinutes());
  }
  updateClock();
  setInterval(updateClock, 15000);

  function loadSavedSession() {
    try {
      var raw = window.localStorage ? window.localStorage.getItem(STORAGE_KEY) : null;
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession() {
    try {
      if (window.localStorage) {
        window.localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            roomCode: state.roomCode,
            hostSecret: state.hostSecret,
            pin: state.pin,
            hostPin: state.hostPin,
          })
        );
      }
    } catch (e) {}
  }

  function renderQrBoxes() {
    if (!state.qrSvg) return;
    if (qrBoxEl) qrBoxEl.innerHTML = state.qrSvg;
    if (stageQrBoxEl) stageQrBoxEl.innerHTML = state.qrSvg;
  }

  function setConnStatus(kind, label) {
    removeCls(connPillEl, "online");
    removeCls(connPillEl, "error");
    if (kind === "online") addCls(connPillEl, "online");
    if (kind === "error") addCls(connPillEl, "error");
    connTextEl.textContent = label;
  }

  // ─── Universal Synchronized Lyrics Engine (Word-by-Word Highlight) ───────
  function resetLyricsState() {
    state.lyrics = null;
    state.lyricsLoading = false;
    state.lyricsOffsetSec = 0;
    state.lastLyricIdx = -99;
    state.lastWordIdx = -99;
    removeCls(stageEl, "lyrics-active");
    addCls(lyricsStageEl, "hidden");
    addCls(stageProgressEl, "hidden");
    addCls(progSyncEl, "hidden");
    lyrPrevEl.textContent = "";
    lyrCurrTextEl.innerHTML = "";
    lyrNext1El.textContent = "";
    lyrNext2El.textContent = "";
    addCls(lyricsCueEl, "hidden");
    updateLyricsButtonLabel();
  }

  function updateLyricsButtonLabel() {
    if (!lblStageLyrics) return;
    var pureAudio = state.playbackEngine === "audio";
    if (state.lyricsLoading) {
      lblStageLyrics.textContent = "Cargando letra...";
    } else if (!state.lyrics || !state.lyrics.found) {
      lblStageLyrics.textContent = pureAudio ? "Sin letra" : "Solo Video";
    } else {
      lblStageLyrics.textContent = state.lyricsEnabled ? "Letras: ON" : (pureAudio ? "Solo Visual" : "Solo Video");
    }
    var showOverlay = Boolean(state.lyricsEnabled && state.lyrics && state.lyrics.found);
    var showMilkdrop = showOverlay || pureAudio;
    setCls(stageEl, "lyrics-active", showOverlay);
    setCls(stageEl, "milkdrop-active", showMilkdrop);
    setCls(lyricsStageEl, "hidden", !showOverlay);
    if (audioCenterEl) {
      setCls(audioCenterEl, "hidden", !(pureAudio && !showOverlay));
    }
    if (milkdrop) {
      if (showMilkdrop && !hasCls(stageEl, "hidden")) milkdrop.start();
      else if (!showMilkdrop) milkdrop.stop();
    }
  }

  function cycleMilkdropVisual() {
    if (!milkdrop) return;
    var name = milkdrop.nextPreset();
    if (lblStageVisual) lblStageVisual.textContent = "Fondo: " + name;
    showToast("Visual MilkDrop: " + name, 2000);
  }

  function updateSyncBadge() {
    if (!progSyncEl) return;
    if (Math.abs(state.lyricsOffsetSec) < 0.05) {
      addCls(progSyncEl, "hidden");
    } else {
      var sign = state.lyricsOffsetSec > 0 ? "+" : "";
      progSyncEl.textContent = "Sync " + sign + state.lyricsOffsetSec.toFixed(1) + "s";
      removeCls(progSyncEl, "hidden");
    }
  }

  function fetchLyricsForSong(song) {
    if (!song || !state.roomCode || !state.hostSecret) return;
    var targetSongId = song.id;
    resetLyricsState();
    state.lyricsLoading = true;
    updateLyricsButtonLabel();

    apiPost(
      {
        action: "lyrics",
        roomCode: state.roomCode,
        hostSecret: state.hostSecret,
        videoId: song.video_id || "",
        title: song.title || song.parsed_title || "",
        artist: song.parsed_artist || "",
        channel: song.channel || "",
        durationStr: song.duration_str || "",
      },
      function (res) {
        if (state.activeSongId !== targetSongId) return;
        state.lyricsLoading = false;
        if (res && res.ok && res.found && res.lines && res.lines.length > 0) {
          state.lyrics = res;
          state.lyricsEnabled = true;
          state.lastLyricIdx = -99;
          state.lastWordIdx = -99;
          updateLyricsButtonLabel();
          renderLyricsAtTime(0, 0);
        } else {
          state.lyrics = { found: false, synced: false, lines: [] };
          updateLyricsButtonLabel();
        }
      },
      function () {
        if (state.activeSongId !== targetSongId) return;
        state.lyricsLoading = false;
        state.lyrics = { found: false, synced: false, lines: [] };
        updateLyricsButtonLabel();
      }
    );
  }

  function renderWordProgress(lineText, progressRatio) {
    var words = String(lineText || "").split(/\s+/);
    if (words.length === 0) {
      lyrCurrTextEl.innerHTML = "";
      return;
    }
    var activeCount = Math.max(1, Math.min(words.length, Math.ceil(progressRatio * words.length)));
    if (activeCount === state.lastWordIdx) return;
    state.lastWordIdx = activeCount;

    var out = "";
    for (var w = 0; w < words.length; w++) {
      var cls = w < activeCount - 1 ? "lyr-w-on" : w === activeCount - 1 ? "lyr-w-now" : "lyr-w";
      out += '<span class="' + cls + '">' + esc(words[w]) + "</span>" + (w < words.length - 1 ? " " : "");
    }
    lyrCurrTextEl.innerHTML = out;
  }

  function renderLyricsAtTime(curSec, durSec) {
    if (durSec > 0) {
      removeCls(stageProgressEl, "hidden");
      progCurEl.textContent = formatSec(curSec);
      progDurEl.textContent = formatSec(durSec);
      var pct = Math.max(0, Math.min(100, (curSec / durSec) * 100));
      progFillEl.style.width = pct.toFixed(1) + "%";
    }

    if (!state.lyricsEnabled || !state.lyrics || !state.lyrics.found) return;
    var lines = state.lyrics.lines;
    if (!lines || lines.length === 0) return;

    if (!state.lyrics.synced) {
      var estIdx = durSec > 0 ? Math.min(lines.length - 1, Math.floor((curSec / durSec) * lines.length)) : 0;
      if (estIdx !== state.lastLyricIdx) {
        state.lastLyricIdx = estIdx;
        lyrPrevEl.textContent = estIdx > 0 ? lines[estIdx - 1].text : "";
        lyrCurrTextEl.innerHTML = '<span class="lyr-w-now">' + esc(lines[estIdx] ? lines[estIdx].text : "") + "</span>";
        lyrNext1El.textContent = lines[estIdx + 1] ? lines[estIdx + 1].text : "";
        lyrNext2El.textContent = lines[estIdx + 2] ? lines[estIdx + 2].text : "";
        addCls(lyricsCueEl, "hidden");
      }
      return;
    }

    var timeMs = (curSec + state.lyricsOffsetSec) * 1000;
    var activeIdx = -1;
    for (var i = lines.length - 1; i >= 0; i--) {
      if (lines[i].time !== null && timeMs >= lines[i].time) {
        activeIdx = i;
        break;
      }
    }

    if (activeIdx === -1) {
      if (state.lastLyricIdx !== -1) {
        state.lastLyricIdx = -1;
        state.lastWordIdx = -99;
        lyrPrevEl.textContent = "";
        lyrCurrTextEl.innerHTML = lines[0] ? '<span class="lyr-w">' + esc(lines[0].text) + "</span>" : "";
        lyrNext1El.textContent = lines[1] ? lines[1].text : "";
        lyrNext2El.textContent = lines[2] ? lines[2].text : "";
      }
      var secUntilFirst = lines[0] && lines[0].time !== null ? Math.ceil((lines[0].time - timeMs) / 1000) : 0;
      lyricsCueTextEl.textContent =
        secUntilFirst > 0 && secUntilFirst <= 5 ? "EMPIEZAS EN " + secUntilFirst + "..." : "INTRODUCCIÓN MUSICAL";
      removeCls(lyricsCueEl, "hidden");
      return;
    }

    var currLine = lines[activeIdx];
    var nextLine = lines[activeIdx + 1] || null;
    var nextLine2 = lines[activeIdx + 2] || null;
    var prevLine = activeIdx > 0 ? lines[activeIdx - 1] : null;

    if (activeIdx !== state.lastLyricIdx) {
      state.lastLyricIdx = activeIdx;
      state.lastWordIdx = -99;
      lyrPrevEl.textContent = prevLine ? prevLine.text : "";
      lyrNext1El.textContent = nextLine ? nextLine.text : "";
      lyrNext2El.textContent = nextLine2 ? nextLine2.text : "";
    }

    var lineStart = currLine.time || 0;
    var lineEnd = nextLine && nextLine.time !== null ? nextLine.time : lineStart + 4500;
    var span = Math.max(800, Math.min(lineEnd - lineStart, 7500));
    var ratio = Math.max(0, Math.min(1, (timeMs - lineStart) / span));
    renderWordProgress(currLine.text, ratio);

    if (nextLine && nextLine.time !== null && nextLine.time - lineStart > 7500 && timeMs > lineStart + 5200) {
      var waitSec = Math.ceil((nextLine.time - timeMs) / 1000);
      if (waitSec > 0) {
        lyricsCueTextEl.textContent = waitSec <= 5 ? "SIGUIENTE VERSO EN " + waitSec + "..." : "PAUSA INSTRUMENTAL";
        removeCls(lyricsCueEl, "hidden");
      } else {
        addCls(lyricsCueEl, "hidden");
      }
    } else {
      addCls(lyricsCueEl, "hidden");
    }
  }

  function startLyricsLoop() {
    if (state.lyricsTimer) return;
    state.lyricsTimer = setInterval(function () {
      if (hasCls(stageEl, "hidden")) return;
      if (state.playbackEngine === "audio" && audioEl) {
        var acur = Number(audioEl.currentTime || 0);
        var adur = Number(audioEl.duration || 0);
        if (!isFinite(adur) || isNaN(adur)) adur = 0;
        if (acur > 0) state.lastGoodTimeSec = acur;
        renderLyricsAtTime(acur, adur);
        return;
      }
      if (state.ytPlayer && typeof state.ytPlayer.getCurrentTime === "function") {
        try {
          if (typeof state.ytPlayer.getVideoData === "function" && state.activeVideoId) {
            var vd = state.ytPlayer.getVideoData();
            if (vd && vd.video_id && vd.video_id !== state.activeVideoId) {
              return;
            }
          }
          var cur = state.ytPlayer.getCurrentTime() || 0;
          var dur = typeof state.ytPlayer.getDuration === "function" ? state.ytPlayer.getDuration() || 0 : 0;
          if (cur > 0) state.lastGoodTimeSec = cur;
          renderLyricsAtTime(cur, dur);
        } catch (e) {}
      }
    }, 60);
  }

  function stopLyricsLoop() {
    if (state.lyricsTimer) {
      clearInterval(state.lyricsTimer);
      state.lyricsTimer = null;
    }
  }

  function adjustLyricsSync(delta) {
    state.lyricsOffsetSec =
      delta === 0 ? 0 : Math.max(-15, Math.min(15, Math.round((state.lyricsOffsetSec + delta) * 10) / 10));
    state.lastLyricIdx = -99;
    state.lastWordIdx = -99;
    updateSyncBadge();
    var sign = state.lyricsOffsetSec > 0 ? "+" : "";
    showToast("Sincronización de letra: " + sign + state.lyricsOffsetSec.toFixed(1) + "s", 2000);
  }

  function toggleLyricsMode() {
    if (!state.lyrics || !state.lyrics.found) {
      showToast("Esta canción no tiene letra externa; usando el video.", 2500);
      return;
    }
    state.lyricsEnabled = !state.lyricsEnabled;
    state.lastLyricIdx = -99;
    state.lastWordIdx = -99;
    updateLyricsButtonLabel();
    showToast(state.lyricsEnabled ? "Letras Kantora activadas" : "Modo Solo Video", 1800);
  }

  // ─── Pure HTML5 <audio> Engine (Zero Video / Zero 44s Cutoff / Live FFT) ─
  function wakeAudioBackend() {
    if (!AUDIO_API_BASE) return;
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", AUDIO_API_BASE + "/health", true);
      xhr.timeout = 35000;
      xhr.send();
    } catch (e) {}
  }

  function prefetchAudioTrack(videoId) {
    if (!AUDIO_API_BASE || !videoId || state.prefetchedVid === videoId) return;
    state.prefetchedVid = videoId;
    try {
      var xhr = new XMLHttpRequest();
      xhr.open("GET", AUDIO_API_BASE + "/prefetch/" + encodeURIComponent(videoId), true);
      xhr.timeout = 75000;
      xhr.send();
    } catch (e) {}
  }

  function stopNativeAudio() {
    if (!audioEl) return;
    try {
      audioEl.pause();
      audioEl.removeAttribute("src");
      audioEl.load();
    } catch (e) {}
  }

  function bindNativeAudioEvents() {
    if (!audioEl) return;
    audioEl.addEventListener("playing", function () {
      if (state.playbackEngine !== "audio") return;
      state.fallbackInProgress = false;
      state.isPlayingNow = true;
      addCls(autoplayGateEl, "hidden");
      updatePlayPauseButton(true);
      syncPlaybackState("playing");
      if (milkdrop) {
        milkdrop.attachAudio(audioEl);
        milkdrop.resumeAudioContext();
        milkdrop.start();
      }
      startLyricsLoop();
      armStageDimmer();
    });

    audioEl.addEventListener("pause", function () {
      if (state.playbackEngine !== "audio") return;
      if (audioEl.ended) return;
      state.isPlayingNow = false;
      updatePlayPauseButton(false);
      syncPlaybackState("paused");
    });

    audioEl.addEventListener("ended", function () {
      if (state.playbackEngine !== "audio") return;
      state.isPlayingNow = false;
      updatePlayPauseButton(false);
      stopLyricsLoop();
      advanceToNextSong();
    });

    audioEl.addEventListener("error", function () {
      if (state.playbackEngine !== "audio" || !state.currentSongObj || hasCls(stageEl, "hidden")) return;
      var curSong = state.currentSongObj;
      // On LG webOS 6 (Chrome 79), YouTube iframe cuts off at 44s, so retry audio stream once cleanly before fallback
      if (!curSong._audioRetried && curSong.video_id) {
        curSong._audioRetried = true;
        showToast("Reintentando pista de audio...", 2800);
        setTimeout(function () {
          if (state.activeSongId !== curSong.id || state.playbackEngine !== "audio") return;
          audioEl.src = AUDIO_API_BASE + "/stream/" + encodeURIComponent(curSong.video_id) + "?r=1";
          try { audioEl.play(); } catch (e) {}
        }, 2500);
        return;
      }
      showToast("Pista no disponible en audio — intentando respaldo...", 2600);
      state.playbackEngine = "youtube";
      stopNativeAudio();
      loadYouTubeApi();
      mountOrLoadVideo(curSong, 0);
    });
  }
  bindNativeAudioEvents();

  function playViaNativeAudio(song) {
    if (!audioEl || !AUDIO_API_BASE || !song || !song.video_id) return false;
    destroyYtPlayer();
    state.playbackEngine = "audio";
    state.activeVideoId = song.video_id;
    state.fallbackInProgress = false;
    addCls(autoplayGateEl, "hidden");
    updateLyricsButtonLabel();
    if (milkdrop) milkdrop.start();
    showToast("Preparando audio karaoke...", 2200);

    audioEl.src = AUDIO_API_BASE + "/stream/" + encodeURIComponent(song.video_id);
    audioEl.volume = 1.0;
    audioEl.muted = false;
    try {
      var p = audioEl.play();
      if (p && typeof p.then === "function") {
        p.then(function () {
          if (milkdrop) milkdrop.attachAudio(audioEl);
        }).catch(function () {
          // Autoplay blocked on browser -> show friendly OK prompt
          gateTitleEl.textContent = "Listo para cantar";
          gateDescEl.innerHTML = "Presiona <strong>OK</strong> en tu control remoto para iniciar el audio con MilkDrop.";
          gateBtnEl.textContent = "Comenzar con sonido";
          removeCls(autoplayGateEl, "hidden");
          focusDefaultInCurrentLayer();
        });
      }
    } catch (e) {}
    return true;
  }

  function playerPlay() {
    if (state.playbackEngine === "audio" && audioEl) {
      if (milkdrop) {
        milkdrop.attachAudio(audioEl);
        milkdrop.resumeAudioContext();
      }
      try { audioEl.play(); } catch (e) {}
    } else if (state.ytPlayer && typeof state.ytPlayer.playVideo === "function") {
      try {
        state.ytPlayer.unMute();
        state.ytPlayer.setVolume(100);
        state.ytPlayer.playVideo();
      } catch (e) {}
    }
  }

  function playerPause() {
    if (state.playbackEngine === "audio" && audioEl) {
      try { audioEl.pause(); } catch (e) {}
    } else if (state.ytPlayer && typeof state.ytPlayer.pauseVideo === "function") {
      try { state.ytPlayer.pauseVideo(); } catch (e) {}
    }
  }

  function playerToggle() {
    if (state.playbackEngine === "audio" && audioEl) {
      if (audioEl.paused) playerPlay();
      else playerPause();
    } else if (state.ytPlayer && typeof state.ytPlayer.getPlayerState === "function") {
      var st = state.ytPlayer.getPlayerState();
      if (st === 1) playerPause();
      else playerPlay();
    }
  }

  function playerRestart() {
    if (state.playbackEngine === "audio" && audioEl) {
      try {
        audioEl.currentTime = 0;
        playerPlay();
      } catch (e) {}
    } else if (state.ytPlayer && typeof state.ytPlayer.seekTo === "function") {
      try {
        state.ytPlayer.seekTo(0, true);
        state.ytPlayer.playVideo();
      } catch (e) {}
    }
  }

  // ─── YouTube IFrame API (Fallback when no Audio Backend URL is configured) ─
  function loadYouTubeApi() {
    if (window.YT && window.YT.Player) {
      state.ytReady = true;
      return;
    }
    var tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }

  window.onYouTubeIframeAPIReady = function () {
    state.ytReady = true;
    if (state.pendingVideoToLoad) {
      var pending = state.pendingVideoToLoad;
      state.pendingVideoToLoad = null;
      mountOrLoadVideo(pending);
    }
  };

  function updatePlayPauseButton(isPlaying) {
    lblStagePlayPause.textContent = isPlaying ? "Pausar" : "Reproducir";
  }

  function destroyYtPlayer() {
    if (state.recreateTimer) {
      clearTimeout(state.recreateTimer);
      state.recreateTimer = null;
    }
    if (state.ytPlayer) {
      try {
        if (typeof state.ytPlayer.stopVideo === "function") state.ytPlayer.stopVideo();
      } catch (e) {}
      try {
        if (typeof state.ytPlayer.destroy === "function") state.ytPlayer.destroy();
      } catch (e) {}
      state.ytPlayer = null;
    }
    var existing = document.getElementById("yt-player");
    if (existing && existing.tagName && existing.tagName.toLowerCase() === "iframe" && existing.parentNode) {
      var freshDiv = document.createElement("div");
      freshDiv.id = "yt-player";
      existing.parentNode.replaceChild(freshDiv, existing);
    } else if (!existing) {
      var wrap = document.querySelector(".tv-video-wrap");
      if (wrap) {
        var newDiv = document.createElement("div");
        newDiv.id = "yt-player";
        wrap.insertBefore(newDiv, wrap.firstChild);
      }
    }
  }

  function createFreshYtPlayer(videoId, startSec) {
    destroyYtPlayer();
    var pVars = {
      autoplay: 1,
      controls: 0,
      disablekb: 1,
      fs: 0,
      iv_load_policy: 3,
      modestbranding: 1,
      playsinline: 1,
      rel: 0,
      html5: 1,
      origin: window.location.protocol + "//" + window.location.host,
    };
    if (startSec && startSec > 2) {
      pVars.start = Math.floor(startSec);
    }

    state.ytPlayer = new window.YT.Player("yt-player", {
      width: "100%",
      height: "100%",
      videoId: videoId,
      playerVars: pVars,
      events: {
        onReady: function (e) {
          try {
            e.target.unMute();
            e.target.setVolume(100);
            e.target.playVideo();
          } catch (err) {}
          scheduleAutoplayCheck();
        },
        onStateChange: function (e) {
          var YTS = window.YT.PlayerState;
          if (e.data === YTS.PLAYING) {
            state.fallbackInProgress = false;
            state.isPlayingNow = true;
            addCls(autoplayGateEl, "hidden");
            updatePlayPauseButton(true);
            syncPlaybackState("playing");
            startLyricsLoop();
            armStageDimmer();
          } else if (e.data === YTS.PAUSED) {
            state.isPlayingNow = false;
            updatePlayPauseButton(false);
            syncPlaybackState("paused");
          } else if (e.data === YTS.ENDED) {
            state.isPlayingNow = false;
            updatePlayPauseButton(false);
            stopLyricsLoop();
            advanceToNextSong();
          }
        },
        onError: function (e) {
          var code = Number((e && e.data) || 0);
          var curSong = state.currentSongObj;
          var curVid = state.activeVideoId || (curSong && curSong.video_id) || "";

          // HTML5 Error 5 (common on LG webOS Starfish hardware decoder):
          // Retry 1: cleanly destroy & recreate iframe after 450ms (resuming position if mid-song).
          // Retry 2+: switch to next fallback candidate video in a fresh player!
          if (curSong && code === 5) {
            var retries = state.error5RetriesByVid[curVid] || 0;
            if (retries < 1 && curVid) {
              state.error5RetriesByVid[curVid] = retries + 1;
              state.fallbackInProgress = true;
              var resumeAt = state.lastGoodTimeSec > 3 ? state.lastGoodTimeSec : 0;
              showToast("Reconectando reproductor de TV...", 2400);
              destroyYtPlayer();
              state.recreateTimer = setTimeout(function () {
                if (state.activeSongId !== curSong.id) return;
                createFreshYtPlayer(curVid, resumeAt);
              }, 450);
              return;
            }
            handleRestrictedVideoFallback(curSong, 5);
            return;
          }

          var isEmbedRestrict = code === 100 || code === 101 || code === 150 || code === 152 || code === 153;
          if (curSong && isEmbedRestrict) {
            handleRestrictedVideoFallback(curSong, code);
            return;
          }
          showToast("No se pudo reproducir este video (" + code + ") — pasando al siguiente...", 3200);
          if (state.errorSkipTimer) clearTimeout(state.errorSkipTimer);
          state.errorSkipTimer = setTimeout(advanceToNextSong, 2000);
        },
      },
    });
    scheduleAutoplayCheck();
  }

  function mountOrLoadVideo(song, startSec) {
    if (!song || !song.video_id) return;
    if (AUDIO_API_BASE && !startSec && state.playbackEngine === "audio") {
      playViaNativeAudio(song);
      return;
    }
    state.playbackEngine = "youtube";
    state.activeVideoId = song.video_id;
    state.fallbackInProgress = false;
    if (!state.ytReady || !window.YT || !window.YT.Player) {
      state.pendingVideoToLoad = song;
      scheduleAutoplayCheck();
      return;
    }

    if (state.errorSkipTimer) {
      clearTimeout(state.errorSkipTimer);
      state.errorSkipTimer = null;
    }
    if (state.autoplayCheckTimer) {
      clearTimeout(state.autoplayCheckTimer);
      state.autoplayCheckTimer = null;
    }
    addCls(autoplayGateEl, "hidden");

    // On LG webOS, always destroy & recreate the YT iframe cleanly so the hardware
    // video decoder pipeline is released between tracks (prevents HTML5 Error 5).
    if (!isWebOs && !startSec && state.ytPlayer && typeof state.ytPlayer.loadVideoById === "function") {
      state.ytPlayer.loadVideoById(song.video_id);
      scheduleAutoplayCheck();
      return;
    }

    if (isWebOs && state.ytPlayer) {
      destroyYtPlayer();
      var targetSongId = song.id;
      var targetVid = song.video_id;
      state.recreateTimer = setTimeout(function () {
        if (state.activeSongId !== targetSongId) return;
        createFreshYtPlayer(targetVid, startSec || 0);
      }, 350);
      return;
    }

    createFreshYtPlayer(song.video_id, startSec || 0);
  }

  function loadFallbackCandidate(curSong, cand) {
    if (!curSong || !cand || !cand.video_id) return false;
    state.activeVideoId = cand.video_id;
    state.lastGoodTimeSec = 0;
    state.triedVideoIds.push(cand.video_id);
    curSong.video_id = cand.video_id;
    var thumb = cand.thumbnail || "https://i.ytimg.com/vi/" + cand.video_id + "/hqdefault.jpg";
    curSong.thumbnail = thumb;
    state.overrideThumbBySongId[curSong.id] = thumb;
    renderStageInfo(curSong);
    if (isWebOs || !state.ytPlayer || typeof state.ytPlayer.loadVideoById !== "function") {
      destroyYtPlayer();
      var sid = curSong.id;
      var vid = cand.video_id;
      state.recreateTimer = setTimeout(function () {
        if (state.activeSongId !== sid) return;
        createFreshYtPlayer(vid, 0);
      }, 380);
      return true;
    }
    state.ytPlayer.loadVideoById(cand.video_id);
    scheduleAutoplayCheck();
    return true;
  }

  function handleRestrictedVideoFallback(curSong, errCode) {
    var failedVid = state.activeVideoId || curSong.video_id || "";
    var shouldReportGlobalBlock = errCode !== 5;
    if (failedVid && state.triedVideoIds.indexOf(failedVid) === -1) {
      state.triedVideoIds.push(failedVid);
    }

    // Fast path: already fetched batch of 8 diverse candidates (0 ms network wait!)
    if (state.fallbackQueue && state.fallbackQueue.length > 0) {
      state.fallbackInProgress = true;
      if (failedVid && shouldReportGlobalBlock) {
        apiPost({
          action: "report_blocked",
          roomCode: state.roomCode,
          hostSecret: state.hostSecret,
          videoId: failedVid,
          errorCode: errCode,
        });
      }
      var nextCand = state.fallbackQueue.shift();
      if (loadFallbackCandidate(curSong, nextCand)) {
        return;
      }
    }

    // Fetch batch of up to 8 candidates (3 karaoke + 5 video/letra) in 1 single API call
    if (!state.fallbackFetched) {
      state.fallbackFetched = true;
      state.fallbackInProgress = true;
      showToast("Buscando pista compatible con TV...", 2600);
      apiPost(
        {
          action: "fallback_video",
          roomCode: state.roomCode,
          hostSecret: state.hostSecret,
          title: curSong.title || curSong.parsed_title || "",
          artist: curSong.parsed_artist || "",
          failedVideoId: shouldReportGlobalBlock ? failedVid : "",
          errorCode: errCode,
          excludeIds: state.triedVideoIds,
        },
        function (fb) {
          if (state.activeSongId !== curSong.id) return;
          var list = fb && fb.ok && fb.candidates && fb.candidates.length
            ? fb.candidates
            : fb && fb.ok && fb.video_id
            ? [{ video_id: fb.video_id, thumbnail: fb.thumbnail }]
            : [];
          if (list.length > 0) {
            state.fallbackQueue = list.slice(1);
            if (loadFallbackCandidate(curSong, list[0])) {
              return;
            }
          }
          state.fallbackInProgress = false;
          showToast("Esta canción está bloqueada en Smart TV — pasando a la siguiente...", 3200);
          if (state.errorSkipTimer) clearTimeout(state.errorSkipTimer);
          state.errorSkipTimer = setTimeout(advanceToNextSong, 2000);
        },
        function () {
          state.fallbackInProgress = false;
          if (state.errorSkipTimer) clearTimeout(state.errorSkipTimer);
          state.errorSkipTimer = setTimeout(advanceToNextSong, 2000);
        }
      );
      return;
    }

    // Exhausted all 8 candidates — report last blocked ID and advance cleanly
    state.fallbackInProgress = false;
    if (failedVid && shouldReportGlobalBlock) {
      apiPost({
        action: "report_blocked",
        roomCode: state.roomCode,
        hostSecret: state.hostSecret,
        videoId: failedVid,
        errorCode: errCode,
      });
    }
    showToast("Esta canción está restringida en Smart TV — pasando a la siguiente...", 3400);
    if (state.errorSkipTimer) clearTimeout(state.errorSkipTimer);
    state.errorSkipTimer = setTimeout(advanceToNextSong, 2000);
  }

  function scheduleAutoplayCheck() {
    if (state.autoplayCheckTimer) clearTimeout(state.autoplayCheckTimer);
    state.autoplayCheckTimer = setTimeout(function () {
      if (state.fallbackInProgress) return;
      var st =
        state.ytPlayer && typeof state.ytPlayer.getPlayerState === "function"
          ? state.ytPlayer.getPlayerState()
          : -99;
      if (st === 1 || st === 3) return; // already playing or buffering
      if (st === -99 || !state.ytReady) {
        gateTitleEl.textContent = "El reproductor no inició en esta TV";
        gateDescEl.innerHTML =
          "El navegador de este televisor bloqueó o no soporta YouTube embebido. Presiona <strong>OK</strong> para reintentar (o prueba en LG webOS / Android TV).";
        gateBtnEl.textContent = "Reintentar reproducción";
      } else {
        gateTitleEl.textContent = "Listo para cantar";
        gateDescEl.innerHTML = "Presiona <strong>OK</strong> en tu control remoto para iniciar el video con sonido.";
        gateBtnEl.textContent = "Comenzar con sonido";
      }
      removeCls(autoplayGateEl, "hidden");
      focusDefaultInCurrentLayer();
    }, 3500);
  }

  function stopVideoPlayer() {
    stopLyricsLoop();
    resetLyricsState();
    stopNativeAudio();
    if (milkdrop) milkdrop.stop();
    removeCls(stageEl, "milkdrop-active");
    if (audioCenterEl) addCls(audioCenterEl, "hidden");
    state.isPlayingNow = false;
    state.fallbackInProgress = false;
    state.lastGoodTimeSec = 0;
    if (state.autoplayCheckTimer) clearTimeout(state.autoplayCheckTimer);
    if (state.errorSkipTimer) clearTimeout(state.errorSkipTimer);
    addCls(autoplayGateEl, "hidden");
    if (isWebOs) {
      destroyYtPlayer();
    } else if (state.ytPlayer && typeof state.ytPlayer.stopVideo === "function") {
      try {
        state.ytPlayer.stopVideo();
      } catch (e) {}
    }
  }

  // ─── Countdown ───────────────────────────────────────────────────────────
  function cancelCountdown() {
    if (state.countdownTimer) {
      clearInterval(state.countdownTimer);
      state.countdownTimer = null;
    }
    state.pendingSongForCountdown = null;
    addCls(countdownEl, "hidden");
  }

  function startSongWithCountdown(song) {
    cancelCountdown();
    state.activeSongId = song.id;
    state.currentSongObj = song;
    state.activeVideoId = song.video_id || "";
    state.playbackEngine = AUDIO_API_BASE ? "audio" : "youtube";
    state.triedVideoIds = song.video_id ? [song.video_id] : [];
    state.fallbackQueue = [];
    state.fallbackFetched = false;
    state.fallbackInProgress = false;
    state.error5RetriesByVid = {};
    state.lastGoodTimeSec = 0;
    state.isPlayingNow = false;
    state.pendingSongForCountdown = song;
    state.countdownSec = 5;

    if (AUDIO_API_BASE && song.video_id) {
      prefetchAudioTrack(song.video_id);
    }

    addCls(lobbyEl, "hidden");
    removeCls(stageEl, "hidden");
    renderStageInfo(song);
    fetchLyricsForSong(song);

    countdownNumEl.textContent = String(state.countdownSec);
    countdownSingerEl.textContent = song.singer || "Invitado";
    countdownSongEl.textContent =
      (song.parsed_title || song.title || "") +
      (song.parsed_artist ? " · " + song.parsed_artist : "");
    removeCls(countdownEl, "hidden");
    focusDefaultInCurrentLayer();

    state.countdownTimer = setInterval(function () {
      state.countdownSec -= 1;
      if (state.countdownSec <= 0) {
        finishCountdownAndPlay();
      } else {
        countdownNumEl.textContent = String(state.countdownSec);
      }
    }, 1000);
  }

  function finishCountdownAndPlay() {
    var song = state.pendingSongForCountdown;
    cancelCountdown();
    if (!song) return;
    mountOrLoadVideo(song);
    showStageDock();
    focusDefaultInCurrentLayer();
  }

  // ─── Stage HUD ───────────────────────────────────────────────────────────
  function showStageDock() {
    state.dockVisible = true;
    removeCls(stageDockEl, "dock-hidden");
    removeCls(stageInfoEl, "dimmed");
    if (state.dockTimer) clearTimeout(state.dockTimer);
    state.dockTimer = setTimeout(function () {
      if (!state.drawerOpen && !hasCls(stageEl, "hidden")) {
        state.dockVisible = false;
        addCls(stageDockEl, "dock-hidden");
        addCls(stageInfoEl, "dimmed");
      }
    }, 5500);
  }

  function armStageDimmer() {
    if (state.infoDimTimer) clearTimeout(state.infoDimTimer);
    state.infoDimTimer = setTimeout(function () {
      if (!state.dockVisible) addCls(stageInfoEl, "dimmed");
    }, 6000);
  }

  function renderStageInfo(song) {
    stageSingerEl.textContent = song.singer || "Invitado";
    stageSongEl.textContent =
      (song.parsed_title || song.title || "") +
      (song.parsed_artist ? " · " + song.parsed_artist : "");
    var overrideThumb = song.id && state.overrideThumbBySongId[song.id];
    var thumbUrl =
      overrideThumb ||
      song.thumbnail ||
      (song.video_id ? "https://i.ytimg.com/vi/" + song.video_id + "/hqdefault.jpg" : "");
    if (artBgImgEl && thumbUrl && artBgImgEl.getAttribute("src") !== thumbUrl) {
      artBgImgEl.setAttribute("src", thumbUrl);
    }
    if (stageThumbEl && thumbUrl && stageThumbEl.getAttribute("src") !== thumbUrl) {
      stageThumbEl.setAttribute("src", thumbUrl);
    }
    if (audioCenterImgEl && thumbUrl && audioCenterImgEl.getAttribute("src") !== thumbUrl) {
      audioCenterImgEl.setAttribute("src", thumbUrl);
    }
    if (audioCenterTitleEl) {
      audioCenterTitleEl.textContent = song.parsed_title || song.title || "Canción";
    }
    if (audioCenterSubEl) {
      audioCenterSubEl.textContent = (song.parsed_artist ? song.parsed_artist.toUpperCase() + " · " : "") + "KANTORA MILKDROP";
    }
    stageQrCodeEl.textContent = state.roomCode || "tv-......";
    stageQrPinEl.textContent = "PIN " + (state.pin || "----");
    setCls(stageQrEl, "hidden", !state.showStageQr);
    lblStageQr.textContent = state.showStageQr ? "Ocultar QR" : "Mostrar QR";
  }

  // ─── Room Lifecycle & Sync ───────────────────────────────────────────────
  function initRoom(forceNew) {
    setConnStatus("connecting", forceNew ? "Creando nueva sala..." : "Conectando sala...");
    var saved = forceNew ? null : loadSavedSession();
    apiPost(
      {
        action: "create_room",
        forceNew: Boolean(forceNew),
        roomCode: saved ? saved.roomCode : "",
        hostSecret: saved ? saved.hostSecret : "",
        pin: saved ? saved.pin : "",
        hostPin: saved ? saved.hostPin : "",
      },
      function (res) {
        if (!res || !res.ok) {
          setConnStatus("error", "Sin conexión — reintentando...");
          setTimeout(function () { initRoom(false); }, 4000);
          return;
        }
        state.roomCode = res.roomCode;
        state.hostSecret = res.hostSecret;
        state.pin = res.pin;
        state.hostPin = res.hostPin;
        state.qrUrl = res.qrUrl;
        state.qrSvg = res.qrSvg || "";
        saveSession();
        renderQrBoxes();
        applyRoomState(res.room);
        setConnStatus("online", "En línea · Wi-Fi / 4G / 5G");
        if (forceNew) showToast("Nueva sala creada: " + res.roomCode);
      },
      function () {
        setConnStatus("error", "Sin conexión a internet");
        setTimeout(function () { initRoom(false); }, 4500);
      }
    );
  }

  function scheduleNextSync() {
    if (state.syncTimer) clearTimeout(state.syncTimer);
    var delayMs = state.isPlayingNow && !hasCls(stageEl, "hidden") ? 5500 : 3500;
    state.syncTimer = setTimeout(syncRoom, delayMs);
  }

  function syncRoom() {
    if (!state.roomCode || !state.hostSecret || state.syncInFlight) {
      scheduleNextSync();
      return;
    }
    state.syncInFlight = true;
    apiPost(
      {
        action: "tv_sync",
        roomCode: state.roomCode,
        hostSecret: state.hostSecret,
        ackCommandSeq: state.lastAckCmdSeq,
      },
      function (res, httpStatus) {
        state.syncInFlight = false;
        if (httpStatus === 401) {
          // Room expired (>24h standby): recreate fresh room automatically instead of looping forever
          try {
            if (window.localStorage) window.localStorage.removeItem(STORAGE_KEY);
          } catch (e) {}
          state.roomCode = "";
          state.hostSecret = "";
          exitStageToLobby(false);
          initRoom(true);
          scheduleNextSync();
          return;
        }
        if (!res || !res.ok) {
          setConnStatus("error", "Reconectando sala...");
          scheduleNextSync();
          return;
        }
        setConnStatus("online", "En línea · Wi-Fi / 4G / 5G");
        applyRoomState(res);

        if (res.pending_command) {
          var cmdQueue =
            res.pending_command.queue && res.pending_command.queue.length
              ? res.pending_command.queue
              : [res.pending_command];
          for (var c = 0; c < cmdQueue.length; c++) {
            var itemCmd = cmdQueue[c];
            var seq = Number((itemCmd && itemCmd.seq) || 0);
            if (seq > state.lastAckCmdSeq) {
              state.lastAckCmdSeq = seq;
              executeRemoteHostCommand(itemCmd);
            }
          }
        }
        scheduleNextSync();
      },
      function () {
        state.syncInFlight = false;
        setConnStatus("error", "Reconectando...");
        scheduleNextSync();
      }
    );
  }

  function syncPlaybackState(pbState) {
    if (!state.roomCode || !state.hostSecret) return;
    apiPost({
      action: "tv_sync",
      roomCode: state.roomCode,
      hostSecret: state.hostSecret,
      playbackState: pbState,
    });
  }

  function runTvAction(op, extra, doneCb) {
    if (!state.roomCode || !state.hostSecret) {
      if (doneCb) doneCb();
      return;
    }
    var payload = extend(
      {
        action: "tv_action",
        roomCode: state.roomCode,
        hostSecret: state.hostSecret,
        op: op,
      },
      extra || {}
    );
    apiPost(
      payload,
      function (res) {
        if (res && res.ok) {
          if (res.newPin) {
            state.pin = res.newPin;
            state.qrUrl = res.qrUrl || ("https://kantorasing.com/bar/" + state.roomCode + "?pin=" + state.pin);
            if (res.qrSvg) state.qrSvg = res.qrSvg;
            saveSession();
            renderQrBoxes();
            showToast("Nuevo PIN de invitados: " + state.pin);
          }
          applyRoomState(res);
        }
        if (doneCb) doneCb();
      },
      function () {
        if (doneCb) doneCb();
      }
    );
  }

  function advanceToNextSong() {
    if (state.advancing) return;
    state.advancing = true;
    runTvAction("next", null, function () {
      state.advancing = false;
    });
  }

  function executeRemoteHostCommand(cmd) {
    if (!cmd || !cmd.type) return;
    var t = cmd.type;
    if (t === "play") {
      playerPlay();
      showToast("Reproduciendo (control anfitrión)", 1800);
    } else if (t === "pause") {
      playerPause();
      showToast("En pausa (control anfitrión)", 1800);
    } else if (t === "toggle") {
      playerToggle();
    } else if (t === "restart") {
      playerRestart();
      showToast("Canción reiniciada", 1800);
    } else if (t === "cycle_visual") {
      cycleMilkdropVisual();
    } else if (t === "toggle_qr") {
      state.showStageQr = !state.showStageQr;
      if (state.room && state.room.now_playing) renderStageInfo(state.room.now_playing);
    } else if (t === "toggle_lyrics") {
      toggleLyricsMode();
    } else if (t === "sync_minus") {
      adjustLyricsSync(-0.5);
    } else if (t === "sync_plus") {
      adjustLyricsSync(0.5);
    } else if (t === "sync_reset") {
      adjustLyricsSync(0);
    } else if (t === "stop_stage") {
      exitStageToLobby(false);
    }
  }

  function exitStageToLobby(notifyServer) {
    cancelCountdown();
    stopVideoPlayer();
    state.activeSongId = null;
    addCls(stageEl, "hidden");
    removeCls(lobbyEl, "hidden");
    focusDefaultInCurrentLayer();
    if (notifyServer) runTvAction("stop_stage");
  }

  function applyRoomState(room) {
    if (!room) return;
    state.room = room;
    var queue = room.queue_snapshot && room.queue_snapshot.length ? room.queue_snapshot : [];
    var pending = room.pending_snapshot && room.pending_snapshot.length ? room.pending_snapshot : [];
    var nowPlaying = room.now_playing || null;

    roomCodeEl.textContent = state.roomCode || "tv-......";
    guestPinEl.textContent = state.pin || "----";
    hostPinEl.textContent = state.hostPin || "----";
    qrShortUrlEl.textContent = "kantorasing.com/bar/" + (state.roomCode || "remote");

    btnOpenQueueLabel.textContent = "Cola (" + queue.length + ")" + (pending.length > 0 ? " · " + pending.length + " pend." : "");
    lblStageQueue.textContent = "Cola (" + queue.length + ")";
    btnFairLabel.textContent = "Cola Justa: " + (room.fair_queue ? "ON" : "OFF");
    btnApprovalLabel.textContent = "Aprobación: " + (room.require_approval ? "ON" : "OFF");
    btnStartQueue.style.display = !nowPlaying && queue.length > 0 ? "inline-block" : "none";

    lobbyPendingBadgeEl.textContent =
      pending.length > 0
        ? pending.length + " POR APROBAR · " + queue.length + " EN COLA"
        : queue.length + (queue.length === 1 ? " CANCIÓN" : " CANCIONES");

    if (queue.length === 0) {
      lobbyQueueListEl.innerHTML =
        pending.length > 0
          ? '<p class="tv-mini-queue-empty">Hay ' + pending.length + " pedido(s) esperando aprobación en Cola.</p>"
          : '<p class="tv-mini-queue-empty">Esperando el primer pedido desde un celular...</p>';
    } else {
      var previewHtml = "";
      var limit = Math.min(queue.length, 3);
      for (var i = 0; i < limit; i++) {
        var qi = queue[i];
        previewHtml +=
          '<div class="tv-mini-queue-row">' +
          '  <span class="tv-mini-queue-pos mono">#' + (i + 1) + "</span>" +
          '  <div class="tv-mini-queue-info">' +
          '    <div class="tv-mini-queue-title">' + esc(qi.parsed_title || qi.title) + "</div>" +
          '    <div class="tv-mini-queue-singer">' + esc(qi.singer || "Invitado") + (qi.duration_str ? " · " + esc(qi.duration_str) : "") + "</div>" +
          "  </div>" +
          "</div>";
      }
      lobbyQueueListEl.innerHTML = previewHtml;
    }

    if (nowPlaying && queue.length > 0) {
      stageNextTextEl.textContent = (queue[0].singer || "Invitado") + " — " + (queue[0].parsed_title || queue[0].title);
      removeCls(stageNextEl, "hidden");
      if (AUDIO_API_BASE && queue[0].video_id) {
        prefetchAudioTrack(queue[0].video_id);
      }
    } else {
      addCls(stageNextEl, "hidden");
    }

    if (!nowPlaying && queue.length > 0 && !state.advancing) {
      advanceToNextSong();
      return;
    }

    if (nowPlaying && nowPlaying.id !== state.activeSongId) {
      startSongWithCountdown(nowPlaying);
    } else if (!nowPlaying && state.activeSongId) {
      exitStageToLobby(false);
    } else if (nowPlaying) {
      renderStageInfo(nowPlaying);
    }

    if (state.drawerOpen) renderDrawer();
  }

  // ─── Queue & Moderation Drawer ───────────────────────────────────────────
  function openDrawer() {
    state.drawerOpen = true;
    removeCls(drawerBackdropEl, "hidden");
    renderDrawer();
    focusDefaultInCurrentLayer();
  }

  function closeDrawer() {
    state.drawerOpen = false;
    addCls(drawerBackdropEl, "hidden");
    focusDefaultInCurrentLayer();
  }

  function renderDrawer() {
    var room = state.room || {};
    var queue = room.queue_snapshot && room.queue_snapshot.length ? room.queue_snapshot : [];
    var pending = room.pending_snapshot && room.pending_snapshot.length ? room.pending_snapshot : [];
    var html = "";

    if (pending.length > 0) {
      html += '<div class="tv-drawer-section-title mono">PENDIENTES DE APROBACIÓN (' + pending.length + ")</div>";
      for (var p = 0; p < pending.length; p++) {
        var pi = pending[p];
        html +=
          '<div class="tv-drawer-item">' +
          '  <div class="tv-drawer-item-meta">' +
          '    <div class="tv-drawer-item-title">' + esc(pi.parsed_title || pi.title) + "</div>" +
          '    <div class="tv-drawer-item-sub">' + esc(pi.singer || "Invitado") + (pi.parsed_artist ? " · " + esc(pi.parsed_artist) : "") + "</div>" +
          "  </div>" +
          '  <div class="tv-drawer-item-actions">' +
          '    <button type="button" class="tv-btn tv-btn-primary tv-btn-sm" data-focusable="true" data-action="approve-item" data-id="' + esc(pi.id) + '">Aprobar</button>' +
          '    <button type="button" class="tv-btn tv-btn-danger tv-btn-sm" data-focusable="true" data-action="reject-item" data-id="' + esc(pi.id) + '">Rechazar</button>' +
          "  </div>" +
          "</div>";
      }
    }

    html += '<div class="tv-drawer-section-title mono">EN COLA (' + queue.length + ")</div>";
    if (queue.length === 0) {
      html += '<p class="tv-mini-queue-empty">No hay canciones esperando en la cola.</p>';
    } else {
      for (var i = 0; i < queue.length; i++) {
        var qi = queue[i];
        html +=
          '<div class="tv-drawer-item">' +
          '  <div class="tv-drawer-item-meta">' +
          '    <div class="tv-drawer-item-title">#' + (i + 1) + " · " + esc(qi.parsed_title || qi.title) + "</div>" +
          '    <div class="tv-drawer-item-sub">' + esc(qi.singer || "Invitado") + (qi.duration_str ? " · " + esc(qi.duration_str) : "") + "</div>" +
          "  </div>" +
          '  <div class="tv-drawer-item-actions">' +
          '    <button type="button" class="tv-btn tv-btn-primary tv-btn-sm" data-focusable="true" data-action="play-item" data-id="' + esc(qi.id) + '">Cantar ya</button>' +
          '    <button type="button" class="tv-btn tv-btn-danger tv-btn-sm" data-focusable="true" data-action="remove-item" data-id="' + esc(qi.id) + '">Quitar</button>' +
          "  </div>" +
          "</div>";
      }
    }

    drawerBodyEl.innerHTML = html;
  }

  // ─── Action Dispatcher ───────────────────────────────────────────────────
  function handleAction(action, targetEl) {
    if (action === "start-queue" || action === "stage-next") {
      advanceToNextSong();
    } else if (action === "open-drawer") {
      openDrawer();
    } else if (action === "close-drawer") {
      closeDrawer();
    } else if (action === "toggle-fair") {
      var curFair = Boolean(state.room && state.room.fair_queue);
      runTvAction("set_config", { fairQueue: !curFair });
      showToast("Cola Justa " + (!curFair ? "activada" : "desactivada"));
    } else if (action === "toggle-approval") {
      var curApp = Boolean(state.room && state.room.require_approval);
      runTvAction("set_config", { requireApproval: !curApp });
      showToast("Aprobación manual " + (!curApp ? "activada" : "desactivada"));
    } else if (action === "new-pin") {
      runTvAction("regenerate_pin", { hostPin: state.hostPin });
    } else if (action === "new-room") {
      exitStageToLobby(false);
      initRoom(true);
    } else if (action === "link-pc") {
      showToast("Próximamente: vincula tu Kantora PC para letras 60 FPS y Voz Guía sin HDMI.", 4200);
    } else if (action === "skip-countdown") {
      finishCountdownAndPlay();
    } else if (action === "unlock-audio") {
      addCls(autoplayGateEl, "hidden");
      if (state.playbackEngine === "audio" && audioEl) {
        playerPlay();
      } else if (state.ytPlayer && typeof state.ytPlayer.playVideo === "function") {
        playerPlay();
      } else if (state.currentSongObj) {
        loadYouTubeApi();
        mountOrLoadVideo(state.currentSongObj);
      }
      showStageDock();
      focusDefaultInCurrentLayer();
    } else if (action === "stage-toggle") {
      showStageDock();
      playerToggle();
    } else if (action === "stage-restart") {
      showStageDock();
      playerRestart();
    } else if (action === "stage-cycle-visual") {
      cycleMilkdropVisual();
      showStageDock();
    } else if (action === "stage-toggle-qr") {
      state.showStageQr = !state.showStageQr;
      if (state.room && state.room.now_playing) renderStageInfo(state.room.now_playing);
      showStageDock();
    } else if (action === "stage-toggle-lyrics") {
      toggleLyricsMode();
      showStageDock();
    } else if (action === "stage-sync-minus") {
      adjustLyricsSync(-0.5);
      showStageDock();
    } else if (action === "stage-sync-plus") {
      adjustLyricsSync(0.5);
      showStageDock();
    } else if (action === "stage-exit") {
      exitStageToLobby(true);
    } else if (action === "approve-item" && targetEl) {
      runTvAction("approve", { itemId: targetEl.getAttribute("data-id") });
    } else if (action === "reject-item" && targetEl) {
      runTvAction("reject", { itemId: targetEl.getAttribute("data-id") });
    } else if (action === "play-item" && targetEl) {
      closeDrawer();
      runTvAction("play_item", { itemId: targetEl.getAttribute("data-id") });
    } else if (action === "remove-item" && targetEl) {
      runTvAction("remove_item", { itemId: targetEl.getAttribute("data-id") });
    }
  }

  document.addEventListener("click", function (e) {
    var btn = findAncestorAction(e.target);
    if (btn) {
      handleAction(btn.getAttribute("data-action"), btn);
      return;
    }
    if (!hasCls(stageEl, "hidden") && !state.drawerOpen) {
      showStageDock();
    }
  });

  // ─── 10-Foot Spatial D-Pad Navigation Engine (ES5) ───────────────────────
  function getActiveScope() {
    if (state.drawerOpen) return drawerBackdropEl;
    if (!hasCls(countdownEl, "hidden")) return countdownEl;
    if (!hasCls(autoplayGateEl, "hidden")) return autoplayGateEl;
    if (!hasCls(stageEl, "hidden")) return stageDockEl;
    return lobbyEl;
  }

  function getVisibleFocusables() {
    var scope = getActiveScope();
    var all = scope.querySelectorAll('[data-focusable="true"]');
    var out = [];
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.disabled) continue;
      if (el.style && el.style.display === "none") continue;
      var rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) out.push(el);
    }
    return out;
  }

  function setTvFocus(el) {
    if (!el) return;
    var prevs = document.querySelectorAll(".tv-focused");
    for (var i = 0; i < prevs.length; i++) removeCls(prevs[i], "tv-focused");
    addCls(el, "tv-focused");
    try {
      el.focus();
    } catch (e) {}
  }

  function focusDefaultInCurrentLayer() {
    var list = getVisibleFocusables();
    if (list.length > 0) setTvFocus(list[0]);
  }

  function moveSpatialFocus(dir) {
    var list = getVisibleFocusables();
    if (list.length === 0) return;

    var current = document.querySelector(".tv-focused");
    var curIdx = -1;
    for (var j = 0; j < list.length; j++) {
      if (list[j] === current) {
        curIdx = j;
        break;
      }
    }
    if (curIdx === -1) {
      setTvFocus(list[0]);
      return;
    }

    var cr = current.getBoundingClientRect();
    var cx = cr.left + cr.width / 2;
    var cy = cr.top + cr.height / 2;
    var best = null;
    var bestScore = 1e9;

    for (var i = 0; i < list.length; i++) {
      var cand = list[i];
      if (cand === current) continue;
      var r = cand.getBoundingClientRect();
      var x = r.left + r.width / 2;
      var y = r.top + r.height / 2;
      var dx = x - cx;
      var dy = y - cy;

      var valid =
        (dir === "RIGHT" && dx > 6) ||
        (dir === "LEFT" && dx < -6) ||
        (dir === "DOWN" && dy > 6) ||
        (dir === "UP" && dy < -6);
      if (!valid) continue;

      var primary = dir === "LEFT" || dir === "RIGHT" ? Math.abs(dx) : Math.abs(dy);
      var secondary = dir === "LEFT" || dir === "RIGHT" ? Math.abs(dy) : Math.abs(dx);
      var score = primary + secondary * 2.4;
      if (score < bestScore) {
        bestScore = score;
        best = cand;
      }
    }

    if (best) {
      setTvFocus(best);
    } else if (dir === "RIGHT" || dir === "DOWN") {
      setTvFocus(list[(curIdx + 1) % list.length]);
    } else if (dir === "LEFT" || dir === "UP") {
      setTvFocus(list[(curIdx - 1 + list.length) % list.length]);
    }
  }

  function handleTvKey(keyName) {
    if (
      !hasCls(stageEl, "hidden") &&
      !state.drawerOpen &&
      hasCls(countdownEl, "hidden") &&
      hasCls(autoplayGateEl, "hidden")
    ) {
      if (!state.dockVisible && (keyName === "UP" || keyName === "DOWN" || keyName === "LEFT" || keyName === "RIGHT" || keyName === "OK")) {
        showStageDock();
        focusDefaultInCurrentLayer();
        return;
      }
      showStageDock();
    }

    if (keyName === "UP" || keyName === "DOWN" || keyName === "LEFT" || keyName === "RIGHT") {
      moveSpatialFocus(keyName);
      return;
    }

    if (keyName === "OK") {
      var focused = document.querySelector(".tv-focused");
      if (focused && focused.getAttribute("data-action")) {
        handleAction(focused.getAttribute("data-action"), focused);
      } else {
        focusDefaultInCurrentLayer();
      }
      return;
    }

    if (keyName === "PLAY_PAUSE") {
      if (!hasCls(stageEl, "hidden")) {
        handleAction("stage-toggle");
      } else if (state.room && state.room.queue_snapshot && state.room.queue_snapshot.length > 0) {
        advanceToNextSong();
      }
      return;
    }

    if (keyName === "NEXT") {
      if (!hasCls(stageEl, "hidden")) advanceToNextSong();
      return;
    }

    if (keyName === "BACK") {
      if (state.drawerOpen) {
        closeDrawer();
      } else if (!hasCls(countdownEl, "hidden")) {
        finishCountdownAndPlay();
      } else if (!hasCls(stageEl, "hidden") && state.dockVisible) {
        state.dockVisible = false;
        addCls(stageDockEl, "dock-hidden");
      } else if (!hasCls(stageEl, "hidden")) {
        exitStageToLobby(true);
      } else if (window.webOSSystem && typeof window.webOSSystem.platformBack === "function") {
        window.webOSSystem.platformBack();
      }
    }
  }

  window.__kantoraTvKey = handleTvKey;

  document.addEventListener("keydown", function (e) {
    var k = e.key || "";
    var kc = e.keyCode || e.which || 0;
    var mapped = null;

    if (k === "ArrowUp" || kc === 38) mapped = "UP";
    else if (k === "ArrowDown" || kc === 40) mapped = "DOWN";
    else if (k === "ArrowLeft" || kc === 37) mapped = "LEFT";
    else if (k === "ArrowRight" || kc === 39) mapped = "RIGHT";
    else if (k === "Enter" || k === " " || kc === 13) mapped = "OK";
    else if (k === "Escape" || k === "Backspace" || k === "GoBack" || kc === 461 || kc === 10009) mapped = "BACK";
    else if (k === "MediaPlayPause" || k === "MediaPlay" || k === "MediaPause" || kc === 179 || kc === 415 || kc === 19 || kc === 10252) mapped = "PLAY_PAUSE";
    else if (k === "MediaTrackNext" || kc === 176 || kc === 417) mapped = "NEXT";

    if (mapped) {
      if (e.preventDefault) e.preventDefault();
      handleTvKey(mapped);
    }
  });

  function tryRequestWakeLock() {
    try {
      if (navigator.wakeLock && typeof navigator.wakeLock.request === "function") {
        navigator.wakeLock.request("screen").catch(function () {});
      }
    } catch (e) {}
  }

  // Boot safely
  try {
    loadYouTubeApi();
    wakeAudioBackend();
    tryRequestWakeLock();
    initRoom(false);
    scheduleNextSync();
    setTimeout(focusDefaultInCurrentLayer, 400);
  } catch (bootErr) {
    setConnStatus("error", "Error: " + (bootErr && bootErr.message ? bootErr.message : "TV"));
  }
})();
