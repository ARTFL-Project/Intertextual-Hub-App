"""The Hub's custom_functions for its PhiloLogic 5 databases: each database's custom_functions/__init__.py imports from
here, so that hub_app.py can check at startup that every database resolves to this WSGIHandler."""

import functools
import os
import re
import sqlite3
import unicodedata
import urllib.parse

from philologic.runtime import generate_text_object as _generate_text_object
from philologic.runtime import generate_toc_object as _generate_toc_object
from philologic.runtime.WSGIHandler import WSGIHandler as _WSGIHandler

PASSAGES = "intertextual_hub.passages"
USER = "intertextual_hub.user"


class WSGIHandler(_WSGIHandler):
    def __init__(self, environ, config):
        super().__init__(environ, config)
        self.passages = environ.get(PASSAGES) or []
        if environ.get(USER):
            self.authenticated = True


_DATE_OPEN = re.compile(r'<span\b(?=[^>]*\bclass="xml-date")(?=[^>]*\bwhen="([^"]*-[^"]*-[^"]*)")[^>]*>')
_SPAN = re.compile(r"<span\b[^>]*>|</span>")


@functools.lru_cache(maxsize=4)
def _ap_ids(root):
    try:
        with open(os.path.join(root, "ap", "data", "frequencies", "id_frequencies"), encoding="utf8") as f:
            return tuple(line.rstrip("\n").rsplit("\t", 1)[0] for line in f if line.strip())
    except OSError:
        return ()


def _plain(value):
    return "".join(c for c in unicodedata.normalize("NFKD", value.lower()) if not unicodedata.combining(c))


@functools.lru_cache(maxsize=8192)
def _date_query(when, root):
    # PhiloLogic 4.6 linked id=1789.07.14 and matched it as egrep -wi, a dot for any character; PhiloLogic 5 takes the
    # value as it is, so the link names the ap ids 4.6 matched.
    parts = when.split("-")[:3]
    pattern = re.compile(r"(?<!\w)" + ".".join(re.escape(p) for p in _plain(".".join(parts)).split(".")) + r"(?!\w)")
    matches = [value for value in _ap_ids(root) if pattern.search(_plain(value))]
    query = " | ".join(f'"{value}"' for value in matches) if matches else f'"{"-".join(parts)}"'
    return urllib.parse.quote(query, safe="")


def _link_dates(html, root):
    out, pos = [], 0
    for opening in _DATE_OPEN.finditer(html):
        if opening.start() < pos:
            continue
        depth, close = 1, None
        for tag in _SPAN.finditer(html, opening.end()):
            depth += -1 if tag.group(0) == "</span>" else 1
            if depth == 0:
                close = tag
                break
        if close is None:
            continue
        day = _date_query(opening.group(1), root)
        out += [html[pos : opening.start()], f'<a href="/philologic/ap/query?report=bibliography&amp;method=proxy&amp;id={day}">',
                html[opening.end() : close.start()], "</a>"]
        pos = close.end()
    out.append(html[pos:])
    return "".join(out)


def revlawallhub_text_object(request, config, note=False):
    text_object = _generate_text_object(request, config, note=note)
    if isinstance(text_object.get("text"), str):
        text_object["text"] = _link_dates(text_object["text"], os.path.dirname(config.db_path.rstrip("/")))
    return text_object


def revlawallhub_toc_object(request, config):
    toc_object = _generate_toc_object(request, config)
    with sqlite3.connect(f"file:{config.db_path}/data/toms.db?mode=ro&immutable=1", uri=True) as conn:
        conn.row_factory = sqlite3.Row
        for entry in toc_object.get("toc", []):
            ids = entry["philo_id"].split()
            row = conn.execute("SELECT * FROM toms WHERE philo_id=?", (" ".join((ids + ["0"] * 7)[:7]),)).fetchone()
            if row is None:
                continue
            values = {key: row[key] or "" for key in ("philo_name", "div_date", "div_revdate") if key in row.keys()}
            if values.get("philo_name") == "front":
                entry["label"] = "Page de titre"
            shown = values.get("div_date", "")
            if values.get("div_revdate"):
                shown = f"{values['div_revdate']} / {shown}"
            if shown:
                entry["label"] = f"{entry['label']} {{{shown}}}"
    return toc_object
