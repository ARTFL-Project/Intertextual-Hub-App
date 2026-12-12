"""hub_custom's date ranges. Run with PhiloLogic 5's interpreter (in the image):
    /var/lib/philologic5/philologic_env/bin/python3 -m unittest discover -s deploy/philologic5/tests
"""
import os
import sqlite3
import sys
import tempfile
import types
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import hub_custom  # noqa: E402
from hub_custom import expand_range, range_bound, stored_span  # noqa: E402
from philologic.Config import DB_LOCALS_DEFAULTS, Config  # noqa: E402
from philologic.runtime import MetadataQuery  # noqa: E402

AP_ODD = {
    "1793-05-6": ((1793, 5, 6), (1793, 5, 6), False),
    "1789-3-28": ((1789, 3, 28), (1789, 3, 28), False),
    "1791-05-26/27": ((1791, 5, 26), (1791, 5, 27), False),
    "1793-03-9/30": ((1793, 3, 9), (1793, 3, 30), False),
    "1792-12-1/1792-12-10": ((1792, 12, 1), (1792, 12, 10), False),
    "1793-02-19/1793-03-08": ((1793, 2, 19), (1793, 3, 8), False),
    "1793-05-17 au 1793-06-02": ((1793, 5, 17), (1793, 6, 2), False),
    "1259-08-00": ((1259, 8, 1), (1259, 8, 31), True),
    "1789": ((1789, 1, 1), (1789, 12, 31), True),
    "1791-12-10": ((1791, 12, 10), (1791, 12, 10), False),
}


def spans(*values):
    return sorted((stored_span(v), v) for v in values if stored_span(v))


class Parsing(unittest.TestCase):
    def test_bounds(self):
        self.assertEqual(range_bound("1791", True), (1791, 1, 1))
        self.assertEqual(range_bound("1791", False), (1791, 12, 31))
        self.assertEqual(range_bound("1791-02", False), (1791, 2, 31))
        self.assertEqual(range_bound("1791-2-3", True), (1791, 2, 3))
        self.assertEqual(range_bound("", True), (0, 0, 0))
        self.assertEqual(range_bound("", False), (99999, 99, 99))
        for bad in ("1791-13", "1791.12.10", "x", "1791-12-10-1"):
            self.assertIsNone(range_bound(bad, True), bad)

    def test_stored_values(self):
        for value, span in AP_ODD.items():
            self.assertEqual(stored_span(value), span, value)
        for none in ("", "s.d.", "1789-13-01", "an II"):
            self.assertIsNone(stored_span(none), none)


class Expansion(unittest.TestCase):
    STORED = spans(*AP_ODD, "1791-12-1", "1791-12-31", "1792-01-01", "1789-07-14", 'say "when"', "1790-05-02")

    def values(self, query):
        expanded = expand_range(query, self.STORED)
        return sorted(token[1:-1] for token in expanded.split(" | "))

    def test_closed_ranges(self):
        self.assertEqual(self.values("1791-12-01<=>1791-12-31"), ["1791-12-1", "1791-12-10", "1791-12-31"])
        self.assertEqual(self.values("1791-12<=>1791-12"), ["1791-12-1", "1791-12-10", "1791-12-31"])
        self.assertEqual(self.values("1791-05-27<=>1791-05-27"), ["1791-05-26/27"])
        self.assertEqual(self.values("1793-06-01<=>1793-06-30"), ["1793-05-17 au 1793-06-02"])
        self.assertEqual(self.values("1793-03-20 <=> 1793-03-21"), ["1793-03-9/30"])

    def test_vague_values_only_whole(self):
        self.assertNotIn("1789", self.values("1789-07-01<=>1789-07-31"))
        self.assertIn("1789", self.values("1789<=>1790"))
        self.assertIn("1259-08-00", self.values("1259-08<=>1259-08"))
        self.assertNotIn("1259-08-00", self.values("1259-08-05<=>1259-08-06"))

    def test_open_ranges(self):
        self.assertEqual(self.values("1792-01-01<=>"), ["1792-01-01", "1792-12-1/1792-12-10", "1793-02-19/1793-03-08",
                                                        "1793-03-9/30", "1793-05-17 au 1793-06-02", "1793-05-6"])
        self.assertEqual(self.values("<=>1259-12-31"), ["1259-08-00"])

    def test_nothing_in_range_matches_nothing(self):
        for query in ("1800<=>1801", "1791-12-31<=>1791-12-01", "x<=>1791", "1791-13<=>1792"):
            self.assertEqual(expand_range(query, self.STORED), '"%s"' % query, query)

    def test_other_values_untouched(self):
        for value in ("1791-12-10", "1791-12", "1789", '"1789"', "1789 | 1790", "1789<=>1790 | 1792"):
            self.assertEqual(expand_range(value, self.STORED), value)

    def test_quoting(self):
        self.assertEqual(expand_range("1793-06-02<=>1793-06-02", self.STORED), '"1793-05-17 au 1793-06-02"')
        self.assertEqual(self.values('"1791-12-31"<=>"1792-01-01"'), ["1791-12-31", "1792-01-01"])
        self.assertEqual(expand_range('1800<=>"1801"', self.STORED), '"1800<=>""1801"""')


