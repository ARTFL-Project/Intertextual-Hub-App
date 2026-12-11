"""ap's div_date ranges against the union of the exact days in them and the stored values of other shapes inside.
Needs ap, whose web_config gives div_date a date input: in the Hub's image,
    HUB_AP_DB=/var/www/html/philologic/ap/data/ /var/lib/philologic5/philologic_env/bin/python3 -m unittest discover -s tests
"""
import datetime
import os
import re
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

import hub_custom  # noqa: E402
from philologic.runtime import MetadataQuery  # noqa: E402
from philologic.runtime.DB import DB  # noqa: E402

AP = os.environ.get("HUB_AP_DB")
RANGES = {
    "1791-12-01<=>1791-12-31": ("1791-12-01", "1791-12-31", ["1791-12-1"]),
    "1789-07-01<=>1789-07-31": ("1789-07-01", "1789-07-31", []),
    "1789-09-01<=>1789-09-15": ("1789-09-01", "1789-09-15", []),
    "1791-12-25<=>1792-01-05": ("1791-12-25", "1792-01-05", []),
    "1793-05-01<=>1793-05-31": ("1793-05-01", "1793-05-31", ["1793-05-4", "1793-05-6", "1793-05-8", "1793-05-9"]),
    "1792-12-01<=>1792-12-10": ("1792-12-01", "1792-12-10", []),
    "1791-05-26<=>1791-05-27": ("1791-05-26", "1791-05-27", []),
    "1791-12-10<=>1791-12-10": ("1791-12-10", "1791-12-10", []),
    "1789-03<=>1789-03": ("1789-03-01", "1789-03-31", ["1789-03-00", "1789-3-28", "1789-3-29"]),
    "1789<=>1790": ("1789-01-01", "1790-12-31", ["1789", "1789-03-00", "1789-05-1", "1789-11-2", "1789-3-28", "1789-3-29",
                                                 "1789-4-27", "1790-08-6", "1790-10-8"]),
    "1791-12-01<=>": ("1791-12-01", "1793-12-31", ["1791-12-1", "1792-03-8", "1793-03-9/30", "1793-05-4", "1793-05-6",
                                                   "1793-05-8", "1793-05-9", "1793-08-5", "1793-08-9", "1793-1-15",
                                                   "1793-11-2", "1793-11-8"]),
}


def days(start, end):
    day, last = datetime.date.fromisoformat(start), datetime.date.fromisoformat(end)
    while day <= last:
        yield day.isoformat()
        day += datetime.timedelta(days=1)


@unittest.skipUnless(AP, "HUB_AP_DB is not set")
class ApRanges(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.db = DB(AP)
        if "div_date" not in hub_custom._range_fields(cls.db):
            raise unittest.SkipTest("ap's web_config gives div_date no date input")
        cls.stored = [row[0] for row in cls.db.dbh.execute("SELECT DISTINCT div_date FROM toms WHERE div_date IS NOT NULL")]

    def objects(self, value):
        return {row["philo_id"] for row in MetadataQuery.query_lowlevel(self.db, {"div_date": [value]}, None, True)}

    def test_ranges_are_the_union_of_their_days(self):
        for query, (start, end, odd) in RANGES.items():
            with self.subTest(query):
                if query.endswith("<=>"):
                    odd = odd + [v for v in self.stored if re.fullmatch(r"\d{4}-\d\d-\d\d", v) and v > end]
                expected = set().union(*map(self.objects, days(start, end)), *(self.objects(f'"{v}"') for v in odd))
                self.assertEqual(self.objects(query), expected)

    def test_unpadded_day_in_its_month(self):
        self.assertTrue(self.objects('"1791-12-1"') <= self.objects("1791-12-01<=>1791-12-31"))

    def test_nothing_in_range(self):
        self.assertEqual(self.objects("1800<=>1801"), set())


if __name__ == "__main__":
    unittest.main()
