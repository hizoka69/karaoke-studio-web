const GITHUB_REPO = 'hizoka69/karaoke-studio'
const DOWNLOADS_FALLBACK = './downloads/'
const ALL_RELEASES_API = `https://api.github.com/repos/${GITHUB_REPO}/releases?per_page=30`

const SVG_CHECK =
  '<svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>'

const SVG_DOWNLOAD =
  '<svg class="ui-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>'

const SVG_PLAY =
  '<svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>'

const SVG_PAUSE =
  '<svg class="ui-icon" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>'

const DEMO_SONGS = [
  {
    id: 'another-one',
    title: 'Another One',
    artist: 'Mac DeMarco',
    genre: 'Indie',
    duration: '2:41',
    durationSec: 161,
    startSec: 42,
    initialLine: 0,
    cover: './assets/demo-cover.jpg',
    rgb: '56, 189, 248',
    requester: 'pedida por Gabi',
    requesterTitle: 'Desde el primer día',
    source: 'LRCLIB + Alineación IA',
    wordMs: 390,
    lines: [
      "Feelin' so confused",
      "You don't know what to do",
      'Afraid she might not love you anymore',
      'And though she says she does',
      "And hasn't lost your trust",
      "Who could there be knockin' at her door?",
      'Must be another one',
      'Must be another one she loves',
    ],
  },
  {
    id: 'romansexx',
    title: 'Romansexx del Ruido',
    artist: 'Feid & Álvaro Díaz',
    genre: 'Urbano',
    duration: '2:43',
    durationSec: 163,
    startSec: 22,
    initialLine: 0,
    cover: './assets/cover-romansexx.jpg',
    rgb: '74, 222, 128',
    requester: 'pedida por Hizoka',
    requesterTitle: 'Favorita de la casa',
    source: 'faster-whisper + Demucs',
    wordMs: 330,
    lines: [
      'Dime qué hacemos entonces',
      "'Tas en la tuya, dice que ni me conoce",
      "Todavía me acuerdo, los dos estábamos bien envuelto'",
      "Yo sé que ha pasa'o tiempo, pero tus fotitos siempre estoy viendo",
      "Si te toca' a nombre mío, baby, pues entonce' pues dilo",
      "Ya llevamo' mucho tiempo perdio'",
      'Tanto rato sin habernos comido',
      'Siempre he querido contigo',
    ],
  },
  {
    id: 'church',
    title: 'Church',
    artist: 'Chase Atlantic',
    genre: 'Alt R&B',
    duration: '3:40',
    durationSec: 220,
    startSec: 186,
    initialLine: 1,
    cover: './assets/cover-church.jpg',
    rgb: '167, 139, 250',
    requester: 'pedida por Valentín',
    requesterTitle: 'Recomendada por Valentín',
    source: 'LRCLIB + Alineación IA',
    wordMs: 360,
    lines: [
      "Well, tell me your confessions, baby, what's the worst? Yeah (yeah, what's the worst?)",
      "Baptize in your thighs 'til it hurts (you know it hurts)",
      "'Cause I'm about to take you back to church (oh, oh, yeah)",
      "I'm about to take you back to church (back to church, baby)",
    ],
  },
  {
    id: 'que-nunca-se-acabe',
    title: 'Que Nunca Se Acabe',
    artist: 'Nvscvr',
    genre: 'Trap CL',
    duration: '3:27',
    durationSec: 207,
    startSec: 98,
    initialLine: 0,
    cover: './assets/cover-nvscvr.jpg',
    rgb: '94, 202, 212',
    requester: 'pedida por Blas',
    requesterTitle: 'Recomendada por Blas',
    source: 'LRCLIB + Alineación IA',
    wordMs: 310,
    lines: [
      'Me hace sentir más confianza',
      'De la calle, con la ley no se tranza',
      'Son gangster, pero demanda',
      'Son gangster y hablan a la espalda',
      'Por el pico los giles que maman',
    ],
  },
]

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return '~75 MB'
  const mb = bytes / (1024 * 1024)
  return `${mb.toFixed(1)} MB`
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec))
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${m}:${String(r).padStart(2, '0')}`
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

function isLinuxRelease(release) {
  const tag = String(release?.tag_name || '')
  const assets = release?.assets || []
  return /^linux-v/i.test(tag) || assets.some((a) => /\.(AppImage|deb)$/i.test(String(a.name || '')))
}

function isWinRelease(release) {
  if (isMacRelease(release) || isLinuxRelease(release)) return false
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

function pickLinuxAssets(release) {
  const assets = release?.assets || []
  const deb = assets.find((a) => /\.deb$/i.test(a.name || '')) || null
  const appImage = assets.find((a) => /\.AppImage$/i.test(a.name || '')) || null
  return { deb, appImage }
}

function detectVisitorOs() {
  const ua = navigator.userAgent || ''
  const platform = navigator.userAgentData?.platform || navigator.platform || ''
  if (/mac/i.test(platform) || /macintosh|mac os x/i.test(ua)) return 'mac'
  if (!/android/i.test(ua) && (/linux/i.test(platform) || /x11;\s*linux/i.test(ua))) return 'linux'
  return 'win'
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function renderInlineMarkdown(escapedLine) {
  const codeTokens = []
  let text = escapedLine.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeTokens.length
    codeTokens.push(`<code class="md-inline-code mono">${code}</code>`)
    return `@@CODE${idx}@@`
  })

  // Remove raw GitHub PR/commit author suffixes if present
  text = text.replace(/\s+by\s+@[\w-]+\s+in\s+https?:\/\/github\.com\/\S+/gi, '')
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, label, url) => {
    if (/github\.com\/hizoka69\/karaoke-studio/i.test(url)) return label
    return `<a href="${url}" target="_blank" rel="noopener noreferrer" class="md-link">${label}</a>`
  })
  text = text.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  text = text.replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:]|$)/g, '$1<em>$2</em>')

  codeTokens.forEach((html, idx) => {
    text = text.replace(`@@CODE${idx}@@`, html)
  })
  return text
}

function renderReleaseMarkdown(raw, fallback = 'Sin notas adicionales.') {
  const source = String(raw || '').replace(/\r\n/g, '\n').trim()
  if (!source) {
    return `<p class="md-p">${escapeHtml(fallback)}</p>`
  }

  const lines = source.split('\n')
  const out = []
  let inCode = false
  let codeLines = []
  let inList = false

  const closeList = () => {
    if (inList) {
      out.push('</ul>')
      inList = false
    }
  }

  const flushCode = () => {
    const codeText = codeLines.join('\n').trimEnd()
    if (codeText) {
      out.push(
        `<div class="md-code-block"><pre class="mono"><code>${escapeHtml(codeText)}</code></pre><button type="button" class="md-copy-btn" data-md-copy>Copiar</button></div>`
      )
    }
    codeLines = []
  }

  for (let i = 0; i < lines.length; i += 1) {
    const rawLine = lines[i]
    const trimmed = rawLine.trim()

    if (/^```/.test(trimmed)) {
      if (inCode) {
        inCode = false
        flushCode()
      } else {
        closeList()
        inCode = true
        codeLines = []
      }
      continue
    }

    if (inCode) {
      codeLines.push(rawLine.replace(/^\s{2}/, ''))
      continue
    }

    // Hide auto-generated GitHub compare / changelog repo links
    if (/^\*\*Full Changelog\*\*:/i.test(trimmed) || /^https?:\/\/github\.com\/hizoka69\/karaoke-studio/i.test(trimmed)) {
      continue
    }

    if (!trimmed) {
      closeList()
      continue
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/)
    if (headingMatch) {
      closeList()
      let titleText = headingMatch[1].trim()
      if (/^what'?s changed$/i.test(titleText)) titleText = 'Cambios incluidos'
      out.push(`<h4 class="md-h">${renderInlineMarkdown(escapeHtml(titleText))}</h4>`)
      continue
    }

    const listMatch = trimmed.match(/^[-*•]\s+(.+)$/)
    if (listMatch) {
      if (!inList) {
        out.push('<ul class="md-list">')
        inList = true
      }
      out.push(`<li>${renderInlineMarkdown(escapeHtml(listMatch[1]))}</li>`)
      continue
    }

    closeList()
    out.push(`<p class="md-p">${renderInlineMarkdown(escapeHtml(trimmed))}</p>`)
  }

  if (inCode) flushCode()
  closeList()

  return out.length ? out.join('') : `<p class="md-p">${escapeHtml(fallback)}</p>`
}

