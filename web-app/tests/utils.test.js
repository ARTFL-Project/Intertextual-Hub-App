import { describe, expect, it } from "vitest";
import {
    citationParts,
    concordanceLink,
    dictionaryLink,
    documentRequestId,
    navigateRoute,
    objectId,
    paramsToRoute,
    paramsToUrlString,
    philoIdFromRoute,
    pluralize,
    readLink,
    textRequestId,
    topicLink,
} from "../src/utils.js";

describe("query building", () => {
    it("drops empty fields from a route", () => {
        expect(paramsToRoute({ words: "a b", binding: "", stemmed: false, limit: 100 }, "/search")).toEqual({
            path: "/search",
            query: { words: "a b", limit: 100 },
        });
    });

    it("encodes values as the Vue 2 mixin did", () => {
        expect(paramsToUrlString({ words: "liberté égalité", date: "1770<=>1799" })).toBe(
            "words=libert%C3%A9%20%C3%A9galit%C3%A9&date=1770%3C%3D%3E1799"
        );
    });
});

describe("pluralize", () => {
    it.each([
        ["passage", 1, "passage"],
        ["passage", 3, "passages"],
        ["this", 3, "these 3"],
        ["this", "1", "this"],
        ["this search term", 2, "these search terms"],
        ["Show passage", 2, "Show passages"],
    ])("%s × %s", (word, count, expected) => expect(pluralize(word, count)).toBe(expected));
});

describe("philo ids", () => {
    it("reads a route's id up to the first zero", () => {
        expect(philoIdFromRoute("100/14/1")).toBe("100 14 1");
        expect(philoIdFromRoute("100/0/0")).toBe("100");
        expect(philoIdFromRoute("1/2/3/4/5/6/7/8/9")).toBe("1 2 3 4 5 6 7 8 9");
    });

    it("asks for a virtual object when the id is above the collection's level", () => {
        expect(textRequestId("hub18thcfrench", "100/14/1")).toBe("100 14 1");
        expect(textRequestId("frc", "16745")).toBe("16745");
        expect(textRequestId("hub18thcfrench", "100/14")).toBe("100 14 1");
        expect(textRequestId("marat", "1/2")).toBe("1 2");
    });

    it("always adds the virtual level for the topic view, as production does", () => {
        expect(documentRequestId("16745")).toBe("16745 1");
        expect(documentRequestId("100/14/1")).toBe("100 14 1 1");
    });

    it("cuts ids to the collection's object level", () => {
        expect(objectId("16745 0 0 0", "doc")).toBe("16745");
        expect(objectId("12 3 4 5", "div1")).toBe("12/3");
        expect(objectId("12 3 4 5", "div2")).toBe("12/3/4");
        expect(readLink("ap", "28 39 1 0 0")).toBe("/navigate/ap/28/39/1");
        expect(topicLink("frc", "16745 0 0")).toBe("/document/frc/16745");
    });

    it("builds pair links with only the parameters given", () => {
        expect(navigateRoute("frc", "16745 0", "abc", "source")).toEqual({
            path: "/navigate/frc/16745/0",
            query: { pairid: "abc", direction: "source" },
        });
    });
});

describe("citations", () => {
    it("follows citation_fields, shortens -01-01 dates and links the title of doc collections", () => {
        const parts = citationParts({ author: "Rousseau", title: "Du contrat social", date: "1762-01-01" }, "frc");
        expect(parts.map((p) => p.field)).toEqual(["Rousseau", "Du contrat social", "1762"]);
        expect(parts.map((p) => p.link)).toEqual([false, true, false]);
        expect(parts.map((p) => p.separator)).toEqual([true, true, false]);
        expect(parts[0].style).toEqual({ "font-variant": "small-caps", color: "#000" });
    });

    it("links the head of div collections, reads prefixed fields and falls back to the year", () => {
        const parts = citationParts(
            { source_author: "A", source_head: "", source_title: "T", source_year: 1, year: 1790 },
            "hub18thcfrench",
            { direction: "source" }
        );
        expect(parts.map((p) => p.field)).toEqual(["A", "", "T", 1790]);
        expect(parts[1].link).toBe(true);
        expect(parts[1].separator).toBe(true);
    });

    it("links nothing when asked", () => {
        expect(citationParts({ title: "T" }, "frc", { nolink: true })[0].link).toBe(false);
    });
});

describe("outbound links", () => {
    it("builds the concordance link with quoted metadata", () => {
        expect(concordanceLink("peuple", { philo_db: "frc", author: "Marat", title: "L'Ami", head: "" })).toBe(
            "/philologic/frc/query?report=concordance&q=peuple.*&author=%22Marat%22&title=%22L'Ami%22"
        );
    });

    it("sends the dictionary lookup to artflsrv04 with the text's century", () => {
        expect(dictionaryLink("liberté", "1789-07-14")).toBe(
            "https://artflsrv04.uchicago.edu/quickdict/?docyear=1700-1800&strippedhw=libert%C3%A9"
        );
        expect(dictionaryLink("mot", "")).toBe("https://artflsrv04.uchicago.edu/quickdict/?docyear=&strippedhw=mot");
    });
});
