#!/usr/bin/env python3
"""Turns a post written in Markdown into the blog's HTML. No dependencies beyond Python 3.

    python3 tools/md2post.py new my-post "Title" "Subtitle" "Tag, Tag"   start a post
    python3 tools/md2post.py build my-post                               convert my-post/post.md

`build` writes my-post/index.html from _template/index.html, keeps the post's entries in
index.html and README.md in step with its front matter, and remakes its share image.
my-post/post.md is the source: edit it and build again; don't edit index.html by hand.
The Markdown it understands is listed in _template/post.md.
"""
import datetime
import html
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://syudu41.github.io/blog"
warnings = []


def warn(msg):
    warnings.append(msg)


# ---------------------------------------------------------------- front matter
def split_front_matter(text):
    m = re.match(r"---\n(.*?)\n---\n", text, re.S)
    if not m:
        sys.exit("post.md must start with a --- front matter block (title, subtitle, tags, date)")
    meta = {}
    for line in m.group(1).splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip().lower()] = v.strip()
    for key in ("title", "subtitle", "date"):
        if not meta.get(key):
            sys.exit(f"front matter is missing '{key}'")
    return meta, text[m.end():]


def long_date(d):
    return f"{d:%B} {d.day}, {d.year}"


def short_date(d):
    return f"{d:%b} {d.day}, {d.year}"


# ---------------------------------------------------------------- inline
def inline(text, notes, cited):
    """Markdown inline syntax -> HTML. Raw HTML tags pass through unchanged."""
    keep = []

    def stash(s):
        keep.append(s)
        return f"\x00{len(keep) - 1}\x00"

    text = re.sub(r"`([^`]+)`", lambda m: stash(f"<code>{html.escape(m.group(1))}</code>"), text)
    # \$ is a plain dollar sign. On its own in a <span>, the math renderer can't pair it with another $.
    text = text.replace("\\$", stash('<span class="dollar">$</span>'))
    # math is left for KaTeX in the browser; only escape what would break the HTML
    text = re.sub(r"\$\$(.+?)\$\$", lambda m: stash("$$" + html.escape(m.group(1), quote=False) + "$$"), text)
    def math(m):
        if re.match(r"\d[\d,.]*\s", m.group(1)):
            warn(f"'${m.group(1)}$' will show as math; for dollar amounts write \\$ (like \\$5)")
        return stash("$" + html.escape(m.group(1), quote=False) + "$")
    text = re.sub(r"(?<![\\$])\$(?!\s)([^$\n]+?)(?<!\s)\$", math, text)
    if "$" in text:
        snippet = text[text.index("$"):][:30]
        warn(f"a lone $ in '{snippet}…' can be read as math in the browser; for dollar amounts write \\$")
    text = re.sub(r"<[a-zA-Z/!][^>]*>", lambda m: stash(m.group(0)), text)   # raw HTML tags
    text = text.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

    def footnote(m):
        key = m.group(1)
        if key not in notes:
            warn(f"footnote [^{key}] has no text ([^{key}]: …)")
            return ""
        notes[key]["used"] = True
        return stash(f'<span class="footnote">{inline(notes[key]["text"], notes, cited)}</span>')

    def cite(m):
        keys = [k.strip().lstrip("@") for k in m.group(1).split(";")]
        out = []
        for k in keys:
            if k not in cited:
                cited.append(k)
            out.append(f'<a class="cite" href="#ref-{k}"></a>')
        return stash(" ".join(out))

    text = re.sub(r"\[\^([\w-]+)\]", footnote, text)
    text = re.sub(r"\[(@[\w-]+(?:\s*;\s*@[\w-]+)*)\]", cite, text)
    text = re.sub(r"!\[([^\]]*)\]\(([^)\s]+)\)", lambda m: stash(f'<img src="{m.group(2)}" alt="{html.escape(m.group(1))}">'), text)
    text = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", lambda m: f'<a href="{m.group(2)}">{m.group(1)}</a>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", text)
    text = re.sub(r"(?<!\w)_(?!\s)(.+?)(?<!\s)_(?!\w)", r"<em>\1</em>", text)
    while "\x00" in text:
        text = re.sub(r"\x00(\d+)\x00", lambda m: keep[int(m.group(1))], text)
    return text


