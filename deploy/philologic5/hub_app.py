"""PhiloLogic 5.2.12 as the Intertextual Hub serves it: the WSGI application its gunicorn runs (hub_app:application).

Around PhiloLogic's own app, unchanged: the passages the Hub API POSTs to navigation.py, PhiloLogic 4's search
parameters, the client's address (hidden from PhiloLogic for every database), and the licensed corpora, which this
wrapper refuses without a Hub session before PhiloLogic's own access control refuses them too. It will not start on a
database tree that disagrees with db_config.json."""

import io
import json
import os
import re
import sys
import tomllib
from urllib.parse import parse_qsl, urlencode

import hub_access
import hub_custom
from app import application as philologic
from middleware import PHILOLOGIC_DB_ROOT, is_database_name
from philologic.runtime import WebConfig
from wsgi_helpers import resolve

NOBODY = "192.0.2.1"
ADDRESS_HEADERS = ("HTTP_X_FORWARDED_FOR", "HTTP_X_REAL_IP", "HTTP_FORWARDED", "HTTP_CLIENT_IP")
PUBLIC_SCRIPTS = (["scripts", "get_web_config.py"], ["scripts", "access_request.py"])
GATED = {"reports", "scripts", ".", ".."}
STATIC = {"assets", "img", "favicon.ico"}
BODY_LIMIT = 16 << 20
REFUSED = {"title": "403 Forbidden", "description": "Access to this database is restricted"}
NO_ACCESS = {"access": False, "incoming_address": "", "domain_name": ""}
DOTTED_DATE = re.compile(r'[^\s."|*]+\.[^\s."|*]+\.[^\s."|*]+')


def access_file_problems(db, config):
    access_file = config["access_file"]
    if access_file and not os.path.isabs(access_file):
        access_file = os.path.join(config.db_path, "data", access_file)
    if not access_file or not os.path.isfile(access_file):
        return [f"{db}: its access_file {access_file!r} does not exist"]
    try:
        with open(access_file, "rb") as rules_file:
            rules = tomllib.load(rules_file)
    except (OSError, tomllib.TOMLDecodeError) as error:
        return [f"{db}: its access_file {access_file} is not TOML: {error}"]
    if any(isinstance(table, dict) and (table.get("domains") or table.get("ip_rules")) for table in rules.values()):
        return [f"{db}: its access_file {access_file} has rules: only a Hub login may open a licensed corpus"]
    return []


def tree_problems(root, access_control):
    problems = []
    present = sorted(name for name in os.listdir(root) if is_database_name(name))
    for db in present:
        path = os.path.join(root, db)
        if db not in access_control:
            problems.append(f"{db}: not in db_config.json's access_control")
            continue
        if not os.path.isfile(os.path.join(path, "data", "web_config.cfg")):
            problems.append(f"{db}: no data/web_config.cfg")
            continue
        config = WebConfig(path)
        if not getattr(config, "valid_config", False):
            problems.append(f"{db}: data/web_config.cfg does not load")
            continue
        if bool(config["access_control"]) != access_control[db]:
            problems.append(
                f"{db}: access_control is {config['access_control']!r} in web_config.cfg, {access_control[db]} in db_config.json"
            )
        if access_control[db]:
            problems += access_file_problems(db, config)
        try:
            handler = resolve(path, "WSGIHandler", None)
        except Exception as error:  # noqa: BLE001
            problems.append(f"{db}: custom_functions does not import: {error!r}")
        else:
            if handler is not hub_custom.WSGIHandler:
                problems.append(f"{db}: custom_functions does not give the Hub's WSGIHandler")
        if os.path.lexists(os.path.join(path, "data", "logins.txt")):
            problems.append(f"{db}: data/logins.txt exists; the Hub's logins.txt is the only one")
        if not os.path.isfile(os.path.join(path, "app", "dist", "index.html")):
            problems.append(f"{db}: app/dist/index.html does not exist")
    problems += [f"{db}: restricted in db_config.json, absent from {root}"
                 for db, value in sorted(access_control.items()) if value and db not in present]
    return problems


