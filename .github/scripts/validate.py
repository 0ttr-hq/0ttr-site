#!/usr/bin/env python3
"""Validate 0ttr-site HTML, XML, JSON-LD, internal links, and BRIEF.md voice rules."""

from __future__ import annotations

import json
import os
import re
import sys
import urllib.parse
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE_ORIGIN = "https://0ttr.com"

VOID_ELEMENTS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
}

RAW_TEXT_ELEMENTS = {"script", "style"}

EM_DASH_RE = re.compile(r"\u2014|&mdash;|&#8212;|&#x2014;", re.IGNORECASE)
EMOJI_RE = re.compile(
    "["
    "\U0001F300-\U0001FAFF"
    "\U0001F1E0-\U0001F1FF"
    "\U00002600-\U000027BF"
    "\U0000231A-\U0000231B"
    "\U000023E9-\U000023F3"
    "\U000023F8-\U000023FA"
    "\U000025AA-\U000025AB"
    "\U000025B6\U000025C0"
    "\U000025FB-\U000025FE"
    "\U0000FE0F"
    "]"
)


class SiteHTMLParser(HTMLParser):
    def __init__(self, rel_path: str) -> None:
        super().__init__(convert_charrefs=True)
        self.rel_path = rel_path
        self.stack: list[tuple[str, int]] = []
        self.errors: list[str] = []
        self.ids: set[str] = set()
        self.links: list[tuple[str, str, int]] = []  # (attr, url, line)
        self.jsonld_blocks: list[tuple[int, str]] = []
        self._in_jsonld = False
        self._jsonld_line = 0
        self._jsonld_buf: list[str] = []
        self._in_title = False
        self.title_text: list[str] = []
        self.has_html_lang = False
        self.has_charset = False
        self.has_description = False
        self.has_canonical = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        line, _ = self.getpos()
        attr_map = {k.lower(): (v or "") for k, v in attrs}

        if tag == "html" and attr_map.get("lang", "").strip():
            self.has_html_lang = True

        if tag == "meta":
            if attr_map.get("charset", "").strip().lower() == "utf-8":
                self.has_charset = True
            if attr_map.get("name", "").strip().lower() == "description" and attr_map.get("content", "").strip():
                self.has_description = True
            prop = attr_map.get("property", "").strip().lower()
            name = attr_map.get("name", "").strip().lower()
            if prop in ("og:image", "og:url") or name == "twitter:image":
                content = attr_map.get("content", "").strip()
                if content.startswith(SITE_ORIGIN):
                    self.links.append((prop or name, content, line))

        if tag == "link":
            rel = attr_map.get("rel", "").strip().lower()
            href = attr_map.get("href", "").strip()
            if rel == "canonical" and href:
                self.has_canonical = True
            if href:
                self.links.append(("href", href, line))

        if tag in ("a", "area") and "href" in attr_map:
            self.links.append(("href", attr_map["href"].strip(), line))

        if tag in ("img", "script", "source", "iframe") and "src" in attr_map:
            self.links.append(("src", attr_map["src"].strip(), line))

        elem_id = attr_map.get("id", "").strip()
        if elem_id:
            if elem_id in self.ids:
                self.errors.append(f"{self.rel_path}:{line}: duplicate id '{elem_id}'")
            self.ids.add(elem_id)

        if tag == "script" and attr_map.get("type", "").strip().lower() == "application/ld+json":
            self._in_jsonld = True
            self._jsonld_line = line
            self._jsonld_buf = []

        if tag == "title":
            self._in_title = True

        if tag not in VOID_ELEMENTS:
            self.stack.append((tag, line))

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        self.handle_starttag(tag, attrs)
        if tag not in VOID_ELEMENTS and self.stack and self.stack[-1][0] == tag:
            self.stack.pop()

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        line, _ = self.getpos()
        if tag in VOID_ELEMENTS:
            return
        if tag == "script" and self._in_jsonld:
            self._in_jsonld = False
            self.jsonld_blocks.append((self._jsonld_line, "".join(self._jsonld_buf).strip()))
            self._jsonld_buf = []
        if tag == "title":
            self._in_title = False
        if not self.stack:
            self.errors.append(f"{self.rel_path}:{line}: unexpected closing </{tag}>")
            return
        open_tag, open_line = self.stack[-1]
        if open_tag == tag:
            self.stack.pop()
        else:
            self.errors.append(
                f"{self.rel_path}:{line}: mismatched closing </{tag}> (expected </{open_tag}> opened at line {open_line})"
            )
            for idx in range(len(self.stack) - 1, -1, -1):
                if self.stack[idx][0] == tag:
                    self.stack = self.stack[:idx]
                    break

    def handle_data(self, data: str) -> None:
        if self._in_jsonld:
            self._jsonld_buf.append(data)
        if self._in_title:
            self.title_text.append(data)

    def finish(self) -> None:
        for open_tag, open_line in reversed(self.stack):
            self.errors.append(f"{self.rel_path}:{open_line}: unclosed <{open_tag}>")
        if not self.has_html_lang:
            self.errors.append(f"{self.rel_path}: missing <html lang=\"...\">")
        if not self.has_charset:
            self.errors.append(f"{self.rel_path}: missing <meta charset=\"utf-8\">")
        if not "".join(self.title_text).strip():
            self.errors.append(f"{self.rel_path}: missing or empty <title>")
        if not self.has_description:
            self.errors.append(f"{self.rel_path}: missing <meta name=\"description\">")
        if not self.has_canonical:
            self.errors.append(f"{self.rel_path}: missing <link rel=\"canonical\">")