# ---------------------------------------------------------------- figures
def figure_html(name, description, slug):
    """A built figure (figures/<name>.js exists) or a visible placeholder to build later."""
    if not re.fullmatch(r"[a-z][a-z0-9]*(-[a-z0-9]+)+", name):
        sys.exit(f"figure name '{name}' must be lowercase words joined by hyphens, like fedavg-round")
    if (ROOT / "figures" / f"{name}.js").exists():
        data = ROOT / slug / f"{name}.json"
        inner = ""
        if data.exists():
            try:
                json.loads(data.read_text())
            except json.JSONDecodeError as err:
                sys.exit(f"{slug}/{name}.json is not valid JSON (line {err.lineno}, column {err.colno}): {err.msg}")
            inner = f'\n<script type="application/json">{data.read_text().strip()}</script>\n'
        return f'<{name} step="1">{inner}</{name}>', True
    warn(f"figure '{name}' isn't built yet (placeholder shown); ask for figures/{name}.js")
    desc = "".join(f"<p>{html.escape(l)}</p>" for l in description.strip().splitlines() if l.strip())
    return f'<div class="fig-todo"><div class="fig-todo-label">Figure to build: {name}</div>{desc}</div>', False


# ---------------------------------------------------------------- blocks
def convert(body, slug):
    notes, refs, cited = {}, {}, []
    body = re.sub(r"<!--.*?-->", "", body, flags=re.S)   # author comments are dropped
    lines = []
    for line in body.split("\n"):           # footnote and reference definitions come out first
        m = re.match(r"\[\^([\w-]+)\]:\s*(.+)", line)
        r = re.match(r"\[@([\w-]+)\]:\s*(.+)", line)
        if m:
            notes[m.group(1)] = {"text": m.group(2), "used": False}
        elif r:
            refs[r.group(1)] = r.group(2)
        else:
            lines.append(line)

    out, figures, i = [], [], 0
    scroll = None   # {"figure": html, "steps": []} while inside :::scroll

    def emit(s):
        if scroll is not None:
            if not s.startswith("<p>"):
                sys.exit("inside :::scroll, only one figure block and plain paragraphs are allowed")
            scroll["steps"].append(s[3:-4])
        else:
            out.append(s)

    while i < len(lines):
        line = lines[i]
        stripped = line.strip()
        if not stripped:
            i += 1
            continue
        if stripped == ":::scroll":
            scroll = {"figure": None, "steps": []}
            i += 1
            continue
        if stripped == ":::" and scroll is not None:
            if scroll["figure"] is None:
                sys.exit(":::scroll needs a ```figure name``` block as its first item")
            steps = "\n".join(f'    <p class="step" data-fig-step="{n}">{p}</p>' for n, p in enumerate(scroll["steps"], 1))
            out.append(f'<section class="scrolly">\n  <div class="story">\n{steps}\n  </div>\n'
                       f'  <div class="pin">\n    <figure class="fig">{scroll["figure"]}</figure>\n  </div>\n</section>')
            scroll = None
            i += 1
            continue
        if stripped.startswith("```"):
            info = stripped[3:].strip()
            j = i + 1
            while j < len(lines) and not lines[j].strip().startswith("```"):
                j += 1
            content = "\n".join(lines[i + 1:j])
            i = j + 1
            if info.startswith("figure"):
                parts = info.split(None, 1)
                if len(parts) < 2:
                    sys.exit("a figure block needs a name: ```figure fedavg-round")
                fig, built = figure_html(parts[1].strip(), content, slug)
                if built:
                    figures.append(parts[1].strip())
                if scroll is not None:
                    if scroll["figure"] is not None:
                        sys.exit("one figure per :::scroll section")
                    scroll["figure"] = fig
                else:
                    out.append(f'<figure class="fig">{fig}</figure>')
            else:
                out.append(f"<pre><code>{html.escape(content)}</code></pre>")
            continue
        if stripped.startswith("$$"):
            j, block = i, []
            while j < len(lines):
                block.append(lines[j])
                if (j > i or stripped.count("$$") >= 2) and lines[j].strip().endswith("$$"):
                    break
                j += 1
            out.append("<p>" + html.escape("\n".join(block).strip(), quote=False) + "</p>")
            i = j + 1
            continue
        m = re.match(r"(#{2,3})\s+(.*)", stripped)
        if m:
            if scroll is not None:
                sys.exit("headings can't go inside :::scroll")
            level = len(m.group(1))
            out.append(f"<h{level}>{inline(m.group(2), notes, cited)}</h{level}>")
            i += 1
            continue
        if stripped.startswith("# "):
            sys.exit("use ## for section headings; the post title comes from the front matter")
        m = re.fullmatch(r'!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)', stripped)
        if m:
            alt, src, cap = m.groups()
            title = f' data-title="{html.escape(cap)}"' if cap else ""
            out.append(f'<figure class="fig"{title}><img src="{src}" alt="{html.escape(alt)}"></figure>')
            i += 1
            continue
        if stripped.startswith(">"):
            block = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                block.append(lines[i].strip()[1:].strip())
                i += 1
            text = " ".join(block)
            if re.match(r"\*\*Note:?\*\*:?\s*", text):
                text = re.sub(r"^\*\*Note:?\*\*:?\s*", "", text)
                out.append(f'<div class="note"><p>{inline(text, notes, cited)}</p></div>')
            else:
                out.append(f"<blockquote><p>{inline(text, notes, cited)}</p></blockquote>")
            continue
        if re.match(r"([-*]|\d+\.)\s", stripped):
            tag = "ol" if stripped[0].isdigit() else "ul"
            items = []
            while i < len(lines) and re.match(r"\s*([-*]|\d+\.)\s", lines[i]):
                items.append(re.sub(r"^\s*([-*]|\d+\.)\s+", "", lines[i]))
                i += 1
            out.append(f"<{tag}>" + "".join(f"<li>{inline(t, notes, cited)}</li>" for t in items) + f"</{tag}>")
            continue
        if stripped.startswith("|") and i + 1 < len(lines) and re.fullmatch(r"\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?", lines[i + 1].strip()):
            cells = lambda row: [c.strip() for c in row.strip().strip("|").split("|")]
            head = cells(lines[i])
            align = ["center" if c.startswith(":") and c.endswith(":") else "right" if c.endswith(":") else ""
                     for c in cells(lines[i + 1])]
            i += 2
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(cells(lines[i]))
                i += 1
            def row_html(row, tag):
                out_cells = []
                for n, c in enumerate(row):
                    a = align[n] if n < len(align) else ""
                    style = f' class="{a}"' if a else ""
                    out_cells.append(f"<{tag}{style}>{inline(c, notes, cited)}</{tag}>")
                return "<tr>" + "".join(out_cells) + "</tr>"
            if scroll is not None:
                sys.exit("tables can't go inside :::scroll")
            out.append('<div class="table-wrap"><table>\n<thead>' + row_html(head, "th") + "</thead>\n<tbody>\n"
                       + "\n".join(row_html(r, "td") for r in rows) + "\n</tbody>\n</table></div>")
            continue
        if stripped.startswith("<"):                      # a raw HTML block, up to the next blank line
            block = []
            while i < len(lines) and lines[i].strip():
                block.append(lines[i])
                i += 1
            out.append("\n".join(block))
            continue
        para = []
        while i < len(lines) and lines[i].strip() and not re.match(r"(#{1,3}\s|```|>|:::|\$\$|\||([-*]|\d+\.)\s)", lines[i].strip()):
            para.append(lines[i].strip())
            i += 1
        emit("<p>" + inline(" ".join(para), notes, cited) + "</p>")

    if scroll is not None:
        sys.exit(":::scroll is missing its closing :::")
    for k, n in notes.items():
        if not n["used"]:
            warn(f"footnote [^{k}] is defined but never used")
    if cited or refs:
        items = []
        for k in cited:
            if k not in refs:
                warn(f"citation [@{k}] has no entry ([@{k}]: Author. Title. Venue, year.)")
                continue
            items.append(f'    <li id="ref-{k}">{inline(refs[k], notes, [])}</li>')
        for k in refs:
            if k not in cited:
                warn(f"reference [@{k}] is listed but never cited")
                items.append(f'    <li id="ref-{k}">{inline(refs[k], notes, [])}</li>')
        if items:
            out.append('<section class="references">\n  <h2>References</h2>\n  <ol>\n' + "\n".join(items) + "\n  </ol>\n</section>")
    return "\n\n".join(out), figures


