const GITHUB_REPO = 'hizoka69/karaoke-studio'
const RELEASES_PAGE = `https://github.com/${GITHUB_REPO}/releases`
const ALL_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=30`

const SVG_CHECK =
  '<svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>'

const SVG_DOWNLOAD =
  '<svg class="ui-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>'

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '~75 MB'
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(1)} MB`
}

function formatDate(iso) {
  if (!iso) return 'Reciente'
  try {
    return new Intl.DateTimeFormat('es-CL', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso))
  } catch {
    return iso.slice(0, 10)
  }
}

function isMacRelease(release) {
  const tag = String(release?.tag_name || '')
  const assets = release?.assets || []
  return /^mac-v/i.test(tag) || assets.some((a) => /\.dmg$/i.test(String(a.name || '')))
}

function isWinRelease(release) {
  if (isMacRelease(release)) return false
  const assets = release?.assets || []
  return assets.some((a) => /\.exe$/i.test(String(a.name || '')))
}

function pickWinAsset(release) {
  const assets = release?.assets || []
  return (
    assets.find((a) => /setup.*\.exe$/i.test(a.name || '')) ||
    assets.find((a) => /\.exe$/i.test(a.name || '')) ||
    null
  )
}

function pickMacAssets(release) {
  const assets = release?.assets || []
  const arm64 = assets.find((a) => /(arm64|applesilicon).*\.dmg$/i.test(a.name || '')) || null
  const x64 = assets.find((a) => /(x64|intel).*\.dmg$/i.test(a.name || '')) || null
  const fallback = assets.find((a) => /\.dmg$/i.test(a.name || '')) || null
  return { arm64: arm64 || fallback, x64 }
}

function detectVisitorIsMac() {
  const ua = navigator.userAgent || ''
  const platform = navigator.userAgentData?.platform || navigator.platform || ''
  return /mac/i.test(platform) || /macintosh|mac os x/i.test(ua)
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function setActiveOsTab(osKey) {
  document.querySelectorAll('[data-os-tab]').forEach((btn) => {
    const active = btn.dataset.osTab === osKey
    btn.classList.toggle('active', active)
    btn.setAttribute('aria-selected', active ? 'true' : 'false')
  })
  document.querySelectorAll('.os-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `os-panel-${osKey}`)
  })
}

function initOsTabs() {
  const tabs = document.querySelectorAll('[data-os-tab]')
  if (!tabs.length) return
  tabs.forEach((btn) => {
    btn.addEventListener('click', () => setActiveOsTab(btn.dataset.osTab))
  })
}

