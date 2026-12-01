# syntax=docker/dockerfile:1
#
# intertextual-hub: five components in one container — Apache, two gunicorn apps
# (Intertextual Hub and the embedded TopoLogic), PhiloLogic 5.2.12 behind its own gunicorn,
# and PostgreSQL. All of them were customised for this site and none is interchangeable with
# the standalone `topologic` or `philologic5` services. See
# ../docker_containers_update/intertextual-hub/README.md.
#
# This replaces a 162 GB image made by `docker commit` from a virtual machine, which is
# why the thing being removed here is not just data but an entire dormant operating
# system: systemd, snapd, sshd, ufw, cron, rsyslog, netplan, /etc/fstab.

# ---------------------------------------------------------------------------------------
# 1. The other upstreams, at exactly the commits this deployment runs.
#    Fetched rather than vendored: COPY cannot reach outside the build context, and the
#    weekly loop runs `docker build <context>` with no prepare step, so a submodule or a
#    populate-script would silently build the wrong thing. Pinned to SHAs, so this is
#    deterministic despite being a network fetch — the same way text_preprocessing and the
#    spaCy model are already fetched below.
# ---------------------------------------------------------------------------------------
FROM ubuntu:26.04 AS sources
ENV DEBIAN_FRONTEND=noninteractive
# apt spreads its downloads over these mirrors and moves on when one fails. On 2026-11-11
# Canonical's DNS went down and every Ubuntu build failed at apt-get update. All mirrors
# serve the same archive, checked against Canonical's signature.
RUN mkdir -p /etc/apt/mirrors \
 && printf '%s\n' http://archive.ubuntu.com/ubuntu http://mirrors.edge.kernel.org/ubuntu http://mirrors.mit.edu/ubuntu \
      > /etc/apt/mirrors/ubuntu.list \
 && printf '%s\n' http://security.ubuntu.com/ubuntu http://mirrors.edge.kernel.org/ubuntu http://mirrors.mit.edu/ubuntu \
      > /etc/apt/mirrors/ubuntu-security.list \
 && sed -i -e 's|^URIs: http://archive.ubuntu.com/ubuntu/$|URIs: mirror+file:/etc/apt/mirrors/ubuntu.list|' \
           -e 's|^URIs: http://security.ubuntu.com/ubuntu/$|URIs: mirror+file:/etc/apt/mirrors/ubuntu-security.list|' \
      /etc/apt/sources.list.d/ubuntu.sources \
 && apt-get update && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*

# PhiloLogic 5.2.12, at one commit, fetched once for every stage that needs it: its Python
# package (philologic5-env), its web app (the final stage) and its client's source
# (philologic5-client, and the bundle stage's theme check). An upgrade is this hash, read
# against `git log` first; the databases need no reload for one.
ARG PHILOLOGIC5_COMMIT=72ea542a3f44337f119b73ad086b617999cb6492
ADD https://github.com/ARTFL-Project/PhiloLogic5.git#${PHILOLOGIC5_COMMIT} /philologic5
# Its installer copies `www/*`, which never matches dotfiles: no web_app/.htaccess.
RUN rm -f /philologic5/www/.htaccess

# The embedded TopoLogic, at TWO different commits, deliberately. The deployed library is
# b4d3b446 and the deployed API server is the later 91e2e210 — the library was never
# reinstalled after it, and building both from the later ref would change behaviour.
ARG TOPOLOGIC_LIB_REF=b4d3b44642ae0c9322694ec862901d39907ae736
ARG TOPOLOGIC_API_REF=91e2e2109b4a576a9c07a36512b0743c0e6e6c46
RUN git clone --quiet https://github.com/ARTFL-Project/TopoLogic.git /topologic-src \
 && git -C /topologic-src checkout --quiet "$TOPOLOGIC_LIB_REF" \
 && cp -a /topologic-src/lib /topologic-lib \
 && git -C /topologic-src checkout --quiet "$TOPOLOGIC_API_REF" \
 && cp -a /topologic-src/api /topologic-api \
 && cp -a /topologic-src/config /topologic-config \
 && rm -rf /topologic-src

