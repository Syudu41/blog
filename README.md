# Blog

Plain HTML, no build step. What's in the repo is exactly what gets published.

```
index.html          homepage: the list of posts
style.css           colors, fonts, layout for every page
site.js             captions, footnotes, citations, contents list, math, scroll steps
favicon.svg         the browser-tab icon
figures/            interactive figures, one file each (custom HTML tags)
assets/             images
  og/               share images for link previews (made with tools/make-og.sh)
tools/              new-post.sh (start a post), make-og.sh + og-card.html (share images)
_template/          what new posts are made from
AGENTS.md           guide that AI assistants read (CLAUDE.md points to it)
embeddings/         example post, published at /blog/embeddings/
```

Each post is a folder with an `index.html`, so its address is just its name.

## Run it locally

```bash
python3 -m http.server 4321
```

Then open <http://localhost:4321>.

## Write a post

```bash
tools/new-post.sh my-post "Post title" "One-line subtitle" "Federated learning, Security"
```

This creates `my-post/index.html` (published at `/blog/my-post/`) with the title, subtitle, today's date and tags filled in, adds it to the top of the homepage list, and makes its share image. Then write inside `<article>`: the cheat sheet at the top of it lists every building block. Images go in the post's own folder (`<img src="plot.png">`).

Writing with an AI assistant: open the repo in it and say what you want, e.g. "help me tighten the second section of my-post". It reads `AGENTS.md`, which tells it how the blog is built and that the words are yours.

**Tags** show as links on the post and the homepage, which gets a filter row built from them (`?tag=security`). Each research thread has its own color in `style.css`; a new tag is gray until you add a line there. To change a post's tags later, edit `data-tags` in both the post and its `<li>` in `index.html`.

**Revising a post later:** add the line `<span class="updated">· Updated <time datetime="…">…</time></span>` after the date (it's in the template, commented out), and the matching `article:modified_time` line in the head.

## Math, footnotes, references

- **Math:** write LaTeX between `$…$` (inline) or `$$…$$` (display). It's rendered with KaTeX in the LaTeX font, only on pages that use it.
- **Footnotes:** write `<span class="footnote">The note.</span>` right after the sentence. It becomes a numbered superscript, shows on hover, and is listed under **Notes** at the end.
- **References:** list them once at the bottom of the post:

  ```html
  <section class="references">
    <h2>References</h2>
    <ol>
      <li id="ref-vaswani2017">A. Vaswani et al. Attention Is All You Need. <span class="venue">NeurIPS</span>, 2017.</li>
    </ol>
  </section>
  ```

  Cite with `<a class="cite" href="#ref-vaswani2017"></a>`. It becomes `[n]`, numbered by the list order, and shows the reference on hover.

## Figures

`<figure class="fig" data-title="…">` gets `data-title` as its caption. If the figure has its data in a `<script type="application/json">`, the caption also gets a **view data** button that shows the raw numbers.

## Scroll-driven sections

```html
<section class="scrolly">
  <div class="story">
    <p class="step" data-fig-step="table">…</p>
    <p class="step" data-fig-step="lookup" data-fig-highlight="@pick">…</p>
  </div>
  <div class="pin">
    <figure class="fig" data-title="…">
      <embedding-lookup>…</embedding-lookup>
    </figure>
  </div>
</section>
```

While a `.step` paragraph is being read, it's shown at full strength, the other paragraphs fade, and each of its `data-fig-*` attributes is copied onto the figure. `data-fig-step="lookup"` becomes `step="lookup"`. A value starting with `@` is read from the control with that id.

## Publish on GitHub Pages

1. Push this folder to a repo named `blog` under your account.
2. In the repo, go to Settings → Pages, and set the source to the `main` branch, `/ (root)`.
3. The site appears at `https://syudu41.github.io/blog/`.
