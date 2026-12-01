#!/usr/bin/env python3
"""The Intertextual Hub's PhiloLogic 5 client, one build for its seven databases.

    python3 apply.py DIR        (DIR/app: PhiloLogic's client source; stdlib only)

PhiloLogic's own pages keep their stock look, book page included. The theme adds:
  * links to an object below the document, in results and tables of contents, open the Hub's reader at
    /navigate/<db>/<ids>?byte=..., root-relative, <db> from the client's own path (PL 4.6's custom link.py did
    the same); documents, tables of contents and reports stay in PhiloLogic;
  * frc's Internet Archive record on its texts and tables of contents; ap's date values after each date;
  * lang="fr" on texts, concordance and KWIC contexts and table-of-contents entries (WCAG 3.1.2);
  * the table of contents' header button named by its visible text (2.5.3);
  * "Part of the Intertextual Hub" in the footer band, beside PhiloLogic's accessibility link;
  * the interface in the text's face, Source Serif 4, at 16px, as the Hub's: PhiloLogic names its interface face
    "Open-Sans", which matches no font, at 14px; the Google Fonts link loads Source Serif 4 alone;
  * the header's left links as the Hub's: Intertextual Hub (link_to_home_page, /), ARTFL Project, Textual Optics Lab,
    NEH; the database name centred and the right links as PhiloLogic has them; from 992 to 1399px the name takes half
    the band and the links wrap between links (hub-theme.css), as at 16px they left it a few letters a line;
  * fixes to stock PhiloLogic 5.2.12 (WCAG 2.1 AA), each one PhiloLogic could take as it is: KWIC's citation links
    focusable only in its accessible copy (4.1.2 aria-hidden-focus) with the focus drawn on the visible one; its Sort
    button, and the concordance/KWIC switch's two (whose short labels below lg are not their names), named by their
    text (2.5.3); a citation that cannot wrap allowed to break (1.4.10); the text page's navigation
    bar no wider than the page (1.4.10); the header's citation request made when the citation dialog opens, not on
    every route, so a page refused without a session asks nothing it is refused;
  * app/: the login screen of the two licensed corpora (AccessControl.vue: the Hub card's wording, labelled inputs
    with autocomplete, an announced refusal), the link component, and package.json and package-lock.json, which are
    PhiloLogic's with npm overrides raising the packages a scan flags, PhiloLogic's code untouched.

app/ files that replace PhiloLogic's are written against the release in `base`, which also holds the git blob of each
file they replace: if PhiloLogic has changed one, this stops, naming it (merge its change in, then update base).
app/tests/ replace PhiloLogic's tests of the two components the theme replaces or rewires; they run with the rest.
"""
import filecmp
import hashlib
import os
import shutil
import sys

HERE = os.path.dirname(os.path.realpath(__file__))
sys.path.insert(0, HERE)
import theme_edit  # noqa: E402

THEME = "intertextual-hub"


def blob(path):
    with open(path, "rb") as f:
        data = f.read()
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()


def overlay(directory):
    with open(os.path.join(HERE, "base"), encoding="utf-8") as f:
        lines = [line.split() for line in f if line.strip()]
    version, replaced = lines[0][0], {rel: sha for sha, rel in lines[1:]}
    source, todo = os.path.join(HERE, "app"), []
    for root, _, files in os.walk(source):
        for name in sorted(files):
            path = os.path.join(root, name)
            rel = "app/" + os.path.relpath(path, source).replace(os.sep, "/")
            target = os.path.join(directory, rel)
            if os.path.isfile(target):
                if filecmp.cmp(path, target, shallow=False):
                    continue
                if rel not in replaced:
                    sys.exit("theme %s: %s replaces a PhiloLogic file that base does not name" % (THEME, rel))
                if blob(target) != replaced[rel]:
                    sys.exit("theme %s: PhiloLogic changed %s since %s: merge its change into the theme's copy "
                             "(git merge-file), then update base" % (THEME, rel, version))
            todo.append((path, target))
    for path, target in todo:
        os.makedirs(os.path.dirname(target), exist_ok=True)
        shutil.copyfile(path, target)
    print("theme %s: app/ overlay on PhiloLogic %s: %d files copied" % (THEME, version, len(todo)))


HUB_LINK = 'import HubLink from "./HubLink.vue";\n'
IA_TOC = '''
                <p class="internet-archive mt-2 mb-0" v-if="internetArchiveId(tocObject.metadata_fields, $dbUrl)">
                    Go to Internet Archive:
                    <a :href="`https://archive.org/details/${internetArchiveId(tocObject.metadata_fields, $dbUrl)}`">{{
                        internetArchiveId(tocObject.metadata_fields, $dbUrl) }}</a>
                </p>'''
