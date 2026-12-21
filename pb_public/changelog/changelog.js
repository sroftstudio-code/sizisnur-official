(() => {
  "use strict";
  const CHANGELOG_URL = "/CHANGELOG.md";
  const THEME_KEY = "sizisnur_theme";
  const months = {
    januari: 0,
    februari: 1,
    maret: 2,
    april: 3,
    mei: 4,
    juni: 5,
    juli: 6,
    agustus: 7,
    september: 8,
    oktober: 9,
    november: 10,
    desember: 11,
  };
  const $ = (id) => document.getElementById(id);
  function escapeHtml(value) {
    return String(value).replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );
  }
  function safeMarkdownUrl(rawUrl) {
    const url = rawUrl.trim();
    if (/^(https?:|mailto:|tel:|#)/i.test(url)) return url;
    if (/^(javascript:|data:|vbscript:)/i.test(url)) return "#";
    if (url.startsWith("/")) return url;
    return `../${url.replace(/^\.\//, "")}`;
  }
  function renderInline(markdown) {
    let html = escapeHtml(markdown);
    html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
    html = html.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    html = html.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label, url) => {
      const safeUrl = escapeHtml(safeMarkdownUrl(url.replace(/&amp;/g, "&")));
      const external = /^(https?:|mailto:|tel:)/i.test(url);
      return `<a href="${safeUrl}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""}>${label}</a>`;
    });
    return html;
  }
  function extractDateAndTitle(rawTitle) {
    const datePattern =
      /(\d{1,2})\s+(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\s+(\d{4})/i;
    const match = rawTitle.match(datePattern);
    if (!match) return { title: rawTitle.trim(), date: null, isoDate: "" };
    const day = Number(match[1]);
    const month = months[match[2].toLocaleLowerCase("id-ID")];
    const year = Number(match[3]);
    const date = new Date(Date.UTC(year, month, day));
    const dateText = match[0];
    let title = rawTitle
      .replace(
        new RegExp(`\\s*[—–-]\\s*${escapeRegExp(dateText)}\\s*$`, "i"),
        "",
      )
      .replace(new RegExp(`^${escapeRegExp(dateText)}\\s*[—–-]\\s*`, "i"), "")
      .replace(new RegExp(`\\s*\\(${escapeRegExp(dateText)}\\)\\s*$`, "i"), "")
      .trim();
    return {
      title: title || rawTitle.trim(),
      date,
      isoDate: `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    };
  }
  function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }
  function parseMarkdownBlocks(lines) {
    const blocks = [];
    let paragraph = [];
    let list = [];
    const flushParagraph = () => {
      if (paragraph.length)
        blocks.push({ type: "paragraph", text: paragraph.join(" ").trim() });
      paragraph = [];
    };
    const flushList = () => {
      if (list.length) blocks.push({ type: "list", items: list });
      list = [];
    };
    const flush = () => {
      flushParagraph();
      flushList();
    };
    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      const subsection = line.match(/^###\s+(.+)$/);
      const bullet = line.match(/^\s*[-*]\s+(.+)$/);
      if (subsection) {
        flush();
        blocks.push({ type: "heading", text: subsection[1].trim() });
      } else if (bullet) {
        flushParagraph();
        list.push(bullet[1].trim());
      } else if (!line.trim()) {
        flush();
      } else if (/^#{1,2}\s/.test(line)) {
        flush();
      } else {
        flushList();
        paragraph.push(line.trim());
      }
    }
    flush();
    return blocks;
  }
  function parseChangelog(markdown) {
    const lines = markdown.replace(/^\uFEFF/, "").split(/\r?\n/);
    const entries = [];
    let current = null;
    for (const line of lines) {
      const heading = line.match(/^##\s+(.+)$/);
      if (heading) {
        if (current) entries.push(current);
        const parsed = extractDateAndTitle(heading[1]);
        current = { ...parsed, blocks: [] };
      } else if (current) {
        current.blocks.push(line);
      }
    }
    if (current) entries.push(current);
    return entries.map((entry, index) => ({
      ...entry,
      index,
      blocks: parseMarkdownBlocks(entry.blocks),
    }));
  }
  function formatDate(
    date,
    options = { day: "numeric", month: "long", year: "numeric" },
  ) {
    if (!date) return "Tanggal tidak dicantumkan";
    return new Intl.DateTimeFormat("id-ID", {
      ...options,
      timeZone: "UTC",
    }).format(date);
  }
  function plainText(markdown) {
    return markdown
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .replace(/[`*_]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }
  function getPreview(blocks) {
    const firstList = blocks.find(
      (block) => block.type === "list" && block.items.length,
    );
    const firstParagraph = blocks.find((block) => block.type === "paragraph");
    const source =
      firstList?.items[0] ||
      firstParagraph?.text ||
      "Buka catatan untuk membaca detail pembaruan.";
    const preview = plainText(source);
    return preview.length > 205
      ? `${preview.slice(0, 202).trimEnd()}…`
      : preview;
  }
  function renderBlocks(blocks) {
    return blocks
      .map((block) => {
        if (block.type === "heading")
          return `<h4>${renderInline(block.text)}</h4>`;
        if (block.type === "paragraph")
          return `<p>${renderInline(block.text)}</p>`;
        if (block.type === "list") {
          return `<ul>${block.items.map((item) => `<li>${renderInline(item)}</li>`).join("")}</ul>`;
        }
        return "";
      })
      .join("");
  }
  function renderEntry(entry, total) {
    const itemNo = String(total - entry.index).padStart(2, "0");
    const listCount = entry.blocks.reduce(
      (count, block) =>
        count + (block.type === "list" ? block.items.length : 0),
      0,
    );
    const dateShort = entry.date
      ? formatDate(entry.date, {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "Tanggal tidak dicantumkan";
    const open = entry.index === 0 ? " open" : "";
    return `<details class="sn-timeline-entry" data-entry-index="${entry.index}"${open}>
      <summary>
        <span class="sn-entry-date">${escapeHtml(dateShort)}</span>
        <span class="sn-entry-copy"><span class="sn-entry-kicker">Pembaruan ${itemNo}</span><h3 class="sn-entry-title">${renderInline(entry.title)}</h3><span class="sn-entry-preview">${escapeHtml(getPreview(entry.blocks))}</span></span>
        <span class="sn-entry-meta"><span>${listCount} poin</span><span class="sn-entry-chevron" aria-hidden="true">⌄</span></span>
      </summary>
      <div class="sn-entry-body">${renderBlocks(entry.blocks)}</div>
    </details>`;
  }
  function updateThemeButton() {
    const isDark = document.body.classList.contains("dark");
    const button = $("theme-toggle");
    if (!button) return;
    button.textContent = isDark ? "☼ Tema terang" : "◐ Tema gelap";
    button.setAttribute(
      "aria-label",
      isDark ? "Gunakan tema terang" : "Gunakan tema gelap",
    );
    button.setAttribute("aria-pressed", String(isDark));
  }
  function setupTheme() {
    try {
      document.body.classList.toggle(
        "dark",
        window.localStorage.getItem(THEME_KEY) === "dark",
      );
    } catch (_error) {}
    updateThemeButton();
    $("theme-toggle")?.addEventListener("click", () => {
      const isDark = !document.body.classList.contains("dark");
      document.body.classList.toggle("dark", isDark);
      try {
        window.localStorage.setItem(THEME_KEY, isDark ? "dark" : "light");
      } catch (_error) {}
      updateThemeButton();
    });
  }
  function showError(error) {
    const loadState = $("load-state");
    loadState.innerHTML = `<span class="sn-stat-icon" aria-hidden="true">!</span><strong>Catatan pembaruan belum dapat dimuat.</strong><p>Halaman ini membaca <code>CHANGELOG.md</code> secara langsung. Jalankan project melalui server lokal (misalnya <code>python -m http.server 8000</code>), lalu buka <code>/changelog/</code>.</p><p class="sn-error-detail">${escapeHtml(error?.message || "Sumber tidak tersedia.")}</p>`;
    $("source-updated").textContent = "Sumber CHANGELOG.md belum tersedia";
  }
  const BATCH_SIZE = 15;
  const revealObserver =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries, observer) => {
            entries.forEach((entry) => {
              if (entry.isIntersecting) {
                const delay = entry.target.dataset.snDelay || '0'
                entry.target.style.transitionDelay = `${delay}ms`
                entry.target.classList.add('is-visible')
                observer.unobserve(entry.target)
              }
            })
          },
          { threshold: 0.08, rootMargin: '0px 0px -30px 0px' },
        )
      : null

  function registerRevealElements(root = document) {
    if (!root || typeof root.querySelectorAll !== 'function') return
    const targets = root.querySelectorAll('[data-sn-aos]:not(.is-visible)')
    if (!revealObserver) {
      targets.forEach((el) => el.classList.add('is-visible'))
      return
    }
    targets.forEach((el) => revealObserver.observe(el))
  }
  let forceRenderAll = null;
  function setupQuickScroll() {
    if (!document.body || typeof document.createElement !== 'function') return
    const nav = document.createElement("div");
    nav.className = "sn-quick-nav";
    nav.setAttribute("aria-label", "Navigasi cepat halaman");
    nav.innerHTML = `<button type="button" id="sn-scroll-top" class="sn-scroll-btn" title="Kembali ke paling atas" aria-label="Kembali ke paling atas">↑</button><button type="button" id="sn-scroll-bottom" class="sn-scroll-btn" title="Loncat ke paling bawah" aria-label="Loncat ke paling bawah">↓</button>`;
    document.body.appendChild(nav);
    const btnTop = $("sn-scroll-top");
    const btnBottom = $("sn-scroll-bottom");
    const updateButtons = () => {
      const scrollY = window.scrollY || document.documentElement.scrollTop;
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      btnTop.classList.toggle("is-shown", scrollY > 280);
      btnBottom.classList.toggle("is-shown", maxScroll - scrollY > 280);
    };
    btnTop.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    btnBottom.addEventListener("click", () => {
      if (typeof forceRenderAll === "function") forceRenderAll();
      requestAnimationFrame(() => {
        window.scrollTo({
          top: document.documentElement.scrollHeight,
          behavior: "smooth",
        });
      });
    });
    window.addEventListener("scroll", updateButtons, { passive: !0 });
    window.addEventListener("resize", updateButtons, { passive: !0 });
    updateButtons();
  }
  function setupTimelineManager(entries) {
    const timeline = $("changelog-timeline");
    const search = $("changelog-search");
    const count = $("result-count");
    const empty = $("empty-state");
    const toggleAll = $("toggle-all");
    if (typeof document.createDocumentFragment !== 'function' || typeof timeline.appendChild !== 'function') {
      timeline.innerHTML = entries.map((entry) => renderEntry(entry, entries.length)).join('')
      return
    }
    const sentinel = document.createElement("div");
    sentinel.className = "sn-lazy-sentinel";
    sentinel.innerHTML = `<span class="sn-loading-orbit" style="width:18px;height:18px;border-width:2px;"></span><span>Memuat catatan sebelumnya…</span>`;
    timeline.after(sentinel);
    let renderedCount = 0;
    let isFiltering = !1;
    function renderNextBatch(amount = BATCH_SIZE) {
      if (renderedCount >= entries.length) {
        sentinel.hidden = !0;
        return;
      }
      const nextSlice = entries.slice(renderedCount, renderedCount + amount);
      const fragment = document.createDocumentFragment();
      const temp = document.createElement("div");
      nextSlice.forEach((entry, idx) => {
        temp.innerHTML = renderEntry(entry, entries.length);
        const card = temp.firstElementChild;
        card.setAttribute("data-sn-aos", "fade-up");
        if (renderedCount === 0) {
          card.dataset.snDelay = String(Math.min(idx * 55, 300));
        }
        card.addEventListener("toggle", syncToggleButton);
        fragment.appendChild(card);
      });
      timeline.appendChild(fragment);
      renderedCount += nextSlice.length;
      registerRevealElements(timeline);
      sentinel.hidden = renderedCount >= entries.length || isFiltering;
    }
    function renderAllRemaining() {
      if (renderedCount < entries.length) {
        renderNextBatch(entries.length - renderedCount);
      }
    }
    forceRenderAll = renderAllRemaining;
    function getVisibleCards() {
      return Array.from(timeline.querySelectorAll(".sn-timeline-entry")).filter(
        (card) => !card.hidden,
      );
    }
    function syncToggleButton() {
      const visibleCards = getVisibleCards();
      toggleAll.disabled = visibleCards.length === 0;
      toggleAll.textContent =
        visibleCards.length && visibleCards.every((card) => card.open)
          ? "Ciutkan semua"
          : "Perluas semua";
    }
    const lazyObserver = new IntersectionObserver(
      (obsEntries) => {
        if (obsEntries[0].isIntersecting && !isFiltering) {
          renderNextBatch(BATCH_SIZE);
        }
      },
      { rootMargin: "260px 0px" },
    );
    lazyObserver.observe(sentinel);
    const filter = () => {
      const query = search.value.trim().toLocaleLowerCase("id-ID");
      isFiltering = Boolean(query);
      if (isFiltering) {
        renderAllRemaining();
        sentinel.hidden = !0;
      } else {
        sentinel.hidden = renderedCount >= entries.length;
      }
      const cards = Array.from(timeline.querySelectorAll(".sn-timeline-entry"));
      let visible = 0;
      cards.forEach((card) => {
        const matches =
          !query || card.textContent.toLocaleLowerCase("id-ID").includes(query);
        card.hidden = !matches;
        if (matches) {
          visible += 1;
          if (query) card.open = !0;
        }
      });
      const totalMatched = isFiltering ? visible : entries.length;
      count.textContent = query
        ? `${visible} dari ${entries.length} catatan`
        : `${entries.length} catatan ditampilkan`;
      empty.hidden = totalMatched !== 0;
      syncToggleButton();
    };
    search.addEventListener("input", filter);
    toggleAll.addEventListener("click", () => {
      renderAllRemaining();
      const visibleCards = getVisibleCards();
      const shouldOpen = !visibleCards.every((card) => card.open);
      visibleCards.forEach((card) => {
        card.open = shouldOpen;
      });
      syncToggleButton();
    });
    document.addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        search.focus();
      }
      if (
        event.key === "Escape" &&
        document.activeElement === search &&
        search.value
      ) {
        search.value = "";
        filter();
      }
    });
    renderNextBatch(BATCH_SIZE);
    filter();
  }
  async function init() {
    setupTheme();
    setupQuickScroll();
    registerRevealElements();
    try {
      const response = await fetch(CHANGELOG_URL, { cache: "no-cache" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const markdown = await response.text();
      const entries = parseChangelog(markdown);
      if (!entries.length)
        throw new Error(
          "Tidak ditemukan entri pembaruan dengan heading level 2.",
        );
      const datedEntries = entries.filter((entry) => entry.date);
      const newest = datedEntries.reduce(
        (latest, entry) =>
          !latest || entry.date > latest.date ? entry : latest,
        null,
      );
      const oldest = datedEntries.reduce(
        (earliest, entry) =>
          !earliest || entry.date < earliest.date ? entry : earliest,
        null,
      );
      $("entry-count").textContent = String(entries.length);
      $("latest-date").textContent = newest
        ? formatDate(newest.date, {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "—";
      $("history-range").textContent =
        newest && oldest
          ? `${formatDate(oldest.date, { month: "short", year: "numeric" })} – ${formatDate(newest.date, { month: "short", year: "numeric" })}`
          : "—";
      $("source-updated").textContent = newest
        ? `Pembaruan terakhir · ${formatDate(newest.date)}`
        : `${entries.length} catatan tersedia`;
      $("load-state").hidden = !0;
      $("toggle-all").disabled = !1;
      setupTimelineManager(entries);
    } catch (error) {
      console.error("SiZisNur changelog load failed:", error);
      showError(error);
    }
  }
  init();
})();
