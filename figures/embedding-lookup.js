/*
 * <embedding-lookup> — a self-contained interactive figure.
 *
 * Usage (works inside a plain .md file, since Markdown allows raw HTML):
 *
 *   <embedding-lookup step="table" highlight="">
 *     <script type="application/json">
 *       { "vocab": [...], "weights": [[...], ...], "sentence": [...] }
 *     </script>
 *   </embedding-lookup>
 *
 * Attributes (change them from the page and the figure animates):
 *   step       "table"  → only the embedding matrix W_E
 *              "lookup" → token IDs + the resulting x = W_E[t] matrix
 *   highlight  a token (e.g. "France") to highlight everywhere it appears
 *   focus      "x" to draw attention to the x matrix
 *
 * Events: fires "highlightchange" when the reader hovers a row.
 */
(() => {
  const fmt = (v) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(2);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  const css = `
    :host { display:block; color:var(--ink,#222220); --cw:58px; --rh:23px;
            --hl-bg:var(--accent-soft,#e8eefb); --hl-ink:var(--accent,#3557c9); }
    .fig { margin:0; display:flex; flex-direction:column; align-items:center; }
    .top { display:flex; align-items:center; }
    /* running text inside figures uses the page's running font */
    .serif { font-family:var(--fig-text, var(--serif, Georgia, serif)); font-size:15px; }
    .mono  { font-family:var(--mono,Menlo,monospace); font-size:11.5px; font-variant-numeric:tabular-nums; }
    .title { text-align:center; margin-bottom:6px; }
    /* math pieces use the LaTeX (Computer Modern) fonts that KaTeX provides */
    .m  { font-family:KaTeX_Math, "Latin Modern Math", serif; font-style:italic; font-size:1.08em; }
    .mr { font-family:KaTeX_Main, "Latin Modern Roman", serif; font-size:1.08em; }
    .m sub, .mr sub { font-size:.7em; margin-right:1px; }
    .axis  { text-align:center; color:var(--muted,#686761); font-size:12px; margin-bottom:2px; transition:opacity .4s; }

    /* token IDs column: collapses to zero width in the "table" step */
    .ids { overflow:hidden; white-space:nowrap; text-align:center; max-width:150px; padding-right:22px;
           transition:max-width .6s cubic-bezier(.2,.7,.2,1), opacity .4s .15s, padding .6s; }
    .ids .cap { margin-bottom:4px; }
    .ids .id { padding:1px 2px; border-radius:2px; transition:background .25s, color .25s; }
    .ids .id.on { background:var(--hl-bg); color:var(--hl-ink); }

    .mwrap { display:flex; align-items:center; gap:8px; }
    .ylab { writing-mode:vertical-rl; transform:rotate(180deg); color:var(--muted,#686761); font-size:12px; transition:opacity .4s; }

    /* a matrix = row labels + bracketed grid of numbers */
    .mat { display:grid; grid-template-columns:auto auto; }
    .heads { display:grid; grid-template-columns:repeat(var(--d), var(--cw)); padding:0 8px; }
    .heads .h { text-align:center; color:var(--muted,#686761); font-size:12px; height:22px; }
    .labels .lab { height:var(--rh); line-height:var(--rh); text-align:right; padding:0 10px 0 6px;
                   border-radius:3px 0 0 3px; transition:background .25s, color .25s; cursor:default; }
    .body { position:relative; padding:0 8px; }
    .body::before, .body::after { content:""; position:absolute; top:-3px; bottom:-3px; width:6px;
                                  border:1.25px solid currentColor; }
    .body::before { left:0; border-right:none; }
    .body::after  { right:0; border-left:none; }
    .row { display:grid; grid-template-columns:repeat(var(--d), var(--cw)); height:var(--rh); line-height:var(--rh);
           transition:background .25s, color .25s; cursor:default; }
    .row span { text-align:center; }
    .lab.on, .row.on { background:var(--hl-bg); color:var(--hl-ink); }
    .row.on { margin:0 -8px; padding:0 8px; border-radius:0 3px 3px 0; }

    /* x = W_E[t]: takes no space until the lookup step, then grows open and its rows drop in */
    .xwrap { display:grid; grid-template-rows:1fr; margin-top:28px;
             transition:grid-template-rows .5s cubic-bezier(.2,.7,.2,1), margin-top .5s cubic-bezier(.2,.7,.2,1); }
    .x { min-height:0; overflow:hidden; padding:4px 10px; transition:opacity .4s; }
    .x .title { font-size:16px; }
    .x .lab, .x .row { transition:opacity .35s, transform .35s, background .25s, color .25s;
                       transition-delay:calc(var(--i) * 70ms + 150ms), calc(var(--i) * 70ms + 150ms), 0s, 0s; }
    .x .body { transition:outline-color .3s; outline:1.5px dashed transparent; outline-offset:6px; border-radius:2px; }
    .x.focus .body { outline-color:var(--hl-ink); }

    /* ---- step: table ---- */
    [data-step="table"] .ids { max-width:0; opacity:0; padding-right:0; transition-delay:0s; }
    [data-step="table"] .xwrap { grid-template-rows:0fr; margin-top:0; }
    [data-step="table"] .x { opacity:0; pointer-events:none; }
    [data-step="table"] .x .lab, [data-step="table"] .x .row { opacity:0; transform:translateY(-6px); transition-delay:0s; }
    /* ---- step: lookup ---- */
    [data-step="lookup"] .axis, [data-step="lookup"] .ylab { opacity:0; }

    @media (max-height:800px) { :host { --rh:19px; } .xwrap { margin-top:16px; } .heads .h { height:18px; } }
    @media (max-width:760px) { :host { --cw:44px; --rh:21px; } .ids { max-width:110px; padding-right:10px; } }
    @media (prefers-reduced-motion:reduce) { * { transition:none !important; } }
  `;

  class EmbeddingLookup extends HTMLElement {
    static get observedAttributes() { return ["step", "highlight", "focus"]; }

    connectedCallback() {
      if (this._ready) return;
      const src = this.querySelector('script[type="application/json"]');
      this.data = JSON.parse(src.textContent);
      // Make sure the LaTeX fonts are available even if the page didn't load KaTeX.
      if (!document.querySelector('link[href*="katex"]')) {
        const l = document.createElement("link");
        l.rel = "stylesheet";
        l.href = "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.11/katex.min.css";
        document.head.append(l);
      }
      this.attachShadow({ mode: "open" });
      this.render();
      this._ready = true;
      this.update();
    }

    attributeChangedCallback() { if (this._ready) this.update(); }

    matrix(labels, vecs) {
      const d = vecs[0].length;
      const heads = Array.from({ length: d }, (_, j) => `<div class="h"><span class="mr">dim<sub>${j + 1}</sub></span></div>`).join("");
      const labs = labels.map((l, i) => `<div class="lab mono" data-tok="${esc(l)}" style="--i:${i}">${esc(l)}</div>`).join("");
      const rows = vecs.map((v, i) =>
        `<div class="row mono" data-tok="${esc(labels[i])}" style="--i:${i}">${v.map((n) => `<span>${fmt(n)}</span>`).join("")}</div>`).join("");
      return `<div class="mat" style="--d:${d}"><div></div><div class="heads">${heads}</div>
              <div class="labels">${labs}</div><div class="body">${rows}</div></div>`;
    }

    render() {
      const { vocab, weights, sentence } = this.data;
      const ids = sentence.map((t) => vocab.indexOf(t));
      const x = ids.map((i) => weights[i]);
      this.shadowRoot.innerHTML = `<style>${css}</style>
        <figure class="fig" data-step="table">
          <div class="top">
            <div class="ids">
              <div class="cap serif">Token IDs, <span class="m">t</span></div>
              <div class="mono">[${ids.map((id) => `<span class="id" data-id="${id}">${id}</span>`).join(", ")}]</div>
            </div>
            <div class="we">
              <div class="title serif">Embedding matrix, <span class="m">W<sub>E</sub></span></div>
              <div class="axis serif">dimension</div>
              <div class="mwrap"><div class="ylab serif">token</div>${this.matrix(vocab, weights)}</div>
            </div>
          </div>
          <div class="xwrap"><div class="x">
            <div class="title"><span class="m">x</span> <span class="mr">=</span> <span class="m">W<sub>E</sub></span><span class="mr">[</span><span class="m">t</span><span class="mr">]</span></div>
            ${this.matrix(sentence, x)}
          </div></div>
        </figure>`;

      // Hovering any row highlights that token everywhere.
      this.shadowRoot.querySelectorAll("[data-tok]").forEach((el) => {
        el.addEventListener("mouseenter", () => this.setHover(el.dataset.tok));
        el.addEventListener("mouseleave", () => this.setHover(null));
      });
    }

    setHover(tok) {
      this._hover = tok;
      this.update();
      this.dispatchEvent(new CustomEvent("highlightchange", { detail: tok ?? this.getAttribute("highlight") }));
    }

    update() {
      const root = this.shadowRoot;
      const step = this.getAttribute("step") || "table";
      const h = this._hover ?? this.getAttribute("highlight");
      root.querySelector(".fig").dataset.step = step;
      root.querySelectorAll("[data-tok]").forEach((el) => el.classList.toggle("on", !!h && el.dataset.tok === h));
      root.querySelectorAll(".id").forEach((el) => el.classList.toggle("on", !!h && this.data.vocab[el.dataset.id] === h));
      root.querySelector(".x").classList.toggle("focus", this.getAttribute("focus") === "x");
    }
  }

  customElements.define("embedding-lookup", EmbeddingLookup);
})();
