---
name: md-to-post
description: Converts a blog post written in Markdown (<post>/post.md) into the blog's HTML, checks it in the browser, and builds any figure the post marks as a placeholder. Use when the author says "convert", "build" or "publish" a post, starts a new post, or asks for a figure from a ```figure block.
---

# md-to-post

The author writes each post in `<post>/post.md`. That file is the source; `<post>/index.html` is generated from it. Read `AGENTS.md` first: the words are the author's.

## Start a post

```bash
tools/new-post.sh <post> "Title" "Subtitle" "Tag, Tag"
```

`<post>` is lowercase words joined by hyphens. This creates `<post>/post.md` (with a cheat sheet of the Markdown it understands) and builds the page. New posts start with `draft: true`: they preview normally but stay off the homepage and README, and search engines skip them. To publish, delete that line, set `date:` to the publish day, and convert again.

## Convert a post

1. Run `python3 tools/md2post.py build <post>`. It writes `<post>/index.html`, updates the post's entries in `index.html` and `README.md`, and remakes the share image.
2. Read every `note:` it prints. Unused footnotes, missing reference entries, unbuilt figures and lone `$` signs (dollar amounts must be written `\$5`) are reported there; tell the author about each one. Never fill in a missing reference yourself. If it stops with an error (such as a figure's `.json` that isn't valid JSON), report the file and line.
3. Check it in the browser: start the `blog` preview from `.claude/launch.json` (or `python3 -m http.server 4321`) and open `http://localhost:4321/<post>/`. Look for console errors, `[?]` citations, math that didn't render, and check a phone width (375px).
4. Report what changed and anything left to do. Don't commit unless asked; when asked, one commit per change with a short message.

If the author wants a text change, edit `post.md` and convert again. Never hand-edit the text in `index.html`: the next build overwrites it.

## Build a figure the post asks for

A placeholder in `post.md` looks like:

````markdown
```figure fedavg-round
What it shows, and what changes at each step.
```
````

Until `figures/fedavg-round.js` exists, the page shows a dashed "Figure to build" box. When the author asks for it:

1. Read the description, and the paragraphs around it. Inside a `:::scroll` section, each paragraph is one step, numbered 1, 2, 3… in order.
2. Write `figures/<name>.js` defining a custom element named exactly `<name>` (see `figures/embedding-lookup.js` for the style). It gets `step="1"`, `step="2"`, … from the scroll section; style each state with `:host([step="2"])` or react in `attributeChangedCallback`. Text in figures uses `var(--fig-text)`, numbers and data `var(--mono)`.
3. Put the figure's numbers in `<post>/<name>.json` when it has data. The converter embeds it, and readers get "view data". Use the author's numbers; if there are none, ask, or label them as made up in the post.
4. Convert again (the converter now includes the figure and its script), then check every step in the browser, wide and at 375px.
5. Ask before changing the description's meaning; build what it says.
