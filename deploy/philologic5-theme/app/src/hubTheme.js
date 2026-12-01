export function databaseName(dbUrl) {
    const url = dbUrl || (typeof document != "undefined" ? document.baseURI : "");
    try {
        return new URL(url, window.location.href).pathname.replace(/\/+$/, "").split("/").pop() || "";
    } catch {
        return "";
    }
}

export function hubReaderLink(to, dbUrl) {
    if (typeof to != "string") return null;
    const match = /^\/?navigate\/(\d+\/[1-9]\d*(?:\/\d+)*)(\?[^#]*)?$/.exec(to);
    if (!match) return null;
    const db = databaseName(dbUrl);
    return db ? `/navigate/${db}/${match[1]}${match[2] || ""}` : null;
}

export function internetArchiveId(fields, dbUrl) {
    if (databaseName(dbUrl) != "frc" || !fields?.identifiers) return "";
    return String(fields.identifiers).trim();
}

export function markDatabase(dbUrl) {
    document.documentElement.dataset.hubDb = databaseName(dbUrl);
}
