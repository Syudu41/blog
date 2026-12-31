#!/usr/bin/env bash
# Starts a new post.
#
#   tools/new-post.sh my-post "Post title" "One-line subtitle" "Federated learning, Security"
#
# Creates my-post/post.md (you write here, in Markdown) and builds my-post/index.html from it,
# adds the post to the homepage and README lists, and makes its share image.
# After editing post.md, convert again with:  python3 tools/md2post.py build my-post
set -euo pipefail
[ "$#" -ge 3 ] || { echo 'usage: tools/new-post.sh my-post "Post title" "One-line subtitle" "Tag, Tag"' >&2; exit 1; }
cd "$(dirname "$0")/.."
python3 tools/md2post.py new "$1" "$2" "$3" "${4:-}"
echo
echo "Next: write in $1/post.md, then convert. Preview: http://localhost:4321/$1/"
