"""group_passages, without a database. From the repository root:
    python3 -m unittest discover -s api/tests
"""
import importlib.util
import os
import random
import unittest

# By path: importing the aligner package would read config/db_config.json
_spec = importlib.util.spec_from_file_location(
    "passage_groups", os.path.join(os.path.dirname(__file__), "..", "aligner", "passage_groups.py")
)
passage_groups = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(passage_groups)
group_passages = passage_groups.group_passages


def ranges(groups):
    return [(group["start_byte"], group["end_byte"]) for group in groups]


def old_ranges(passages):
    """The ranges the loop before this fix produced."""
    current = {"start_byte": passages[0][0], "end_byte": passages[0][1]}
    groups = []
    for start, end, _ in passages:
        if start < current["end_byte"] and end > current["end_byte"]:
            current["end_byte"] = end
        elif start >= current["end_byte"]:
            groups.append(current)
            current = {"start_byte": start, "end_byte": end}
    groups.append(current)
    return ranges(groups)


class GroupPassages(unittest.TestCase):
    def test_single(self):
        groups, metadata = group_passages([(10, 20, "a")])
        self.assertEqual(ranges(groups), [(10, 20)])
        self.assertEqual(metadata, [["a"]])

    def test_disjoint_and_touching(self):
        groups, metadata = group_passages([(0, 10, "a"), (10, 20, "b"), (30, 40, "c")])
        self.assertEqual(ranges(groups), [(0, 10), (10, 20), (30, 40)])
        self.assertEqual(metadata, [["a"], ["b"], ["c"]])

    def test_overlapping(self):
        groups, metadata = group_passages([(0, 10, "a"), (5, 15, "b"), (12, 30, "c"), (40, 50, "d")])
        self.assertEqual(ranges(groups), [(0, 30), (40, 50)])
        self.assertEqual(metadata, [["a", "b", "c"], ["d"]])

    def test_nested(self):
        groups, metadata = group_passages([(0, 100, "a"), (10, 20, "b"), (30, 40, "c"), (50, 120, "d")])
        self.assertEqual(ranges(groups), [(0, 120)])
        self.assertEqual(metadata, [["a", "b", "c", "d"]])

    def test_nested_after_extension(self):
        groups, metadata = group_passages([(0, 10, "a"), (5, 50, "b"), (20, 30, "c")])
        self.assertEqual(ranges(groups), [(0, 50)])
        self.assertEqual(metadata, [["a", "b", "c"]])

    def test_equal(self):
        groups, metadata = group_passages([(10, 20, "a"), (10, 20, "b"), (10, 20, "c")])
        self.assertEqual(ranges(groups), [(10, 20)])
        self.assertEqual(metadata, [["a", "b", "c"]])

    def test_zero_length(self):
        groups, metadata = group_passages([(0, 10, "a"), (5, 5, "b"), (10, 10, "c"), (10, 20, "d")])
        self.assertEqual(ranges(groups), [(0, 10), (10, 10), (10, 20)])
        self.assertEqual(metadata, [["a", "b"], ["c"], ["d"]])

    def test_zero_length_first(self):
        groups, metadata = group_passages([(5, 5, "a"), (5, 9, "b")])
        self.assertEqual(ranges(groups), [(5, 5), (5, 9)])
        self.assertEqual(metadata, [["a"], ["b"]])

    def test_same_ranges_as_before_and_no_passage_lost(self):
        rng = random.Random(1789)
        for _ in range(2000):
            passages = []
            for i in range(rng.randint(1, 12)):
                start = rng.randint(0, 200)
                passages.append((start, start + rng.randint(1, 60), i))
            passages.sort(key=lambda p: (p[0], p[1]))
            groups, metadata = group_passages(passages)
            self.assertEqual(ranges(groups), old_ranges(passages))
            self.assertEqual(sorted(m for group in metadata for m in group), sorted(p[2] for p in passages))
            for (start, end), group in zip(ranges(groups), metadata):
                for i in group:
                    self.assertTrue(start <= passages[[p[2] for p in passages].index(i)][0] < end)


if __name__ == "__main__":
    unittest.main()
