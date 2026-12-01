#!/usr/bin/env python3

import re
import sqlite3
import sys
import unicodedata
from Stemmer import Stemmer
from typing import Tuple, Dict, Union


sys.path.append("..")
from config import APP_CONFIG, DB_CONFIG


OBJECT_LEVELS = {db: value["object_type"] for db, value in APP_CONFIG["philoDBs"].items()}


DB_FILE = DB_CONFIG["federated_search_index"]

STEMMER = Stemmer("french")

LIMIT_MAX = 1000


class NoCriteria(ValueError):
    pass


def query_parser(query_params: Dict[str, str]) -> Tuple[str, str, str, str, str, str, str, str, bool, int]:
    author = ""
    title = ""
    head = ""
    start_date = ""
    end_date = ""
    collections = ""
    periods = ""
    opbind = ""
    stemmed = False
    limit = 100
    if "author" in query_params:
        author = query_params["author"]
    if "title" in query_params:
        title = query_params["title"]
    if "head" in query_params:
        head = query_params["head"]
    if "collections" in query_params:
        collections = query_params["collections"]
    if "periods" in query_params:
        periods = query_params["periods"]
    if "date" in query_params:
        date = query_params["date"]
        dates = date.split("<=>")
        start_date = dates[0]
        try:
            end_date = dates[1]
        except IndexError:
            pass
    if "limit" in query_params:
        limit = int(query_params["limit"])
        if limit < 0:
            raise ValueError("limit")
        limit = min(limit, LIMIT_MAX)
    if "binding" in query_params:
        opbind = query_params["binding"]
    if "stemmed" in query_params:
        if query_params["stemmed"]:
            stemmed = True
    return author, title, head, start_date, end_date, collections, periods, opbind, stemmed, limit


def de_accent(searchwords):
    sw2return = unicodedata.normalize("NFD", searchwords)
    sw2return = sw2return.encode("ascii", "ignore")
    sw2return = sw2return.decode("utf-8")
    return sw2return


def build_where_likes(start_date, end_date, collectionlimit):
    where_stmt_parts = []
    where_values = []
    if collectionlimit:
        where_stmt_parts.append("philo_db = ?")
        where_values.append(collectionlimit)
    if start_date:
        if end_date:
            where_stmt_parts.append("date BETWEEN ? and ?")
            where_values.extend((start_date, end_date))
        else:
            where_stmt_parts.append("date LIKE ?")
            where_values.append(f"{start_date}%")

    return where_stmt_parts, where_values


def build_match(searchwords, author, title, head, period):
    match_stmt_parts = []
    if searchwords:
        match_stmt_parts.append("(content:{0})".format(searchwords))
    for field_name, field in [("author", author), ("title", title), ("head", head)]:
        if not field:
            continue
        field = re.sub(r"[-,'.:;]", " ", field)
        if re.search(" OR ", field):
            OR_stmt_parts = []
            OR_fields = field.split(" OR ")
            for OR_field in OR_fields:
                if re.search(" ", OR_field):
                    OR_stmt_parts.append(f"{field_name}:NEAR({OR_field})")
                else:
                    OR_stmt_parts.append(f"{field_name}:{OR_field}")
            match_stmt_parts.append(f"({' OR '.join(OR_stmt_parts)})")
        elif re.search(" ", field):
            match_stmt_parts.append(f"({field_name}:NEAR({field}))")
        else:
            match_stmt_parts.append(f"({field_name}:{field})")
    if period:
        match_stmt_parts.append(f"(period:{period})")
    return match_stmt_parts


def retrieve_section_names(cursor, filename, philo_db):
    cursor.execute(
        "SELECT distinct head, philo_id, div_date FROM intertextual_hub_federated_standard WHERE intertextual_hub_federated_standard MATCH ?",
        (f'(filename:"{filename}") AND (philo_db:"{philo_db}")',),
    )
    results = [
        {"head": row["head"], "philo_id": row["philo_id"], "div_date": row["div_date"], "philo_db": philo_db}
        for row in cursor
    ]
    return results