# ---------------------------------------------------------------- listings
def entry_html(slug, meta, number, d):
    return (f'    <li data-tags="{html.escape(meta.get("tags", ""))}">\n'
            f'      <span class="num">#{number}</span>\n'
            f'      <a href="{slug}/">{html.escape(meta["title"])}</a>\n'
            f'      <time datetime="{d.isoformat()}">{short_date(d)}</time>\n'
            f'      <span class="summary">{html.escape(meta["subtitle"])}</span>\n'
            f'    </li>\n')


def sync_listings(slug, meta, d, draft=False):
    index = ROOT / "index.html"
    home = index.read_text()
    found = re.search(rf'    <li[^>]*>\n      <span class="num">#(\d+)</span>\n      <a href="{re.escape(slug)}/">.*?</li>\n', home, re.S)
    if draft:                     # drafts stay off both lists
        if found:
            index.write_text(home.replace(found.group(0), ""))
        readme = ROOT / "README.md"
        text = readme.read_text()
        readme.write_text(re.sub(rf"^- \[.*\]\({re.escape(SITE)}/{re.escape(slug)}/\).*\n", "", text, flags=re.M))
        return
    if found:
        home = home.replace(found.group(0), entry_html(slug, meta, found.group(1), d))
    else:
        number = len(re.findall(r'<span class="num">#', home)) + 1
        marker = '<ol class="post-list">\n'
        home = home.replace(marker, marker + entry_html(slug, meta, number, d), 1)
    index.write_text(home)

    readme = ROOT / "README.md"
    text = readme.read_text()
    tags = meta.get("tags", "")
    line = f"- [{meta['title']}]({SITE}/{slug}/) · {short_date(d)}" + (f" · {tags}" if tags else "") + "\n"
    old = re.search(rf"^- \[.*\]\({re.escape(SITE)}/{re.escape(slug)}/\).*\n", text, re.M)
    marker = "tools/new-post.sh adds new posts below this line -->\n"
    if old:
        text = text.replace(old.group(0), line)
    elif marker in text:
        text = text.replace(marker, marker + line, 1)
    readme.write_text(text)


