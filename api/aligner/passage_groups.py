"""Grouping of a text's reused passages into the ranges the text view highlights."""
from typing import Any, Dict, List, Sequence, Tuple


def group_passages(
    passages: Sequence[Tuple[int, int, Any]]
) -> Tuple[List[Dict[str, int]], List[List[Any]]]:
    """Takes (start_byte, end_byte, metadata) sorted by start then end, and returns the byte range of each group and
    the metadata of every passage in it. A passage starting before the end of the group so far, nested in it or equal
    to it included, joins that group."""
    start_byte, end_byte, metadata = passages[0]
    groups: List[Dict[str, int]] = [{"start_byte": start_byte, "end_byte": end_byte}]
    metadata_list: List[List[Any]] = [[metadata]]
    for start_byte, end_byte, metadata in passages[1:]:
        if start_byte < groups[-1]["end_byte"]:
            groups[-1]["end_byte"] = max(groups[-1]["end_byte"], end_byte)
            metadata_list[-1].append(metadata)
        else:
            groups.append({"start_byte": start_byte, "end_byte": end_byte})
            metadata_list.append([metadata])
    return groups, metadata_list