/* ─── Live GitHub Releases (Separated Windows v* & macOS mac-v*) ── */
async function hydrateLatestRelease() {
  const heroBtn = document.getElementById('hero-download-btn')
  if (!heroBtn) return

  const heroLabel = document.getElementById('hero-download-label')
  const heroVersion = document.getElementById('hero-version-tag')
  const heroPlatformMeta = document.getElementById('hero-platform-meta')
  const heroSizePill = document.getElementById('hero-size-pill')
  const navBtn = document.getElementById('nav-download-btn')

  // Windows elements
  const tabWinVer = document.getElementById('tab-win-ver')
  const cardBtn = document.getElementById('card-download-btn')
  const dlFilename = document.getElementById('dl-filename')
  const dlVersion = document.getElementById('dl-version-badge')
  const dlSize = document.getElementById('dl-size')
  const dlDate = document.getElementById('dl-date')
  const dlCountWrap = document.getElementById('dl-count-wrap')
  const dlCount = document.getElementById('dl-count')
  const dlNotesBody = document.getElementById('dl-notes-body')

  // macOS elements
  const tabMacVer = document.getElementById('tab-mac-ver')
  const macVersionBadge = document.getElementById('mac-version-badge')
  const macDlSubtitle = document.getElementById('mac-dl-subtitle')
  const macArmSize = document.getElementById('mac-arm-size')
  const macX64Size = document.getElementById('mac-x64-size')
  const macDlDate = document.getElementById('mac-dl-date')
  const macArmBtn = document.getElementById('mac-arm-download-btn')
  const macX64Btn = document.getElementById('mac-x64-download-btn')
  const macNotesBody = document.getElementById('mac-notes-body')

  try {
    const res = await fetch(ALL_RELEASES_API, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const allReleases = await res.json()
    const valid = (Array.isArray(allReleases) ? allReleases : []).filter(
      (r) => r && !r.draft && !r.prerelease
    )

    const winRelease = valid.find(isWinRelease) || null
    const macRelease = valid.find(isMacRelease) || null

    // 1. Hydrate Windows card strictly from Windows v* release
    let winDownloadUrl = RELEASES_PAGE
    let winTag = 'v1.0.0'
    let winSizeText = '~75 MB'
    if (winRelease) {
      winTag = winRelease.tag_name || winRelease.name || 'v1.0.0'
      const asset = pickWinAsset(winRelease)
      winDownloadUrl = asset?.browser_download_url || winRelease.html_url || RELEASES_PAGE
      winSizeText = asset ? formatBytes(asset.size) : '~75 MB'

      if (tabWinVer) tabWinVer.textContent = winTag
      if (dlVersion) dlVersion.textContent = winTag
      if (dlSize) dlSize.textContent = winSizeText
      if (dlDate) dlDate.textContent = formatDate(winRelease.published_at)
      if (dlFilename && asset?.name) dlFilename.textContent = asset.name
      if (cardBtn) {
        cardBtn.href = winDownloadUrl
        cardBtn.innerHTML = `${SVG_DOWNLOAD} Descargar ${escapeHtml(winTag)} (${escapeHtml(winSizeText)})`
      }
      if (asset && typeof asset.download_count === 'number' && asset.download_count > 0) {
        if (dlCountWrap) dlCountWrap.style.display = 'inline'
        if (dlCount) dlCount.textContent = asset.download_count.toLocaleString('es-CL')
      }
      if (dlNotesBody) {
        dlNotesBody.textContent = (winRelease.body || 'Instalador oficial de Karaoke Studio para Windows.').trim()
      }
    }

    // 2. Hydrate macOS card strictly from macOS mac-v* release
    let macTag = null
    let macPrimaryUrl = '#descargas'
    let macPrimarySize = '~95 MB'
    if (macRelease) {
      macTag = macRelease.tag_name || macRelease.name || 'mac-v1.0.0'
      const macCleanVer = macTag.replace(/^mac-/i, '')
      const { arm64, x64 } = pickMacAssets(macRelease)
      macPrimaryUrl = arm64?.browser_download_url || x64?.browser_download_url || macRelease.html_url || RELEASES_PAGE
      macPrimarySize = arm64 ? formatBytes(arm64.size) : x64 ? formatBytes(x64.size) : '~95 MB'

      if (tabMacVer) tabMacVer.textContent = macCleanVer
      if (macVersionBadge) macVersionBadge.textContent = macTag
      if (macDlSubtitle) macDlSubtitle.textContent = `Versión independiente macOS (${macCleanVer}) · M1–M4 e Intel`
      if (macArmSize) macArmSize.textContent = arm64 ? formatBytes(arm64.size) : '—'
      if (macX64Size) macX64Size.textContent = x64 ? formatBytes(x64.size) : '—'
      if (macDlDate) macDlDate.textContent = formatDate(macRelease.published_at)

      if (macArmBtn && arm64) {
        macArmBtn.href = arm64.browser_download_url
        macArmBtn.innerHTML = `${SVG_DOWNLOAD} Apple Silicon M1–M4 (${escapeHtml(formatBytes(arm64.size))})`
      }
      if (macX64Btn && x64) {
        macX64Btn.href = x64.browser_download_url
        macX64Btn.innerHTML = `${SVG_DOWNLOAD} Mac Intel x64 (${escapeHtml(formatBytes(x64.size))})`
      }
      if (macNotesBody) {
        macNotesBody.textContent = (macRelease.body || 'Instaladores oficiales de Karaoke Studio para macOS.').trim()
      }
    } else if (tabMacVer) {
      tabMacVer.textContent = 'Pronto'
    }

    // 3. Configure Hero CTA based on visitor OS (never mixing Windows and macOS versions)
    const visitorIsMac = detectVisitorIsMac()
    if (visitorIsMac && macRelease) {
      setActiveOsTab('mac')
      if (heroVersion) heroVersion.textContent = macTag
      if (heroPlatformMeta) heroPlatformMeta.textContent = '· macOS (Apple Silicon & Intel) · Ver lanzamientos →'
      if (heroSizePill) heroSizePill.innerHTML = `${SVG_CHECK} Instalador macOS (${escapeHtml(macPrimarySize)})`
      if (heroLabel) heroLabel.textContent = `Descargar ${macTag.replace(/^mac-/i, '')} para macOS`
      heroBtn.href = '#descargas'
      if (navBtn) navBtn.href = '#descargas'
    } else {
      setActiveOsTab('win')
      if (heroVersion) heroVersion.textContent = winTag
      if (heroPlatformMeta) {
        heroPlatformMeta.textContent = macRelease
          ? '· Windows 10/11 & macOS · Ver lanzamientos →'
          : '· Windows 10 / 11 (64-bit) · Ver lanzamientos →'
      }
      if (heroSizePill) heroSizePill.innerHTML = `${SVG_CHECK} Instalador liviano (${escapeHtml(winSizeText)})`
      if (heroLabel) heroLabel.textContent = `Descargar ${winTag} para Windows`
      heroBtn.href = winDownloadUrl
      if (navBtn) navBtn.href = winDownloadUrl
    }
  } catch {
    if (dlNotesBody) {
      dlNotesBody.textContent =
        'No se pudo consultar GitHub Releases en este momento. Haz clic en Descargar para ir a la página de lanzamientos.'
    }
    heroBtn.href = RELEASES_PAGE
    heroBtn.target = '_blank'
    heroBtn.rel = 'noopener noreferrer'
  }
}

/* ─── All Releases Archive (/downloads/) ───────── */
async function hydrateAllReleases() {
  const container = document.getElementById('releases-container')
  if (!container) return

  let cachedReleases = []
  let activeFilter = 'all'

  const renderList = () => {
    const filtered = cachedReleases.filter((rel) => {
      if (activeFilter === 'mac') return isMacRelease(rel)
      if (activeFilter === 'win') return !isMacRelease(rel)
      return true
    })

    if (!filtered.length) {
      container.innerHTML = `
        <div class="release-item">
          <div class="release-item-head">
            <div>
              <h3>Sin lanzamientos publicados en esta categoría todavía</h3>
              <p style="color: var(--text-mid); font-size: 0.9rem;">
                Apenas se publique un tag ${activeFilter === 'mac' ? '<span class="mono">mac-v*</span> para macOS' : '<span class="mono">v*</span> para Windows'}, aparecerá aquí automáticamente.
              </p>
            </div>
            <a href="${RELEASES_PAGE}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
              Abrir GitHub Releases
            </a>
          </div>
        </div>
      `
      return
    }

    const latestWinId = cachedReleases.find(isWinRelease)?.id
    const latestMacId = cachedReleases.find(isMacRelease)?.id

    container.innerHTML = filtered
      .map((rel) => {
        const isMac = isMacRelease(rel)
        const isLatestForOs = isMac ? rel.id === latestMacId : rel.id === latestWinId
        const tag = escapeHtml(rel.tag_name || rel.name || 'Release')
        const title = escapeHtml(rel.name || tag)
        const date = formatDate(rel.published_at)
        const notes = escapeHtml((rel.body || 'Sin notas adicionales.').trim())
        const osLabel = isMac ? 'macOS' : 'Windows'
        const pillClass = isMac ? 'pill-emerald' : 'pill-cyan'
        const assets = (rel.assets || [])
          .filter((a) => !String(a.name || '').endsWith('.blockmap'))
          .map(
            (a) => `
              <a href="${escapeHtml(a.browser_download_url)}" class="btn ${isLatestForOs ? 'btn-accent' : 'btn-ghost'} btn-sm">
                ${SVG_DOWNLOAD} ${escapeHtml(a.name)} (${formatBytes(a.size)})
              </a>
            `
          )
          .join('')

        return `
          <article class="release-item ${isLatestForOs ? 'latest' : ''}">
            <div class="release-item-head">
              <div>
                <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:4px;">
                  <h2 style="font-size:1.25rem;">${title}</h2>
                  <span class="mini-pill ${pillClass} mono">
                    ${isLatestForOs ? `Última ${osLabel} · ${tag}` : `${osLabel} · ${tag}`}
                  </span>
                </div>
                <p style="color: var(--text-dim); font-size: 0.84rem;">Publicado el ${date}</p>
              </div>
              <a href="${escapeHtml(rel.html_url || RELEASES_PAGE)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">
                Ver en GitHub →
              </a>
            </div>
            <div class="release-assets">
              ${assets || `<a href="${escapeHtml(rel.html_url || RELEASES_PAGE)}" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">Ver archivos en GitHub</a>`}
            </div>
            <details class="dl-notes" ${isLatestForOs ? 'open' : ''}>
              <summary>Notas de la versión</summary>
              <div class="dl-notes-body">${notes}</div>
            </details>
          </article>
        `
      })
      .join('')
  }

  document.querySelectorAll('[data-archive-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.archiveFilter
      document.querySelectorAll('[data-archive-filter]').forEach((b) => {
        b.classList.toggle('active', b === btn)
      })
      renderList()
    })
  })

  try {
    const res = await fetch(ALL_RELEASES_API, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json' },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const releases = await res.json()
    cachedReleases = (Array.isArray(releases) ? releases : []).filter(
      (r) => r && !r.draft && !r.prerelease
    )
    renderList()
  } catch {
    container.innerHTML = `
      <div class="release-item">
        <h3>No se pudo consultar GitHub en este momento</h3>
        <p style="color: var(--text-mid); font-size: 0.9rem;">
          Puedes descargar cualquier versión directamente desde el repositorio oficial.
        </p>
        <div>
          <a href="${RELEASES_PAGE}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
            Ir a GitHub Releases →
          </a>
        </div>
      </div>
    `
  }
}

/* ─── Interactive Showcase Demo (Landing Page) ─── */
function initInteractiveShowcase() {
  const tabs = document.querySelectorAll('.showcase-tab')
  if (!tabs.length) return

  const barTitle = document.getElementById('window-bar-title')
  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab
      tabs.forEach((b) => {
        b.classList.toggle('active', b === btn)
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false')
      })
      document.querySelectorAll('.showcase-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === `panel-${target}`)
      })
      if (barTitle) {
        barTitle.textContent =
          target === 'setup' ? 'Karaoke Studio — Configuración inicial' : 'Karaoke Studio by Hizoka'
      }
    })
  })

  // Interactive Original / Karaoke toggle + Vocal Guide slider
  const modeBtns = document.querySelectorAll('[data-demo-mode]')
  const guideWrap = document.getElementById('demo-guide-wrap')
  const guideSlider = document.getElementById('demo-guide-slider')
  const guideVal = document.getElementById('demo-guide-val')

  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      modeBtns.forEach((b) => b.classList.toggle('active', b === btn))
      if (guideWrap) {
        guideWrap.style.opacity = btn.dataset.demoMode === 'karaoke' ? '1' : '0.35'
      }
    })
  })

  if (guideSlider && guideVal) {
    guideSlider.addEventListener('input', () => {
      guideVal.textContent = `${guideSlider.value}%`
    })
  }

  // Animated multi-line word-by-word karaoke sweep (Mac DeMarco - Another One)
  const pastLineEl = document.getElementById('demo-past-line')
  const activeLineEl = document.getElementById('demo-active-line')
  const nextLineEl = document.getElementById('demo-next-line')
  if (activeLineEl) {
    const lyricLines = [
      "Feelin' so confused",
      "You don't know what to do",
      "Afraid she might not love you anymore",
      "And though she says she does",
      "And hasn't lost your trust",
      "Who could there be knockin' at her door?",
      "Must be another one",
      "Must be another one she loves",
    ]
    let lineIdx = 0
    let wordIdx = 0

    const renderLyricFrame = () => {
      const currentWords = lyricLines[lineIdx].split(' ')
      const prevLine = lyricLines[(lineIdx - 1 + lyricLines.length) % lyricLines.length]
      const nextLine = lyricLines[(lineIdx + 1) % lyricLines.length]

      if (pastLineEl) pastLineEl.textContent = prevLine
      if (nextLineEl) nextLineEl.textContent = nextLine

      activeLineEl.innerHTML = currentWords
        .map((w, i) => {
          const cls = i < wordIdx ? 'past' : i === wordIdx ? 'current' : 'future'
          return `<span class="demo-word ${cls}">${escapeHtml(w)}</span>`
        })
        .join(' ')
    }

    renderLyricFrame()
    setInterval(() => {
      const wordsLen = lyricLines[lineIdx].split(' ').length
      wordIdx += 1
      if (wordIdx > wordsLen) {
        wordIdx = 0
        lineIdx = (lineIdx + 1) % lyricLines.length
      }
      renderLyricFrame()
    }, 390)
  }

  // Animated 4-step Setup Wizard loop in Tab 2
  const setupFill = document.getElementById('demo-setup-fill')
  const setupCounter = document.getElementById('demo-setup-counter')
  const setupRows = document.querySelectorAll('[data-demo-step]')
  if (setupFill && setupCounter && setupRows.length === 4) {
    const phases = [
      { step: 1, pct: 28, states: ['running', 'queued', 'queued', 'queued'] },
      { step: 2, pct: 62, states: ['done', 'running', 'queued', 'queued'] },
      { step: 3, pct: 86, states: ['done', 'done', 'running', 'queued'] },
      { step: 4, pct: 100, states: ['done', 'done', 'done', 'done'] },
    ]
    const pillLabels = { done: 'Listo', running: 'En curso...', queued: 'En cola' }
    let p = 1

    const renderPhase = (state) => {
      setupFill.style.width = `${state.pct}%`
      setupCounter.textContent = `${state.step} / 4 Pasos`
      setupRows.forEach((row, i) => {
        const st = state.states[i]
        row.classList.remove('done', 'running', 'queued')
        row.classList.add(st)
        const pill = row.querySelector('.mock-step-pill')
        if (pill) pill.textContent = pillLabels[st]
        const ind = row.querySelector('.mock-step-indicator')
        if (ind) {
          ind.innerHTML = st === 'done' ? SVG_CHECK : st === 'queued' ? `${i + 1}` : ''
        }
      })
    }

    renderPhase(phases[p])
    setInterval(() => {
      p = (p + 1) % phases.length
      renderPhase(phases[p])
    }, 2400)
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initOsTabs()
  initInteractiveShowcase()
  hydrateLatestRelease()
  hydrateAllReleases()
})
