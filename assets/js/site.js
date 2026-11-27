/* LocalDrop Downloader — Theme Toggle, Clipboard & Documentation Reader */
(function () {
  // 1. Dark / Light mode toggle
  const themeBtn = document.getElementById("themeToggle");
  const themeLabel = document.getElementById("themeToggleLabel");
  const themeMeta = document.querySelector('meta[name="theme-color"]');

  function applyTheme(theme, persist) {
    const isLight = theme === "light";
    document.documentElement.setAttribute("data-theme", isLight ? "light" : "dark");
    if (themeMeta) themeMeta.content = isLight ? "#f6f6f7" : "#101010";
    if (themeBtn) themeBtn.setAttribute("aria-pressed", String(isLight));
    if (themeLabel) themeLabel.textContent = isLight ? "Dark mode" : "Light mode";
    if (persist) {
      try {
        localStorage.setItem("localdrop-theme", isLight ? "light" : "dark");
      } catch (_) {}
    }
    if (window.rethemeLocalDropMermaid) {
      window.rethemeLocalDropMermaid();
    }
  }

  const initialTheme = document.documentElement.getAttribute("data-theme") || "dark";
  applyTheme(initialTheme, false);

  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const cur = document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark";
      applyTheme(cur === "light" ? "dark" : "light", true);
    });
  }

  // 2. Copy helper
  function bindCopy(btn, getText) {
    btn.addEventListener("click", async () => {
      const text = getText();
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
      } catch (_) {
        const area = document.createElement("textarea");
        area.value = text;
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
      }
      const orig = btn.textContent;
      btn.textContent = "Copied";
      setTimeout(() => { btn.textContent = orig; }, 1600);
    });
  }

  document.querySelectorAll("[data-copy-target]").forEach((btn) => {
    bindCopy(btn, () => {
      const el = document.getElementById(btn.getAttribute("data-copy-target"));
      return el ? el.textContent.trim() : "";
    });
  });

  document.querySelectorAll("[data-copy-text]").forEach((btn) => {
    bindCopy(btn, () => btn.getAttribute("data-copy-text") || "");
  });

  // 3. Documentation Reader (runs only on docs.html)
  const docs = window.LOCALDROP_DOCS;
  const articleEl = document.getElementById("docArticle");
  const navListEl = document.getElementById("docNavList");
  if (!docs || !articleEl || !navListEl) return;

  const searchInput = document.getElementById("docSearch");
  const pathBtns = document.querySelectorAll(".path-btn");
  const sourceLink = document.getElementById("docSourceLink");
  const chapterMeta = document.getElementById("docChapterMeta");
  const pagerEl = document.getElementById("docPager");

  let activeGroup = "All";
  let query = "";
  let activeId = "";

  function configureMermaid() {
    if (!window.mermaid) return false;
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    window.mermaid.initialize({
      startOnLoad: false,
      theme: "base",
      themeVariables: isLight
        ? {
            fontFamily: '"Figtree", "Segoe UI", system-ui, sans-serif',
            primaryColor: "#ffffff",
            primaryBorderColor: "#52525b",
            primaryTextColor: "#141416",
            lineColor: "#52525b",
            secondaryColor: "#efeff2",
            tertiaryColor: "#ffffff",
            edgeLabelBackground: "#ffffff",
          }
        : {
            fontFamily: '"Figtree", "Segoe UI", system-ui, sans-serif',
            primaryColor: "#1b1b1b",
            primaryBorderColor: "#aaaaaa",
            primaryTextColor: "#f5f5f5",
            lineColor: "#aaaaaa",
            secondaryColor: "#151515",
            tertiaryColor: "#1b1b1b",
            edgeLabelBackground: "#151515",
          },
    });
    return true;
  }

  window.initLocalDropMermaid = async function () {
    if (!configureMermaid()) return;
    const nodes = articleEl.querySelectorAll(".mermaid:not([data-processed])");
    if (nodes.length) {
      nodes.forEach((n) => {
        if (!n.dataset.mermaidSrc) n.dataset.mermaidSrc = n.textContent || "";
      });
      try {
        await window.mermaid.run({ nodes: Array.from(nodes) });
      } catch (err) {
        console.error("Mermaid render error:", err);
      }
    }
  };

  window.rethemeLocalDropMermaid = async function () {
    if (!configureMermaid()) return;
    const nodes = articleEl.querySelectorAll(".mermaid");
    if (!nodes.length) return;
    nodes.forEach((n) => {
      if (n.dataset.mermaidSrc) {
        n.removeAttribute("data-processed");
        n.textContent = n.dataset.mermaidSrc;
      }
    });
    await window.initLocalDropMermaid();
  };

  function filteredDocs() {
    const q = query.trim().toLowerCase();
    return docs.filter((d) => {
      const groupOk = activeGroup === "All" || d.group === activeGroup;
      if (!groupOk) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.source.toLowerCase().includes(q) ||
        d.searchText.toLowerCase().includes(q)
      );
    });
  }

  function renderSidebar() {
    const items = filteredDocs();
    navListEl.innerHTML = "";
    if (!items.length) {
      const li = document.createElement("li");
      li.className = "doc-nav-item";
      li.innerHTML = '<div style="padding:10px;font-size:.9rem;color:var(--dim);">No matching chapters.</div>';
      navListEl.appendChild(li);
      return;
    }
    items.forEach((doc) => {
      const li = document.createElement("li");
      li.className = "doc-nav-item";
      const a = document.createElement("a");
      a.href = "#" + doc.id;
      if (doc.id === activeId) a.className = "active";
      a.innerHTML = `<span class="doc-num">${doc.num}</span><span>${doc.title}</span>`;
      li.appendChild(a);
      navListEl.appendChild(li);
    });
  }

  async function renderDoc(docId) {
    const idx = docs.findIndex((d) => d.id === docId);
    const doc = idx >= 0 ? docs[idx] : docs[0];
    activeId = doc.id;

    articleEl.innerHTML = doc.html;
    if (chapterMeta) chapterMeta.textContent = `${doc.num} / ${doc.group} · ${doc.source}`;
    if (sourceLink) sourceLink.href = `https://github.com/itsthemaverick/LocalDrop/blob/main/${doc.source}`;

    articleEl.querySelectorAll(".code-block").forEach((block) => {
      const btn = block.querySelector(".copy-code-btn");
      const code = block.querySelector("pre code");
      if (btn && code) bindCopy(btn, () => code.textContent);
    });

    if (pagerEl) {
      const realIdx = docs.findIndex((d) => d.id === doc.id);
      const prev = realIdx > 0 ? docs[realIdx - 1] : null;
      const next = realIdx < docs.length - 1 ? docs[realIdx + 1] : null;
      pagerEl.innerHTML = "";

      if (prev) {
        const a = document.createElement("a");
        a.className = "pager-card";
        a.href = "#" + prev.id;
        a.innerHTML = `<span class="pager-dir">Previous (${prev.num})</span><span class="pager-title">${prev.title}</span>`;
        pagerEl.appendChild(a);
      } else {
        pagerEl.appendChild(document.createElement("div"));
      }

      if (next) {
        const a = document.createElement("a");
        a.className = "pager-card";
        a.href = "#" + next.id;
        a.innerHTML = `<span class="pager-dir">Next (${next.num})</span><span class="pager-title">${next.title}</span>`;
        pagerEl.appendChild(a);
      }
    }

    renderSidebar();
    await window.initLocalDropMermaid();
  }

  function loadFromHash() {
    const raw = window.location.hash.replace(/^#/, "");
    const found = docs.some((d) => d.id === raw);
    if (found) {
      renderDoc(raw);
      window.scrollTo({ top: 0, behavior: "instant" });
    } else if (!activeId) {
      renderDoc(docs[0].id);
    } else {
      const target = raw ? document.getElementById(raw) : null;
      if (target) target.scrollIntoView();
    }
  }

  pathBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      pathBtns.forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      activeGroup = btn.getAttribute("data-group") || "All";
      renderSidebar();
    });
  });

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      query = e.target.value || "";
      renderSidebar();
    });
  }

  window.addEventListener("hashchange", loadFromHash);
  loadFromHash();
})();
