"""The Hub's custom_functions for its PhiloLogic 5 databases: each database's custom_functions/__init__.py imports from
here, so that hub_app.py can check at startup that every database resolves to this WSGIHandler."""

import functools
import os
import re
import sqlite3
import unicodedata
import urllib.parse

from philologic.Config import WEB_CONFIG_DEFAULTS, Config
from philologic.runtime import MetadataQuery
from philologic.runtime import generate_text_object as _generate_text_object
from philologic.runtime import generate_toc_object as _generate_toc_object
from philologic.runtime.QuerySyntax import quote_metadata_value
from philologic.runtime.sql_validation import validate_column
from philologic.runtime.WSGIHandler import WSGIHandler as _WSGIHandler

PASSAGES = "intertextual_hub.passages"
USER = "intertextual_hub.user"


class WSGIHandler(_WSGIHandler):
    def __init__(self, environ, config):
        super().__init__(environ, config)
        self.passages = environ.get(PASSAGES) or []
        if environ.get(USER):
            self.authenticated = True


# A date range (a<=>b) in a field the search form gives a date input but the database stores as text, as ap's div_date,
# which PhiloLogic would match word by word, finding nothing: the range becomes the OR of the stored values in it. This
# is done where the SQL is built, so that the reports, the search form and the hitlist cache keep the range as typed.
_RANGE = re.compile(r"\s*([^\s<]*)\s*<=>\s*(\S*)\s*")
_BOUND = re.compile(r"(\d+)(?:-(\d{1,2})(?:-(\d{1,2}))?)?")
_STORED = re.compile(r"\s*(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?"
                     r"(?:\s*(?:/|\bau\b)\s*(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})))?\s*")
_input_styles = {}
_stored_values = {}


def range_bound(text, start):
    """A range's first (start) or last day as (year, month, day), its missing parts filled as PhiloLogic fills them
    (-01-01, -12-31, month's end -31); an open end is unbounded. None if text is no date."""
    if not text:
        return (0, 0, 0) if start else (99999, 99, 99)
    match = _BOUND.fullmatch(text)
    if match is None:
        return None
    year, month, day = (int(part) if part else None for part in match.groups())
    if month is not None and not 1 <= month <= 12:
        return None
    return year, month or (1 if start else 12), day if day is not None else (1 if start else 31)


def stored_span(value):
    """The days a stored value covers, (first, last, vague), or None for no date. A span (1791-05-26/27, 1792-12-1/
    1792-12-10, 1793-05-17 au 1793-06-02) is in a range if any of its days is; a vague value, a year or a month with no
    day (1789, 1789-03-00), only if all of it is."""
    match = _STORED.fullmatch(value)
    if match is None:
        return None
    year, month, day, year2, month2, day2, last_day = (int(part) if part else None for part in match.groups())
    if not month:
        return (year, 1, 1), (year, 12, 31), True
    if month > 12:
        return None
    if not day:
        return (year, month, 1), (year, month, 31), True
    first = last = (year, month, day)
    if year2 is not None:
        last = max(first, (year2, month2, day2))
    elif last_day is not None:
        last = max(first, (year, month, last_day))
    return first, last, False


def expand_range(value, spans):
    """value, if a range, as the OR of the stored values (spans: their (span, value)) in it, or as one no value
    matches; any other value as it is."""
    match = _RANGE.fullmatch(value.replace('"', ""))
    if match is None:
        return value
    low, high = range_bound(match.group(1), True), range_bound(match.group(2), False)
    found = []
    if low is not None and high is not None:
        for (first, last, vague), stored in spans:
            if (low <= first and last <= high) if vague else (first <= high and last >= low):
                found.append(stored)
    return " | ".join(map(quote_metadata_value, found)) if found else quote_metadata_value(value)


def _range_fields(db):
    path = os.path.join(db.path, "web_config.cfg")
    try:
        stat = os.stat(path)
    except OSError:
        return set()
    cached = _input_styles.get(path)
    if cached is None or cached[0] != (stat.st_mtime_ns, stat.st_size):
        try:
            styles = Config(path, WEB_CONFIG_DEFAULTS)["metadata_input_style"]
        except Exception:
            styles = {}
        cached = _input_styles[path] = ((stat.st_mtime_ns, stat.st_size), {f for f, s in styles.items() if s == "date"})
    try:
        types, fields = db.locals["metadata_sql_types"], db.locals["metadata_fields"]
    except KeyError:
        return set()
    return {field for field in cached[1] if field in fields and types.get(field, "text") == "text"}


def _spans(db, column):
    path = os.path.join(db.path, "toms.db")
    mtime = os.stat(path).st_mtime_ns
    cached = _stored_values.get((path, column))
    if cached is None or cached[0] != mtime:
        column = validate_column(column, db)
        spans = []
        for row in db.dbh.execute(f"SELECT DISTINCT {column} FROM toms WHERE {column} IS NOT NULL"):
            span = stored_span(str(row[0]))
            if span is not None:
                spans.append((span, str(row[0])))
        cached = _stored_values[(path, column)] = (mtime, sorted(spans))
    return cached[1]


def _query_lowlevel(db, param_dict, sort_order, ascii_conversion):
    ranged = [c for c, values in param_dict.items() if isinstance(values, list) and any("<=>" in v for v in values)]
    if ranged:
        fields = _range_fields(db)
        param_dict = dict(param_dict)
        for column in fields.intersection(ranged):
            param_dict[column] = [expand_range(v, _spans(db, column)) if "<=>" in v else v for v in param_dict[column]]
    return _philologic_query_lowlevel(db, param_dict, sort_order, ascii_conversion)


_philologic_query_lowlevel = getattr(MetadataQuery.query_lowlevel, "philologic", MetadataQuery.query_lowlevel)
_query_lowlevel.philologic = _philologic_query_lowlevel
MetadataQuery.query_lowlevel = _query_lowlevel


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


def ap_date_link(when, root):
    # By ap's session date, a search form field: PhiloLogic 5's client drops id, which is not one, and finds every text.
    return "report=bibliography&method=proxy&div_date=" + _date_query(when, root)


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
        query = ap_date_link(opening.group(1), root).replace("&", "&amp;")
        out += [html[pos : opening.start()], f'<a href="/philologic/ap/query?{query}">',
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