# The second change to pinned source, a SQL injection fix: get_all_field_values and
# get_field_distribution pass the request's `field` to DB.py, which puts it into the SQL as a
# column name. Both now answer 400 unless it is one of the model's own metadata fields
# (model_config.ini, [DATA] metadata). The greps fail the build if upstream ever moves.
RUN cd /topologic-api \
 && grep -qx 'from fastapi import FastAPI' topologic_explorer.py \
 && test "$(grep -cx ' *field_values = db.get_all_metadata_values(field, frequency_filter=filter)' topologic_explorer.py)" = 1 \
 && test "$(grep -cx ' *topic_distribution = db.get_topic_distribution_by_metadata(field, value)' topologic_explorer.py)" = 1 \
 && sed -i \
      -e 's/^from fastapi import FastAPI$/from fastapi import FastAPI, HTTPException/' \
      -e 's/^\( *\)\(field_values = db.get_all_metadata_values(field, frequency_filter=filter)\)$/\1if field not in config["metadata_fields"]:\n\1    raise HTTPException(status_code=400, detail="Unknown field")\n\1\2/' \
      -e 's/^\( *\)\(topic_distribution = db.get_topic_distribution_by_metadata(field, value)\)$/\1if field not in config["metadata_fields"]:\n\1    raise HTTPException(status_code=400, detail="Unknown field")\n\1\2/' \
      topologic_explorer.py \
 && grep -qx 'from fastapi import FastAPI, HTTPException' topologic_explorer.py \
 && test "$(grep -c 'if field not in config\["metadata_fields"\]:' topologic_explorer.py)" = 2

# The third: CORS. Upstream allows every origin with credentials, which Starlette answers by
# echoing whatever Origin a page sends. Only the Hub's two names are allowed now; the Hub's
# own pages are same-origin and need none of it.
RUN cd /topologic-api \
 && test "$(grep -cx '    CORSMiddleware, allow_origins=\["\*"\], allow_credentials=True, allow_methods=\["\*"\], allow_headers=\["\*"\],' topologic_explorer.py)" = 1 \
 && sed -i 's|^    CORSMiddleware, allow_origins=\["\*"\], allow_credentials=True,|    CORSMiddleware, allow_origins=["https://intertextual-hub.uchicago.edu", "https://intertextual-hub-dev.uchicago.edu"], allow_credentials=True,|' \
      topologic_explorer.py \
 && test "$(grep -c 'allow_origins=\["https://intertextual-hub.uchicago.edu", "https://intertextual-hub-dev.uchicago.edu"\]' topologic_explorer.py)" = 1 \
 && ! grep -q 'allow_origins=\["\*"\]' topologic_explorer.py

# ---------------------------------------------------------------------------------------
# 2. The two browser frontends: the Hub (web-app/) and the embedded TopoLogic
#    (topologic-web/, one app for every model), Vue 3 built by Vite on the current Node LTS.
#    This stage never ships; only the two dist/ trees do.
#
#    No origin is compiled in: config/appConfig.json holds same-origin paths, so a staging
#    image calls staging. The last check fails the build if either bundle names a Hub host.
#
#    Both apps take PhiloLogic 5's theme verbatim. The committed copies are compared with the
#    pinned PL5 release's file, so a PL5 bump that changes the theme stops the build until
#    the new file is copied in and the walk's screenshots are looked at again.
# ---------------------------------------------------------------------------------------
FROM node:26-trixie-slim AS bundle
WORKDIR /build
COPY web-app/package.json web-app/package-lock.json ./web-app/
COPY topologic-web/package.json topologic-web/package-lock.json ./topologic-web/
RUN cd web-app && npm ci --no-audit --no-fund \
 && cd ../topologic-web && npm ci --no-audit --no-fund
COPY config ./config
COPY web-app ./web-app
COPY topologic-web ./topologic-web
COPY --from=sources /philologic5/app/src/assets/styles/theme.module.scss /tmp/pl5-theme.scss
RUN cmp /tmp/pl5-theme.scss web-app/src/assets/styles/pl5/theme.module.scss \
 && cmp /tmp/pl5-theme.scss topologic-web/src/assets/styles/pl5/theme.module.scss
