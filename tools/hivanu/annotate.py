# -*- coding: utf-8 -*-
"""علامت‌گذاری خودکار متن‌ها و تصاویر صفحه‌های هیوانو.

هر عنصر متنیِ خالص (h1…h4، p، li، a، span، button، td، strong، small) یک
`data-text` پایدار می‌گیرد و هر تصویر یک `data-media`. کلید از مسیر صفحه و
نوع عنصر و شمارهٔ ترتیب ساخته می‌شود، نه از متن؛ بنابراین ویرایش متن کلید را
عوض نمی‌کند.

متن‌های سربرگ و فوتر در همهٔ صفحه‌ها یکی‌اند؛ برای همین با پیشوند `global:`
علامت می‌خورند تا یک‌بار ویرایش شوند.
"""

import re
from html.parser import HTMLParser

TEXT_TAGS = {"h1", "h2", "h3", "h4", "p", "li", "a", "span", "button",
             "td", "th", "strong", "small", "figcaption", "blockquote", "label"}
VOID_TAGS = {"img", "br", "hr", "input", "meta", "link", "source", "area", "col", "embed", "track", "wbr"}
TEXT_RE = re.compile(r"[A-Za-z؀-ۿ]")
TAG_RE = re.compile(r"<[^>]*>")


class _Collector(HTMLParser):
    def __init__(self, html, page):
        super().__init__(convert_charrefs=False)
        self.html = html
        self.page = page
        self.line_starts = [0]
        for i, ch in enumerate(html):
            if ch == "\n":
                self.line_starts.append(i + 1)
        self.stack = []
        self.edits = []          # (position, attr_text)
        self.entries = []        # برای manifest
        self.counters = {}       # (scope, tag) -> n
        self.img_counters = {}

    # ── کمکی‌ها ──
    def _abs(self):
        line, col = self.getpos()
        return self.line_starts[line - 1] + col

    def _scope(self):
        for item in self.stack:
            if item["tag"] in ("header", "footer"):
                return "global"
        return self.page

    def _next(self, scope, tag):
        k = (scope, tag)
        self.counters[k] = self.counters.get(k, -1) + 1
        return self.counters[k]

    # ── رویدادها ──
    def handle_starttag(self, tag, attrs):
        start = self._abs()
        raw = self.get_starttag_text() or ""
        has_text = any(k == "data-text" for k, _ in attrs)
        has_media = any(k == "data-media" for k, _ in attrs)
        attr_names = {k for k, _ in attrs}

        existing_media = next((v for k, v in attrs if k == "data-media"), None)
        # قلاب تصویر روی هر عنصری (img یا span پس‌زمینه) در manifest ثبت می‌شود.
        if existing_media:
            self.entries.append({
                "key": existing_media, "page": self._scope(), "tag": tag,
                "kind": "media", "text": dict(attrs).get("src") or "",
            })

        if tag == "img" and not has_media:
            src = dict(attrs).get("src") or ""
            if src and "brand" not in src:
                scope = self._scope()
                n = self.img_counters.get(scope, -1) + 1
                self.img_counters[scope] = n
                key = f"{scope}:img:{n}"
                pos = start + 1 + len(tag)
                self.edits.append((pos, f' data-media="{key}"'))
                self.entries.append({
                    "key": key, "page": scope, "tag": "img",
                    "kind": "media", "text": src,
                })

        existing_text = next((v for k, v in attrs if k == "data-text"), None)
        if tag not in VOID_TAGS:
            self.stack.append({
                "tag": tag, "start": start, "raw": raw,
                "existing": existing_text,
                "eligible": tag in TEXT_TAGS and not has_text and "data-text" not in attr_names,
            })

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID_TAGS and self.stack:
            self.stack.pop()

    def handle_endtag(self, tag):
        # عنصرهای ناقص را نادیده بگیر
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i]["tag"] == tag:
                while len(self.stack) > i:
                    item = self.stack.pop()
                    self._maybe_annotate(item, self._abs())
                return

    def _maybe_annotate(self, item, end_pos):
        if item.get("existing"):
            raw = item["raw"]
            open_end = item["start"] + raw.find(">")
            inner = self.html[open_end + 1:end_pos]
            text = TAG_RE.sub("", inner).strip()
            if text:
                self.entries.append({
                    "key": item["existing"], "page": self._scope(), "tag": item["tag"],
                    "kind": "text", "text": text,
                })
            return
        if not item["eligible"]:
            return
        raw = item["raw"]
        if not raw:
            return
        open_end = item["start"] + raw.find(">")
        if open_end <= item["start"]:
            return
        inner = self.html[open_end + 1:end_pos]
        if not inner.strip() or "<" in inner:
            return
        text = TAG_RE.sub("", inner).strip()
        if not text or not TEXT_RE.search(text):
            return
        scope = self._scope()
        n = self._next(scope, item["tag"])
        key = f"{scope}:{item['tag']}:{n}"
        pos = item["start"] + 1 + len(item["tag"])
        self.edits.append((pos, f' data-text="{key}"'))
        self.entries.append({
            "key": key, "page": scope, "tag": item["tag"],
            "kind": "text", "text": text,
        })


def annotate(html, page):
    """HTML را با قلاب‌های data-text و data-media برمی‌گرداند و فهرست را می‌دهد."""
    c = _Collector(html, page)
    c.feed(html)
    c.close()
    # آخرین عنصرهای بازمانده
    while c.stack:
        item = c.stack.pop()
        c._maybe_annotate(item, len(html))

    out = html
    for pos, attr in sorted(c.edits, key=lambda x: x[0], reverse=True):
        out = out[:pos] + attr + out[pos:]
    return out, c.entries
