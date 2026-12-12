"""Text reuse search pages in a fixed order, without a database. From the repository root:
    python3 -m unittest discover -s api/tests
"""
import unittest

from test_missing_passages import load_alignments


class RecordingCursor:
    def __init__(self, log):
        self.log = log

    def execute(self, sql, params):
        self.log.append((sql, list(params)))

    def fetchone(self):
        return (0,)

    def __iter__(self):
        return iter(())


class RecordingConnection:
    def __init__(self, log):
        self.log = log

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def cursor(self, **kwargs):
        return RecordingCursor(self.log)


class SearchOrder(unittest.TestCase):
    def test_pages_are_ordered_by_dates_then_pairid(self):
        alignments = load_alignments({})
        log = []
        alignments.psycopg2.connect = lambda **kwargs: RecordingConnection(log)
        alignments.psycopg2.extras.DictCursor = object
        result = alignments.search_alignments(start="50", source_author="Voltaire")
        self.assertEqual(result, {"count": 0, "results": []})
        sql, params = log[0]
        self.assertTrue(sql.endswith("ORDER BY source_date, target_date, pairid OFFSET %s LIMIT 50"), sql)
        self.assertEqual(params[-1], 50)


if __name__ == "__main__":
    unittest.main()