# api/main.py mounts dist/intertextual-hub/{css,js,img} and StaticFiles refuses to start
# without any of them, so the layout is checked here rather than found at deploy.
RUN cd web-app && npm test && npm run build && test -f dist/index.html \
 && for d in css js img; do test -d dist/intertextual-hub/$d; done \
 && cd ../topologic-web && npm test && npm run build && test -f dist/index.html \
 && ! grep -rqE 'https?://intertextual-hub(-dev)?\.uchicago\.edu' ../web-app/dist dist

# ---------------------------------------------------------------------------------------
# 3. The Python environment.
#    CPython 3.11 from uv, not the distro. 3.11 is the ceiling, set by spaCy 2.3.9: it and
#    its compiled helpers ship wheels up to cp311 and never cp312, and spaCy 2 is not
#    optional - the 2020 French model and the lemmas the tf-idf index was built from are
#    spaCy 2's. requirements.txt records which pins hold which invariant.
# ---------------------------------------------------------------------------------------
FROM ubuntu:26.04 AS pyenv
ENV DEBIAN_FRONTEND=noninteractive UV_PYTHON_INSTALL_DIR=/opt/python UV_LINK_MODE=copy
# The same apt mirror lists as above.
RUN mkdir -p /etc/apt/mirrors \
 && printf '%s\n' http://archive.ubuntu.com/ubuntu http://mirrors.edge.kernel.org/ubuntu http://mirrors.mit.edu/ubuntu \
      > /etc/apt/mirrors/ubuntu.list \
 && printf '%s\n' http://security.ubuntu.com/ubuntu http://mirrors.edge.kernel.org/ubuntu http://mirrors.mit.edu/ubuntu \
      > /etc/apt/mirrors/ubuntu-security.list \
 && sed -i -e 's|^URIs: http://archive.ubuntu.com/ubuntu/$|URIs: mirror+file:/etc/apt/mirrors/ubuntu.list|' \
           -e 's|^URIs: http://security.ubuntu.com/ubuntu/$|URIs: mirror+file:/etc/apt/mirrors/ubuntu-security.list|' \
      /etc/apt/sources.list.d/ubuntu.sources \
 && apt-get update && apt-get install -y --no-install-recommends \
      build-essential libpq-dev git ca-certificates \
 && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
COPY requirements.txt /tmp/requirements.txt
RUN uv venv /opt/venv --python 3.11 --managed-python \
 && VIRTUAL_ENV=/opt/venv uv pip install --no-cache -r /tmp/requirements.txt \
 # Not on PyPI: an ARTFL package. Pinned to the commit the deployed 0.8.2 is byte-identical
 # to. similar_docs.py imports PreProcessor from it at module scope.
 && VIRTUAL_ENV=/opt/venv uv pip install --no-cache \
      "text_preprocessing @ git+https://github.com/ARTFL-Project/text-preprocessing.git@3ec11a7c8bc9ddba7fbcc7bbe88960141eda3836" \
 # The French model, from a GitHub release rather than PyPI...
 && VIRTUAL_ENV=/opt/venv uv pip install --no-cache \
      "https://github.com/explosion/spacy-models/releases/download/fr_core_news_lg-2.3.0/fr_core_news_lg-2.3.0.tar.gz" \
 # ...and the shortcut link it needs. text_preprocessing maps "french" -> "fr" and calls
 # spacy.load("fr"), which is a spaCy 2.x SHORTCUT, not a package name. Installing the
 # model is not enough; without this the app dies at import with OSError E050. The old
 # image had it because someone ran `spacy link` in 2020.
 && SP=$(/opt/venv/bin/python -c 'import sysconfig; print(sysconfig.get_paths()["purelib"])') \
 && ln -sfn "$SP/fr_core_news_lg" "$SP/spacy/data/fr" \
 && rm -rf /root/.cache