IA_TEXT = '''
                    <p class="internet-archive mt-2 mb-0" v-if="internetArchiveId(textObject.metadata_fields, $dbUrl)">
                        Internet Archive:
                        <a :href="`https://archive.org/details/${internetArchiveId(textObject.metadata_fields, $dbUrl)}`">{{
                            internetArchiveId(textObject.metadata_fields, $dbUrl) }}</a>
                    </p>'''


def edits():
    return {
        "src/assets/styles/theme.module.scss": [
            (r'font-family: "Open-Sans", sans-serif !important;', r'font-family: "Source Serif 4", serif !important;', 1,
             r'font-family: "Source Serif 4", serif !important;'),
        ],
        "index.html": [
            (r'family=Open\+Sans:ital@0;1&', r'', 1, r'css2\?family=Source\+Serif\+4:'),
        ],
        "src/App.vue": [
            (r'^(\.modal-content \{\n    font-size: )14px( !important;)', r'\g<1>16px\2', 1,
             r'^\.modal-content \{\n    font-size: 16px !important;'),
        ],
        "src/main.js": [
            (r'^(import \{ databaseUrl \} from "\./utils";\n)', r'\1import { markDatabase } from "./hubTheme.js";\n'
             r'import "./assets/styles/hub-theme.css";\n', 1, r'^import \{ markDatabase \} from "\./hubTheme\.js";$'),
            (r'^(const dbUrl = databaseUrl\(\);\n)', r'\1markDatabase(dbUrl);\n', 1, r'^markDatabase\(dbUrl\);$'),
        ],
        "src/components/Header.vue": [
            (r'(?s)<li class="nav-item">\s*<a class="nav-link" :href="philoConfig\.link_to_home_page"\s*'
             r':aria-label="\$t\(\'header\.goHome\'\)"\s*v-if="philoConfig\.link_to_home_page != \'\'">\s*'
             r'\{\{ \$t\("header\.goHome"\) \}\}\s*</a>\s*</li>',
             r'<li class="nav-item">\n                            <a class="nav-link" '
             r':href="philoConfig.link_to_home_page || ' "'/'" r'">Intertextual Hub</a>\n                        </li>', 1,
             r'>Intertextual Hub</a>'),
            (r'(Textual Optics Lab\n\s*</a>\n\s*</li>\n)(\s*)(<!-- Right side items - only shown in hamburger menu -->)',
             r'\1\2<li class="nav-item">\n\2    <a class="nav-link" href="https://neh.gov" '
             r'title="National Endowment for the Humanities">NEH</a>\n\2</li>\n\2\3', 1, r'>NEH</a>'),
            (r'data-bs-target="#academic-citation" :aria-label', r'data-bs-target="#academic-citation" @click="getDocCitation" :aria-label',
             1, r'@click="getDocCitation"'),
            (r'^watch\(\(\) => route\.params, getDocCitation, \{ immediate: true \}\);$',
             r'watch(() => route.params, () => (docCitation.citation = []));', 1,
             r'^watch\(\(\) => route\.params, \(\) => \(docCitation\.citation = \[\]\)\);$'),
        ],
        "src/components/Footer.vue": [
            (r'(?s)(<span class="d-flex align-items-center gap-2">.*?</a>\n(\s*)</span>)',
             r'\1\n\2<a href="/">Part of the Intertextual Hub</a>', 1, r'<a href="/">Part of the Intertextual Hub</a>'),
        ],
        "src/components/Citations.vue": [
            (r'<router-link :to="cite\.href"', r'<HubLink :to="cite.href"', 1, r'<HubLink :to="cite\.href"'),
            (r'</router-link>', r'</HubLink>', 1, r'</HubLink>'),
            (r'^(<script setup>\n)', r'\1' + HUB_LINK, 1, r'^import HubLink from "\./HubLink\.vue";$'),
            (r'^cite \{\n    font-style: normal;\n\}', r'cite {\n    font-style: normal;\n    overflow-wrap: anywhere;\n}', 1,
             r'^    overflow-wrap: anywhere;$'),
        ],
        "src/components/Kwic.vue": [
            (r'<router-link :to="result\.citation_links\.div1"', r'<HubLink :to="result.citation_links.div1"', 2,
             r'<HubLink :to="result\.citation_links\.div1"'),
            (r'</router-link>', r'</HubLink>', 2, r'</HubLink>'),
            (r'(<HubLink :to="result\.citation_links\.div1" class="kwic-biblio")(\n\s*@focus="showFullBiblio)',
             r'\1 tabindex="-1"\2', 1, r'class="kwic-biblio" tabindex="-1"\n\s*@focus='),
            (r'(<HubLink :to="result\.citation_links\.div1" class="kwic-biblio") tabindex="-1"(\n\s*:aria-describedby)',
             r'\1\2', 1, r'class="kwic-biblio"\n\s*:aria-describedby'),
            (r'(id="sort-button"\n\s*@click="sortResults\(\)") :aria-label="\$t\(\'kwic\.applySorting\'\)"', r'\1', 1,
             r'\A(?![\s\S]*kwic\.applySorting)'),
            (r'<div class="kwic-context">', r'<div class="kwic-context" lang="fr">', 1, r'<div class="kwic-context" lang="fr">'),
            (r'<div class="accessible-context">', r'<div class="accessible-context" lang="fr">', 1,
             r'<div class="accessible-context" lang="fr">'),
            (r'^(<script setup>\n)', r'\1' + HUB_LINK, 1, r'^import HubLink from "\./HubLink\.vue";$'),
        ],
        "src/components/TableOfContents.vue": [
            (r'<router-link :to="(element|child|grandchild)\.href" class="toc-section">',
             r'<HubLink :to="\1.href" class="toc-section" lang="fr">', 3, r'<HubLink :to="\w+\.href" class="toc-section" lang="fr">'),
            (r'</router-link>', r'</HubLink>', 3, r'</HubLink>'),
            (r' :aria-label="\$t\(\'toc\.toggleHeader\'\)"', r'', 1, r'\A(?![\s\S]*toc\.toggleHeader)'),
            (r'(<citations :citation="textNavigationCitation"></citations>\n\s*</h5>)', r'\1' + IA_TOC, 1,
             r'<p class="internet-archive mt-2 mb-0" v-if="internetArchiveId\(tocObject'),
            (r'^(<script setup>\n)', r'\1' + HUB_LINK + 'import { internetArchiveId } from "../hubTheme.js";\n', 1,
             r'^import HubLink from "\./HubLink\.vue";$'),
        ],
        "src/components/TextNavigation.vue": [
            (r'(<citations :citation="textNavigationCitation"></citations>\n\s*</h1>)', r'\1' + IA_TEXT, 1,
             r'<p class="internet-archive mt-2 mb-0" v-if="internetArchiveId\(textObject'),
            (r'<section id="text-obj-content" class="text-content-area"',
             r'<section id="text-obj-content" class="text-content-area" lang="fr"', 1,
             r'<section id="text-obj-content" class="text-content-area" lang="fr"'),
            (r'^(<script setup>\n)', r'\1import { internetArchiveId } from "../hubTheme.js";\n', 1,
             r'^import \{ internetArchiveId \} from "\.\./hubTheme\.js";$'),
            (r'^(#nav-buttons\.visible \{\n    position: fixed;\n)', r'\1    width: 100%;\n', 1,
             r'^#nav-buttons\.visible \{\n    position: fixed;\n    width: 100%;$'),
            (r'^(#nav-buttons \{\n    position: absolute;\n)    width: 100%;\n', r'\1    width: calc(100% - 0.75rem);\n', 1,
             r'^    width: calc\(100% - 0\.75rem\);$'),
        ],
        "src/components/ResultsSummary.vue": [
            (r'''(@click="switchReport\('concordance'\)"\n)\s*:aria-label="\$t\('resultsSummary\.concordanceBig'\)"\n''', r'\1', 1,
             r'''@click="switchReport\('concordance'\)"\n\s*:aria-pressed='''),
            (r'''(@click="switchReport\('kwic'\)"\n)\s*:aria-label="\$t\('resultsSummary\.kwicBig'\)"\n''', r'\1', 1,
             r'''@click="switchReport\('kwic'\)"\n\s*:aria-pressed='''),
        ],
        "src/components/Concordance.vue": [
            (r'<div class="col m-2 concordance-text"', r'<div class="col m-2 concordance-text" lang="fr"', 1,
             r'<div class="col m-2 concordance-text" lang="fr"'),
        ],
    }


if len(sys.argv) != 2:
    sys.exit(__doc__)
overlay(sys.argv[1])
theme_edit.apply(THEME, sys.argv[1], edits())