# ---------------------------------------------------------------- commands
def build(slug):
    src = ROOT / slug / "post.md"
    if not src.exists():
        sys.exit(f"{slug}/post.md not found")
    meta, body = split_front_matter(src.read_text())
    try:
        d = datetime.date.fromisoformat(meta["date"])
        upd = datetime.date.fromisoformat(meta["updated"]) if meta.get("updated") else None
    except ValueError:
        sys.exit("dates must look like 2027-01-31")
    meta["tags"] = ", ".join(t.strip() for t in meta.get("tags", "").split(",") if t.strip())
    draft = meta.get("draft", "").lower() in ("true", "yes")
    article, figures = convert(body, slug)

    page = (ROOT / "_template" / "index.html").read_text()
    # a draft keeps the noindex line (search engines skip it) and gets a "Draft" label
    page = "\n".join(l for l in page.split("\n") if "TEMPLATE-ONLY" not in l or (draft and "noindex" in l))
    fill = {
        "{{DRAFT}}": '<p class="draft-label">Draft · not listed on the blog yet</p>\n    ' if draft else "",
        "{{SLUG}}": slug,
        "{{TITLE}}": html.escape(meta["title"]),
        "{{SUBTITLE}}": html.escape(meta["subtitle"]),
        "{{TAGS}}": html.escape(meta["tags"]),
        "{{DATE}}": d.isoformat(),
        "{{DATE_LONG}}": long_date(d),
        "{{UPDATED}}": f' <span class="updated">· Updated <time datetime="{upd.isoformat()}">{long_date(upd)}</time></span>' if upd else "",
        "{{MODIFIED_META}}": f'<meta property="article:modified_time" content="{upd.isoformat()}">\n' if upd else "",
        "{{FIGURE_SCRIPTS}}": "".join(f'<script src="../figures/{f}.js" defer></script>\n' for f in figures),
        "{{ARTICLE}}": "\n".join("    " + l if l else l for l in article.split("\n")),
    }
    for k, v in fill.items():
        page = page.replace(k, v)
    left = re.findall(r"\{\{[A-Z_]+\}\}", page)
    if left:
        sys.exit(f"_template/index.html has unknown placeholders: {left}")
    (ROOT / slug / "index.html").write_text(page)
    sync_listings(slug, meta, d, draft)
    og = subprocess.run([str(ROOT / "tools" / "make-og.sh"), slug, meta["title"], meta["subtitle"]], cwd=ROOT, capture_output=True, text=True)
    if og.returncode:
        warn("share image not made: " + (og.stderr.strip() or "make-og.sh failed"))
    print(f"built {slug}/index.html" + (" (draft: not listed; remove 'draft: true' to publish)" if draft else ""))
    for w in warnings:
        print("  note:", w)


def new(slug, title, subtitle, tags):
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug):
        sys.exit(f"'{slug}': use lowercase letters, digits and hyphens, like federated-averaging")
    folder = ROOT / slug
    if folder.exists():
        sys.exit(f"{slug}/ already exists")
    starter = (ROOT / "_template" / "post.md").read_text()
    for k, v in {"{{TITLE}}": title, "{{SUBTITLE}}": subtitle, "{{TAGS}}": tags,
                 "{{DATE}}": datetime.date.today().isoformat()}.items():
        starter = starter.replace(k, v)
    folder.mkdir()
    (folder / "post.md").write_text(starter)
    print(f"created {slug}/post.md")
    build(slug)


if __name__ == "__main__":
    args = sys.argv[1:]
    if len(args) == 2 and args[0] == "build":
        build(args[1])
    elif len(args) in (4, 5) and args[0] == "new":
        new(*args[1:4], args[4] if len(args) == 5 else "")
    else:
        sys.exit(__doc__)