def load_redirects(root):
    redirects = {}
    for db in os.listdir(root):
        path = os.path.join(root, db, "data", "hub_redirects.json")
        if is_database_name(db) and os.path.isfile(path):
            with open(path, encoding="utf8") as redirects_file:
                redirects[db] = json.load(redirects_file)
    return redirects


RESTRICTED = hub_access.restricted()
_problems = tree_problems(PHILOLOGIC_DB_ROOT, hub_access.ACCESS_CONTROL)
if _problems:
    sys.exit("hub_app: refusing to start:\n  " + "\n  ".join(_problems))
REDIRECTS = load_redirects(PHILOLOGIC_DB_ROOT)


def locate(environ):
    path = environ.get("PATH_INFO", "")
    while "//" in path:
        path = path.replace("//", "/")
    parts = path.split("/")
    for i, part in enumerate(parts):
        if is_database_name(part):
            return path, part, parts[i + 1 :]
    return path, None, []


def gated(rest):
    return rest not in PUBLIC_SCRIPTS and bool(GATED.intersection(rest))


def answer(start_response, status, body, headers=()):
    data = json.dumps(body).encode()
    start_response(status, [("Content-Type", "application/json; charset=UTF-8"), ("Content-Length", str(len(data))),
                            ("Cache-Control", "private, no-store"), *headers])
    return [data]


def private(start_response):
    def respond(status, headers, exc_info=None):
        headers = [(k, v) for k, v in headers if k.lower() != "cache-control"] + [("Cache-Control", "private, no-store")]
        return start_response(status, headers, exc_info)

    return respond


def read_json(environ):
    try:
        length = int(environ.get("CONTENT_LENGTH") or 0)
    except ValueError:
        return None
    if length <= 0:
        return {}
    if length > BODY_LIMIT:
        return None
    try:
        return json.loads(environ["wsgi.input"].read(length))
    except ValueError:
        return None


def take_passages(environ):
    body = read_json(environ)
    try:
        passages = [{"start_byte": int(p["start_byte"]), "end_byte": int(p["end_byte"])} for p in body.get("passages", [])]
    except (AttributeError, KeyError, TypeError, ValueError):
        return False
    environ.update({"REQUEST_METHOD": "GET", "CONTENT_LENGTH": "0", "wsgi.input": io.BytesIO(b"")})
    environ[hub_custom.PASSAGES] = passages
    return True


def access_request(environ, start_response, user):
    if environ.get("REQUEST_METHOD") == "POST":
        credentials = read_json(environ)
        if not isinstance(credentials, dict):
            credentials = {}
        name, password = credentials.get("username"), credentials.get("password")
        if name and password and hub_access.login(name, password):
            return answer(start_response, "200 OK", {"access": True}, [("Set-Cookie", hub_access.session_cookie(str(name)))])
        return answer(start_response, "200 OK", NO_ACCESS)
    return answer(start_response, "200 OK", {"access": True} if user is not None else NO_ACCESS)


def short_id(philo_id):
    ids = philo_id.split()
    while ids and ids[-1] == "0":
        ids.pop()
    return " ".join(ids)


def moved_navigation(db, path, rest):
    """The URL of a client page naming a PL4 id that PL5 dropped, at the PL5 id holding its bytes, or None."""
    ids = []
    for part in rest[1:]:
        if not part.isdigit():
            break
        ids.append(part)
    new = REDIRECTS.get(db, {}).get(" ".join(ids))
    if new is None:
        return None
    head = path[: path.index(f"/{db}/") + len(db) + 2]
    return head + "/".join(["navigate", *new.split(), *rest[1 + len(ids):]])


def moved_ids(db, query_string):
    moved = REDIRECTS.get(db)
    if not moved or "philo_id" not in query_string:
        return query_string
    pairs = parse_qsl(query_string, keep_blank_values=True)
    if not any(k == "philo_id" and short_id(v) in moved for k, v in pairs):
        return query_string
    return urlencode([(k, moved.get(short_id(v), v) if k == "philo_id" else v) for k, v in pairs])


