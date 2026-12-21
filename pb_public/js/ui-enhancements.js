/* SiZisNur UI enhancements — Iconify icons, AOS reveals and landing demo motion.
   This module is presentation-only; it does not touch application state or business rules. */
(function () {
  'use strict'

  const ICONS = Object.freeze({
    '◫': ['mdi:view-dashboard-outline', '◫'],
    '⌂': ['mdi:home-outline', '⌂'],
    '♙': ['mdi:account-outline', '♙'],
    '▦': ['mdi:calendar-month-outline', '▦'],
    '⚙': ['mdi:cog-outline', '⚙'],
    '⏱': ['iconmind:time-shift-outline-regular', '⏱'],
    '◷': ['mdi:clock-outline', '◷'],
    '♧': ['mdi:account-group-outline', '♧'],
    '▤+': ['mdi:receipt-text-plus-outline', '▤+'],
    '▤': ['mdi:receipt-text-outline', '▤'],
    '▣': ['mdi:qrcode-scan', '▣'],
    '⇥': ['mdi:tray-arrow-down', '⇥'],
    '▥': ['mdi:wallet-outline', '▥'],
    '▧': ['mdi:chart-bar', '▧'],
    '✉': ['mdi:email-outline', '✉'],
    '⊙': ['mdi:clipboard-check-outline', '⊙'],
    '◈': ['mdi:view-dashboard-variant-outline', '◈'],
    '◎': ['mdi:account-circle-outline', '◎'],
    '◇': ['mdi:diamond-stone', '◇'],
    '☰': ['mdi:menu', '☰'],
    '◐': ['mdi:theme-light-dark', '◐'],
    '◉': ['mdi:earth', '◉'],
    '?': ['mdi:help-circle-outline', '?'],
    '✓': ['mdi:check-circle-outline', '✓'],
    '↗': ['mdi:arrow-top-right', '↗'],
    '→': ['mdi:arrow-right', '→'],
    '↓': ['mdi:arrow-down', '↓'],
    '←': ['mdi:arrow-left', '←'],
    '↻': ['mdi:refresh', '↻'],
    '↺': ['mdi:backup-restore', '↺'],
    '⬇': ['mdi:download-outline', '⬇'],
    '⬆': ['mdi:upload-outline', '⬆'],
    '⌫': ['mdi:backspace-outline', '⌫'],
    '✎': ['mdi:pencil-outline', '✎'],
    '✦': ['mdi:sparkles', '✦'],
    '⌁': ['mdi:chart-line', '⌁'],
    '⌄': ['mdi:chevron-down', '⌄'],
    '⇄': ['mdi:swap-horizontal', '⇄'],
    '⌘': ['mdi:chart-box-outline', '⌘'],
    '●': ['mdi:circle', '●'],
    '💵': ['mdi:cash-multiple', '💵'],
    '🍚': ['mdi:grain', '🍚'],
    '👤+': ['akar-icons:person-add', '👤+'],
    '👤': ['mdi:account', '👤'],
    '👪': ['mdi:account-group', '👪'],
    '🤝': ['mdi:handshake-outline', '🤝'],
    '🕌': ['mdi:mosque', '🕌'],
    '۞': ['mdi:book-open-page-variant-outline', '۞'],
    '…': ['mdi:dots-horizontal-circle-outline', '…'],
    '×': ['mdi:close', '×'],
    '＋': ['mdi:plus', '＋'],
    '𓍝': ['energy-icons:scales-20-bold', '𓍝'],
    '🗁': ['iconmind:audit-table-outline-thin', '🗁'],
    '☪': ['carbon:worship-muslim', '☪'],
    '📞': ['akar-icons:whatsapp-fill', '📞'],
    '🦫': ['fa7-brands:golang', '🦫'],
  })

  const iconEntries = Object.entries(ICONS).sort((a, b) => b[0].length - a[0].length)
  const tokenPattern = iconEntries.map(([glyph]) => `${glyph.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[\\uFE0E\\uFE0F])?`).join('|')
  const iconTokenRegex = new RegExp(`(^|\\s)(${tokenPattern})(?=$|\\s)`, 'gu')
  let iconifyRequested = false
  let aosRequested = false
  let aosReady = false
  let fallbackObserver = null
  let activeLanding = null
  let demoTimer = null
  let demoStep = 0
  let demoPlaying = false
  let demoWasPlayingBeforeHover = false

  function iconElement(glyph, extraClass = '') {
    const [iconName, fallback] = ICONS[glyph] || ['mdi:help-circle-outline', '•']
    const icon = document.createElement('iconify-icon')
    icon.setAttribute('icon', iconName)
    icon.setAttribute('aria-hidden', 'true')
    icon.setAttribute('focusable', 'false')
    icon.setAttribute('data-fallback', fallback)
    icon.className = `sn-icon${extraClass ? ` ${extraClass}` : ''}`
    return icon
  }

  function loadIconify() {
    if (iconifyRequested || window.customElements?.get('iconify-icon')) return
    iconifyRequested = true
    const script = document.createElement('script')
    script.src = 'https://code.iconify.design/iconify-icon/2.3.0/iconify-icon.min.js'
    script.async = true
    script.crossOrigin = 'anonymous'
    script.onerror = () => document.documentElement.classList.add('sn-iconify-fallback')
    document.head.appendChild(script)
  }

  function shouldConvertToken(glyph, parent) {
    if (glyph === '?' && !parent.closest('.ic, .help-icon, .icon-only')) return false
    if (glyph === '×' && !parent.closest('button, .status-badge, .public-receipt-status-title, .modal-head')) return false
    if (glyph === '…' && !parent.closest('.public-receipt-status-title, .icon-only')) return false
    return true
  }

  function upgradeTextNode(node) {
    const raw = node.nodeValue
    if (!raw || !/[^\s]/u.test(raw)) return
    const parent = node.parentElement
    if (!parent || parent.closest('script, style, textarea, input, select, option, code, pre, svg, canvas, [contenteditable="true"], iconify-icon')) return

    const normalized = raw.trim().replace(/[\uFE0E\uFE0F]/gu, '')
    if (ICONS[normalized] && shouldConvertToken(normalized, parent)) {
      const leading = raw.match(/^\s*/u)?.[0] || ''
      const trailing = raw.match(/\s*$/u)?.[0] || ''
      const fragment = document.createDocumentFragment()
      if (leading) fragment.append(document.createTextNode(leading))
      fragment.append(iconElement(normalized))
      if (trailing) fragment.append(document.createTextNode(trailing))
      node.replaceWith(fragment)
      return
    }

    // Replace icon glyphs that are presented as separate words (for example
    // "✓ Email terverifikasi" or a trailing arrow in a CTA) while preserving copy.
    iconTokenRegex.lastIndex = 0
    let match
    let cursor = 0
    let found = false
    const fragment = document.createDocumentFragment()
    while ((match = iconTokenRegex.exec(raw))) {
      const glyph = match[2].replace(/[\uFE0E\uFE0F]/gu, '')
      if (!ICONS[glyph] || !shouldConvertToken(glyph, parent)) continue
      const prefix = match[1] || ''
      const prefixStart = match.index
      const glyphStart = prefixStart + prefix.length
      if (glyphStart > cursor) fragment.append(document.createTextNode(raw.slice(cursor, glyphStart)))
      fragment.append(iconElement(glyph))
      cursor = glyphStart + match[2].length
      found = true
    }
    if (!found) return
    if (cursor < raw.length) fragment.append(document.createTextNode(raw.slice(cursor)))
    node.replaceWith(fragment)
  }

  function upgradeLegacyIcons(root = document) {
    if (!root) return
    const showText = window.NodeFilter?.SHOW_TEXT ?? 4
    const walker = document.createTreeWalker(root, showText)
    const nodes = []
    while (walker.nextNode()) nodes.push(walker.currentNode)
    nodes.forEach(upgradeTextNode)
  }

  function addDetailsIcons(root = document) {
    const selectors = 'details.manual-faq > summary, details.my-zis-tools > summary'
    const summaries = []
    if (root.matches?.(selectors)) summaries.push(root)
    root.querySelectorAll?.(selectors).forEach((summary) => summaries.push(summary))
    summaries.forEach((summary) => {
      if (summary.querySelector('[data-sizisnur-details-toggle]')) return
      const group = document.createElement('span')
      group.className = 'sn-details-toggle-icons'
      group.setAttribute('aria-hidden', 'true')
      const plus = document.createElement('iconify-icon')
      plus.setAttribute('icon', 'mdi:plus-circle-outline')
      plus.setAttribute('data-fallback', '+')
      plus.setAttribute('data-sizisnur-details-toggle', 'closed')
      const minus = document.createElement('iconify-icon')
      minus.setAttribute('icon', 'mdi:minus-circle-outline')
      minus.setAttribute('data-fallback', '−')
      minus.setAttribute('data-sizisnur-details-toggle', 'open')
      group.append(plus, minus)
      summary.append(group)
    })
  }

  function observeAOSFallback(root = document) {
    const elements = []
    if (root.matches?.('[data-aos]')) elements.push(root)
    root.querySelectorAll?.('[data-aos]').forEach((element) => elements.push(element))
    if (!elements.length) return

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      document.documentElement.classList.add('sn-reduced-motion')
      elements.forEach((el) => el.classList.add('aos-animate'))
      return
    }

    document.documentElement.classList.add('sn-aos-fallback')

    // Terapkan data-aos-delay jika ada (misal data-aos-delay="120")
    elements.forEach((el) => {
      const delay = el.getAttribute('data-aos-delay')
      if (delay) el.style.transitionDelay = `${delay}ms`
    })

    if (!('IntersectionObserver' in window)) {
      elements.forEach((element) => element.classList.add('aos-animate'))
      return
    }

    if (!fallbackObserver) {
      fallbackObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          // Gunakan requestAnimationFrame agar browser sempat merender state awal (opacity: 0)
          requestAnimationFrame(() => {
            entry.target.classList.add('aos-animate')
          })
          fallbackObserver.unobserve(entry.target)
        })
      }, { threshold: 0.12, rootMargin: '0px 0px -35px 0px' })
    }

    elements.forEach((element) => {
      if (!element.classList.contains('aos-animate')) fallbackObserver.observe(element)
    })
  }

  function initializeAOS() {
    observeAOSFallback(document)
  }

  function demoNodes() {
    if (!activeLanding) return { steps: [], toggle: null }
    return {
      steps: Array.from(activeLanding.querySelectorAll('[data-demo-stage]')),
      toggle: activeLanding.querySelector('[data-lp-demo-toggle]'),
    }
  }

  function renderDemoStage() {
    const { steps } = demoNodes()
    if (!steps.length) return
    steps.forEach((step, index) => {
      const active = index === demoStep
      step.classList.toggle('is-demo-active', active)
      step.setAttribute('aria-current', active ? 'step' : 'false')
    })
  }

  function syncDemoButton() {
    const { toggle } = demoNodes()
    if (!toggle) return
    toggle.setAttribute('aria-pressed', String(demoPlaying))
    toggle.setAttribute('aria-label', demoPlaying ? 'Jeda demo animasi' : 'Putar demo animasi')
    const icon = toggle.querySelector('iconify-icon')
    if (icon) {
      icon.setAttribute('icon', demoPlaying ? 'mdi:pause' : 'mdi:play')
      icon.setAttribute('data-fallback', demoPlaying ? 'Ⅱ' : '▶')
    }
  }

  function stopDemo() {
    if (demoTimer) window.clearInterval(demoTimer)
    demoTimer = null
    demoPlaying = false
    syncDemoButton()
  }

  function startDemo() {
    if (!activeLanding) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      stopDemo()
      return
    }
    if (demoTimer) window.clearInterval(demoTimer)
    demoPlaying = true
    renderDemoStage()
    syncDemoButton()
    demoTimer = window.setInterval(() => {
      if (document.hidden || !activeLanding?.isConnected) return
      const { steps } = demoNodes()
      if (!steps.length) return
      demoStep = (demoStep + 1) % steps.length
      renderDemoStage()
    }, 1900)
  }

  function syncLanding(root = document) {
    const landing = root.matches?.('.landing-page') ? root : root.querySelector?.('.landing-page') || document.querySelector('.landing-page')
    if (!landing) {
      if (activeLanding && !activeLanding.isConnected) {
        stopDemo()
        activeLanding = null
      }
      return
    }
    if (landing === activeLanding) return
    stopDemo()
    activeLanding = landing
    demoStep = 0
    renderDemoStage()
    initializeAOS()
    if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) startDemo()
  }

  document.addEventListener('click', (event) => {
    const toggle = event.target.closest?.('[data-lp-demo-toggle]')
    if (!toggle) return
    event.preventDefault()
    if (demoPlaying) stopDemo()
    else startDemo()
  })

  document.addEventListener('click', (event) => {
    const sideToggle = event.target.closest?.('[data-action="toggle-menu"]')
    if (!sideToggle) return
    const sideIsOpen = document.getElementById('side')?.classList.contains('open') || false
    sideToggle.setAttribute('aria-label', sideIsOpen ? 'Tutup menu' : 'Buka menu')
    const icon = sideToggle.querySelector('iconify-icon')
    if (icon) icon.setAttribute('icon', sideIsOpen ? 'mdi:close' : 'mdi:menu')
  })

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (demoPlaying) demoWasPlayingBeforeHover = true
      stopDemo()
    } else if (demoWasPlayingBeforeHover && activeLanding?.isConnected) {
      demoWasPlayingBeforeHover = false
      startDemo()
    }
  })



  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      if (mutation.type === 'characterData') {
        upgradeTextNode(mutation.target)
        return
      }
      mutation.addedNodes.forEach((node) => {
        if (node.nodeType === 3) {
          upgradeTextNode(node)
          return
        }
        if (node.nodeType !== 1) return
        upgradeLegacyIcons(node)
        addDetailsIcons(node)
        observeAOSFallback(node)
      })
    })
    syncLanding()
  })

  loadIconify()
  upgradeLegacyIcons(document.body)
  addDetailsIcons(document.body)
  syncLanding(document.body)
  observer.observe(document.body, { childList: true, subtree: true, characterData: true })

  window.addEventListener('pageshow', () => {
    upgradeLegacyIcons(document.body)
    syncLanding(document.body)
  })

  window.__SIZISNUR_UI = Object.freeze({ upgradeLegacyIcons, initializeAOS, startDemo, stopDemo })
})()