function initMarkdownCopyDelegation() {
  document.addEventListener('click', async (event) => {
    const btn = event.target.closest('[data-md-copy]')
    if (!btn) return
    const codeEl = btn.closest('.md-code-block')?.querySelector('code')
    if (!codeEl) return
    const text = codeEl.textContent.trim()
    try {
      await navigator.clipboard.writeText(text)
      btn.textContent = 'Copiado'
      setTimeout(() => {
        btn.textContent = 'Copiar'
      }, 1500)
    } catch {
      const range = document.createRange()
      range.selectNodeContents(codeEl)
      const sel = window.getSelection()
      sel.removeAllRanges()
      sel.addRange(range)
    }
  })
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

function initCopyCommand() {
  document.addEventListener('click', async (event) => {
    const btn = event.target.closest('.copy-cmd-btn')
    if (!btn) return

    let text = btn.dataset.copyText || ''
    let cmdEl = null
    if (!text) {
      const targetId = btn.dataset.copyTarget || (btn.id === 'copy-xattr-btn' ? 'mac-xattr-cmd' : '')
      cmdEl = targetId ? document.getElementById(targetId) : btn.closest('.mac-gk-cmd-row')?.querySelector('code')
      text = cmdEl ? cmdEl.textContent.trim() : ''
    }
    if (!text) return

    try {
      await navigator.clipboard.writeText(text)
      const label = btn.querySelector('span')
      if (label) {
        label.textContent = 'Copiado'
        setTimeout(() => {
          label.textContent = 'Copiar'
        }, 1600)
      }
    } catch {
      if (cmdEl) {
        const range = document.createRange()
        range.selectNodeContents(cmdEl)
        const sel = window.getSelection()
        sel.removeAllRanges()
        sel.addRange(range)
      }
    }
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

  // Linux elements
  const tabLinuxVer = document.getElementById('tab-linux-ver')
  const linuxVersionBadge = document.getElementById('linux-version-badge')
  const linuxDlSubtitle = document.getElementById('linux-dl-subtitle')
  const linuxDebSize = document.getElementById('linux-deb-size')
  const linuxAppImageSize = document.getElementById('linux-appimage-size')
  const linuxDlDate = document.getElementById('linux-dl-date')
  const linuxDebBtn = document.getElementById('linux-deb-download-btn')
  const linuxAppImageBtn = document.getElementById('linux-appimage-download-btn')
  const linuxNotesBody = document.getElementById('linux-notes-body')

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
    const linuxRelease = valid.find(isLinuxRelease) || null

    // 1. Windows card (strictly v*)
    let winDownloadUrl = DOWNLOADS_FALLBACK
    let winTag = 'v2.0.4'
    let winSizeText = '~78 MB'
    if (winRelease) {
      winTag = winRelease.tag_name || winRelease.name || 'v2.0.4'
      const asset = pickWinAsset(winRelease)
      winDownloadUrl = asset?.browser_download_url || DOWNLOADS_FALLBACK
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
        dlNotesBody.innerHTML = renderReleaseMarkdown(
          winRelease.body,
          'Instalador oficial de Kantora para Windows.'
        )
      }
    }

    // 2. macOS card (strictly mac-v*)
    let macTag = null
    let macPrimarySize = '~95 MB'
    if (macRelease) {
      macTag = macRelease.tag_name || macRelease.name || 'mac-v1.0.0'
      const macCleanVer = macTag.replace(/^mac-/i, '')
      const { arm64, x64 } = pickMacAssets(macRelease)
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
        macNotesBody.innerHTML = renderReleaseMarkdown(
          macRelease.body,
          'Instaladores oficiales de Kantora para macOS.'
        )
      }
    } else if (tabMacVer) {
      tabMacVer.textContent = 'Pronto'
    }

    // 3. Linux card (strictly linux-v*)
    let linuxTag = null
    let linuxPrimarySize = '~95 MB'
    if (linuxRelease) {
      linuxTag = linuxRelease.tag_name || linuxRelease.name || 'linux-v1.0.0'
      const linuxCleanVer = linuxTag.replace(/^linux-/i, '')
      const { deb, appImage } = pickLinuxAssets(linuxRelease)
      linuxPrimarySize = deb ? formatBytes(deb.size) : appImage ? formatBytes(appImage.size) : '~95 MB'

      if (tabLinuxVer) tabLinuxVer.textContent = linuxCleanVer
      if (linuxVersionBadge) linuxVersionBadge.textContent = linuxTag
      if (linuxDlSubtitle) linuxDlSubtitle.textContent = `Versión independiente Linux (${linuxCleanVer}) · .deb y AppImage`
      if (linuxDebSize) linuxDebSize.textContent = deb ? formatBytes(deb.size) : '—'
      if (linuxAppImageSize) linuxAppImageSize.textContent = appImage ? formatBytes(appImage.size) : '—'
      if (linuxDlDate) linuxDlDate.textContent = formatDate(linuxRelease.published_at)

      if (linuxDebBtn && deb) {
        linuxDebBtn.href = deb.browser_download_url
        linuxDebBtn.innerHTML = `${SVG_DOWNLOAD} Ubuntu / Debian .deb (${escapeHtml(formatBytes(deb.size))})`
      }
      if (linuxAppImageBtn && appImage) {
        linuxAppImageBtn.href = appImage.browser_download_url
        linuxAppImageBtn.innerHTML = `${SVG_DOWNLOAD} AppImage Universal (${escapeHtml(formatBytes(appImage.size))})`
      }
      if (linuxNotesBody) {
        linuxNotesBody.innerHTML = renderReleaseMarkdown(
          linuxRelease.body,
          'Instaladores oficiales de Kantora para Linux.'
        )
      }
    } else if (tabLinuxVer) {
      tabLinuxVer.textContent = 'Pronto'
    }

    // 4. Hero CTA adapts cleanly to visitor OS without mixing versions
    const visitorOs = detectVisitorOs()
    if (visitorOs === 'mac' && macRelease) {
      setActiveOsTab('mac')
      if (heroVersion) heroVersion.textContent = macTag
      if (heroPlatformMeta) heroPlatformMeta.textContent = 'macOS (M1–M4 & Intel) · Releases'
      if (heroSizePill) heroSizePill.textContent = `${macPrimarySize} · Setup automático`
      if (heroLabel) heroLabel.textContent = 'Descargar última versión'
      heroBtn.href = '#descargas'
      if (navBtn) navBtn.href = '#descargas'
    } else if (visitorOs === 'linux' && linuxRelease) {
      setActiveOsTab('linux')
      if (heroVersion) heroVersion.textContent = linuxTag
      if (heroPlatformMeta) heroPlatformMeta.textContent = 'Linux (.deb & AppImage) · Releases'
      if (heroSizePill) heroSizePill.textContent = `${linuxPrimarySize} · Setup automático`
      if (heroLabel) heroLabel.textContent = 'Descargar última versión'
      heroBtn.href = '#descargas'
      if (navBtn) navBtn.href = '#descargas'
    } else {
      setActiveOsTab('win')
      if (heroVersion) heroVersion.textContent = winTag
      if (heroPlatformMeta) {
        const platforms = ['Windows']
        if (macRelease) platforms.push('macOS')
        if (linuxRelease) platforms.push('Linux')
        heroPlatformMeta.textContent =
          platforms.length > 1 ? `${platforms.join(' · ')} · Releases` : 'Windows 10/11 · Releases'
      }
      if (heroSizePill) heroSizePill.textContent = `${winSizeText} · Setup automático`
      if (heroLabel) heroLabel.textContent = 'Descargar última versión'
      heroBtn.href = winDownloadUrl
      if (navBtn) navBtn.href = winDownloadUrl
    }
  } catch {
    if (dlNotesBody) {
      dlNotesBody.textContent =
        'No se pudieron cargar las notas en este momento. Intenta recargar la página en unos segundos.'
    }
    heroBtn.href = '#descargas'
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
      if (activeFilter === 'linux') return isLinuxRelease(rel)
      if (activeFilter === 'win') return !isMacRelease(rel) && !isLinuxRelease(rel)
      return true
    })

    if (!filtered.length) {
      const tagHint =
        activeFilter === 'mac'
          ? '<span class="mono">mac-v*</span> para macOS'
          : activeFilter === 'linux'
          ? '<span class="mono">linux-v*</span> para Linux'
          : '<span class="mono">v*</span> para Windows'
      container.innerHTML = `
        <div class="release-item">
          <div class="release-item-head">
            <div>
              <h3>Sin lanzamientos publicados en esta categoría todavía</h3>
              <p style="color: var(--ink-mid); font-size: 0.9rem;">
                Apenas se publique una versión ${tagHint}, aparecerá aquí automáticamente.
              </p>
            </div>
            <a href="../#descargas" class="btn btn-primary btn-sm">
              Volver a descargas
            </a>
          </div>
        </div>
      `
      return
    }

    const latestWinId = cachedReleases.find(isWinRelease)?.id
    const latestMacId = cachedReleases.find(isMacRelease)?.id
    const latestLinuxId = cachedReleases.find(isLinuxRelease)?.id

    const getOsMeta = (rel) => {
      const isMac = isMacRelease(rel)
      const isLinux = !isMac && isLinuxRelease(rel)
      const isLatestForOs = isMac
        ? rel.id === latestMacId
        : isLinux
        ? rel.id === latestLinuxId
        : rel.id === latestWinId
      return {
        key: isMac ? 'mac' : isLinux ? 'linux' : 'win',
        label: isMac ? 'macOS' : isLinux ? 'Linux' : 'Windows',
        pillClass: isMac ? 'pill-emerald' : isLinux ? 'pill-amber' : 'pill-cyan',
        isLatestForOs,
      }
    }

    const latestItems = []
    const olderItems = []
    filtered.forEach((rel) => {
      const meta = getOsMeta(rel)
      if (meta.isLatestForOs) latestItems.push({ rel, meta })
      else olderItems.push({ rel, meta })
    })

    // Order spotlight cards cleanly: Windows -> macOS -> Linux when viewing "all"
    const osOrder = { win: 0, mac: 1, linux: 2 }
    latestItems.sort((a, b) => osOrder[a.meta.key] - osOrder[b.meta.key])

    const renderFeaturedCard = ({ rel, meta }) => {
      const tag = escapeHtml(rel.tag_name || rel.name || 'Release')
      const title = escapeHtml(rel.name || tag)
      const date = formatDate(rel.published_at)
      const notesHtml = renderReleaseMarkdown(rel.body, 'Sin notas adicionales.')
      const usableAssets = (rel.assets || []).filter(
        (a) => !String(a.name || '').endsWith('.blockmap')
      )
      const assetsHtml = usableAssets
        .map(
          (a, idx) => `
            <a href="${escapeHtml(a.browser_download_url)}" class="btn ${idx === 0 ? 'btn-signal' : 'btn-ghost'} btn-sm">
              ${SVG_DOWNLOAD} ${escapeHtml(a.name)} (${formatBytes(a.size)})
            </a>
          `
        )
        .join('')

      const cliSnippetHtml =
        meta.key === 'linux'
          ? `
            <div class="release-cli-bar">
              <span class="mac-gk-label">Instalar por consola en 1 comando (auto .deb / AppImage):</span>
              <div class="mac-gk-cmd-row">
                <code class="mono">curl -fsSL https://kantorasing.com/install.sh | bash</code>
                <button type="button" class="copy-cmd-btn" data-copy-text="curl -fsSL https://kantorasing.com/install.sh | bash">
                  <span>Copiar</span>
                </button>
              </div>
            </div>
          `
          : meta.key === 'mac'
          ? `
            <div class="release-cli-bar">
              <span class="mac-gk-label">Primera apertura en macOS (si Gatekeeper muestra aviso):</span>
              <div class="mac-gk-cmd-row">
                <code class="mono">xattr -cr &quot;/Applications/Kantora.app&quot;</code>
                <button type="button" class="copy-cmd-btn" data-copy-text='xattr -cr "/Applications/Kantora.app"'>
                  <span>Copiar</span>
                </button>
              </div>
            </div>
          `
          : ''

      return `
        <article class="release-featured release-featured-${meta.key}">
          <div class="release-featured-top">
            <div class="release-featured-meta">
              <span class="mini-pill ${meta.pillClass} mono">Última ${meta.label} · ${tag}</span>
              <span class="release-date mono">${date}</span>
            </div>
          </div>
          <h2 class="release-featured-title">${title}</h2>
          <div class="release-assets">
            ${assetsHtml || '<span class="mono" style="color: var(--ink-dim); font-size: 0.8rem;">Instalador en preparación...</span>'}
          </div>
          ${cliSnippetHtml}
          <details class="dl-notes" ${activeFilter !== 'all' ? 'open' : ''}>
            <summary>Notas de la versión</summary>
            <div class="dl-notes-body">${notesHtml}</div>
          </details>
        </article>
      `
    }

    const renderArchiveRow = ({ rel, meta }) => {
      const tag = escapeHtml(rel.tag_name || rel.name || 'Release')
      const title = escapeHtml(rel.name || tag)
      const date = formatDate(rel.published_at)
      const notesHtml = renderReleaseMarkdown(rel.body, 'Sin notas adicionales.')
      const usableAssets = (rel.assets || []).filter(
        (a) => !String(a.name || '').endsWith('.blockmap')
      )
      const assetsHtml = usableAssets
        .map(
          (a) => `
            <a href="${escapeHtml(a.browser_download_url)}" class="btn btn-ghost btn-xs">
              ${SVG_DOWNLOAD} ${escapeHtml(a.name)} (${formatBytes(a.size)})
            </a>
          `
        )
        .join('')

      return `
        <details class="release-archive-row">
          <summary class="release-archive-summary">
            <div class="release-archive-left">
              <span class="archive-os-dot dot-${meta.key}" aria-hidden="true"></span>
              <span class="archive-tag mono">${tag}</span>
              <span class="archive-os mono">${meta.label}</span>
              <span class="archive-title">${title}</span>
            </div>
            <div class="release-archive-right">
              <span class="archive-date mono">${date}</span>
              <svg class="archive-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
            </div>
          </summary>
          <div class="release-archive-body">
            <div class="release-archive-actions">
              ${assetsHtml || '<span class="mono" style="color: var(--ink-dim); font-size: 0.76rem;">Sin instaladores adjuntos</span>'}
            </div>
            <div class="dl-notes-body archive-notes">${notesHtml}</div>
          </div>
        </details>
      `
    }

    const latestSection = latestItems.length
      ? `
        <div class="releases-group">
          <div class="releases-group-head">
            <span class="section-index">Última versión recomendada</span>
            <span class="mono releases-group-count">${latestItems.length} ${latestItems.length === 1 ? 'canal' : 'canales'}</span>
          </div>
          <div class="releases-latest-grid ${latestItems.length === 1 ? 'single' : ''}">
            ${latestItems.map(renderFeaturedCard).join('')}
          </div>
        </div>
      `
      : ''

    const olderSection = olderItems.length
      ? `
        <div class="releases-group releases-group-archive">
          <div class="releases-group-head">
            <span class="section-index" style="color: var(--ink-dim);">Versiones anteriores</span>
            <span class="mono releases-group-count">${olderItems.length} archivadas</span>
          </div>
          <div class="releases-archive-list">
            ${olderItems.map(renderArchiveRow).join('')}
          </div>
        </div>
      `
      : ''

    container.innerHTML = `${latestSection}${olderSection}`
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
        <h3>No se pudieron cargar las versiones en este momento</h3>
        <p style="color: var(--ink-mid); font-size: 0.9rem;">
          Hubo un problema temporal al consultar el servidor de descargas. Intenta recargar en unos segundos.
        </p>
        <div>
          <button type="button" onclick="location.reload()" class="btn btn-primary btn-sm">
            Reintentar
          </button>
        </div>
      </div>
    `
  }
}

/* ─── Multi-Song Interactive Studio Console ────── */
function initInteractiveShowcase() {
  const consoleEl = document.getElementById('demo-console')
  const tabs = document.querySelectorAll('.console-tab')
  if (!consoleEl || !tabs.length) return

  const barTitle = document.getElementById('window-bar-title')
  const tabTitles = {
    player: 'HTDEMUCS · LOCAL',
    real: 'WINDOWS · CAPTURA REAL',
    setup: 'UV · SETUP AUTOMÁTICO',
  }

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab
      tabs.forEach((b) => {
        b.classList.toggle('active', b === btn)
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false')
      })
      document.querySelectorAll('.console-panel').forEach((panel) => {
        panel.classList.toggle('active', panel.id === `panel-${target}`)
      })
      if (barTitle) barTitle.textContent = tabTitles[target] || 'HTDEMUCS · LOCAL'
    })
  })

  // Player state
  const coverImg = document.getElementById('demo-cover-img')
  const titleEl = document.getElementById('demo-song-title')
  const artistEl = document.getElementById('demo-song-artist')
  const durEl = document.getElementById('demo-song-dur')
  const reqEl = document.getElementById('demo-song-requester')
  const sourceEl = document.getElementById('demo-lyrics-source')
  const modeTagEl = document.getElementById('demo-track-mode-tag')
  const pastLineEl = document.getElementById('demo-past-line')
  const activeLineEl = document.getElementById('demo-active-line')
  const nextLineEl = document.getElementById('demo-next-line')
  const playBtn = document.getElementById('demo-play-btn')
  const progFill = document.getElementById('demo-progress-fill')
  const timeCurEl = document.getElementById('demo-time-cur')
  const timeTotalEl = document.getElementById('demo-time-total')
  const queueCounterEl = document.getElementById('demo-queue-counter')
  const trackListEl = document.getElementById('demo-track-list')
  const modeBtns = document.querySelectorAll('[data-demo-mode]')
  const guideWrap = document.getElementById('demo-guide-wrap')
  const guideSlider = document.getElementById('demo-guide-slider')
  const guideVal = document.getElementById('demo-guide-val')
  const pitchDown = document.getElementById('demo-pitch-down')
  const pitchUp = document.getElementById('demo-pitch-up')
  const pitchValEl = document.getElementById('demo-pitch-val')
  const instBars = document.querySelectorAll('#vu-inst .vu-bar')
  const vocalBars = document.querySelectorAll('#vu-vocal .vu-bar')

  let songIdx = 0
  let lineIdx = 0
  let wordIdx = 0
  let isPlaying = true
  let mode = 'karaoke'
  let pitch = 0
  let elapsedSec = DEMO_SONGS[0].startSec
  let lyricTimer = null

  const renderLyricFrame = () => {
    const song = DEMO_SONGS[songIdx]
    const lines = song.lines
    const currentWords = lines[lineIdx].split(' ')
    const prevLine = lines[(lineIdx - 1 + lines.length) % lines.length]
    const nextLine = lines[(lineIdx + 1) % lines.length]

    if (pastLineEl) pastLineEl.textContent = prevLine
    if (nextLineEl) {
      nextLineEl.textContent = nextLine
      const lineProgress = currentWords.length > 0 ? wordIdx / currentWords.length : 0
      const warmth = Math.max(0, Math.min(1, (lineProgress - 0.5) / 0.5))
      if (warmth > 0.05) {
        const r = Math.round(161 + (255 - 161) * warmth)
        const g = Math.round(161 + (224 - 161) * warmth)
        const b = Math.round(170 + (102 - 170) * warmth)
        nextLineEl.style.color = `rgb(${r}, ${g}, ${b})`
        nextLineEl.style.opacity = `${(0.62 + warmth * 0.34).toFixed(2)}`
      } else {
        nextLineEl.style.color = ''
        nextLineEl.style.opacity = ''
      }
    }
    if (activeLineEl) {
      activeLineEl.innerHTML = currentWords
        .map((w, i) => {
          const cls = i < wordIdx ? 'past' : i === wordIdx ? 'current' : 'future'
          return `<span class="demo-word ${cls}">${escapeHtml(w)}</span>`
        })
        .join(' ')
    }
  }

  const updateProgressUI = () => {
    const song = DEMO_SONGS[songIdx]
    const pct = Math.min(100, Math.max(0, (elapsedSec / song.durationSec) * 100))
    if (progFill) progFill.style.width = `${pct.toFixed(1)}%`
    if (timeCurEl) timeCurEl.textContent = formatClock(elapsedSec)
    if (timeTotalEl) timeTotalEl.textContent = song.duration
  }

  const restartLyricLoop = () => {
    if (lyricTimer) clearInterval(lyricTimer)
    const song = DEMO_SONGS[songIdx]
    lyricTimer = setInterval(() => {
      if (!isPlaying) return
      const wordsLen = song.lines[lineIdx].split(' ').length
      wordIdx += 1
      if (wordIdx > wordsLen) {
        wordIdx = 0
        lineIdx = (lineIdx + 1) % song.lines.length
      }
      elapsedSec += song.wordMs / 1000
      if (elapsedSec >= song.durationSec - 6) elapsedSec = song.startSec
      renderLyricFrame()
      updateProgressUI()
    }, song.wordMs)
  }

  const selectSong = (idx) => {
    songIdx = (idx + DEMO_SONGS.length) % DEMO_SONGS.length
    const song = DEMO_SONGS[songIdx]
    lineIdx = song.initialLine || 0
    wordIdx = 0
    elapsedSec = song.startSec

    consoleEl.style.setProperty('--stage-rgb', song.rgb)
    if (coverImg) {
      coverImg.src = song.cover
      coverImg.alt = `Portada de ${song.title} — ${song.artist}`
    }
    if (titleEl) titleEl.textContent = song.title
    if (artistEl) artistEl.textContent = song.artist
    if (durEl) durEl.textContent = song.duration
    if (sourceEl) sourceEl.textContent = song.source
    if (reqEl) {
      if (song.requester) {
        reqEl.textContent = `· ${song.requester}`
        reqEl.title = song.requesterTitle || ''
        reqEl.style.display = 'inline'
      } else {
        reqEl.textContent = ''
        reqEl.title = ''
        reqEl.style.display = 'none'
      }
    }
    if (queueCounterEl) {
      queueCounterEl.textContent = `${String(songIdx + 1).padStart(2, '0')} / ${String(DEMO_SONGS.length).padStart(2, '0')}`
    }

    document.querySelectorAll('.demo-track-btn').forEach((btn, i) => {
      const active = i === songIdx
      btn.classList.toggle('active', active)
      btn.setAttribute('aria-selected', active ? 'true' : 'false')
    })

    renderLyricFrame()
    updateProgressUI()
    restartLyricLoop()
  }

  // Render 4-song selector rail
  if (trackListEl) {
    trackListEl.innerHTML = DEMO_SONGS.map(
      (song, i) => `
        <button
          type="button"
          class="demo-track-btn${i === 0 ? ' active' : ''}"
          role="option"
          aria-selected="${i === 0 ? 'true' : 'false'}"
          data-song-idx="${i}"
        >
          <img src="${song.cover}" alt="${escapeHtml(song.title)}" class="demo-track-thumb" loading="lazy" />
          <span class="demo-track-text">
            <span class="demo-track-top-row">
              <span class="demo-track-name">${escapeHtml(song.title)}</span>
              ${song.genre ? `<span class="demo-track-genre mono">${escapeHtml(song.genre)}</span>` : ''}
            </span>
            <span class="demo-track-sub" style="display:block;">${escapeHtml(song.artist)}${song.requester ? ` · ${escapeHtml(song.requester)}` : ''}</span>
          </span>
          <span class="demo-track-dur mono">${song.duration}</span>
        </button>
      `
    ).join('')

    trackListEl.querySelectorAll('.demo-track-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectSong(Number(btn.dataset.songIdx))
      })
    })
  }

  // Play / Pause
  if (playBtn) {
    playBtn.addEventListener('click', () => {
      isPlaying = !isPlaying
      playBtn.innerHTML = isPlaying ? SVG_PAUSE : SVG_PLAY
    })
  }

  // Original / Karaoke toggle
  modeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      mode = btn.dataset.demoMode
      modeBtns.forEach((b) => b.classList.toggle('active', b === btn))
      if (guideWrap) guideWrap.style.opacity = mode === 'karaoke' ? '1' : '0.35'
      if (modeTagEl) modeTagEl.textContent = mode === 'karaoke' ? 'Instrumental' : 'Pista original'
    })
  })

  // Vocal guide slider
  if (guideSlider && guideVal) {
    guideSlider.addEventListener('input', () => {
      guideVal.textContent = `${guideSlider.value}%`
    })
  }

  // Pitch stepper
  const updatePitchUI = () => {
    if (!pitchValEl) return
    pitchValEl.textContent = pitch > 0 ? `+${pitch}` : `${pitch}`
  }
  if (pitchDown) {
    pitchDown.addEventListener('click', () => {
      pitch = Math.max(-6, pitch - 1)
      updatePitchUI()
    })
  }
  if (pitchUp) {
    pitchUp.addEventListener('click', () => {
      pitch = Math.min(6, pitch + 1)
      updatePitchUI()
    })
  }

  // Reactive VU meters (reflect Play/Pause + Original/Karaoke + Vocal Guide slider)
  setInterval(() => {
    if (!isPlaying) {
      instBars.forEach((b) => { b.style.height = '3px' })
      vocalBars.forEach((b) => { b.style.height = '3px' })
      return
    }
    const guideRatio = mode === 'original' ? 1 : (Number(guideSlider?.value || 0) / 100)
    instBars.forEach((b) => {
      const h = 5 + Math.floor(Math.random() * 11)
      b.style.height = `${h}px`
    })
    vocalBars.forEach((b) => {
      const maxH = Math.max(2, Math.round(guideRatio * 14))
      const h = guideRatio <= 0.02 ? 2 : 2 + Math.floor(Math.random() * maxH)
      b.style.height = `${h}px`
      b.style.opacity = guideRatio <= 0.02 ? '0.25' : '0.9'
    })
  }, 190)

  selectSong(0)

  // Setup Wizard animated loop (Tab 3)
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

function initMobileShareButtons() {
  const shareBtns = document.querySelectorAll('[data-share-pc]')
  if (!shareBtns.length) return

  const siteUrl = `${window.location.origin}/`
  shareBtns.forEach((btn) => {
    btn.addEventListener('click', async () => {
      const labelEl = btn.querySelector('[data-share-label]')
      const defaultLabel = labelEl ? labelEl.textContent : ''

      if (navigator.share) {
        try {
          await navigator.share({
            title: 'Kantora by Hizoka',
            text: 'Karaoke con IA local para PC (Windows, macOS y Linux) — prueba Kantora en tu computador:',
            url: siteUrl,
          })
          return
        } catch (err) {
          if (err && err.name === 'AbortError') return
        }
      }

      try {
        await navigator.clipboard.writeText(siteUrl)
        if (labelEl) {
          labelEl.textContent = 'Enlace copiado para tu PC'
          setTimeout(() => {
            labelEl.textContent = defaultLabel
          }, 2200)
        }
      } catch {
        window.prompt('Copia este enlace para abrirlo en tu PC:', siteUrl)
      }
    })
  })
}

document.addEventListener('DOMContentLoaded', () => {
  initOsTabs()
  initCopyCommand()
  initMarkdownCopyDelegation()
  initMobileShareButtons()
  initInteractiveShowcase()
  hydrateLatestRelease()
  hydrateAllReleases()
})
