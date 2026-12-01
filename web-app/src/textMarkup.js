export function hubNavigatePath(db, philoPath) {
    const [path, hash] = String(philoPath).split("#");
    const ids = path.replace(/^\/?navigate\//, "").replace(/\/+$/, "").split(/[/ ]/).filter(Boolean);
    return `/navigate/${db}/${ids.join("/")}${hash ? `#${hash}` : ""}`;
}

export function rewriteInternalLinks(root, db) {
    for (const link of root.querySelectorAll("a.xml-ref-cross[href]")) {
        const href = link.getAttribute("href");
        if (/^\/?navigate\//.test(href)) link.setAttribute("href", hubNavigatePath(db, href));
    }
    for (const link of root.querySelectorAll("a.link-back")) {
        const target = link.getAttribute("link") || link.getAttribute("href") || "";
        if (/^\/?navigate\//.test(target)) {
            link.setAttribute("href", hubNavigatePath(db, target));
            link.removeAttribute("link");
        }
    }
}

const bareNumber = /^\s*[\divxlcdmIVXLCDM]+[a-z]?\s*$/;

export function labelPageBreaks(root) {
    for (const pageBreak of root.querySelectorAll(".xml-pb-image")) {
        const link = pageBreak.querySelector("a.page-image-link, a[large-img]");
        if (link) {
            if (!/^\s*\[/.test(link.textContent)) link.classList.add("pb-link-bare");
            continue;
        }
        if (!bareNumber.test(pageBreak.textContent) || pageBreak.querySelector(".pb-label")) continue;
        pageBreak.classList.add("pb-bare");
        const label = document.createElement("span");
        label.className = "visually-hidden pb-label";
        label.textContent = "Page ";
        pageBreak.prepend(label);
    }
}

export function markHeadings(root) {
    for (const heading of root.querySelectorAll(".headword, [role=heading]")) {
        if (heading.getAttribute("aria-level")) continue;
        let depth = 0;
        for (let el = heading.parentElement; el && el !== root; el = el.parentElement) {
            const own = el.tagName == "DIV" && el.querySelector(":scope > .headword, :scope > [role=heading]");
            if (own && own !== heading) depth++;
        }
        heading.setAttribute("role", "heading");
        heading.setAttribute("aria-level", String(Math.min(depth + 2, 6)));
    }
}

export function passageGroups(root) {
    return [...root.querySelectorAll(".passage-marker")].map((marker) => ({
        n: marker.getAttribute("n"),
        offsets: (marker.dataset.offsets || "").split("-"),
        marker,
        spans: [...root.querySelectorAll(`.passage-${marker.getAttribute("n")}`)],
    }));
}

export function pageNumberOf(text, file) {
    const match = /(\d+)\s*\]?\s*$/.exec(text || "");
    if (match) return match[1];
    return (file || "").split("/").pop() || "";
}

export function galleryItems(root, imageType, before = [], after = []) {
    const inText = [...root.querySelectorAll(`.${imageType}`)].map((el) => ({
        href: el.getAttribute("href") || el.getAttribute("src"),
        large: el.getAttribute("large-img") || el.getAttribute("href") || el.getAttribute("src"),
        label: el.textContent.trim(),
        el,
    }));
    const outside = (list) => list.map(([href, large]) => ({ href, large, label: "", el: null }));
    return [...outside(before), ...inText, ...outside(after)];
}

export function imageLists(imgs, root, current, all) {
    const before = [];
    const after = [];
    const currentImgs = imgs[current] || [];
    const allImgs = imgs[all] || [];
    if (!currentImgs.length) return { before, after };
    const url = (file) => `${root}/${file}`;
    let beforeIndex = 0;
    for (let i = 0; i < allImgs.length; i++) {
        const img = allImgs[i];
        if (currentImgs.indexOf(img[0]) === -1) before.push([url(img[0]), url(img.length == 2 ? img[1] : img[0])]);
        else {
            beforeIndex = i;
            break;
        }
    }
    for (let i = beforeIndex; i < allImgs.length; i++) {
        const img = allImgs[i];
        if (currentImgs.indexOf(img[0]) === -1) after.push([url(img[0]), url(img.length == 2 ? img[1] : img[0])]);
    }
    return { before, after };
}