def moved_date(db, rest, query_string):
    """The query a 4.6 date link into ap asked (/ap/query?report=bibliography&method=proxy&id=1789.07.14, the when's
    three parts joined by dots), naming the ids 4.6 matched, or None."""
    if db != "ap" or rest != ["query"]:
        return None
    pairs = parse_qsl(query_string, keep_blank_values=True)
    values = dict(pairs)
    if sorted(k for k, _ in pairs) != ["id", "method", "report"] or values["report"] != "bibliography" or values["method"] != "proxy":
        return None
    if not DOTTED_DATE.fullmatch(values["id"]):
        return None
    return "report=bibliography&method=proxy&id=" + hub_custom._date_query(values["id"].replace(".", "-"), PHILOLOGIC_DB_ROOT)


def pl4_query(query_string):
    pairs = parse_qsl(query_string, keep_blank_values=True)
    method = next((v for k, v in reversed(pairs) if k == "method"), "")
    arg = next((v for k, v in pairs if k == ("arg_phrase" if method == "phrase" else "arg_proxy") and v), "")
    if method not in ("phrase", "cooc") and not arg:
        return query_string
    kept = [(k, v) for k, v in pairs if k not in ("method", "arg_proxy", "arg_phrase")]
    kept.append(("method", {"phrase": "exact_cooc", "cooc": "sentence"}.get(method, method or "proxy")))
    if arg and not any(k == "method_arg" for k, _ in pairs):
        kept.append(("method_arg", arg))
    return urlencode(kept)


def application(environ, start_response):
    path, db, rest = locate(environ)
    for header in ADDRESS_HEADERS:
        environ.pop(header, None)
    environ["REMOTE_ADDR"] = NOBODY
    if environ.get("REQUEST_METHOD") == "POST" and rest == ["reports", "navigation.py"] and not take_passages(environ):
        return answer(start_response, "400 Bad Request",
                      {"title": "400 Bad Request", "description": "passages must be a list of {start_byte, end_byte}"})
    if db in RESTRICTED:
        user = hub_access.session_user(environ.get("HTTP_COOKIE"))
        if user is not None:
            environ[hub_custom.USER] = user
        if rest == ["scripts", "access_request.py"]:
            return access_request(environ, start_response, user)
        if gated(rest):
            start_response = private(start_response)
            if user is None:
                return answer(start_response, "403 Forbidden", REFUSED)
    if db is not None and rest[:1] == ["navigate"]:
        location = moved_navigation(db, path, rest)
        if location is not None:
            query_string = environ.get("QUERY_STRING", "")
            start_response("301 Moved Permanently", [("Location", environ.get("SCRIPT_NAME", "") + location
                                                      + (f"?{query_string}" if query_string else "")), ("Content-Length", "0")])
            return [b""]
    moved = moved_date(db, rest, environ.get("QUERY_STRING", ""))
    if moved is not None:
        start_response("301 Moved Permanently", [("Location", f"{environ.get('SCRIPT_NAME', '')}{path}?{moved}"),
                                                 ("Content-Length", "0")])
        return [b""]
    if db is not None and rest[:1] in (["reports"], ["scripts"]):
        environ["QUERY_STRING"] = moved_ids(db, environ.get("QUERY_STRING", ""))
    query_string = environ.get("QUERY_STRING", "")
    if db is not None and query_string:
        translated = pl4_query(query_string)
        if translated != query_string:
            if rest and rest[0] in ("reports", "scripts"):
                environ["QUERY_STRING"] = translated
            elif not rest or rest[0] not in STATIC:
                start_response("302 Found", [("Location", f"{environ.get('SCRIPT_NAME', '')}{path}?{translated}"),
                                             ("Content-Length", "0")])
                return [b""]
    return philologic(environ, start_response)