# The embedded TopoLogic library, at the commit the deployed copy is byte-identical to.
# It belongs here rather than in the final stage because that stage has no uv and uv
# creates venvs without pip.
COPY --from=sources /topologic-lib /tmp/topologic-lib
# --no-deps: its install_requires names nltk and matplotlib, which this container never
# uses (they are for the modelling side), and an older text_preprocessing pin than the one
# installed above. Everything else it needs is already pinned in requirements.txt.
#
# The ONE change to the pinned source: topic_num_evaluator is removed, with the line in
# __init__.py that imports it unconditionally. It picks a topic count when BUILDING a
# model - this container only serves - and it was the only importer of matplotlib, which
# loaded Pillow into every TopoLogic worker: 17 findings, fixable only on Python 3.10+.
# The greps fail the build if upstream ever moves either piece.
RUN cd /tmp/topologic-lib \
 && grep -qx 'from .topic_num_evaluator import topic_num_evaluator' topologic/__init__.py \
 && sed -i '/^from \.topic_num_evaluator import topic_num_evaluator$/d' topologic/__init__.py \
 && rm topologic/topic_num_evaluator.py \
 && ! grep -rq topic_num_evaluator topologic/ \
 && VIRTUAL_ENV=/opt/venv uv pip install --no-cache --no-deps . \
 && /opt/venv/bin/python -c "import sys, topologic; assert 'matplotlib' not in sys.modules" \
 && rm -rf /tmp/topologic-lib
# uv's CPython ships its own pip and setuptools. They are never used - the venv is built
# here, once - and they are findings in the weekly scan that could never be actioned.
#
# The venv's setuptools is spaCy 2's declared dependency, pinned to a current release, which
# no longer ships pkg_resources. Nothing served needs it: spaCy, click and thinc import
# pkg_resources lazily, and spaCy resolves "fr" through its link before it would.
RUN rm -rf /opt/python/cpython-*/lib/python3.*/site-packages/pip \
           /opt/python/cpython-*/lib/python3.*/site-packages/pip-*.dist-info \
           /opt/python/cpython-*/lib/python3.*/site-packages/setuptools \
           /opt/python/cpython-*/lib/python3.*/site-packages/setuptools-*.dist-info \
           /opt/python/cpython-*/lib/python3.*/site-packages/pkg_resources \
           /opt/python/cpython-*/lib/python3.*/site-packages/_distutils_hack


# ---------------------------------------------------------------------------------------
# 4. PhiloLogic 5's Python environment, beside the Hub's and apart from it.
#    PhiloLogic 5.2.12 wants numpy ~2.3, scikit-learn ~1.8 and spaCy ~3.8; the Hub's 2020
#    models hold /opt/venv at numpy 1.26, scikit-learn 1.4.2 and spaCy 2.3. No environment
#    satisfies both, so PhiloLogic gets its own, built as the fleet's philologic5 image builds
#    it (../docker_containers_update/philologic5/image/Dockerfile) and independent of it:
#    * the interpreter is one python-build-standalone build, by checksum, not "3.13", which
#      floats from build to build (SQLite is under every metadata query);
#    * uv is pinned by digest, and exists in this stage only;
#    * every package is the fleet's version (deploy/philologic5/requirements.txt), wheels
#      chosen as for glibc 2.35, installed with --no-deps so nothing is resolved; plus PyJWT,
#      the Hub API's version, for hub_access.py;
#    * PyICU, published only as source, built from its sdist by checksum against Ubuntu's ICU;
#      the image takes ICU's runtime library alone.
#    The layout is PhiloLogic's installer's: its code hardcodes /var/lib/philologic5.
# ---------------------------------------------------------------------------------------
FROM ghcr.io/astral-sh/uv@sha256:538e0b39736e7feae937a65983e49d2ab75e1559d35041f9878b7b7e51de91e4 AS uv-philologic5

