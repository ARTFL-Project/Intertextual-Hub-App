"""Text objects of the PhiloLogic 5 databases, read from their toms.db as PhiloLogic 4's HitWrapper read them: PhiloLogic
5's own package lives in another interpreter."""

import os
import sqlite3

LEVELS = 7


def _padded(ids):
    return " ".join(str(i) for i in (ids + [0] * LEVELS)[:LEVELS])


def _value(row, field):
    if row is None:
        return ""
    try:
        value = row[field]
    except (IndexError, KeyError):
        return ""
    if value is None or (field == "year" and value in (0, "0")):
        return ""
    return str(value)


class TextObject:
    def __init__(self, db_path, philo_id):
        self.db_path = db_path
        ids = [int(i) for i in str(philo_id).split()]
        with sqlite3.connect(f"file:{db_path}/data/toms.db?mode=ro&immutable=1", uri=True) as conn:
            conn.row_factory = sqlite3.Row
            self.row = self._row(conn, ids)
            if self.row is None:
                raise KeyError(f"no object {philo_id} in {db_path}")
            ids = [int(i) for i in self.row["philo_id"].split()]
            doc = self._row(conn, ids[:1])
            divs = [self._row(conn, ids[:n]) for n in (4, 3, 2)]
        self.philo_id = ids
        self.author = _value(doc, "author")
        self.title = _value(doc, "title")
        self.year = _value(doc, "year")
        self.filename = _value(doc, "filename")
        self.head = next((h for h in (_value(div, "head") for div in divs) if h), "")
        self.start_byte = int(self.row["start_byte"])
        self.end_byte = int(self.row["end_byte"])

    def values(self, fields):
        return {field: _value(self.row, field) for field in fields}

    @staticmethod
    def _row(conn, ids):
        return conn.execute("SELECT * FROM toms WHERE philo_id=? LIMIT 1", (_padded(ids),)).fetchone()

    def text(self):
        with open(os.path.join(self.db_path, "data", "TEXT", self.filename), "rb") as text_file:
            text_file.seek(self.start_byte)
            return text_file.read(self.end_byte - self.start_byte)
