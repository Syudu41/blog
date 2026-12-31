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
<post-name>/      one folder per post: post.md is the source, index.html is built from it, images sit beside it
_template/        index.html (the page around every post) and post.md (the starter, with a Markdown cheat sheet)
style.css         shared styles     site.js   shared behavior (footnotes, citations, contents, math, scroll steps)
figures/          one JS file per interactive figure (a custom HTML element)
assets/og/        share images for link previews
tools/            new-post.sh (start a post), md2post.py (post.md -> index.html), make-og.sh (share image)
.claude/skills/   md-to-post: the convert-and-check routine for Claude
```

Preview: `python3 -m http.server 4321`, then http://localhost:4321/<post-name>/.

## Starting and converting a post

```bash
tools/new-post.sh my-post "Title" "One-line subtitle" "Federated learning, Security"
python3 tools/md2post.py build my-post      # after every edit to my-post/post.md
```

The author writes in `my-post/post.md` (Markdown; the cheat sheet at its top lists what's supported: headings, math, footnotes `[^1]`, citations `[@key]`, notes, images, figure placeholders, `:::scroll` sections). The build fills the page, the homepage and README entries, and the share image from its front matter.

- Change text in `post.md`, never in the built `index.html`; the next build overwrites it.
- Read the `note:` lines the build prints and pass them on. Don't invent missing references.
- New posts start as drafts (`draft: true` in the front matter): previewable, but off the homepage and README. Deleting the line publishes on the next build.
- Dollar amounts are written `\$5`; a bare `$` starts math. Tables use the usual `| a | b |` pipe format.
- `embeddings/` is older and hand-written HTML (no post.md); edit it directly if asked.

## Interactive figures

- A post asks for one with a ```` ```figure name ```` block in post.md, describing it in words. Until `figures/name.js` exists, the page shows a "Figure to build" box.
- `figures/name.js` defines a custom element named exactly `name` (see `figures/embedding-lookup.js`).
- Its data goes in `my-post/name.json`; the build embeds it so readers can "view data".
- In a `:::scroll` section the paragraphs are steps 1, 2, 3…; the figure gets `step="1"` and so on. Style each with `:host([step="2"])`.
- Rebuild the post after adding the figure; the build loads its script.
- Check every step in the browser, on a wide screen and at phone width (375px).

## Don't, unless asked

- Change `style.css`, `site.js`, the homepage title or other posts while working on one post.
- Change colors: the homepage "Blog" and its marks stay blue; the yellow highlight is only for post titles.
- Add frameworks, build tools or dependencies.

## Before publishing

1. Preview the post; no console errors; check phone width.
2. Every citation resolves (no `[?]`), every footnote shows.
3. Commit one change per commit, with a short message (e.g. `Add federated averaging post`), then push.