FROM ubuntu:26.04 AS philologic5-env
ENV DEBIAN_FRONTEND=noninteractive UV_LINK_MODE=copy UV_NO_CACHE=1
# cpython-3.13.15+20260929, install_only_stripped (the GIL build): SQLite 3.53.1, OpenSSL 3.5.9.
# The weekly rebuild never moves it and Trivy never sees it: a bump is deliberate, as for the fleet.
ARG PYTHON_DIR=/var/lib/philologic5/python/cpython-3.13.15-linux-x86_64-gnu
ADD --checksum=sha256:c552deaf9ed0e678dee4ccc760d6dcd7cab33f1bd43e8037123b4a4db8508e14 \
    https://github.com/astral-sh/python-build-standalone/releases/download/20260929/cpython-3.13.15%2B20260929-x86_64-unknown-linux-gnu-install_only_stripped.tar.gz \
    /tmp/python.tar.gz
RUN mkdir -p "$PYTHON_DIR" \
 && tar -xzf /tmp/python.tar.gz -C "$PYTHON_DIR" --strip-components=1 \
 && rm /tmp/python.tar.gz \
 # the build's own pip: uv builds the venv, which has no pip, and nothing runs pip here
 && rm -rf "$PYTHON_DIR"/lib/python3.13/site-packages/pip "$PYTHON_DIR"/lib/python3.13/site-packages/pip-*.dist-info \
           "$PYTHON_DIR"/lib/python3.13/ensurepip/_bundled/pip-*.whl
# PyICU 2.16.2, which PhiloLogic requires (~=2.16) to sort KWICs in Unicode collation order.
ADD --checksum=sha256:006d51e24b5ec76df6ec2130f3dde269c51db8b8cfebb7d45a427dde0d10aa52 \
    https://files.pythonhosted.org/packages/b7/d5/354eb1bf84dcf4ab0bfa46f0620ecf68fe313bb082c26872ceb7a5021f94/pyicu-2.16.2.tar.gz \
    /tmp/pyicu-2.16.2.tar.gz
