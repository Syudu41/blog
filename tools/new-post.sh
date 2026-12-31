#!/usr/bin/env bash
# Starts a new post.
#
#   tools/new-post.sh my-post "Post title" "One-line subtitle" "Federated learning, Security"
#
# Creates my-post/index.html from _template/ with the title, subtitle, today's date and
# tags filled in, adds the post to the top of the lists in index.html and README.md, and makes its share
# image. Then open my-post/index.html and write inside <article>.
# Run it from the top folder of the blog.
set -euo pipefail

slug="${1:-}"; title="${2:-}"; subtitle="${3:-}"; tags="${4:-}"
if [ -z "$slug" ] || [ -z "$title" ] || [ -z "$subtitle" ]; then
  echo 'usage: tools/new-post.sh my-post "Post title" "One-line subtitle" "Tag, Tag"' >&2
  exit 1
fi

python3 - "$slug" "$title" "$subtitle" "$tags" <<'PY'
import datetime, html, pathlib, re, sys

slug, title, subtitle, tags = sys.argv[1:5]
if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", slug):
    sys.exit(f"'{slug}': use lowercase letters, digits and hyphens, like federated-averaging")
root = pathlib.Path(".")
if not (root / "_template" / "index.html").exists():
    sys.exit("run this from the top folder of the blog")
post = root / slug
if post.exists():
    sys.exit(f"{slug}/ already exists")

today = datetime.date.today()
tags = ", ".join(t.strip() for t in tags.split(",") if t.strip())
fill = {
    "{{SLUG}}": slug,
    "{{TITLE}}": html.escape(title),
    "{{SUBTITLE}}": html.escape(subtitle),
    "{{TAGS}}": html.escape(tags),
    "{{DATE}}": today.isoformat(),
    "{{DATE_LONG}}": f"{today:%B} {today.day}, {today.year}",
}

# 1. the post: template with every {{…}} filled, template-only lines dropped
page = (root / "_template" / "index.html").read_text()
page = "\n".join(l for l in page.split("\n") if "TEMPLATE-ONLY" not in l)
page = re.sub(r"<!-- Start a post with:.*?-->\n", "", page, flags=re.S)
for key, value in fill.items():
    page = page.replace(key, value)
left = re.findall(r"\{\{[A-Z_]+\}\}", page)
if left:
    sys.exit(f"template has unknown placeholders: {left}")
post.mkdir()
(post / "index.html").write_text(page)

# 2. the homepage: new entry at the top of the list, numbered after the others
index = root / "index.html"
home = index.read_text()
number = len(re.findall(r'<span class="num">#', home)) + 1
entry = f'''    <li data-tags="{html.escape(tags)}">
      <span class="num">#{number}</span>
      <a href="{slug}/">{html.escape(title)}</a>
      <time datetime="{today.isoformat()}">{today:%b} {today.day}, {today.year}</time>
      <span class="summary">{html.escape(subtitle)}</span>
    </li>
'''
marker = '<ol class="post-list">\n'
if marker not in home:
    sys.exit('index.html: could not find <ol class="post-list">')
index.write_text(home.replace(marker, marker + entry, 1))

# 3. the README's post list on GitHub
readme = root / "README.md"
text = readme.read_text()
line_marker = "tools/new-post.sh adds new posts below this line -->\n"
if line_marker in text:
    line = f"- [{title}](https://syudu41.github.io/blog/{slug}/) · {today:%b} {today.day}, {today.year}" + (f" · {tags}" if tags else "") + "\n"
    readme.write_text(text.replace(line_marker, line_marker + line, 1))
print(f"created {slug}/index.html and added #{number} to index.html and README.md")
PY

tools/make-og.sh "$slug" "$title" "$subtitle"
echo
echo "Next: write in $slug/index.html, preview at http://localhost:4321/$slug/"
