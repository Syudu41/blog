/* ==========================================================================
   Shared behavior for every page. Posts don't need their own scripts.

   1. Tags                 data-tags="LLMs, Security" on .post-head and the post's <li> in index.html
   2. Figure captions      <figure class="fig" data-title="…">  (+ "view data" if it has JSON)
   3. Footnotes            <span class="footnote">Note text.</span>  → numbered, listed under "Notes"
   4. Citations            <a class="cite" href="#ref-id"></a>       → [n], from the References list
   5. Math                 $inline$ and $$display$$, rendered in the LaTeX font (KaTeX).
                           Posts with math load KaTeX in <head>, so it renders before you see the page.
   6. Scroll-driven steps  <section class="scrolly"> … <p class="step" data-fig-step="…">
   7. Hover links          <span data-hover="focus=x">
   ========================================================================== */
(() => {
  const article = document.querySelector("article");

  /* ---------- 0. homepage title loop ----------
     Four effects take turns on "Sudarshan's Blog", each drawn slowly, held, then erased:
     a pen ring around "Blog" → a marker swipe behind it → "Blog" erases and rewrites
     itself → hand-drawn matrix brackets → repeat. "Sudarshan's" never changes. Off when the reader prefers reduced motion. */
  const title = document.querySelector(".blog-title");
  if (title && title.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const $ = (s) => title.querySelector(s);
    const ring = $(".t-ring path"), swipe = $(".t-swipe path"), lb = $(".t-lb path"), rb = $(".t-rb path");
    const word = $(".blog-word");
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const ease = "cubic-bezier(.45,.05,.35,1)";
    const run = (el, frames, ms) => el.animate(frames, { duration: ms, easing: ease, fill: "forwards" }).finished;
    // lines are also faded fully out once erased, or their round ends would linger as dots
    const draw = [{ strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }];
    const undraw = [{ strokeDashoffset: 0, opacity: 1 }, { strokeDashoffset: 1, opacity: 1, offset: 0.97 }, { strokeDashoffset: 1, opacity: 0 }];
    const shown = "inset(-20% -5% -30% 0)", gone = "inset(-20% 100% -30% 0)";
    const HOLD = 2600, GAP = 600;

    (async () => {
      await document.fonts.ready;
      await wait(1400);
      for (;;) {
        // 1. pen ring: drawn around "Blog", then rewound along the same line
        await run(ring, draw, 2000); await wait(HOLD);
        await run(ring, undraw, 1300); await wait(GAP);
        // 2. marker swipe: in from the left, out to the right
        swipe.style.transformOrigin = "left center";
        await run(swipe, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], 1400); await wait(HOLD);
        swipe.style.transformOrigin = "right center";
        await run(swipe, [{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], 1000); await wait(GAP);
        // 3. "Blog" unwrites right to left, then writes itself again ("Sudarshan's" stays put)
        await run(word, [{ clipPath: shown }, { clipPath: gone }], 1100); await wait(500);
        await run(word, [{ clipPath: gone }, { clipPath: shown }], 1600);
        // drop the clip once written, or it would cut off the ring and brackets around "Blog"
        word.getAnimations().forEach((an) => an.cancel());
        await wait(HOLD);
        // 4. matrix brackets, left then right, rewound together
        await run(lb, draw, 1000); await run(rb, draw, 1000); await wait(HOLD);
        await Promise.all([run(lb, undraw, 1000), run(rb, undraw, 1000)]); await wait(GAP);
      }
    })();
  }

  /* ---------- 1. tags ----------
     data-tags="Federated learning, Security" on a post's .post-head and on its <li> in
     index.html. They show as links; on the homepage, ?tag=security shows only those posts. */
  const slugTag = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const tagsOf = (el) => (el.dataset.tags || "").split(",").map((t) => t.trim()).filter(Boolean);
  const tagLinks = (tags, base) => {
    const box = document.createElement("span");
    box.className = "tags";
    tags.forEach((t) => {
      const a = document.createElement("a");
      a.className = "tag";
      a.dataset.tag = slugTag(t);   // style.css colors each tag by this
      a.href = `${base}?tag=${slugTag(t)}`;
      a.textContent = t;
      box.append(a);
    });
    return box;
  };
  // post title: wrap its text so style.css can draw the marker highlight behind it
  const postTitle = document.querySelector(".post-head h1");
  if (postTitle && !postTitle.querySelector(".mark")) {
    const mark = document.createElement("span");
    mark.className = "mark";
    mark.append(...postTitle.childNodes);
    postTitle.append(mark);
  }

  const head = document.querySelector(".post-head[data-tags]");
  if (head) (head.querySelector(".updated") || head.querySelector("time")).after(tagLinks(tagsOf(head), "../"));

  const items = [...document.querySelectorAll(".post-list li[data-tags]")];
  if (items.length) {
    const all = new Map();
    items.forEach((li) => {
      tagsOf(li).forEach((t) => all.set(slugTag(t), t));
      li.append(tagLinks(tagsOf(li), "./"));
    });
    const bar = document.createElement("nav");
    bar.className = "tag-filter";
    bar.setAttribute("aria-label", "Filter by topic");
    const show = (slug) => {
      if (!all.has(slug)) slug = "";   // unknown or missing tag: show everything
      items.forEach((li) => { li.hidden = !!slug && !tagsOf(li).map(slugTag).includes(slug); });
      bar.querySelectorAll("a").forEach((a) => a.setAttribute("aria-current", String(a.dataset.tag === (slug || ""))));
    };
    [["", "All"], ...all].forEach(([slug, name]) => {
      const a = document.createElement("a");
      a.href = slug ? `?tag=${slug}` : "./";
      a.dataset.tag = slug;
      a.textContent = name;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        history.replaceState(null, "", a.href);
        show(slug);
      });
      bar.append(a);
    });
    document.querySelector(".post-list").before(bar);
    show(new URLSearchParams(location.search).get("tag"));
    document.querySelectorAll(".post-list .tag").forEach((a) => a.addEventListener("click", (e) => {
      e.preventDefault();
      history.replaceState(null, "", a.href);
      show(new URL(a.href).searchParams.get("tag"));
    }));
  }

  /* ---------- 2. figure captions: title + "view data" ---------- */
  document.querySelectorAll("figure.fig").forEach((fig) => {
    const json = fig.querySelector('script[type="application/json"]');
    if (!fig.dataset.title && !json) return;
    const cap = document.createElement("figcaption");
    cap.textContent = fig.dataset.title || "";
    if (json) {
      const pre = document.createElement("pre");
      pre.className = "fig-data";
      // a figure whose data doesn't parse shows the raw text instead of stopping the whole page
      try { pre.textContent = JSON.stringify(JSON.parse(json.textContent), null, 2); }
      catch (err) { pre.textContent = json.textContent; console.warn("figure data is not valid JSON:", err.message); }
      fig.append(pre);
      const btn = document.createElement("button");
      btn.textContent = "view data";
      btn.setAttribute("aria-pressed", "false");
      btn.addEventListener("click", () => {
        const on = fig.classList.toggle("show-data");
        btn.setAttribute("aria-pressed", String(on));
        btn.textContent = on ? "view figure" : "view data";
      });
      const links = document.createElement("span");
      links.className = "fig-links";
      links.append(btn);
      cap.append(links);
    }
    fig.append(cap);
  });

  /* ---------- 3. footnotes ----------
     Write the note where it belongs: …a claim.<span class="footnote">The note.</span>
     It becomes a superscript number; the text moves to a "Notes" list at the end
     (placed just before References if there is one). Hovering the number shows it. */
  const notes = article ? [...article.querySelectorAll(".footnote")] : [];
  if (notes.length) {
    const section = document.createElement("section");
    section.className = "notes";
    section.innerHTML = "<h2>Notes</h2><ol></ol>";
    const list = section.querySelector("ol");
    notes.forEach((note, i) => {
      const n = i + 1;
      const li = document.createElement("li");
      li.id = `fn-${n}`;
      li.innerHTML = `${note.innerHTML} <a class="backref" href="#fnref-${n}" aria-label="Back to text">↩</a>`;
      list.append(li);

      const sup = document.createElement("sup");
      sup.className = "fn-ref";
      sup.innerHTML = `<a id="fnref-${n}" href="#fn-${n}" aria-describedby="fn-${n}">${n}</a><span class="fn-pop" role="tooltip">${note.innerHTML}</span>`;
      note.replaceWith(sup);
    });
    const refs = article.querySelector(".references");
    refs ? refs.before(section) : article.append(section);
  }

  /* ---------- 4. citations ----------
     References are an ordered list: <section class="references"><ol><li id="ref-x">…</li></ol></section>
     In the text, <a class="cite" href="#ref-x"></a> becomes [n], numbered by the list order. */
  const refItems = article ? [...article.querySelectorAll(".references li[id]")] : [];
  const refNum = new Map(refItems.map((li, i) => [li.id, i + 1]));
  document.querySelectorAll("a.cite").forEach((a) => {
    const id = a.getAttribute("href").slice(1);
    const li = document.getElementById(id);
    if (!refNum.has(id)) { a.textContent = "[?]"; return; }
    a.textContent = `[${refNum.get(id)}]`;
    const pop = document.createElement("span");
    pop.className = "cite-pop";
    pop.setAttribute("role", "tooltip");
    pop.innerHTML = li.innerHTML;
    const wrap = document.createElement("span");
    wrap.className = "cite-wrap";
    a.replaceWith(wrap);
    wrap.append(a, pop);
  });

  /* ---------- table of contents ----------
     Built from the post's <h2> headings (including Notes and References).
     Sits in the right margin beside the first paragraph; above it on narrow screens.
     Add data-toc="off" to <article> to turn it off for a post. */
  const heads = article && article.dataset.toc !== "off"
    ? [...article.querySelectorAll(":scope > h2, :scope > section > h2")] : [];
  if (heads.length >= 2) {
    const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const toc = document.createElement("nav");
    toc.className = "toc";
    toc.setAttribute("aria-label", "Contents");
    toc.innerHTML = '<div class="toc-label">Contents</div><ol></ol>';
    heads.forEach((h) => {
      if (!h.id) h.id = slug(h.textContent);
      const li = document.createElement("li");
      li.innerHTML = `<a href="#${h.id}">${h.textContent}</a>`;
      toc.querySelector("ol").append(li);
    });
    article.prepend(toc);
  }

  /* ---------- 5. math ----------
     The post's <head> loads KaTeX (see the template) before this file, so math is
     rendered right away. If a page forgot to, KaTeX is fetched here as a fallback. */
  const KATEX = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.11/";
  const renderMath = () => renderMathInElement(document.body, {
    delimiters: [
      { left: "$$", right: "$$", display: true },
      { left: "\\[", right: "\\]", display: true },
      { left: "$", right: "$", display: false },
      { left: "\\(", right: "\\)", display: false },
    ],
    throwOnError: false,
  });
  if (window.renderMathInElement) {
    renderMath();
  } else if (/\$|\\\(|\\\[/.test(document.body.textContent)) {
    const load = (src) => new Promise((ok, fail) => {
      const el = document.createElement("script");
      el.src = src; el.onload = ok; el.onerror = fail;
      document.head.append(el);
    });
    if (!document.querySelector('link[href*="katex"]')) {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = KATEX + "katex.min.css";
      document.head.append(css);
    }
    load(KATEX + "katex.min.js").then(() => load(KATEX + "contrib/auto-render.min.js")).then(renderMath).catch(() => {});
  }

  /* ---------- 6. scroll-driven steps ----------
     Each paragraph with class "step" carries data-fig-* attributes. While it is
     the paragraph being read, they are copied onto the pinned figure:
       data-fig-step="lookup"      → figure gets step="lookup"
       data-fig-highlight="@pick"  → value taken from the control with id="pick"
     Attributes a step doesn't mention are removed from the figure. */
  const toAttr = (key) => key.slice(3).replace(/[A-Z]/g, (c, i) => (i ? "-" : "") + c.toLowerCase());
  const sections = [...document.querySelectorAll(".scrolly")].map((sec) => {
    const target = sec.querySelector(".pin figure.fig > :first-child");
    const steps = [...sec.querySelectorAll(".step")];
    const keys = new Set();
    steps.forEach((s) => Object.keys(s.dataset).forEach((k) => { if (/^fig[A-Z]/.test(k)) keys.add(k); }));
    const state = { story: sec.querySelector(".story"), target, steps, keys, current: null };

    // <select data-options-from="vocab" data-default="France"> is filled from the figure's data.
    const data = target?.querySelector('script[type="application/json"]');
    sec.querySelectorAll("select[data-options-from]").forEach((sel) => {
      if (!data) return;
      let list = [];
      try { list = JSON.parse(data.textContent)[sel.dataset.optionsFrom] || []; } catch { /* reported above */ }
      list.forEach((v) => sel.add(new Option(v, v, false, v === sel.dataset.default)));
    });
    sec.querySelectorAll(".step select, .step input").forEach((el) =>
      el.addEventListener("input", () => apply(state)));

    // 7. hover: <span data-hover="focus=x"> sets focus="x" on the figure while hovered.
    sec.querySelectorAll("[data-hover]").forEach((el) => {
      const [name, value] = el.dataset.hover.split("=");
      el.addEventListener("mouseenter", () => target?.setAttribute(name, value));
      el.addEventListener("mouseleave", () => target?.removeAttribute(name));
    });
    return state;
  });

  function apply(s) {
    if (!s.current || !s.target) return;
    s.steps.forEach((p) => p.classList.toggle("active", p === s.current));
    s.keys.forEach((k) => {
      let v = s.current.dataset[k];
      const name = toAttr(k);
      if (v === undefined) return s.target.removeAttribute(name);
      if (v.startsWith("@")) v = document.getElementById(v.slice(1))?.value ?? "";
      s.target.setAttribute(name, v);
    });
  }

  // The step being read is the last one whose top has passed a reading line 55% down
  // the window. The text after the section gives the last steps room to reach that line,
  // so no empty space is needed; if the page can't scroll any further, the last step wins.
  function onScroll() {
    const line = innerHeight * 0.55;
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    sections.forEach((s) => {
      let best = s.steps[0];
      s.steps.forEach((p) => { if (p.getBoundingClientRect().top <= line) best = p; });
      if (atEnd && s.story.getBoundingClientRect().bottom <= innerHeight) best = s.steps[s.steps.length - 1];
      if (best !== s.current) { s.current = best; apply(s); }
    });
  }
  if (sections.length) {
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    onScroll();
  }
})();
