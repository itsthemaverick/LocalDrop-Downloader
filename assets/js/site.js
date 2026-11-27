/* LocalDrop Downloader — Navigation, Clipboard & Documentation Reader */
(function () {
  // Mobile nav drawer
  const toggle = document.querySelector(".nav-toggle");
  const nav = document.querySelector(".nav-links");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(open));
    });
  }

  // Copy helper
  function bindCopy(btn, getText) {
    btn.addEventListener("click", async () => {
      const text = getText();
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        const orig = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(() => {
          btn.textContent = orig;
        }, 1600);
      } catch (_) {
        const area = document.createElement("textarea");
        area.value = text;
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        area.remove();
        const orig = btn.textContent;
        btn.textContent = "Copied";
        setTimeout(() => {
          btn.textContent = orig;
        }, 1600);
      }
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

  // Documentation Reader (runs only on docs.html)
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
  let mermaidReady = false;

  window.initLocalDropMermaid = async function () {
    if (!window.mermaid) return;
    if (!mermaidReady) {
      window.mermaid.initialize({
        startOnLoad: false,
        theme: "base",
        themeVariables: {
          fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
          primaryColor: "#F7F7F8",
          primaryBorderColor: "#111111",
          primaryTextColor: "#111111",
          lineColor: "#111111",
          secondaryColor: "#FFFFFF",
          tertiaryColor: "#F7F7F8",
        },
      });
      mermaidReady = true;
    }
    const nodes = articleEl.querySelectorAll(".mermaid:not([data-processed])");
    if (nodes.length) {
      try {
        await window.mermaid.run({ nodes: Array.from(nodes) });
      } catch (err) {
        console.error("Mermaid render error:", err);
      }
    }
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
      li.innerHTML = '<div style="padding:12px 8px;font-size:13px;color:#6e6e77;">No matching documents.</div>';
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
    if (chapterMeta) {
      chapterMeta.textContent = `${doc.num} / ${doc.group} · ${doc.source}`;
    }
    if (sourceLink) {
      sourceLink.href = `https://github.com/itsthemaverick/LocalDrop/blob/main/${doc.source}`;
    }

    // Bind code copy buttons inside rendered doc
    articleEl.querySelectorAll(".code-block").forEach((block) => {
      const btn = block.querySelector(".copy-code-btn");
      const code = block.querySelector("pre code");
      if (btn && code) bindCopy(btn, () => code.textContent);
    });

    // Previous / Next pager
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
      // Allow in-document heading anchors when hash matches a heading id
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
