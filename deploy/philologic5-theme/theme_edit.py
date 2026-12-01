"""Checked edits of a front end's source, for the themes' apply.py scripts.

    theme_edit.apply("dracor", DIR, {"src/components/Header.vue": [(pattern, replacement, count, done), ...]})

Paths are relative to DIR/app. Each edit names what it looks for and how many times it must find it; `done`, a
pattern, says the edit is made already (found `count` times), so the edit is skipped. A theme runs on fresh
PhiloLogic source (install-client.sh) and on a database's own source, themed already or not (update_from_*.sh):
both must work, and a second run changes nothing. If a count is off, nothing is written and the theme stops with an
error, so a reworked upstream file fails the install or deploy instead of losing the theme in silence. Patterns are
Python regular expressions, multiline; (?s) lets . cross lines.
"""
import os
import re
import sys


def apply(theme, directory, edits):
    app = os.path.join(directory, "app")
    results, made, already = {}, 0, 0
    for rel, subs in edits.items():
        path = os.path.join(app, rel)
        if not os.path.isfile(path):
            sys.exit("theme %s: no %s" % (theme, path))
        with open(path, encoding="utf-8") as f:
            src = f.read()
        for edit in subs:
            pattern, replacement, expected = edit[:3]
            done = edit[3] if len(edit) > 3 else None
            if done and len(re.findall(done, src, flags=re.M)) == expected:
                already += 1
                continue
            src, n = re.subn(pattern, lambda m: m.expand(replacement), src, flags=re.M)
            if n != expected:
                sys.exit("theme %s: %s: expected %d of %r, found %d" % (theme, rel, expected, pattern, n))
            made += 1
        results[path] = src
    for path, src in results.items():
        tmp = path + ".theme-tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            f.write(src)
        os.chmod(tmp, os.stat(path).st_mode & 0o7777)
        os.replace(tmp, path)
    print("theme %s: %s: %d edits made, %d made already" % (theme, ", ".join(sorted(edits)), made, already))


def palette(colors):
    """theme.module.scss edits setting each $variable to its value (the same again if set already)"""
    return [(r"^\$%s:[^;\n]*;" % re.escape(name), "$%s: %s;" % (name, value), 1, r"^%s$" % re.escape("$%s: %s;" % (name, value)))
            for name, value in colors.items()]