def word_search(searchwords, author, title, head, start_date, end_date, collections, periods, opbind, limit, stemmed):
    searchwords = searchwords.replace(",", " ")
    if stemmed is True:
        table_name = "intertextual_hub_federated_stemmed"
        searchwords = " ".join([STEMMER.stemWord(word) for word in searchwords.split()])
    else:
        table_name = "intertextual_hub_federated_standard"
    # snippets = "snippet({0}, 13, '<b>', '</b>', '...', 64)".format(table_name)
    fullcount_query = 0

    with sqlite3.connect(DB_FILE) as conn:
        conn.text_factory = str
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()

        select_vals = "filename, author, title, date, philo_id, head, div_date, philo_db, bm25({0})".format(table_name)
        searchwords = de_accent(searchwords)
        query_stmt = ""
        order_by = " order by bm25({0}) limit ?".format(table_name)
        if opbind:
            searchwords = searchwords.replace(" ", " OR ")
        match_stmt_list = build_match(searchwords, author, title, head, periods)
        match_stmt = " AND ".join(match_stmt_list)
        if not match_stmt:
            raise NoCriteria
        where_like_list, where_values = build_where_likes(start_date, end_date, collections)
        where_likes = " AND ".join(where_like_list)
        select_stmt = "SELECT {0} FROM {1} WHERE {1} MATCH ".format(select_vals, table_name)
        if where_likes:
            query_stmt = select_stmt + "? AND " + where_likes + order_by
            fullcount_query = f"SELECT COUNT(*) FROM {table_name} WHERE {table_name} MATCH ? AND " + where_likes
        else:
            query_stmt = select_stmt + "? " + order_by
            fullcount_query = f"SELECT COUNT(*) FROM {table_name} WHERE {table_name} MATCH ? "

        cursor.execute(query_stmt, [match_stmt, *where_values, limit])
        results_list = []
        count = 0
        for row in cursor:
            count += 1
            score = row[8]
            # headline = row[9]
            results_json = {
                "author": row["author"] or "",
                "title": row["title"],
                "date": row["date"],
                "philo_id": row["philo_id"],
                "head": row["head"],
                "div_date": row["div_date"] or "",
                "philo_db": row["philo_db"],
                # "headline": headline,
                "score": score,
            }
            results_list.append(results_json)
        cursor.execute(fullcount_query, [match_stmt, *where_values])
        doc_count = cursor.fetchone()
    return results_list, doc_count[0]


def metadata_search(author, title, head, start_date, end_date, collections, periods, limit):
    select_vals = "filename, author, title, date, philo_id, philo_db"
    match_stmt_list = build_match("", author, title, head, periods)
    match_stmt = " AND ".join(match_stmt_list)
    where_like_list, where_values = build_where_likes(start_date, end_date, collections)
    where_likes = " AND ".join(where_like_list)
    if not match_stmt and not where_likes:
        raise NoCriteria
    if match_stmt:
        select_stmt = f"SELECT {select_vals} FROM intertextual_hub_federated_standard WHERE intertextual_hub_federated_standard MATCH "
        query_stmt = select_stmt + "?"
        if where_likes:
            query_stmt += " AND " + where_likes
    else:
        select_stmt = f"SELECT {select_vals} FROM intertextual_hub_federated_standard WHERE "
        query_stmt = select_stmt + where_likes
    query_stmt += " GROUP BY author, title, filename ORDER BY date, filename LIMIT ?"
    params = ([match_stmt] if match_stmt else []) + where_values + [limit]

    with sqlite3.connect(DB_FILE) as conn:
        conn.text_factory = str
        conn.row_factory = sqlite3.Row
        cursor = conn.cursor()
        with sqlite3.connect(DB_FILE) as secondary_conn:
            secondary_conn.text_factory = str
            secondary_conn.row_factory = sqlite3.Row
            secondary_cursor = secondary_conn.cursor()
            cursor.execute(query_stmt, params)
            results_list = []
            count = 0
            for row in cursor:
                count += 1
                philo_db = row["philo_db"]
                sections = []
                sections = retrieve_section_names(secondary_cursor, row["filename"], philo_db)
                results_list.append(
                    {
                        "author": row["author"] or "",
                        "title": row["title"],
                        "date": row["date"],
                        "philo_id": row["philo_id"],
                        "philo_db": philo_db,
                        "sections": sections,
                        "score": 0,
                    }
                )
    return results_list, count