# The same apt mirror lists as above.
RUN mkdir -p /etc/apt/mirrors \
 && printf '%s\n' http://archive.ubuntu.com/ubuntu http://mirrors.edge.kernel.org/ubuntu http://mirrors.mit.edu/ubuntu \
      > /etc/apt/mirrors/ubuntu.list \
 && printf '%s\n' http://security.ubuntu.com/ubuntu http://mirrors.edge.kernel.org/ubuntu http://mirrors.mit.edu/ubuntu \
      > /etc/apt/mirrors/ubuntu-security.list \
 && sed -i -e 's|^URIs: http://archive.ubuntu.com/ubuntu/$|URIs: mirror+file:/etc/apt/mirrors/ubuntu.list|' \
           -e 's|^URIs: http://security.ubuntu.com/ubuntu/$|URIs: mirror+file:/etc/apt/mirrors/ubuntu-security.list|' \
      /etc/apt/sources.list.d/ubuntu.sources \
 && apt-get update && apt-get install -y --no-install-recommends libicu-dev pkg-config g++ \
 && rm -rf /var/lib/apt/lists/*
COPY --from=uv-philologic5 /uv /usr/local/bin/uv
COPY deploy/philologic5/requirements.txt /tmp/requirements.txt
COPY --from=sources /philologic5/python /tmp/philologic5-python
ENV VIRTUAL_ENV=/var/lib/philologic5/philologic_env
RUN uv venv "$VIRTUAL_ENV" --python "$PYTHON_DIR/bin/python3.13" \
 && uv pip install --no-deps --python-platform x86_64-manylinux_2_35 --compile-bytecode \
        -r /tmp/requirements.txt \
 # PyICU from its sdist, with GCC: the interpreter records the clang it was built with
 && CC=gcc CXX=g++ LDSHARED="gcc -shared" LDCXXSHARED="g++ -shared" \
    uv pip install --no-deps --no-build-isolation --compile-bytecode /tmp/pyicu-2.16.2.tar.gz \
 && uv pip install --no-deps --no-build-isolation --compile-bytecode /tmp/philologic5-python \
 && uv pip check \
 && "$VIRTUAL_ENV/bin/python" -c "import sqlite3, sys, jwt, icu, philologic; assert sys.version.split()[0] == '3.13.15', sys.version; assert sqlite3.sqlite_version == '3.53.1', sqlite3.sqlite_version; assert sys._is_gil_enabled(); assert jwt.__version__ == '2.15.0'" \
 && rm -rf /tmp/philologic5-python /tmp/pyicu-2.16.2.tar.gz

# ---------------------------------------------------------------------------------------
# 5. PhiloLogic 5's web client, one build for the seven databases.
#    The Hub's theme (deploy/philologic5-theme/, the frontend track's: apply.py, its app/
#    overlay, its tests) is applied to PhiloLogic's own app/ source, then PhiloLogic's
#    front-end tests run on the themed source, then the build. Until the theme exists the
#    client is stock 5.2.12. The interpreter for apply.py is the one built above: the Node
#    image has none. The client is built with paths relative to the <base> PhiloLogic gives
#    each page, so it names no host; the last check fails the build if it ever does.
# ---------------------------------------------------------------------------------------
FROM node:26-trixie-slim AS philologic5-client
COPY --from=philologic5-env /var/lib/philologic5/python/cpython-3.13.15-linux-x86_64-gnu /opt/python
COPY --from=sources /philologic5/app /src/app
COPY deploy/philologic5/build-client.sh deploy/philologic5-theme* /theme/
RUN sh /theme/build-client.sh /src

# ---------------------------------------------------------------------------------------
# 6. The image that ships.
# ---------------------------------------------------------------------------------------
FROM ubuntu:26.04

# The databases collate under en_US.UTF-8 — a glibc collation, not byte-order C.UTF-8 — so
# initdb must be told explicitly and the locale must exist. ubuntu:26.04 does not ship it.
ENV DEBIAN_FRONTEND=noninteractive LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8

# apt-get upgrade sits in this same layer, never a later one: a separate layer would keep every
# replaced file in the image twice. Without it, base-image packages that nothing reinstalls
# move only when Canonical rebuilds ubuntu:26.04.
# The same apt mirror lists as above.
ARG REBUILD_DATE=unset
RUN echo "rebuild: $REBUILD_DATE" \
 && mkdir -p /etc/apt/mirrors \
 && printf '%s\n' http://archive.ubuntu.com/ubuntu http://mirrors.edge.kernel.org/ubuntu http://mirrors.mit.edu/ubuntu \
      > /etc/apt/mirrors/ubuntu.list \
 && printf '%s\n' http://security.ubuntu.com/ubuntu http://mirrors.edge.kernel.org/ubuntu http://mirrors.mit.edu/ubuntu \
      > /etc/apt/mirrors/ubuntu-security.list \
 && sed -i -e 's|^URIs: http://archive.ubuntu.com/ubuntu/$|URIs: mirror+file:/etc/apt/mirrors/ubuntu.list|' \
           -e 's|^URIs: http://security.ubuntu.com/ubuntu/$|URIs: mirror+file:/etc/apt/mirrors/ubuntu-security.list|' \
      /etc/apt/sources.list.d/ubuntu.sources \
 && apt-get update \
 && apt-get upgrade -y \
 && apt-get install -y --no-install-recommends \
      apache2 postgresql postgresql-contrib locales ca-certificates \
      # ICU's runtime library for PyICU (KWIC sorting), the only library PhiloLogic 5
      # takes from the distribution. lz4 and ripgrep are for its loader, the compose
      # file's `load` profile: without rg a load exits 0 with an empty toms.db.
      libicu78 lz4 ripgrep \
 && locale-gen en_US.UTF-8 && update-locale LANG=en_US.UTF-8 \
 && rm -rf /var/lib/apt/lists/* \
 # The Debian package runs initdb at install time and leaves a cluster this image never
 # uses. The old image carried a second, empty postmaster for years for exactly this reason.
 && rm -rf /var/lib/postgresql/18/main \
 && rm -f /usr/bin/pebble \
 && rm -f /etc/ssl/private/ssl-cert-snakeoil.key /etc/ssl/certs/ssl-cert-snakeoil.pem \
 # The vhost needs proxy_http, headers and remoteip; nothing runs as CGI any more.
 && a2enmod rewrite proxy proxy_http deflate headers remoteip \
 && a2dissite 000-default \
 # Debian's /etc/apache2/envvars is sourced by apache2ctl and overrides the process
 # environment unconditionally. Left alone it does three harmful things here: it points
 # APACHE_RUN_DIR and APACHE_LOG_DIR at /run and /var/log, which a read-only root
 # filesystem cannot create (apache2ctl then dies with "mkdir: Read-only file system" and
 # the entrypoint's watchdog correctly shuts everything down); it runs `unset HOME`, which
 # gunicorn needs; and it exports LANG=C.UTF-8, silently overriding the en_US.UTF-8 this
 # image is careful to set — which would put PhiloLogic's CGI on a different collation
 # from the database it queries.
 && printf '%s\n' \
      'export APACHE_RUN_USER=intertextual-hub' \
      'export APACHE_RUN_GROUP=intertextual-hub' \
      'export APACHE_PID_FILE=/tmp/apache-run/apache2.pid' \
      'export APACHE_RUN_DIR=/tmp/apache-run' \
      'export APACHE_LOCK_DIR=/tmp/apache-lock' \
      'export APACHE_LOG_DIR=/tmp/apache-log' \
      'export LANG=en_US.UTF-8' \
      'export LC_ALL=en_US.UTF-8' \
    > /etc/apache2/envvars \
 # Apache's packaged logs are symlinks to files in the image. Everything goes to the
 # container runtime instead; the old image reached 9.9 GB here because logrotate is driven
 # by cron and nothing starts cron in a container.
 && rm -rf /var/log/apache2 && mkdir -p /var/log/apache2

# initdb calls getpwuid(), so the runtime uid must exist. 483 matches a real host account,
# so `ps` and `ls -l` agree on both sides. Nothing in this image is ever root: there is no
# gosu and no runtime privilege drop, which is why the compose file needs no cap_add.
RUN groupadd -r -g 483 intertextual-hub \
 && useradd -r -u 483 -g 483 -M -d /nonexistent -s /usr/sbin/nologin intertextual-hub

COPY --from=pyenv /opt/python /opt/python
COPY --from=pyenv /opt/venv   /opt/venv

# PhiloLogic 5.2.12: its interpreter and environment, and its web app laid out as its
# installer lays it out (www/* without dotfiles, and app/ for misconfiguration.html), with
# upstream's gunicorn.conf.py unchanged. The entrypoint runs it on 127.0.0.1:8445 with the
# Hub's wrapper, hub_app.py, as the WSGI application.
COPY --from=philologic5-env /var/lib/philologic5 /var/lib/philologic5
COPY --from=sources /philologic5/www/ /var/lib/philologic5/web_app/
COPY --from=sources /philologic5/app/ /var/lib/philologic5/web_app/app/
# Six databases' web_config.cfg name this stopword list.
COPY --from=sources /philologic5/extras/FrenchStopwords.txt /var/lib/philologic5/extras/FrenchStopwords.txt
# database_root, hitlist_dir and trusted_proxies.
COPY deploy/philologic5/philologic5.cfg /etc/philologic/philologic5.cfg
# The one client of the seven databases: each database's `app` is a link to this directory.
COPY --from=philologic5-client /src/app/dist /var/lib/intertextual-hub/philologic5-client/dist
# The Hub's code around PhiloLogic: the WSGI wrapper and its startup check, the access
# decision it shares with the Hub API (hub_access.py, the same file as api/'s), the
# databases' WSGIHandler, and the access file of no rules the licensed corpora name. Each
# database's `custom_functions` is a link to its directory under philologic5-custom.
COPY deploy/philologic5/hub_app.py deploy/philologic5/hub_custom.py deploy/philologic5/restricted-access.toml \
     /var/lib/intertextual-hub/philologic5/
COPY api/hub_access.py /var/lib/intertextual-hub/philologic5/hub_access.py
COPY deploy/philologic5/custom_functions/ /var/lib/intertextual-hub/philologic5-custom/
# Where PhiloLogic writes, on a read-only root: tmpfs mounts in compose. They exist here so
# that gunicorn.conf.py's on_starting hook finds its log directory and does not create it.
RUN mkdir -p /var/log/philologic5 /var/lib/philologic5/numba_cache /var/cache/philologic5/hitlists \
 && chown 483:483 /var/log/philologic5 /var/lib/philologic5/numba_cache /var/cache/philologic5/hitlists \
 && /var/lib/philologic5/philologic_env/bin/python3 -m compileall -q /var/lib/intertextual-hub/philologic5 \
      /var/lib/intertextual-hub/philologic5-custom /var/lib/philologic5/web_app \
 && test -f /var/lib/intertextual-hub/philologic5-client/dist/index.html

# The embedded TopoLogic. Two different commits, deliberately: the deployed library is
# b4d3b446 (2020-10-09) and the deployed API server is the later 91e2e210 (2020-11-03) —
# the library was never reinstalled after it. Building both from the later ref would
# change behaviour.
COPY --from=sources /topologic-api     /var/lib/topologic/api
COPY --from=sources /topologic-config  /var/lib/topologic/config
COPY deploy/topologic-web_server.sh           /var/lib/topologic/api_server/web_server.sh

# Apache
COPY deploy/apache-ports.conf /etc/apache2/ports.conf
COPY deploy/apache-vhost.conf /etc/apache2/sites-available/intertextual-hub.conf
RUN a2ensite intertextual-hub

# The application. config/appConfig.json is tracked and ships; db_config.json and
# logins.txt arrive only as read-only bind mounts and are never in this image.
WORKDIR /var/www/html/intertextual_hub/Intertextual-Hub-App
COPY api                        ./api
COPY api_server/web_server.sh   ./api_server/web_server.sh
# The same appConfig.json the bundle was built from: the server reads it at runtime too
# (federated_search.py and similar_docs.py, for each database's path and object type).
COPY --from=bundle /build/config/appConfig.json ./config/appConfig.json
COPY --from=bundle /build/web-app/dist ./web-app/dist
# TopoLogic's one bundle for every model. The container's Apache serves it for
# /topologic/<model>/... (pl5-port's vhost); the TopoLogic server's own index routes go unused.
COPY --from=bundle /build/topologic-web/dist /var/lib/topologic/web-dist
# Read at import time by similar_docs.py, via an absolute path. Site-local: it is in no
# upstream repository and existed only inside the old container until this migration.
COPY deploy/site-config/stopwords.txt /var/www/html/intertextual_hub/config/stopwords.txt
# The Hub API mounts the bundle's css/, js/ and img/ as static directories at import: if the
# bundle's layout moves, the build fails here rather than the API at start.
RUN for d in css js img; do test -d web-app/dist/intertextual-hub/$d || exit 1; done

COPY entrypoint.sh /entrypoint.sh
# The four-tier healthcheck the compose file runs (the fourth: the licensed corpora refused).
COPY deploy/healthcheck /usr/local/bin/healthcheck

# OPENBLAS_NUM_THREADS=1: numpy and scipy each bundle an OpenBLAS that starts one thread per
# CPU, so on a 64-core host every gunicorn worker idled with ~127 threads and 100-180 MB of
# their buffers, eight workers competing for the same cores. The served numpy work is small
# (300-dimension word vectors); parallelism here comes from the workers, not from BLAS.
ENV PATH=/opt/venv/bin:/usr/lib/postgresql/18/bin:$PATH \
    OPENBLAS_NUM_THREADS=1 \
    PGDATA=/data/psql/18 \
    PGHOST=/tmp \
    PYTHONUNBUFFERED=1 \
    HOME=/tmp \
    APACHE_RUN_USER=intertextual-hub \
    APACHE_RUN_GROUP=intertextual-hub \
    APACHE_PID_FILE=/tmp/apache2.pid \
    APACHE_RUN_DIR=/tmp/apache-run \
    APACHE_LOCK_DIR=/tmp/apache-lock \
    APACHE_LOG_DIR=/tmp/apache-log

USER 483:483
EXPOSE 8000
ENTRYPOINT ["/entrypoint.sh"]
