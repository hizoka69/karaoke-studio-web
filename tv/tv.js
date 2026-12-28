/* ============================================================================
 * Kantora TV — Autonomous Smart TV Core (10-Foot UI + D-Pad + Host Remote)
 * Runs inside Kantora-TV.apk (Android TV / Google TV / Onn / Master-G),
 * LG webOS (.ipk), Samsung Tizen (.wgt), and any Smart TV browser.
 * ============================================================================ */
(function () {
  var TV_API_URL = "https://pbixrjtyjzhgmgjsagdm.supabase.co/functions/v1/tv-portal";
  var STORAGE_KEY = "kantora_tv_session_v1";

  var params = new URLSearchParams(window.location.search);
  var appPlatform = (params.get("app") || "web-tv").toLowerCase();

  var state = {
    roomCode: "",
    hostSecret: "",
    pin: "",
    hostPin: "",
    qrUrl: "",
    online: false,
    room: null, // latest server room state
    activeSongId: null, // currently loaded/playing song id on YT player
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
    ytReady: false,
    ytPlayer: null,
    pendingVideoToLoad: null,
    autoplayCheckTimer: null,
    errorSkipTimer: null,
    toastTimer: null,
    // 60 FPS Synchronized Karaoke Lyrics engine
    lyrics: null, // { found, synced, lines: [{time, text}], trackName, artistName }
    lyricsLoading: false,
    lyricsEnabled: true, // Auto-show Kantora Lyrics whenever lyrics exist
    lyricsOffsetSec: 0,
    lastLyricIdx: -99,
    rafId: null,
    triedVideoIds: [],
    currentSongObj: null,
  };

  // DOM refs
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
  var qrCanvas = document.getElementById("tv-qr-canvas");
  var stageQrCanvas = document.getElementById("tv-stage-qr-canvas");
  var qrShortUrlEl = document.getElementById("tv-qr-short-url");
  var lobbyQueueListEl = document.getElementById("tv-lobby-queue-list");
  var lobbyPendingBadgeEl = document.getElementById("tv-lobby-pending-badge");

  var btnStartQueue = document.getElementById("btn-start-queue");
  var btnOpenQueueLabel = document.getElementById("btn-open-queue-label");
  var btnFairLabel = document.getElementById("btn-fair-label");
  var btnApprovalLabel = document.getElementById("btn-approval-label");

  var stageInfoEl = document.getElementById("tv-stage-info");
  var stageSingerEl = document.getElementById("tv-stage-singer");
  var stageSongEl = document.getElementById("tv-stage-song");
  var stageQrEl = document.getElementById("tv-stage-qr");
  var stageQrCodeEl = document.getElementById("tv-stage-qr-code");
  var stageQrPinEl = document.getElementById("tv-stage-qr-pin");
  var stageNextEl = document.getElementById("tv-stage-next");
  var stageNextTextEl = document.getElementById("tv-stage-next-text");
  var stageDockEl = document.getElementById("tv-stage-dock");
  var autoplayGateEl = document.getElementById("tv-autoplay-gate");
  var lblStagePlayPause = document.getElementById("lbl-stage-playpause");
  var iconPlayPause = document.getElementById("icon-playpause");
  var lblStageQueue = document.getElementById("lbl-stage-queue");
  var lblStageQr = document.getElementById("lbl-stage-qr");
  var lblStageLyrics = document.getElementById("lbl-stage-lyrics");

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

  function esc(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showToast(msg, ms) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      toastEl.classList.add("hidden");
    }, ms || 3200);
  }

  function updateClock() {
    if (!clockEl) return;
    var now = new Date();
    var hh = String(now.getHours()).padStart(2, "0");
    var mm = String(now.getMinutes()).padStart(2, "0");
    clockEl.textContent = hh + ":" + mm;
  }
  updateClock();
  setInterval(updateClock, 15000);

  // Keep TV screen awake in browsers that support Wake Lock API
  function requestWakeLock() {
    if (navigator.wakeLock && navigator.wakeLock.request) {
      navigator.wakeLock.request("screen").catch(function () {});
    }
  }
  requestWakeLock();
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") requestWakeLock();
  });

  function loadSavedSession() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function saveSession() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          roomCode: state.roomCode,
          hostSecret: state.hostSecret,
          pin: state.pin,
          hostPin: state.hostPin,
        })
      );
    } catch (e) {}
  }

  function apiPost(payload) {
    return fetch(TV_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }).then(function (r) {
      return r.json();
    });
  }

  function drawQrCodes() {
    if (!state.qrUrl || typeof window.QRCode === "undefined") return;
    try {
      window.QRCode.toCanvas(qrCanvas, state.qrUrl, {
        width: 260,
        margin: 1,
        color: { dark: "#07080b", light: "#ffffff" },
      });
      window.QRCode.toCanvas(stageQrCanvas, state.qrUrl, {
        width: 112,
        margin: 1,
        color: { dark: "#07080b", light: "#ffffff" },
      });
    } catch (e) {}
  }

  function setConnStatus(kind, label) {
    connPillEl.classList.remove("online", "error");
    if (kind === "online") connPillEl.classList.add("online");
    if (kind === "error") connPillEl.classList.add("error");
    connTextEl.textContent = label;
  }

  function formatSec(sec) {
    if (!sec || isNaN(sec) || sec < 0) return "0:00";
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" + s : s);
  }

  // ─── 60 FPS Kantora Synchronized Lyrics Engine ───────────────────────────
  function resetLyricsState() {
    state.lyrics = null;
    state.lyricsLoading = false;
    state.lyricsOffsetSec = 0;
    state.lastLyricIdx = -99;
    stageEl.classList.remove("lyrics-active");
    lyricsStageEl.classList.add("hidden");
    stageProgressEl.classList.add("hidden");
    progSyncEl.classList.add("hidden");
    lyrPrevEl.textContent = "";
    lyrCurrTextEl.textContent = "";
    lyrNext1El.textContent = "";
    lyrNext2El.textContent = "";
    lyricsCueEl.classList.add("hidden");
    updateLyricsButtonLabel();
  }

  function updateLyricsButtonLabel() {
    if (!lblStageLyrics) return;
    if (state.lyricsLoading) {
      lblStageLyrics.textContent = "Cargando letra...";
    } else if (!state.lyrics || !state.lyrics.found) {
      lblStageLyrics.textContent = "Sin letra";
    } else {
      lblStageLyrics.textContent = state.lyricsEnabled ? "Letras: ON" : "Solo Video";
    }
    var showOverlay = Boolean(state.lyricsEnabled && state.lyrics && state.lyrics.found);
    stageEl.classList.toggle("lyrics-active", showOverlay);
    lyricsStageEl.classList.toggle("hidden", !showOverlay);
  }

  function updateSyncBadge() {
    if (!progSyncEl) return;
    if (Math.abs(state.lyricsOffsetSec) < 0.05) {
      progSyncEl.classList.add("hidden");
    } else {
      var sign = state.lyricsOffsetSec > 0 ? "+" : "";
      progSyncEl.textContent = "Sync " + sign + state.lyricsOffsetSec.toFixed(1) + "s";
      progSyncEl.classList.remove("hidden");
    }
  }

  function fetchLyricsForSong(song) {
    if (!song || !state.roomCode || !state.hostSecret) return;
    var targetSongId = song.id;
    resetLyricsState();
    state.lyricsLoading = true;
    updateLyricsButtonLabel();

    apiPost({
      action: "lyrics",
      roomCode: state.roomCode,
      hostSecret: state.hostSecret,
      videoId: song.video_id || "",
      title: song.title || song.parsed_title || "",
      artist: song.parsed_artist || "",
      channel: song.channel || "",
      durationStr: song.duration_str || "",
    })
      .then(function (res) {
        if (state.activeSongId !== targetSongId) return;
        state.lyricsLoading = false;
        if (res && res.ok && res.found && Array.isArray(res.lines) && res.lines.length > 0) {
          state.lyrics = res;
          state.lyricsEnabled = true;
          state.lastLyricIdx = -99;
          updateLyricsButtonLabel();
          renderLyricsAtTime(0, 0);
        } else {
          state.lyrics = { found: false, synced: false, lines: [] };
          updateLyricsButtonLabel();
        }
      })
      .catch(function () {
        if (state.activeSongId !== targetSongId) return;
        state.lyricsLoading = false;
        state.lyrics = { found: false, synced: false, lines: [] };
        updateLyricsButtonLabel();
      });
  }

  function renderLyricsAtTime(curSec, durSec) {
    if (durSec > 0) {
      stageProgressEl.classList.remove("hidden");
      progCurEl.textContent = formatSec(curSec);
      progDurEl.textContent = formatSec(durSec);
      var pct = Math.max(0, Math.min(100, (curSec / durSec) * 100));
      progFillEl.style.width = pct.toFixed(2) + "%";
    }

    if (!state.lyricsEnabled || !state.lyrics || !state.lyrics.found) return;
    var lines = state.lyrics.lines;
    if (!lines || lines.length === 0) return;

    if (!state.lyrics.synced) {
      // Plain unsynced lyrics fallback: gentle proportional advance across song duration
      var estIdx = durSec > 0 ? Math.min(lines.length - 1, Math.floor((curSec / durSec) * lines.length)) : 0;
      if (estIdx !== state.lastLyricIdx) {
        state.lastLyricIdx = estIdx;
        lyrPrevEl.textContent = estIdx > 0 ? lines[estIdx - 1].text : "";
        lyrCurrTextEl.textContent = lines[estIdx] ? lines[estIdx].text : "";
        lyrCurrTextEl.style.setProperty("--sweep", "100%");
        lyrNext1El.textContent = lines[estIdx + 1] ? lines[estIdx + 1].text : "";
        lyrNext2El.textContent = lines[estIdx + 2] ? lines[estIdx + 2].text : "";
        lyricsCueEl.classList.add("hidden");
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
      // Musical intro before first vocal line
      if (state.lastLyricIdx !== -1) {
        state.lastLyricIdx = -1;
        lyrPrevEl.textContent = "";
        lyrCurrTextEl.textContent = "";
        lyrCurrTextEl.style.setProperty("--sweep", "0%");
        lyrNext1El.textContent = lines[0] ? lines[0].text : "";
        lyrNext2El.textContent = lines[1] ? lines[1].text : "";
      }
      var secUntilFirst = lines[0] && lines[0].time !== null ? Math.ceil((lines[0].time - timeMs) / 1000) : 0;
      lyricsCueTextEl.textContent = secUntilFirst > 0 && secUntilFirst <= 5 ? "EMPIEZAS EN " + secUntilFirst + "..." : "INTRODUCCIÓN MUSICAL";
      lyricsCueEl.classList.remove("hidden");
      return;
    }

    var currLine = lines[activeIdx];
    var nextLine = lines[activeIdx + 1] || null;
    var nextLine2 = lines[activeIdx + 2] || null;
    var prevLine = activeIdx > 0 ? lines[activeIdx - 1] : null;

    if (activeIdx !== state.lastLyricIdx) {
      state.lastLyricIdx = activeIdx;
      lyrPrevEl.textContent = prevLine ? prevLine.text : "";
      lyrCurrTextEl.textContent = currLine.text;
      lyrNext1El.textContent = nextLine ? nextLine.text : "";
      lyrNext2El.textContent = nextLine2 ? nextLine2.text : "";
    }

    // Smooth 60 FPS left-to-right karaoke fill sweep across current line
    var lineStart = currLine.time || 0;
    var lineEnd = nextLine && nextLine.time !== null ? nextLine.time : lineStart + 4500;
    var span = Math.max(800, Math.min(lineEnd - lineStart, 7500));
    var sweepPct = Math.max(0, Math.min(100, ((timeMs - lineStart) / span) * 100));
    lyrCurrTextEl.style.setProperty("--sweep", sweepPct.toFixed(1) + "%");

    // Show subtle instrumental cue during long pauses (>7s gap) after current line finished sweeping
    if (nextLine && nextLine.time !== null && nextLine.time - lineStart > 7500 && timeMs > lineStart + 5200) {
      var waitSec = Math.ceil((nextLine.time - timeMs) / 1000);
      if (waitSec > 0) {
        lyricsCueTextEl.textContent = waitSec <= 5 ? "SIGUIENTE VERSO EN " + waitSec + "..." : "PAUSA INSTRUMENTAL";
        lyricsCueEl.classList.remove("hidden");
      } else {
        lyricsCueEl.classList.add("hidden");
      }
    } else {
      lyricsCueEl.classList.add("hidden");
    }
  }

  function startLyricsLoop() {
    if (state.rafId) return;
    function tick() {
      if (!stageEl.classList.contains("hidden") && state.ytPlayer && typeof state.ytPlayer.getCurrentTime === "function") {
        try {
          var cur = state.ytPlayer.getCurrentTime() || 0;
          var dur = typeof state.ytPlayer.getDuration === "function" ? (state.ytPlayer.getDuration() || 0) : 0;
          renderLyricsAtTime(cur, dur);
        } catch (e) {}
      }
      state.rafId = requestAnimationFrame(tick);
    }
    state.rafId = requestAnimationFrame(tick);
  }

  function stopLyricsLoop() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function adjustLyricsSync(delta) {
    state.lyricsOffsetSec = delta === 0 ? 0 : Math.max(-15, Math.min(15, Math.round((state.lyricsOffsetSec + delta) * 10) / 10));
    state.lastLyricIdx = -99;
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
    updateLyricsButtonLabel();
    showToast(state.lyricsEnabled ? "Letras Kantora activadas" : "Modo Solo Video", 1800);
  }

  // ─── YouTube IFrame API ──────────────────────────────────────────────────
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
    iconPlayPause.innerHTML = isPlaying
      ? '<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>'
      : '<polygon points="6 3 20 12 6 21 6 3"></polygon>';
  }

  function mountOrLoadVideo(song) {
    if (!song || !song.video_id) return;
    if (!state.ytReady || !window.YT || !window.YT.Player) {
      state.pendingVideoToLoad = song;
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
    autoplayGateEl.classList.add("hidden");

    if (state.ytPlayer && typeof state.ytPlayer.loadVideoById === "function") {
      state.ytPlayer.loadVideoById(song.video_id);
      scheduleAutoplayCheck();
      return;
    }

    state.ytPlayer = new window.YT.Player("yt-player", {
      width: "100%",
      height: "100%",
      videoId: song.video_id,
      playerVars: {
        autoplay: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        modestbranding: 1,
        playsinline: 1,
        rel: 0,
        origin: window.location.origin,
      },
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
            autoplayGateEl.classList.add("hidden");
            updatePlayPauseButton(true);
            syncPlaybackState("playing");
            startLyricsLoop();
            armStageDimmer();
          } else if (e.data === YTS.PAUSED) {
            updatePlayPauseButton(false);
            syncPlaybackState("paused");
          } else if (e.data === YTS.ENDED) {
            updatePlayPauseButton(false);
            stopLyricsLoop();
            advanceToNextSong();
          }
        },
        onError: function (e) {
          var code = e && e.data;
          var curSong = state.currentSongObj;
          if (curSong && state.triedVideoIds.length < 3 && (code === 101 || code === 150 || code === 152 || code === 100)) {
            showToast("Video restringido en TV — buscando pista alternativa...", 2500);
            apiPost({
              action: "fallback_video",
              roomCode: state.roomCode,
              hostSecret: state.hostSecret,
              title: curSong.title || curSong.parsed_title || "",
              artist: curSong.parsed_artist || "",
              excludeIds: state.triedVideoIds,
            })
              .then(function (fb) {
                if (state.activeSongId !== curSong.id) return;
                if (fb && fb.ok && fb.video_id) {
                  state.triedVideoIds.push(fb.video_id);
                  if (state.ytPlayer && typeof state.ytPlayer.loadVideoById === "function") {
                    state.ytPlayer.loadVideoById(fb.video_id);
                    return;
                  }
                }
                showToast("No hubo pista alternativa reproducible — pasando al siguiente...", 3000);
                if (state.errorSkipTimer) clearTimeout(state.errorSkipTimer);
                state.errorSkipTimer = setTimeout(advanceToNextSong, 2000);
              })
              .catch(function () {
                if (state.errorSkipTimer) clearTimeout(state.errorSkipTimer);
                state.errorSkipTimer = setTimeout(advanceToNextSong, 2000);
              });
            return;
          }
          showToast("Este video no permite reproducción en TV (código " + code + ") — pasando al siguiente...", 3500);
          if (state.errorSkipTimer) clearTimeout(state.errorSkipTimer);
          state.errorSkipTimer = setTimeout(function () {
            advanceToNextSong();
          }, 2200);
        },
      },
    });
  }

  function scheduleAutoplayCheck() {
    if (state.autoplayCheckTimer) clearTimeout(state.autoplayCheckTimer);
    state.autoplayCheckTimer = setTimeout(function () {
      if (!state.ytPlayer || typeof state.ytPlayer.getPlayerState !== "function") return;
      var st = state.ytPlayer.getPlayerState();
      // -1 (unstarted) or 5 (cued) usually means browser blocked unmuted autoplay
      if (st === -1 || st === 5) {
        autoplayGateEl.classList.remove("hidden");
        focusDefaultInCurrentLayer();
      }
    }, 2400);
  }

  function stopVideoPlayer() {
    stopLyricsLoop();
    resetLyricsState();
    if (state.autoplayCheckTimer) clearTimeout(state.autoplayCheckTimer);
    if (state.errorSkipTimer) clearTimeout(state.errorSkipTimer);
    autoplayGateEl.classList.add("hidden");
    if (state.ytPlayer && typeof state.ytPlayer.stopVideo === "function") {
      try {
        state.ytPlayer.stopVideo();
      } catch (e) {}
    }
  }

  // ─── Countdown Between Songs ─────────────────────────────────────────────
  function cancelCountdown() {
    if (state.countdownTimer) {
      clearInterval(state.countdownTimer);
      state.countdownTimer = null;
    }
    state.pendingSongForCountdown = null;
    countdownEl.classList.add("hidden");
  }

  function startSongWithCountdown(song) {
    cancelCountdown();
    state.activeSongId = song.id;
    state.currentSongObj = song;
    state.triedVideoIds = song.video_id ? [song.video_id] : [];
    state.pendingSongForCountdown = song;
    state.countdownSec = 5;

    // Switch to stage behind countdown, update stage HUD, and pre-fetch synced lyrics immediately!
    lobbyEl.classList.add("hidden");
    stageEl.classList.remove("hidden");
    renderStageInfo(song);
    fetchLyricsForSong(song);

    countdownNumEl.textContent = String(state.countdownSec);
    countdownSingerEl.textContent = song.singer || "Invitado";
    countdownSongEl.textContent =
      (song.parsed_title || song.title || "") +
      (song.parsed_artist ? " · " + song.parsed_artist : "");
    countdownEl.classList.remove("hidden");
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

  // ─── Stage HUD Visibility ────────────────────────────────────────────────
  function showStageDock() {
    state.dockVisible = true;
    stageDockEl.classList.remove("dock-hidden");
    stageInfoEl.classList.remove("dimmed");
    if (state.dockTimer) clearTimeout(state.dockTimer);
    state.dockTimer = setTimeout(function () {
      if (!state.drawerOpen && !stageEl.classList.contains("hidden")) {
        state.dockVisible = false;
        stageDockEl.classList.add("dock-hidden");
        stageInfoEl.classList.add("dimmed");
      }
    }, 5500);
  }

  function armStageDimmer() {
    if (state.infoDimTimer) clearTimeout(state.infoDimTimer);
    state.infoDimTimer = setTimeout(function () {
      if (!state.dockVisible) stageInfoEl.classList.add("dimmed");
    }, 6000);
  }

  function renderStageInfo(song) {
    stageSingerEl.textContent = song.singer || "Invitado";
    stageSongEl.textContent =
      (song.parsed_title || song.title || "") +
      (song.parsed_artist ? " · " + song.parsed_artist : "");
    stageQrCodeEl.textContent = state.roomCode || "tv-......";
    stageQrPinEl.textContent = "PIN " + (state.pin || "----");
    stageQrEl.classList.toggle("hidden", !state.showStageQr);
    lblStageQr.textContent = state.showStageQr ? "Ocultar QR" : "Mostrar QR";
  }

  // ─── Room Lifecycle & Sync ───────────────────────────────────────────────
  function initRoom(forceNew) {
    setConnStatus("connecting", forceNew ? "Creando nueva sala..." : "Conectando sala...");
    var saved = forceNew ? null : loadSavedSession();
    apiPost({
      action: "create_room",
      forceNew: Boolean(forceNew),
      roomCode: saved ? saved.roomCode : "",
      hostSecret: saved ? saved.hostSecret : "",
      pin: saved ? saved.pin : "",
      hostPin: saved ? saved.hostPin : "",
    })
      .then(function (res) {
        if (!res.ok) {
          setConnStatus("error", "Sin conexión — reintentando...");
          setTimeout(function () { initRoom(false); }, 4000);
          return;
        }
        state.roomCode = res.roomCode;
        state.hostSecret = res.hostSecret;
        state.pin = res.pin;
        state.hostPin = res.hostPin;
        state.qrUrl = res.qrUrl;
        saveSession();
        drawQrCodes();
        applyRoomState(res.room);
        setConnStatus("online", "En línea · Wi-Fi / 4G / 5G");
        if (forceNew) showToast("Nueva sala creada: " + res.roomCode);
      })
      .catch(function () {
        setConnStatus("error", "Sin conexión a internet");
        setTimeout(function () { initRoom(false); }, 4500);
      });
  }

  function syncRoom() {
    if (!state.roomCode || !state.hostSecret) return;
    apiPost({
      action: "tv_sync",
      roomCode: state.roomCode,
      hostSecret: state.hostSecret,
      ackCommandSeq: state.lastAckCmdSeq,
    })
      .then(function (res) {
        if (!res.ok) {
          setConnStatus("error", "Reconectando sala...");
          return;
        }
        setConnStatus("online", "En línea · Wi-Fi / 4G / 5G");
        applyRoomState(res);

        // Execute remote command sent from Host Smartphone
        if (res.pending_command && Number(res.pending_command.seq || 0) > state.lastAckCmdSeq) {
          state.lastAckCmdSeq = Number(res.pending_command.seq);
          executeRemoteHostCommand(res.pending_command);
        }
      })
      .catch(function () {
        setConnStatus("error", "Reconectando...");
      });
  }

  function syncPlaybackState(pbState) {
    if (!state.roomCode || !state.hostSecret) return;
    apiPost({
      action: "tv_sync",
      roomCode: state.roomCode,
      hostSecret: state.hostSecret,
      playbackState: pbState,
    }).catch(function () {});
  }

  function runTvAction(op, extra) {
    if (!state.roomCode || !state.hostSecret) return Promise.resolve(null);
    return apiPost(
      Object.assign(
        {
          action: "tv_action",
          roomCode: state.roomCode,
          hostSecret: state.hostSecret,
          op: op,
        },
        extra || {}
      )
    ).then(function (res) {
      if (res && res.ok) {
        if (res.newPin) {
          state.pin = res.newPin;
          state.qrUrl = res.qrUrl || ("https://kantorasing.com/bar/" + state.roomCode + "?pin=" + state.pin);
          saveSession();
          drawQrCodes();
          showToast("Nuevo PIN de invitados: " + state.pin);
        }
        applyRoomState(res);
      }
      return res;
    });
  }

  function advanceToNextSong() {
    if (state.advancing) return;
    state.advancing = true;
    runTvAction("next")
      .finally(function () {
        state.advancing = false;
      });
  }

  function executeRemoteHostCommand(cmd) {
    if (!cmd || !cmd.type) return;
    var t = cmd.type;
    if (t === "play" && state.ytPlayer && state.ytPlayer.playVideo) {
      state.ytPlayer.playVideo();
      showToast("Reproduciendo (control anfitrión)", 1800);
    } else if (t === "pause" && state.ytPlayer && state.ytPlayer.pauseVideo) {
      state.ytPlayer.pauseVideo();
      showToast("En pausa (control anfitrión)", 1800);
    } else if (t === "toggle" && state.ytPlayer && state.ytPlayer.getPlayerState) {
      var st = state.ytPlayer.getPlayerState();
      if (st === 1) state.ytPlayer.pauseVideo();
      else state.ytPlayer.playVideo();
    } else if (t === "restart" && state.ytPlayer && state.ytPlayer.seekTo) {
      state.ytPlayer.seekTo(0, true);
      state.ytPlayer.playVideo();
      showToast("Canción reiniciada", 1800);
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
    stageEl.classList.add("hidden");
    lobbyEl.classList.remove("hidden");
    focusDefaultInCurrentLayer();
    if (notifyServer) runTvAction("stop_stage");
  }

  function applyRoomState(room) {
    if (!room) return;
    state.room = room;
    var queue = Array.isArray(room.queue_snapshot) ? room.queue_snapshot : [];
    var pending = Array.isArray(room.pending_snapshot) ? room.pending_snapshot : [];
    var nowPlaying = room.now_playing || null;

    // Header & codes
    roomCodeEl.textContent = state.roomCode || "tv-......";
    guestPinEl.textContent = state.pin || "----";
    hostPinEl.textContent = state.hostPin || "----";
    qrShortUrlEl.textContent = "kantorasing.com/bar/" + (state.roomCode || "remote");

    btnOpenQueueLabel.textContent = "Cola (" + queue.length + ")" + (pending.length > 0 ? " · " + pending.length + " pend." : "");
    lblStageQueue.textContent = "Cola (" + queue.length + ")";
    btnFairLabel.textContent = "Cola Justa: " + (room.fair_queue ? "ON" : "OFF");
    btnApprovalLabel.textContent = "Aprobación: " + (room.require_approval ? "ON" : "OFF");
    btnStartQueue.style.display = !nowPlaying && queue.length > 0 ? "inline-flex" : "none";

    // Lobby mini queue preview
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
      for (var i = 0; i < Math.min(queue.length, 4); i++) {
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

    // Upcoming banner on stage
    if (nowPlaying && queue.length > 0) {
      stageNextTextEl.textContent = (queue[0].singer || "Invitado") + " — " + (queue[0].parsed_title || queue[0].title);
      stageNextEl.classList.remove("hidden");
    } else {
      stageNextEl.classList.add("hidden");
    }

    // Auto-start first song when TV is idle and a guest adds a song!
    if (!nowPlaying && queue.length > 0 && !state.advancing) {
      advanceToNextSong();
      return;
    }

    // Sync active video with server now_playing
    if (nowPlaying && nowPlaying.id !== state.activeSongId) {
      startSongWithCountdown(nowPlaying);
    } else if (!nowPlaying && state.activeSongId) {
      exitStageToLobby(false);
    } else if (nowPlaying) {
      renderStageInfo(nowPlaying);
    }

    if (state.drawerOpen) {
      renderDrawer();
    }
  }

  // ─── Queue & Moderation Drawer ───────────────────────────────────────────
  function openDrawer() {
    state.drawerOpen = true;
    drawerBackdropEl.classList.remove("hidden");
    renderDrawer();
    focusDefaultInCurrentLayer();
  }

  function closeDrawer() {
    state.drawerOpen = false;
    drawerBackdropEl.classList.add("hidden");
    focusDefaultInCurrentLayer();
  }

  function renderDrawer() {
    var room = state.room || {};
    var queue = Array.isArray(room.queue_snapshot) ? room.queue_snapshot : [];
    var pending = Array.isArray(room.pending_snapshot) ? room.pending_snapshot : [];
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
      showToast("Próximamente: vincula tu Kantora PC para recibir letras a 60 FPS y Voz Guía sin HDMI.", 4200);
    } else if (action === "skip-countdown") {
      finishCountdownAndPlay();
    } else if (action === "unlock-audio") {
      autoplayGateEl.classList.add("hidden");
      if (state.ytPlayer) {
        try {
          state.ytPlayer.unMute();
          state.ytPlayer.setVolume(100);
          state.ytPlayer.playVideo();
        } catch (e) {}
      }
      showStageDock();
      focusDefaultInCurrentLayer();
    } else if (action === "stage-toggle") {
      showStageDock();
      if (state.ytPlayer && typeof state.ytPlayer.getPlayerState === "function") {
        var st = state.ytPlayer.getPlayerState();
        if (st === 1) state.ytPlayer.pauseVideo();
        else state.ytPlayer.playVideo();
      }
    } else if (action === "stage-restart") {
      showStageDock();
      if (state.ytPlayer && typeof state.ytPlayer.seekTo === "function") {
        state.ytPlayer.seekTo(0, true);
        state.ytPlayer.playVideo();
      }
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
    var btn = e.target && e.target.closest ? e.target.closest("[data-action]") : null;
    if (btn) {
      handleAction(btn.getAttribute("data-action"), btn);
      return;
    }
    if (!stageEl.classList.contains("hidden") && !state.drawerOpen) {
      showStageDock();
    }
  });

  // ─── 10-Foot Spatial D-Pad Navigation Engine ─────────────────────────────
  function getActiveScope() {
    if (state.drawerOpen) return drawerBackdropEl;
    if (!countdownEl.classList.contains("hidden")) return countdownEl;
    if (!autoplayGateEl.classList.contains("hidden")) return autoplayGateEl;
    if (!stageEl.classList.contains("hidden")) return stageDockEl;
    return lobbyEl;
  }

  function getVisibleFocusables() {
    var scope = getActiveScope();
    var all = Array.prototype.slice.call(scope.querySelectorAll('[data-focusable="true"]'));
    return all.filter(function (el) {
      if (el.disabled) return false;
      var style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return false;
      var rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    });
  }

  function setTvFocus(el) {
    if (!el) return;
    document.querySelectorAll(".tv-focused").forEach(function (prev) {
      prev.classList.remove("tv-focused");
    });
    el.classList.add("tv-focused");
    try {
      el.focus({ preventScroll: false });
      el.scrollIntoView({ block: "nearest", inline: "nearest" });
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
    if (!current || list.indexOf(current) === -1) {
      setTvFocus(list[0]);
      return;
    }

    var cr = current.getBoundingClientRect();
    var cx = cr.left + cr.width / 2;
    var cy = cr.top + cr.height / 2;
    var best = null;
    var bestScore = Infinity;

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
      var idxNext = (list.indexOf(current) + 1) % list.length;
      setTvFocus(list[idxNext]);
    } else if (dir === "LEFT" || dir === "UP") {
      var idxPrev = (list.indexOf(current) - 1 + list.length) % list.length;
      setTvFocus(list[idxPrev]);
    }
  }

  function handleTvKey(keyName) {
    // Wake stage control dock on first remote keypress when playing fullscreen video
    if (
      !stageEl.classList.contains("hidden") &&
      !state.drawerOpen &&
      countdownEl.classList.contains("hidden") &&
      autoplayGateEl.classList.contains("hidden")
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
      if (!stageEl.classList.contains("hidden")) {
        handleAction("stage-toggle");
      } else if (state.room && state.room.queue_snapshot && state.room.queue_snapshot.length > 0) {
        advanceToNextSong();
      }
      return;
    }

    if (keyName === "NEXT") {
      if (!stageEl.classList.contains("hidden")) advanceToNextSong();
      return;
    }

    if (keyName === "BACK") {
      if (state.drawerOpen) {
        closeDrawer();
      } else if (!countdownEl.classList.contains("hidden")) {
        finishCountdownAndPlay();
      } else if (!stageEl.classList.contains("hidden") && state.dockVisible) {
        state.dockVisible = false;
        stageDockEl.classList.add("dock-hidden");
      } else if (!stageEl.classList.contains("hidden")) {
        exitStageToLobby(true);
      }
    }
  }

  // Native Android TV / LG webOS / Samsung Tizen bridge hook
  window.__kantoraTvKey = handleTvKey;

  document.addEventListener("keydown", function (e) {
    var k = e.key;
    var kc = e.keyCode || e.which;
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
      e.preventDefault();
      handleTvKey(mapped);
    }
  });

  // ─── Boot ────────────────────────────────────────────────────────────────
  loadYouTubeApi();
  initRoom(false);
  setInterval(syncRoom, 2200);
  setTimeout(focusDefaultInCurrentLayer, 350);
})();