def resolve_local_target(source_file: Path, url: str) -> tuple[Path | None, str]:
    """Resolve an internal URL to a local Path and optional fragment."""
    if not url or url.startswith(("mailto:", "tel:", "javascript:", "data:")):
        return None, ""

    parsed = urllib.parse.urlsplit(url)
    fragment = parsed.fragment

    if parsed.scheme in ("http", "https"):
        if f"{parsed.scheme}://{parsed.netloc}" != SITE_ORIGIN:
            return None, ""
        url_path = parsed.path or "/"
        candidate_base = ROOT / url_path.lstrip("/")
    else:
        if not parsed.path:
            return source_file, fragment
        if parsed.path.startswith("/"):
            candidate_base = ROOT / parsed.path.lstrip("/")
        else:
            candidate_base = (source_file.parent / parsed.path).resolve()

    try:
        candidate_base.relative_to(ROOT.resolve())
    except ValueError:
        return candidate_base, fragment

    if candidate_base.is_dir():
        return candidate_base / "index.html", fragment
    if candidate_base.exists():
        return candidate_base, fragment
    # Cloudflare Pages clean URLs: /blog/slug -> /blog/slug.html
    html_candidate = candidate_base.with_suffix(".html")
    if html_candidate.exists():
        return html_candidate, fragment
    dir_index = candidate_base / "index.html"
    if dir_index.exists():
        return dir_index, fragment
    return candidate_base, fragment


def check_voice(files: list[Path]) -> list[str]:
    errors: list[str] = []
    for path in files:
        rel = path.relative_to(ROOT).as_posix()
        text = path.read_text(encoding="utf-8")
        for lineno, line in enumerate(text.splitlines(), start=1):
            m = EM_DASH_RE.search(line)
            if m:
                errors.append(f"{rel}:{lineno}: em-dash found ({m.group(0)!r}) violates BRIEF.md voice rules")
            e = EMOJI_RE.search(line)
            if e:
                errors.append(f"{rel}:{lineno}: emoji found (U+{ord(e.group(0)):04X}) violates BRIEF.md voice rules")
    return errors


def validate_jsonld(rel: str, blocks: list[tuple[int, str]], require_present: bool) -> list[str]:
    errors: list[str] = []
    if require_present and not blocks:
        errors.append(f"{rel}: missing <script type=\"application/ld+json\"> structured data")
        return errors

    for line, raw in blocks:
        try:
            data = json.loads(raw)
        except json.JSONDecodeError as exc:
            errors.append(f"{rel}:{line}: invalid JSON-LD: {exc}")
            continue

        items = data if isinstance(data, list) else [data]
        for item in items:
            if not isinstance(item, dict):
                errors.append(f"{rel}:{line}: JSON-LD entry must be a JSON object")
                continue
            if "@context" not in item:
                errors.append(f"{rel}:{line}: JSON-LD missing '@context'")
            if "@graph" in item:
                if not isinstance(item["@graph"], list) or not item["@graph"]:
                    errors.append(f"{rel}:{line}: JSON-LD '@graph' must be a non-empty array")
                else:
                    for node in item["@graph"]:
                        if not isinstance(node, dict) or "@type" not in node:
                            errors.append(f"{rel}:{line}: JSON-LD '@graph' entry missing '@type'")
            elif "@type" not in item:
                errors.append(f"{rel}:{line}: JSON-LD missing '@type'")
    return errors


