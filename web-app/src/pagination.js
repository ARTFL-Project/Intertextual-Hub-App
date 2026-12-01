const ELLIPSIS_THRESHOLD = 3;

export function pageItemsFor(current, count, limit) {
    let showFirstDots = false;
    let showLastDots = false;
    let links = limit;
    let start = 1;
    if (count <= limit) {
        links = count;
    } else if (current < limit - 1 && limit > ELLIPSIS_THRESHOLD) {
        showLastDots = true;
        links = limit - 1;
    } else if (count - current + 2 < limit && limit > ELLIPSIS_THRESHOLD) {
        showFirstDots = true;
        links = limit - 1;
        start = count - links + 1;
    } else {
        if (limit > ELLIPSIS_THRESHOLD) {
            links = limit - 2;
            showFirstDots = showLastDots = true;
        }
        start = current - Math.floor(links / 2);
    }
    if (start < 1) {
        start = 1;
        showFirstDots = false;
    } else if (start > count - links) {
        start = count - links + 1;
        showLastDots = false;
    }
    links = Math.min(links, count - start + 1);
    const items = Array.from({ length: links }, (_, i) => ({ key: start + i, number: start + i }));
    if (showFirstDots) items.unshift({ key: "before", number: null });
    if (showLastDots) items.push({ key: "after", number: null });
    return items;
}