class Database(unittest.TestCase):
    """The rewrite where PhiloLogic builds its SQL, on a toms table of a few objects."""

    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.data = os.path.join(self.dir.name, "data") + "/"
        os.mkdir(self.data)
        self.toms = os.path.join(self.data, "toms.db")
        conn = sqlite3.connect(self.toms)
        conn.execute("CREATE TABLE toms (philo_id text, philo_type text, div_date text, year int)")
        rows = [("1 1 0 0 0 0 0", "1791-12-10"), ("1 2 0 0 0 0 0", "1791-12-1"), ("1 3 0 0 0 0 0", "1793-05-17 au 1793-06-02"),
                ("1 4 0 0 0 0 0", "1789"), ("1 5 0 0 0 0 0", None)]
        conn.executemany("INSERT INTO toms VALUES (?, 'div1', ?, 1791)", rows)
        conn.commit()
        conn.close()
        self.write_locals("text")
        self.write_config("date")

    def tearDown(self):
        self.dir.cleanup()

    def write_locals(self, sql_type):
        with open(self.data + "db.locals.py", "w") as f:
            f.write(f"metadata_fields = ['div_date', 'year']\nmetadata_sql_types = {{'div_date': '{sql_type}', 'year': 'int'}}\n")

    def write_config(self, style, bump=0):
        path = self.data + "web_config.cfg"
        with open(path, "w") as f:
            f.write(f"metadata_input_style = {{'div_date': '{style}', 'year': 'text'}}\n")
        if bump:
            os.utime(path, ns=(os.stat(path).st_atime_ns, os.stat(path).st_mtime_ns + bump))

    def db(self):
        conn = sqlite3.connect(self.toms)
        conn.row_factory = sqlite3.Row
        return types.SimpleNamespace(path=self.data, locals=Config(self.data + "db.locals.py", DB_LOCALS_DEFAULTS), dbh=conn)

    def ids(self, value, field="div_date"):
        rows = MetadataQuery.query_lowlevel(self.db(), {field: [value]}, None, True)
        return [row["philo_id"].split()[1] for row in rows]

    def given(self, value):
        seen = []
        original = hub_custom._philologic_query_lowlevel
        hub_custom._philologic_query_lowlevel = lambda db, params, *rest: seen.append(params) or []
        try:
            MetadataQuery.query_lowlevel(self.db(), {"div_date": [value], "philo_type": ['"div1"']}, None, True)
        finally:
            hub_custom._philologic_query_lowlevel = original
        return seen[0]["div_date"][0]

    def test_ranges_select_the_stored_values_in_them(self):
        self.assertEqual(self.ids("1791-12-01<=>1791-12-31"), ["1", "2"])
        self.assertEqual(self.ids("1793-06<=>"), ["3"])
        self.assertEqual(self.ids("1789<=>1789"), ["4"])
        self.assertEqual(self.ids("1795<=>1796"), [])
        self.assertEqual(self.ids('1795<=>"1796"'), [])
        self.assertEqual(self.ids("1791-12-10<=>1791-12-01"), [])

    def test_exact_month_and_year_pass_through(self):
        for value in ("1791-12-10", "1791-12", "1791", "1791-12-10 | 1789"):
            self.assertEqual(self.given(value), value)

    def test_only_a_date_input_on_a_text_field(self):
        self.assertNotEqual(self.given("1791<=>1791"), "1791<=>1791")
        self.write_config("text", bump=10**9)
        self.assertEqual(self.given("1791<=>1791"), "1791<=>1791")
        self.write_config("date", bump=2 * 10**9)
        self.write_locals("date")
        self.assertEqual(self.given("1791<=>1791"), "1791<=>1791")

    def test_new_values_after_the_database_changes(self):
        self.assertEqual(self.ids("1794<=>1794"), [])
        conn = sqlite3.connect(self.toms)
        conn.execute("INSERT INTO toms VALUES ('1 6 0 0 0 0 0', 'div1', '1794-1-2', 1794)")
        conn.commit()
        conn.close()
        os.utime(self.toms, ns=(os.stat(self.toms).st_atime_ns, os.stat(self.toms).st_mtime_ns + 10**9))
        self.assertEqual(self.ids("1794<=>1794"), ["6"])


class DateLinks(unittest.TestCase):
    """revlawallhub's date links into ap, which PhiloLogic 5's client must keep: by div_date, a search form field."""

    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        frequencies = os.path.join(self.dir.name, "ap", "data", "frequencies")
        os.makedirs(frequencies)
        with open(os.path.join(frequencies, "id_frequencies"), "w", encoding="utf8") as f:
            f.write("1789-07-14\t1\n1790-06-19\t2\n")

    def tearDown(self):
        self.dir.cleanup()

    def link(self, when):
        html = f'<p>Le <span class="xml-date" when="{when}">jour</span>.</p>'
        return hub_custom._link_dates(html, self.dir.name)

    def test_the_ids_4_6_matched_by_session_date(self):
        self.assertEqual(self.link("1790-06-19"), '<p>Le <a href="/philologic/ap/query?report=bibliography&amp;method=proxy'
                         '&amp;div_date=%221790-06-19%22">jour</a>.</p>')

    def test_a_date_with_no_id_by_itself(self):
        self.assertIn("&amp;div_date=%221789-06-17%22", self.link("1789-06-17"))

    def test_no_id_parameter(self):
        self.assertNotIn("id=", hub_custom.ap_date_link("1789-07-14", self.dir.name).replace("div_date=", ""))


if __name__ == "__main__":
    unittest.main()
