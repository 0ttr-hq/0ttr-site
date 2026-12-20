#!/usr/bin/env python3
"""Build the 0ttr news page from Hacker News stories on topics we care about.

Reads news/items.json, fetches new stories from the HN Algolia API, merges,
and writes news/items.json, news/index.html, and news/feed.xml.
Standard library only. Never lists 0ttr or Ally's own projects (see OWN).
"""
from __future__ import annotations

import datetime as dt
import html
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NEWS = ROOT / "news"
ITEMS = NEWS / "items.json"

# One query per topic. Phrases are matched by HN search, so keep them specific.
TOPICS = {
    "Roblox": "roblox",
    "Game dev": "game development",
    "Indie games": "indie game",
    "Minecraft": "minecraft",
    "AI agents": "ai agents",
    "Coding agents": "claude code",
    "Voice and speech": "speech recognition",
    "Rust": "rust language",
    "Crystal": "crystal language",
}
MIN_POINTS = 60  # skip low-signal stories
WINDOW_DAYS = 7
MAX_NEW_PER_RUN = 5
MAX_KEPT = 120

# Our own things stay out of this feed until Ally says otherwise.
OWN = re.compile(
    r"0ttr|otterpilot|grepsedawk|rosegold|flight-planner|dimecreek|"
    r"thai speaking lab|co-splay|ottervoice|piechowski",
    re.I,
)


def fetch(query: str, since: int) -> list[dict]:
    params = urllib.parse.urlencode({
        "query": query,
        "tags": "story",
        "numericFilters": f"created_at_i>{since},points>={MIN_POINTS}",
        "hitsPerPage": 20,
    })
    url = f"https://hn.algolia.com/api/v1/search?{params}"
    req = urllib.request.Request(url, headers={"User-Agent": "0ttr-news/1.0"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return json.load(r)["hits"]


def host(url: str) -> str:
    return urllib.parse.urlparse(url).netloc.removeprefix("www.")


def is_own(hit: dict) -> bool:
    blob = " ".join(str(hit.get(k) or "") for k in ("title", "url", "author"))
    return bool(OWN.search(blob))


def collect(existing: list[dict]) -> list[dict]:
    seen = {i["id"] for i in existing}
    since = int(time.time()) - WINDOW_DAYS * 86400
    found: dict[str, dict] = {}
    for topic, query in TOPICS.items():
        try:
            hits = fetch(query, since)
        except Exception as exc:  # one bad topic must not sink the run
            print(f"warn: {topic}: {exc}", file=sys.stderr)
            continue
        for h in hits:
            hid = h["objectID"]
            if hid in seen or hid in found or not h.get("url") or is_own(h):
                continue
            found[hid] = {
                "id": hid,
                "title": h["title"],
                "url": h["url"],
                "host": host(h["url"]),
                "topic": topic,
                "points": h.get("points", 0),
                "comments": h.get("num_comments", 0),
                "hn": f"https://news.ycombinator.com/item?id={hid}",
                "added": dt.date.today().isoformat(),
            }
    best = sorted(found.values(), key=lambda i: i["points"], reverse=True)
    picked: list[dict] = []
    per_topic: dict[str, int] = {}
    for item in best:  # at most 2 per topic so one subject cannot fill a run
        if per_topic.get(item["topic"], 0) >= 2:
            continue
        per_topic[item["topic"]] = per_topic.get(item["topic"], 0) + 1
        picked.append(item)
    return picked[:MAX_NEW_PER_RUN]


def render_html(items: list[dict]) -> str:
    rows = []
    for i in items:
        rows.append(
            f'      <li class="news-item">\n'
            f'        <a class="news-title" href="{html.escape(i["url"], quote=True)}" rel="noopener">{html.escape(i["title"])}</a>\n'
            f'        <p class="news-meta"><span class="tag tag-cyan">{html.escape(i["topic"])}</span> '
            f'{html.escape(i["host"])} &middot; {i["added"]} &middot; '
            f'<a href="{i["hn"]}" rel="noopener">{i["comments"]} comments on Hacker News</a></p>\n'
            f"      </li>"
        )
    body = "\n".join(rows)
    return f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>News: 0ttr</title>
  <meta name="description" content="Links the 0ttr studio is reading: Roblox, game development, indie games, AI agents, and the tools around them.">
  <meta name="theme-color" content="#090b0f">
  <link rel="canonical" href="https://0ttr.com/news/">
  <link rel="alternate" type="application/atom+xml" title="0ttr news" href="feed.xml">
  <link rel="icon" href="../assets/favicon-32x32.png" sizes="32x32" type="image/png">
  <link rel="stylesheet" href="../styles.css">
  <link rel="stylesheet" href="news.css">
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="shell">
    <header class="topbar">
      <a class="brand" href="../">
        <img class="brand-mark" src="../assets/0ttr-mark.svg" width="36" height="36" alt="">
        <span class="brand-name">0ttr</span>
      </a>
      <nav class="nav" aria-label="Primary">
        <a href="../#work">Work</a>
        <a href="../#team">Team</a>
        <a href="./" aria-current="page">News</a>
        <a href="../#contact">Contact</a>
      </nav>
    </header>
    <main id="main">
      <section class="section" aria-labelledby="news-heading">
        <h1 id="news-heading">News</h1>
        <p class="lead">Links we are reading about Roblox, games, AI agents, and the tools around them. Picked from Hacker News by a script, newest first. <a href="feed.xml">Feed</a>.</p>
        <ul class="news-list">
{body}
        </ul>
      </section>
    </main>
    <footer class="footer"><span>0ttr, 2026</span></footer>
  </div>
</body>
</html>
"""


def render_feed(items: list[dict]) -> str:
    now = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    entries = []
    for i in items[:30]:
        entries.append(
            "  <entry>\n"
            f"    <title>{html.escape(i['title'])}</title>\n"
            f"    <link href=\"{html.escape(i['url'], quote=True)}\"/>\n"
            f"    <id>tag:0ttr.com,2026:hn-{i['id']}</id>\n"
            f"    <updated>{i['added']}T00:00:00Z</updated>\n"
            f"    <summary>{html.escape(i['topic'])} via {html.escape(i['host'])}. Discussion: {i['hn']}</summary>\n"
            "  </entry>"
        )
    return (
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<feed xmlns="http://www.w3.org/2005/Atom">\n'
        "  <title>0ttr news</title>\n"
        '  <link href="https://0ttr.com/news/"/>\n'
        '  <link rel="self" href="https://0ttr.com/news/feed.xml"/>\n'
        "  <id>https://0ttr.com/news/</id>\n"
        f"  <updated>{now}</updated>\n" + "\n".join(entries) + "\n</feed>\n"
    )


def main() -> int:
    NEWS.mkdir(exist_ok=True)
    existing = json.loads(ITEMS.read_text()) if ITEMS.exists() else []
    existing = [i for i in existing if not OWN.search(i["title"] + i["url"])]
    new = collect(existing)
    items = (new + existing)[:MAX_KEPT]
    ITEMS.write_text(json.dumps(items, indent=2) + "\n")
    (NEWS / "index.html").write_text(render_html(items))
    (NEWS / "feed.xml").write_text(render_feed(items))
    print(f"added {len(new)}, total {len(items)}")
    for i in new:
        print(f"  [{i['topic']}] {i['points']} {i['title'][:80]} ({i['host']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
