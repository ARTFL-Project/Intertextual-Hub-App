import json
from typing import Dict, List, Optional

import requests
from fastapi import FastAPI, Request, Response, HTTPException, Query
from fastapi.responses import HTMLResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.cors import CORSMiddleware
from starlette import status


import aligner
import hub_access
import search
import similarity
from config import DB_CONFIG, PHILOLOGIC, PHILO_PATHS
from philo import TextObject
from words import find_similar_words, get_word_evolution, retrieve_associated_words


PHILO_TYPE = {1: "doc", 2: "div1", 3: "div2", 4: "div3", 9: "page"}
RESTRICTED = hub_access.restricted()
DOCUMENTS_AS_DIV1 = {db for db, values in DB_CONFIG["philo_dbs"].items() if values["object_type"] == "doc"}
ORIGINS = ["https://intertextual-hub.uchicago.edu", "https://intertextual-hub-dev.uchicago.edu"]
with open("philologic4_fields.json") as fields_file:
    METADATA_FIELDS = json.load(fields_file)


def load_redirects():
    redirects = {}
    for db, path in PHILO_PATHS.items():
        try:
            with open(f"{path}/data/hub_redirects.json") as redirects_file:
                redirects[db] = json.load(redirects_file)
        except FileNotFoundError:
            pass
    return redirects


REDIRECTS = load_redirects()


app = FastAPI()

app.add_middleware(
    CORSMiddleware, allow_origins=ORIGINS, allow_credentials=True, allow_methods=["*"], allow_headers=["*"],
)


@app.middleware("http")
async def moved_ids(request: Request, call_next):
    parts = request.url.path.split("/")
    if len(parts) > 3 and parts[1] in ("navigate", "document") and parts[2] in REDIRECTS:
        ids = []
        for part in parts[3:]:
            if not part.isdigit():
                break
            ids.append(part)
        new = REDIRECTS[parts[2]].get(" ".join(ids))
        if new is not None:
            path = "/".join([*parts[:3], *new.split(), *parts[3 + len(ids):]])
            query = request.url.query
            return RedirectResponse(path + (f"?{query}" if query else ""), status_code=301)
    return await call_next(request)


