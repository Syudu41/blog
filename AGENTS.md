# Guide for AI assistants working on this blog

Sudarshan Balaji's research blog. Plain HTML, no build step: what's in the repo is what GitHub Pages publishes at https://syudu41.github.io/blog/.

## The author writes the posts

The words in a post are the author's. When asked to help with a post:

- Edit, tighten or suggest; don't replace the author's text with your own unless asked.
- Never invent a citation, number or result. Every reference must be a real source the author has checked. If a claim needs a source you don't have, say so.
- Ask before changing meaning, not just wording.

## Layout

```
index.html        homepage: the post list (newest first)
<post-name>/      one folder per post; index.html is the post, images sit beside it
_template/        what new posts are made from (don't publish it as a post)
style.css         shared styles     site.js   shared behavior (footnotes, citations, contents, math, scroll steps)
figures/          one JS file per interactive figure (a custom HTML element)
assets/og/        share images for link previews
tools/            new-post.sh (start a post), make-og.sh (share image)
```

Preview: `python3 -m http.server 4321`, then http://localhost:4321/<post-name>/.

## Starting a post

```bash
tools/new-post.sh my-post "Title" "One-line subtitle" "Federated learning, Security"
```

This fills in the head, date, tags and share image, and adds the homepage entry. Don't hand-edit those parts afterwards unless the title, subtitle or tags change (then update the post's head, its `<li>` in index.html, and rerun `tools/make-og.sh`).

## Writing inside `<article>`

Use only these building blocks; `site.js` does the numbering and formatting.

| Want | Write |
|---|---|
| Paragraph | `<p>…</p>` |
| Section heading | `<h2>…</h2>` (shows in the contents box) |
| Inline / display math | `$…$` / `$$…$$` on its own line (KaTeX, LaTeX syntax) |
| Code or data | `<code>…</code>` |
| Footnote | `…claim.<span class="footnote">Note text.</span>` right after the sentence |
| Citation | `<a class="cite" href="#ref-key"></a>` plus `<li id="ref-key">` in `<section class="references">` |
| Side note | `<div class="note"><p>…</p></div>` |
| Image | `<figure class="fig" data-title="Caption"><img src="plot.png" alt="…"></figure>` |
| Scroll-driven figure | copy the `<section class="scrolly">` from `embeddings/index.html` |

Don't type footnote or citation numbers, add classes, or put inline styles in posts.

## Interactive figures

- One file per figure in `figures/`, defining a custom element (see `figures/embedding-lookup.js`).
- Its data goes in a `<script type="application/json">` inside the element, so readers can "view data".
- In a scroll section, each `<p class="step" data-fig-step="x">` sets `step="x"` on the figure; style each state with `:host([step="x"])`.
- Load it in the post's head: `<script src="../figures/name.js" defer></script>`.
- Check every step in the browser, on a wide screen and at phone width (375px).

## Don't, unless asked

- Change `style.css`, `site.js`, the homepage title or other posts while working on one post.
- Change colors: the homepage "Blog" and its marks stay blue; the yellow highlight is only for post titles.
- Add frameworks, build tools or dependencies.

## Before publishing

1. Preview the post; no console errors; check phone width.
2. Every citation resolves (no `[?]`), every footnote shows.
3. Commit one change per commit, with a short message (e.g. `Add federated averaging post`), then push.
