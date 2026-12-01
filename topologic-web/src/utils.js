import { appConfig } from "./config.js";

export function paramsToUrlString(params) {
    return Object.keys(params)
        .map((param) => `${param}=${encodeURIComponent(params[param])}`)
        .join("&");
}

export function philoIdOf(metadata) {
    return String(metadata[`philo_${metadata.philo_type}_id`] || "");
}

export function documentLink(db, metadata) {
    return `/document/${db}/${philoIdOf(metadata).split(" ").join("/")}`;
}

export function fullTextLink(db, metadata) {
    const root = appConfig.philoDBs[db]?.url || `/philologic/${db}`;
    const id = philoIdOf(metadata);
    if (metadata.philo_type == "doc") return `${root}/navigate/${id}/table-of-contents/`;
    return `${root}/navigate/${id.split(" ").join("/")}/`;
}

export function concordanceLink(word, metadata) {
    const params = { q: `${word}.*` };
    for (const field of ["author", "title", "head"]) {
        if (metadata[field] && metadata[field].length) params[field] = `"${metadata[field]}"`;
    }
    const root = appConfig.philoDBs[metadata.philo_db]?.url || `/philologic/${metadata.philo_db}`;
    return `${root}/query?report=concordance&${paramsToUrlString(params)}`;
}

export function corpusSearchLink(word) {
    return `/search?words=${encodeURIComponent(word)}`;
}

export function percentages(values) {
    const sum = values.reduce((a, b) => a + b, 0);
    return values.map((value) => ((value / sum) * 100).toFixed(2));
}

export function periodRange(labels, { startDate, endDate }) {
    const startIndex = labels.indexOf(startDate);
    let endIndex = labels.length;
    for (let index = 0; index < labels.length; index += 1) {
        if (labels[index] > endDate) {
            endIndex = index + 1;
            break;
        }
    }
    return [startIndex, endIndex];
}

export function groupByInitial(values) {
    if (!values.length) return [[], []];
    const groups = [];
    for (const value of values) {
        const initial = String(value)[0].toUpperCase();
        const last = groups.at(-1);
        if (last && last.initial === initial) last.values.push(value);
        else groups.push({ initial, values: [value] });
    }
    const half = Math.floor(groups.length / 2);
    return [groups.slice(0, half), groups.slice(half)];
}