class PrivateGetText:
    """Cache-Control: private, no-store on every get_text answer, whatever its status: the validation 422 and an
    unhandled 500 included, which never reach the handler's own response."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not scope["path"].startswith("/get_text/"):
            return await self.app(scope, receive, send)
        started = False

        async def private_send(message):
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
                headers = [(k, v) for k, v in message.get("headers", []) if k.lower() != b"cache-control"]
                message = {**message, "headers": headers + [(b"cache-control", b"private, no-store")]}
            await send(message)

        try:
            await self.app(scope, receive, private_send)
        except Exception:
            if not started:
                headers = [(b"content-type", b"text/plain; charset=utf-8"), (b"content-length", b"21")]
                await private_send({"type": "http.response.start", "status": 500, "headers": headers})
                await private_send({"type": "http.response.body", "body": b"Internal Server Error"})
            raise


app.add_middleware(PrivateGetText)


app.mount("/css", StaticFiles(directory="../web-app/dist/intertextual-hub/css"), name="css")
app.mount("/js", StaticFiles(directory="../web-app/dist/intertextual-hub/js"), name="js")
app.mount("/img", StaticFiles(directory="../web-app/dist/intertextual-hub/img"), name="img")
app.mount("/public", StaticFiles(directory="../web-app/dist/"), name="public")


@app.get("/")
@app.get("/navigate/{philo_db}/{doc}")
@app.get("/navigate/{philo_db}/{doc}/{div1}")
@app.get("/navigate/{philo_db}/{doc}/{div1}/{div2}")
@app.get("/navigate/{philo_db}/{doc}/{div1}/{div2}/{div3}")
@app.get("/navigate/{philo_db}/{doc}/{div1}/{div2}/{div3}/{para}")
@app.get("/navigate/{philo_db}/{doc}/{div1}/{div2}/{div3}/{para}/{sent}")
@app.get("/navigate/{philo_db}/{doc}/{div1}/{div2}/{div3}/{para}/{sent}/{word}")
@app.get("/navigate/{philo_db}/{doc}/{div1}/{div2}/{div3}/{para}/{sent}/{word}/{byte_offset}/{page}")
@app.get("/seq-pair/search")
@app.get("/search")
@app.get("/topic/{topic}")
@app.get("/document/{db}/{doc}")
@app.get("/document/{db}/{doc}/{div1}")
@app.get("/document/{db}/{doc}/{div1}/{div2}")
@app.get("/document/{db}/{doc}/{div1}/{div2}/{div3}")
@app.get("/document/{db}/{doc}/{div1}/{div2}/{div3}/{para}")
@app.get("/document/{db}/{doc}/{div1}/{div2}/{div3}/{para}/{sent}")
@app.get("/document/{db}/{doc}/{div1}/{div2}/{div3}/{para}/{sent}/{word}")
@app.get("/document/{db}/{doc}/{div1}/{div2}/{div3}/{para}/{sent}/{word}/{byte_offset}/{page}")
@app.get("/word/{word}")
def home():
    with open("../web-app/dist/index.html") as html:
        index_html = html.read()
    return HTMLResponse(index_html)


def metadata_value(field, value):
    if value is None or (field == "year" and value in (0, "0")):
        return ""
    return str(value)


def navigation(request: Request, philo_db: str, ids: List[str], byte: Optional[str] = None, passages=None):
    as_div1 = philo_db in DOCUMENTS_AS_DIV1 and len(ids) == 1
    params = {"philo_id": " ".join(ids + ["1"] if as_div1 else ids), "byte": byte}
    headers = {"Cookie": request.headers["cookie"]} if philo_db in RESTRICTED and "cookie" in request.headers else {}
    url = f"{PHILOLOGIC}/{philo_db}/reports/navigation.py"
    if passages is None:
        response = requests.get(url, params=params, headers=headers)
    else:
        response = requests.post(url, params=params, json={"passages": passages}, headers=headers)
    if response.status_code != 200:
        try:
            detail = response.json().get("description") or response.reason
        except (ValueError, AttributeError):
            detail = response.reason
        code = response.status_code if 400 <= response.status_code < 500 else 502
        raise HTTPException(status_code=code, detail=detail)
    text_object = response.json()
    fields = METADATA_FIELDS.get(philo_db) or list(text_object["metadata_fields"])
    if as_div1:
        text_object["prev"] = text_object["next"] = ""
        text_object["metadata_fields"] = TextObject(PHILO_PATHS[philo_db], ids[0]).values(fields)
    else:
        text_object["metadata_fields"] = {
            field: metadata_value(field, text_object["metadata_fields"].get(field)) for field in fields
        }
    return text_object


@app.get("/get_text/{philo_db}")
def get_text(
    request: Request,
    philo_db: str,
    philo_id: str,
    direction: Optional[str] = None,
    pairid: Optional[str] = None,
    intertextual: Optional[bool] = None,
    byte: Optional[str] = None,
):
    if philo_db in RESTRICTED and hub_access.session_user(request.headers.get("cookie")) is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Invalid authentication")
    text_object_id: List[str] = philo_id.split()
    while text_object_id and text_object_id[-1] == "0":
        text_object_id.pop()
    text_object_id = REDIRECTS.get(philo_db, {}).get(" ".join(text_object_id), " ".join(text_object_id)).split()
    if len(text_object_id) not in PHILO_TYPE:
        detail = "philo_id must name a document, a div or a page"
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=detail)
    text_object_type = PHILO_TYPE[len(text_object_id)]
    if pairid is not None:
        passage_data = aligner.get_passage_byte_offsets(pairid, direction)
        if passage_data is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="no such pairid")
        philo_text_object = navigation(request, philo_db, text_object_id, passages=passage_data["passages"])
        return {
            "text": philo_text_object["text"],
            "prev": philo_text_object["prev"],
            "next": philo_text_object["next"],
            "imgs": philo_text_object["imgs"],
            "intertextual_metadata": [[passage_data["metadata"]] for _ in passage_data["metadata"]["passages"]],
            "doc_metadata": {
                field: value for field, value in passage_data["metadata"].items() if field.startswith(direction)
            },
            "object_type": text_object_type,
        }
    elif intertextual is True:
        if direction not in ("source", "target"):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="direction must be source or target")
        passage_data, metadata_list, doc_metadata, docs_cited = aligner.get_passage_by_philo_id(
            text_object_id, philo_db, direction=direction
        )
        if passage_data is None:
            philo_text_object = navigation(request, philo_db, text_object_id)
            return {
                "text": philo_text_object["text"],
                "prev": philo_text_object["prev"],
                "next": philo_text_object["next"],
                "imgs": philo_text_object["imgs"],
                "doc_metadata": {
                    f"{direction}_philo_db": philo_db,
                    f"{direction}_philo_id": " ".join(text_object_id),
                    f"{direction}_date": philo_text_object["metadata_fields"]["year"],
                    **{f"{direction}_{field}": value for field, value in philo_text_object["metadata_fields"].items()},
                },
                "intertextual_metadata": [],
                "object_type": text_object_type,
            }
        philo_text_object = navigation(request, philo_db, text_object_id, passages=passage_data)
        return {
            "text": philo_text_object["text"],
            "prev": philo_text_object["prev"],
            "next": philo_text_object["next"],
            "imgs": philo_text_object["imgs"],
            "intertextual_metadata": metadata_list,
            "doc_metadata": doc_metadata,
            "docs_cited": docs_cited,
            "object_type": text_object_type,
        }
    else:
        philo_text_object = navigation(request, philo_db, text_object_id, byte=byte)
        if direction is not None:
            prefix = f"{direction}_"
        else:
            prefix = ""
        return {
            "text": philo_text_object["text"],
            "prev": philo_text_object["prev"],
            "imgs": philo_text_object["imgs"],
            "next": philo_text_object["next"],
            "doc_metadata": {
                f"{prefix}philo_db": philo_db,
                f"{prefix}philo_id": " ".join(text_object_id),
                f"{prefix}date": philo_text_object["metadata_fields"]["year"],
                **{f"{prefix}{field}": value for field, value in philo_text_object["metadata_fields"].items()},
            },
            "intertextual_metadata": [],
            "object_type": text_object_type,
        }


@app.get("/search_alignments")
def search_alignments(request: Request, start: int = Query(ge=0)):
    results = aligner.search_alignments(**{**request.query_params, "start": start})
    return results


@app.get("/search_alignments2")
def search_alignments2(request: Request):
    results = aligner.search_alignments2(**request.query_params)
    return results[:50]


@app.get("/retrieve_passages/{pairid}")
def retrieve_passages(pairid: str):
    passages = aligner.get_passages(pairid)
    if passages is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="no passages for this pairid")
    return passages


@app.get("/retrieve_passage/{pairid}")
def retrieve_passage(pairid: str, start_byte: int, direction: str):
    passage = aligner.get_passage(pairid, start_byte, direction)
    if passage is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="no passages for this pairid")
    return passage


@app.post("/retrieve_passages_all/")
def retrieve_passages_all(passages: Dict[str, List[str]]):
    passage_objects = aligner.get_passages_by_pairids_and_passageids(passages["pairids"], passages["passageids"])
    return passage_objects


@app.get("/check_for_alignments/{philo_db}/")
def check_for_alignments(philo_db: str, philo_id: str):
    counts = aligner.check(philo_db, philo_id)
    return counts


@app.get("/search_texts")
def search_texts(request: Request):
    try:
        author, title, head, start_date, end_date, collections, periods, opbind, stemmed, limit = search.query_parser(
            request.query_params
        )
    except ValueError:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="limit must be a non-negative integer")
    try:
        if "words" in request.query_params:
            searchwords = request.query_params["words"]
            results, doc_count = search.word_search(
                searchwords, author, title, head, start_date, end_date, collections, periods, opbind, limit, stemmed
            )
        else:
            results, doc_count = search.metadata_search(
                author, title, head, start_date, end_date, collections, periods, limit
            )
    except search.NoCriteria:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="search_texts needs words or metadata")
    return {"results": results, "doc_count": doc_count}


@app.get("/get_word_vectors/{word}")
def get_word_vectors(word: str):
    word_evolution, word_movers, overall_movers = get_word_evolution(word)
    return {"evolution": word_evolution, "movers": word_movers, "overall_movers": overall_movers}


@app.get("/get_similar_docs/{philo_db}")
def get_similar_docs(philo_db: str, philo_id: str):
    if not similarity.known(philo_db, philo_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="no such text object")
    similar_docs = similarity.retrieve_similar_docs(philo_db, philo_id)
    return similar_docs


@app.post("/submit_passage")
def submit_passage(passage: Dict[str, str]):
    similar_docs = similarity.submit_passage(passage["passage"])
    return similar_docs


@app.get("/get_associated_words/{word}")
def get_associated_words(word: str):
    associated_words = retrieve_associated_words(word)
    return associated_words


@app.get("/get_similar_words/{word}")
def get_similar_words(word: str):
    similar_words = find_similar_words(word)
    return similar_words


@app.post("/login")
def access_request(response: Response, credentials: Dict[str, str]):
    if hub_access.login(credentials.get("username"), credentials.get("password")):
        response.headers.append("set-cookie", hub_access.session_cookie(credentials["username"]))
        return True
    return False
