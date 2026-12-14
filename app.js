const GITHUB_REPO = 'hizoka69/karaoke-studio'
const RELEASES_PAGE = `https://github.com/${GITHUB_REPO}/releases`
const LATEST_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`
const ALL_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases`

const SVG_CHECK =
  '<svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>'

const SVG_DOWNLOAD =
  '<svg class="ui-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>'

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '~70 MB'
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

function pickInstallerAsset(release) {
  const assets = release?.assets || []
  return (
    assets.find((a) => /setup.*\.exe$/i.test(a.name || '')) ||
    assets.find((a) => /\.exe$/i.test(a.name || '')) ||
    assets[0] ||
    null
  )
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/* ─── Live GitHub Latest Release (Landing Page) ── */
async function hydrateLatestRelease() {
  const heroBtn = document.getElementById('hero-download-btn')
  if (!heroBtn) return

  const heroLabel = document.getElementById('hero-download-label')
  const heroVersion = document.getElementById('hero-version-tag')
  const heroSizePill = document.getElementById('hero-size-pill')
  const navBtn = document.getElementById('nav-download-btn')
  const cardBtn = document.getElementById('card-download-btn')
  const dlFilename = document.getElementById('dl-filename')
  const dlVersion = document.getElementById('dl-version-badge')
  const dlSize = document.getElementById('dl-size')
  const dlDate = document.getElementById('dl-date')
  const dlCountWrap = document.getElementById('dl-count-wrap')
  const dlCount = document.getElementById('dl-count')
  const dlNotesBody = document.getElementById('dl-notes-body')

  try {
    const res = await fetch(LATEST_API, { headers: { Accept: 'application/vnd.github+json' } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const release = await res.json()
    const tag = release.tag_name || release.name || 'v1.0.0'
    const asset = pickInstallerAsset(release)
    const downloadUrl = asset?.browser_download_url || release.html_url || RELEASES_PAGE
    const sizeText = asset ? formatBytes(asset.size) : '~70 MB'

    if (heroVersion) heroVersion.textContent = tag
    if (dlVersion) dlVersion.textContent = tag
    if (heroSizePill) heroSizePill.innerHTML = `${SVG_CHECK} Instalador liviano (${escapeHtml(sizeText)})`
    if (dlSize) dlSize.textContent = sizeText
    if (dlDate) dlDate.textContent = formatDate(release.published_at)
    if (dlFilename && asset?.name) dlFilename.textContent = asset.name

    if (heroLabel) heroLabel.textContent = `Descargar ${tag} para Windows`
    heroBtn.href = downloadUrl
    if (navBtn) navBtn.href = downloadUrl
    if (cardBtn) {
      cardBtn.href = downloadUrl
      cardBtn.innerHTML = `${SVG_DOWNLOAD} Descargar ${escapeHtml(tag)} (${escapeHtml(sizeText)})`
    }

    if (asset && typeof asset.download_count === 'number' && asset.download_count > 0) {
      if (dlCountWrap) dlCountWrap.style.display = 'inline'
      if (dlCount) dlCount.textContent = asset.download_count.toLocaleString('es-CL')
    }

    if (dlNotesBody) {
      dlNotesBody.textContent = (release.body || 'Instalador oficial de Karaoke Studio para Windows.').trim()
    }
  } catch {
    // Graceful fallback when no GitHub Release is published yet or offline
    if (dlNotesBody) {
      dlNotesBody.textContent =
        'Primera versión v1.0.0 lista para publicar en GitHub Releases. Haz clic en Descargar para ir a la página de lanzamientos.'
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

  try {
    const res = await fetch(ALL_RELEASES_API, { headers: { Accept: 'application/vnd.github+json' } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const releases = await res.json()

    if (!Array.isArray(releases) || releases.length === 0) {
      container.innerHTML = `
        <div class="release-item">
          <div class="release-item-head">
            <div>
              <h3>Próximo lanzamiento: v1.0.0</h3>
              <p style="color: var(--text-mid); font-size: 0.9rem;">
                Aún no hay archivos publicados en GitHub Releases. Apenas subas el tag <span class="mono">v1.0.0</span>, aparecerán aquí automáticamente.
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

    container.innerHTML = releases
      .map((rel, idx) => {
        const tag = escapeHtml(rel.tag_name || rel.name || 'Release')
        const title = escapeHtml(rel.name || tag)
        const date = formatDate(rel.published_at)
        const notes = escapeHtml((rel.body || 'Sin notas adicionales.').trim())
        const assets = (rel.assets || [])
          .filter((a) => !String(a.name || '').endsWith('.blockmap'))
          .map(
            (a) => `
              <a href="${escapeHtml(a.browser_download_url)}" class="btn ${idx === 0 ? 'btn-accent' : 'btn-ghost'} btn-sm">
                ${SVG_DOWNLOAD} ${escapeHtml(a.name)} (${formatBytes(a.size)})
              </a>
            `
          )
          .join('')

        return `
          <article class="release-item ${idx === 0 ? 'latest' : ''}">
            <div class="release-item-head">
              <div>
                <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap; margin-bottom:4px;">
                  <h2 style="font-size:1.25rem;">${title}</h2>
                  <span class="mini-pill ${idx === 0 ? 'pill-emerald' : 'pill-cyan'} mono">
                    ${idx === 0 ? `Última · ${tag}` : tag}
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
            <details class="dl-notes" ${idx === 0 ? 'open' : ''}>
              <summary>Notas de la versión</summary>
              <div class="dl-notes-body">${notes}</div>
            </details>
          </article>
        `
      })
      .join('')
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
  initInteractiveShowcase()
  hydrateLatestRelease()
  hydrateAllReleases()
})
