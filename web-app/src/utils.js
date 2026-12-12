import { appConfig, objectLevels, philoDbs } from "./config.js";

export function paramsToRoute(formValues, path) {
    const query = Object.fromEntries(Object.entries(formValues).filter(([, value]) => value));
    return { path, query };
}

export function paramsToUrlString(params) {
    return Object.keys(params)
        .map((param) => `${param}=${encodeURIComponent(params[param])}`)
        .join("&");
}

export function copyObject(object) {
    return JSON.parse(JSON.stringify(object));
}

export function deepEqual(x, y) {
    const keys = Object.keys;
    return x && y && typeof x === "object" && typeof x === typeof y
        ? keys(x).length === keys(y).length && keys(x).every((key) => deepEqual(x[key], y[key]))
        : x === y;
}

export function pluralize(word, count) {
    if (count == "1") return word;
    if (word == "this") return `these ${count}`;
    if (word.match(/this /)) {
        const [, noun, last] = word.split(" ");
        return `these ${noun} ${last}s`;
    }
    return `${word}s`;
}

const levels = { 1: "doc", 2: "div1", 3: "div2", 4: "div3", 9: "page" };

export function objectTypeOfId(philoId) {
    return levels[philoId.split(" ").length];
}

export function philoIdFromRoute(doc) {
    const parts = doc.split("/");
    if (parts.length == 9) return parts.join(" ");
    const id = [];
    for (const part of parts) {
        if (part == "0") break;
        id.push(part);
    }
    return id.join(" ");
}

export function textRequestId(db, doc) {
    const routeId = philoIdFromRoute(doc);
    if (objectTypeOfId(routeId) != objectLevels[db] && doc.split("/").length < 7) {
        return `${doc.split("/").join(" ").trim()} 1`;
    }
    return routeId;
}

export function documentRequestId(doc) {
    return `${doc.split("/").join(" ").trim()} 1`;
}

export function objectId(philoId, objectType) {
    const parts = philoId.split(" ");
    if (objectType == "doc") return parts[0];
    if (objectType == "div1") return parts.slice(0, 2).join("/");
    return parts.slice(0, 3).join("/");
}

export function readLink(db, philoId) {
    return `/navigate/${db}/${objectId(philoId, philoDbs[db].object_type)}`;
}

export function topicLink(db, philoId) {
    return `/document/${db}/${objectId(philoId, philoDbs[db].object_type)}`;
}

export function navigateRoute(db, philoId, pairid, direction) {
    return paramsToRoute({ pairid, direction }, `/navigate/${db}/${philoId.split(" ").join("/")}`);
}

export function citationParts(docPair, db, { direction, nolink } = {}) {
    const prefix = direction ? `${direction}_` : "";
    const objectLevel = philoDbs[db].object_type;
    const parts = [];
    let noDate = true;
    for (const field of philoDbs[db].citation_fields) {
        let value = docPair[`${prefix}${field}`];
        if (typeof value == "undefined") continue;
        if (value === null) value = "";
        if (field === "date") {
            noDate = false;
            if (typeof value == "string" && value.endsWith("-01-01")) value = value.replace(/-01-01/, "");
        }
        const link =
            !nolink &&
            ((objectLevel == "doc" && field == "title") ||
                ((objectLevel == "div1" || objectLevel == "div2") && field == "head"));
        parts.push({ name: field, field: value, style: appConfig.styles[field], link });
    }
    if (noDate && typeof docPair.year != "undefined") {
        parts.push({ name: "year", field: docPair.year, style: appConfig.styles.date, link: false });
    }
    return parts.map((part, index) => ({
        ...part,
        separator: (part.field.length > 0 || part.link) && index != parts.length - 1,
    }));
}

export function concordanceLink(word, metadata) {
    const params = { q: `${word}.*` };
    for (const field of ["author", "title", "head"]) {
        if (metadata[field] && metadata[field].length) params[field] = `"${metadata[field]}"`;
    }
    return `${philoDbs[metadata.philo_db].url}/query?report=concordance&${paramsToUrlString(params)}`;
}

export function dictionaryLink(selection, date) {
    const year = String(date || "").split("-")[0];
    const century = parseInt(year.slice(0, year.length - 2));
    let range = `${century}00-${century + 1}00`;
    if (range == "NaN00-NaN00") range = "";
    return `https://artflsrv04.uchicago.edu/quickdict/?docyear=${range}&strippedhw=${encodeURIComponent(selection)}`;
}
