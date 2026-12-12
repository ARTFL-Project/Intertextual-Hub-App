"""Pairs whose passages row is missing, without a database. From the repository root:
    python3 -m unittest discover -s api/tests
"""
import importlib.util
import os
import sys
import types
import unittest

ALIGNMENT = [{"passageid": "p1", "source_start_byte": "10", "source_end_byte": "20"}]
PASSAGE = {
    "passageid": "p1",
    **{f"{side}_{part}": "" for side in ("source", "target") for part in ("context_before", "passage", "context_after")},
    "source_passage": "a",
}


class FakeCursor:
    def __init__(self, tables):
        self.tables = tables
        self.row = None

    def execute(self, sql, params):
        table = sql.split(" FROM ")[1].split()[0]
        self.row = self.tables.get(table, {}).get(params[0])

    def fetchone(self):
        return self.row


class FakeConnection:
    def __init__(self, tables):
        self.tables = tables

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def cursor(self):
        return FakeCursor(self.tables)


def load_alignments(tables):
    config = types.ModuleType("config")
    config.DB_CONFIG = {
        "database_user": "",
        "database_name": "",
        "database_password": "",
        "alignments_table": "alignments",
        "passages_table": "passages",
        "philo_dbs": {},
        "group_by_doc": False,
    }
    psycopg2 = types.ModuleType("psycopg2")
    psycopg2.extras = types.ModuleType("psycopg2.extras")
    psycopg2.connect = lambda **kwargs: FakeConnection(tables)
    folder = os.path.join(os.path.dirname(__file__), "..", "aligner")
    package = types.ModuleType("aligner_under_test")
    package.__path__ = [folder]
    names = ("config", "psycopg2", "psycopg2.extras", "aligner_under_test", "aligner_under_test.passage_groups")
    saved = {name: sys.modules.get(name) for name in names}
    sys.modules.update({"config": config, "psycopg2": psycopg2, "psycopg2.extras": psycopg2.extras, "aligner_under_test": package})
    try:
        spec = importlib.util.spec_from_file_location("aligner_under_test.alignments", os.path.join(folder, "alignments.py"))
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
    finally:
        for name, value in saved.items():
            if value is None:
                sys.modules.pop(name, None)
            else:
                sys.modules[name] = value
    return module


class MissingPassages(unittest.TestCase):
    def setUp(self):
        self.tables = {"alignments": {"both": (ALIGNMENT,), "orphan": (ALIGNMENT,)}, "passages": {"both": ([PASSAGE],)}}
        self.alignments = load_alignments(self.tables)

    def test_get_passages(self):
        self.assertEqual(self.alignments.get_passages("both")[0]["source_passage"], "a")
        self.assertIsNone(self.alignments.get_passages("orphan"))
        self.assertIsNone(self.alignments.get_passages("unknown"))

    def test_get_passage(self):
        self.assertIsNone(self.alignments.get_passage("orphan", 10, "source"))
        self.assertIsNone(self.alignments.get_passage("unknown", 10, "source"))

    def test_get_passages_by_pairids_and_passageids(self):
        found = self.alignments.get_passages_by_pairids_and_passageids(["orphan", "both"], ["p1", "p1"])
        self.assertEqual(found, [PASSAGE])


if __name__ == "__main__":
    unittest.main()
