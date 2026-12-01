"""Who may read the full text of the licensed corpora: one decision for the Hub API and for PhiloLogic (hub_app.py)."""

import collections
import hmac
import json
import os
import threading
import time

import jwt

CONFIG_DIR = os.environ.get("HUB_CONFIG_DIR", "/var/www/html/intertextual_hub/Intertextual-Hub-App/config")
COOKIE = "hub_session"
SESSION_SECONDS = 30 * 24 * 3600
FREE_FAILURES, WINDOW_FIRST, WINDOW_MAX, FORGET = 3, 1.0, 300.0, 900.0
FAILURES_KEPT = 10000

with open(os.path.join(CONFIG_DIR, "db_config.json"), encoding="utf8") as config_file:
    _config = json.load(config_file)
ACCESS_CONTROL = {db: value is True for db, value in _config["access_control"].items()}
_SECRET = _config["cookie_secret"]
del _config

_LOGINS_PATH = os.path.join(CONFIG_DIR, "logins.txt")
_logins = (None, {})
_failures = collections.OrderedDict()
_clock = time.monotonic
_failures_lock = threading.Lock()


def restricted():
    return frozenset(db for db, value in ACCESS_CONTROL.items() if value)


def read_logins(path):
    found = {}
    with open(path, encoding="utf8") as logins_file:
        for line in logins_file:
            fields = line.split()
            if len(fields) == 2 and not fields[0].startswith("#"):
                found[fields[0]] = fields[1]
    return found


def logins():
    global _logins
    try:
        stat = os.stat(_LOGINS_PATH)
    except OSError:
        return {}
    key = (stat.st_ino, stat.st_mtime_ns, stat.st_size)
    if _logins[0] != key:
        _logins = (key, read_logins(_LOGINS_PATH))
    return _logins[1]


def session_user(cookie_header):
    for cookie in (cookie_header or "").split(";"):
        name, _, value = cookie.strip().partition("=")
        if name != COOKIE:
            continue
        try:
            user = jwt.decode(value.strip('"'), _SECRET, algorithms=["HS256"]).get("user")
        except (jwt.PyJWTError, AttributeError):
            continue
        if isinstance(user, str) and user in logins():
            return user
    return None


def login(user, password):
    user, password = str(user or ""), str(password or "")
    now = _clock()
    with _failures_lock:
        _, until, _ = _failures.get(user, (0, 0.0, now))
    if now < until:
        return False
    expected = logins().get(user)
    matches = hmac.compare_digest((expected or "\0").encode("utf8"), password.encode("utf8"))
    if expected is not None and matches:
        with _failures_lock:
            _failures.pop(user, None)
        return True
    _failed(user, now)
    return False


def _failed(user, now):
    with _failures_lock:
        count, _, last = _failures.pop(user, (0, 0.0, now))
        if now - last > FORGET:
            count = 0
        count += 1
        until = now + min(WINDOW_FIRST * 2 ** (count - FREE_FAILURES), WINDOW_MAX) if count >= FREE_FAILURES else 0.0
        _failures[user] = (count, until, now)
        if len(_failures) > FAILURES_KEPT:
            _forget(now)


def _forget(now):
    keep = FAILURES_KEPT * 9 // 10
    for user in [u for u, (_, until, last) in _failures.items() if now >= until and now - last > FORGET]:
        del _failures[user]
    if len(_failures) > keep:
        untroubled = [u for u, (count, _, _) in _failures.items() if count < FREE_FAILURES]
        for user in untroubled[: len(_failures) - keep]:
            del _failures[user]
    while len(_failures) > FAILURES_KEPT:
        _failures.popitem(last=False)


def session_cookie(user):
    token = jwt.encode({"user": user}, _SECRET, algorithm="HS256")
    expires = time.strftime("%a, %d %b %Y %H:%M:%S GMT", time.gmtime(time.time() + SESSION_SECONDS))
    return f"{COOKIE}={token}; Path=/; Max-Age={SESSION_SECONDS}; Expires={expires}; HttpOnly; Secure; SameSite=Lax"