def validate_xml_files() -> list[str]:
    errors: list[str] = []
    sitemap_path = ROOT / "sitemap.xml"
    feed_path = ROOT / "blog" / "feed.xml"

    for xml_path in sorted(ROOT.rglob("*.xml")):
        if ".git" in xml_path.parts or ".github" in xml_path.parts:
            continue
        rel = xml_path.relative_to(ROOT).as_posix()
        try:
            tree = ET.parse(xml_path)
            root = tree.getroot()
        except ET.ParseError as exc:
            errors.append(f"{rel}: XML parse error: {exc}")
            continue

        if xml_path == sitemap_path:
            if not root.tag.endswith("urlset"):
                errors.append(f"{rel}: expected <urlset> root element, got {root.tag}")
                continue
            urls = [el for el in root if el.tag.endswith("url")]
            if not urls:
                errors.append(f"{rel}: sitemap contains no <url> entries")
            for url_el in urls:
                loc_el = next((c for c in url_el if c.tag.endswith("loc")), None)
                loc_text = (loc_el.text or "").strip() if loc_el is not None else ""
                if not loc_text:
                    errors.append(f"{rel}: <url> missing <loc>")
                    continue
                loc = loc_text
                if not loc.startswith(f"{SITE_ORIGIN}/"):
                    errors.append(f"{rel}: sitemap <loc> must start with {SITE_ORIGIN}/: {loc}")
                    continue
                target, _ = resolve_local_target(xml_path, loc)
                if target is None or not target.exists():
                    errors.append(f"{rel}: sitemap <loc> target not found in repo: {loc}")

        if xml_path == feed_path:
            if root.tag != "rss":
                errors.append(f"{rel}: expected <rss> root element, got {root.tag}")
                continue
            channel = root.find("channel")
            if channel is None:
                errors.append(f"{rel}: RSS feed missing <channel>")
                continue
            for req in ("title", "link", "description"):
                el = channel.find(req)
                if el is None or not (el.text or "").strip():
                    errors.append(f"{rel}: RSS <channel> missing <{req}>")
            items = channel.findall("item")
            if not items:
                errors.append(f"{rel}: RSS <channel> has no <item> entries")
            for idx, item in enumerate(items, start=1):
                for req in ("title", "link", "guid", "pubDate", "description"):
                    el = item.find(req)
                    if el is None or not (el.text or "").strip():
                        errors.append(f"{rel}: RSS item #{idx} missing <{req}>")
                link_el = item.find("link")
                link_text = (link_el.text or "").strip() if link_el is not None else ""
                if link_text.startswith(SITE_ORIGIN):
                    target, _ = resolve_local_target(xml_path, link_text)
                    if target is None or not target.exists():
                        errors.append(f"{rel}: RSS item #{idx} link target not found: {link_text}")

    if not sitemap_path.exists():
        errors.append("sitemap.xml: file missing")
    if not feed_path.exists():
        errors.append("blog/feed.xml: file missing")
    return errors


def main() -> int:
    html_files = sorted(
        p for p in ROOT.rglob("*.html")
        if ".git" not in p.parts and ".github" not in p.parts and "_dist" not in p.parts
    )
    xml_files = sorted(
        p for p in ROOT.rglob("*.xml")
        if ".git" not in p.parts and ".github" not in p.parts and "_dist" not in p.parts
    )

    if not html_files:
        print("FAIL: no HTML files found", file=sys.stderr)
        return 1

    errors: list[str] = []
    parsed_by_path: dict[Path, SiteHTMLParser] = {}

    # 1. HTML + JSON-LD validation
    for html_path in html_files:
        rel = html_path.relative_to(ROOT).as_posix()
        raw = html_path.read_text(encoding="utf-8")
        if not raw.lstrip().lower().startswith("<!doctype html>"):
            errors.append(f"{rel}:1: missing <!doctype html> declaration")

        parser = SiteHTMLParser(rel)
        parser.feed(raw)
        parser.close()
        parser.finish()
        parsed_by_path[html_path.resolve()] = parser
        errors.extend(parser.errors)

        is_homepage = rel == "index.html"
        is_blog_post = rel.startswith("blog/") and rel != "blog/index.html"
        errors.extend(validate_jsonld(rel, parser.jsonld_blocks, require_present=(is_homepage or is_blog_post)))

    # 2. Internal link + fragment validation
    for html_path in html_files:
        rel = html_path.relative_to(ROOT).as_posix()
        parser = parsed_by_path[html_path.resolve()]
        for attr, url, line in parser.links:
            target, fragment = resolve_local_target(html_path, url)
            if target is None:
                continue
            if not target.exists():
                errors.append(f"{rel}:{line}: broken internal {attr}='{url}' (resolved to {target})")
                continue
            if fragment and target.suffix.lower() == ".html":
                target_parser = parsed_by_path.get(target.resolve())
                if target_parser is not None and fragment not in target_parser.ids:
                    errors.append(
                        f"{rel}:{line}: broken fragment {attr}='{url}' (id '{fragment}' not found in {target.relative_to(ROOT).as_posix()})"
                    )

    # 3. XML validation (sitemap.xml, blog/feed.xml)
    errors.extend(validate_xml_files())

    # 4. BRIEF.md voice check (zero em-dashes, zero emoji)
    errors.extend(check_voice(html_files + xml_files))

    if errors:
        print(f"Validation failed with {len(errors)} error(s):", file=sys.stderr)
        for err in errors:
            print(f"  - {err}", file=sys.stderr)
        return 1

    print(
        f"Validation passed: {len(html_files)} HTML file(s), {len(xml_files)} XML file(s), "
        f"JSON-LD, internal links, and BRIEF.md voice checks all clean."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
