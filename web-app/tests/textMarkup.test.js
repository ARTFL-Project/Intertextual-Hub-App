import { describe, expect, it } from "vitest";
import { galleryItems, hubNavigatePath, imageLists, labelPageBreaks, markHeadings, pageNumberOf, passageGroups, rewriteInternalLinks } from "../src/textMarkup.js";

function fragment(html) {
    const div = document.createElement("div");
    div.innerHTML = html;
    return div;
}

describe("links inside texts (D7)", () => {
    it("sends PhiloLogic's relative navigate links to the Hub's reader", () => {
        expect(hubNavigatePath("marat", "navigate/158/2#n1-link-back")).toBe("/navigate/marat/158/2#n1-link-back");
        expect(hubNavigatePath("marat", "/navigate/158/3")).toBe("/navigate/marat/158/3");
        const root = fragment(
            '<a class="xml-ref-cross" href="navigate/12/3/4">voir</a>' +
                '<a link="/navigate/158/3#n2-link-back" class="btn btn-sm btn-light link-back" role="button">Go back to text</a>' +
                '<a class="xml-ref-cross" href="https://example.org/">out</a>'
        );
        rewriteInternalLinks(root, "marat");
        const links = root.querySelectorAll("a");
        expect(links[0].getAttribute("href")).toBe("/navigate/marat/12/3/4");
        expect(links[1].getAttribute("href")).toBe("/navigate/marat/158/3#n2-link-back");
        expect(links[2].getAttribute("href")).toBe("https://example.org/");
    });
});

describe("page breaks keep today's look on 5.2.12's output", () => {
    it("labels a bare page number and marks image links that lack brackets", () => {
        const root = fragment(
            '<span class="xml-pb-image">785</span>' +
                '<span class="xml-pb-image"><a href="s/1.jpg" large-img="1.jpg" class="page-image-link" data-gallery>page 12</a></span>' +
                '<span class="xml-pb-image">--786--</span>' +
                '<span class="xml-pb-image"><a href="s/2.jpg" class="page-image-link">[page 13]</a></span>' +
                '<span class="xml-pb-image"><a href="https://archive.org/stream/x/#0" large-img="https://archive.org/stream/x/#0" target="_blank">page 1</a></span>'
        );
        labelPageBreaks(root);
        const breaks = root.querySelectorAll(".xml-pb-image");
        expect(breaks[0].classList.contains("pb-bare")).toBe(true);
        expect(breaks[0].querySelector(".visually-hidden").textContent).toBe("Page ");
        expect(breaks[1].querySelector("a").classList.contains("pb-link-bare")).toBe(true);
        expect(breaks[2].classList.contains("pb-bare")).toBe(false);
        expect(breaks[3].querySelector("a").classList.contains("pb-link-bare")).toBe(false);
        expect(breaks[4].querySelector("a").classList.contains("pb-link-bare")).toBe(true);
        expect(breaks[4].classList.contains("pb-bare")).toBe(false);
        labelPageBreaks(root);
        expect(breaks[0].querySelectorAll(".pb-label").length).toBe(1);
    });

    it("reads page numbers for the gallery's alternative text", () => {
        expect(pageNumberOf("page 12")).toBe("12");
        expect(pageNumberOf("[page 13]")).toBe("13");
        expect(pageNumberOf("", "Volume1/3927732s.jpg")).toBe("3927732s.jpg");
    });
});

describe("passages", () => {
    it("groups each marker with the spans of its passage", () => {
        const root = fragment(
            '<span class="passage-marker" data-offsets="11036-11139" n="0"></span><span class="passage-0" n="0">commis</span> et ' +
                '<span class="passage-0" n="0">existât</span><span n="0" id="end-passage-0"></span>' +
                '<span class="passage-marker" data-offsets="20-30" n="1"></span><span class="passage-1" n="1">b</span>'
        );
        const groups = passageGroups(root);
        expect(groups.map((g) => [g.n, g.offsets, g.spans.length])).toEqual([
            ["0", ["11036", "11139"], 2],
            ["1", ["20", "30"], 1],
        ]);
    });
});

describe("headings", () => {
    it("gives headwords a heading role, nested by division", () => {
        const root = fragment('<div class="philologic-fragment"><div><b class="headword">A</b><div><b class="headword">B</b></div></div></div>');
        markHeadings(root);
        const [a, b] = root.querySelectorAll(".headword");
        expect([a.getAttribute("role"), a.getAttribute("aria-level"), b.getAttribute("aria-level")]).toEqual(["heading", "2", "3"]);
    });

    it("gives 5.2.12's own role=heading a level", () => {
        const root = fragment('<div class="philologic-fragment"><div><b role="heading">Titre</b></div></div>');
        markHeadings(root);
        expect(root.querySelector("b").getAttribute("aria-level")).toBe("2");
    });
});

describe("page images", () => {
    it("splits the pages before and after the object as production did, on the configured root", () => {
        const imgs = { all_imgs: [["a.jpg"], ["b.jpg", "B.jpg"], ["c.jpg"], ["d.jpg"]], current_obj_img: ["b.jpg", "c.jpg"] };
        const { before, after } = imageLists(imgs, "https://h/images", "current_obj_img", "all_imgs");
        expect(before).toEqual([["https://h/images/a.jpg", "https://h/images/a.jpg"]]);
        expect(after).toEqual([["https://h/images/d.jpg", "https://h/images/d.jpg"]]);
        const root = fragment('<a class="page-image-link" href="s/b.jpg" large-img="B.jpg">page 2</a>');
        const items = galleryItems(root, "page-image-link", before, after);
        expect(items.map((i) => i.href)).toEqual(["https://h/images/a.jpg", "s/b.jpg", "https://h/images/d.jpg"]);
        expect(items[1].large).toBe("B.jpg");
    });
});
