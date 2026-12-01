import { describe, expect, it } from "vitest";
import { topicColors } from "../src/charts.js";
import {
    concordanceLink,
    corpusSearchLink,
    documentLink,
    fullTextLink,
    groupByInitial,
    percentages,
    periodRange,
} from "../src/utils.js";

const doc = { philo_type: "doc", philo_doc_id: "22357", philo_db: "frc", author: "Anon", title: "Adresse", head: "" };
const div2 = { philo_type: "div2", philo_div2_id: "1407 367 1", philo_db: "hubeccofr", author: "A", title: "T", head: "Chap. I" };

describe("links", () => {
    it("opens a document's topics inside TopoLogic", () => {
        expect(documentLink("frc", doc)).toBe("/document/frc/22357");
        expect(documentLink("hubeccofr", div2)).toBe("/document/hubeccofr/1407/367/1");
    });

    it("sends full text to PhiloLogic on this host, as production does", () => {
        expect(fullTextLink("frc", doc)).toBe("/philologic/frc/navigate/22357/table-of-contents/");
        expect(fullTextLink("hubeccofr", div2)).toBe("/philologic/hubeccofr/navigate/1407/367/1/");
    });

    it("builds the Hub's concordance link, quoted metadata and no object id (D5)", () => {
        const link = concordanceLink("liberté", div2);
        expect(link.startsWith("/philologic/hubeccofr/query?report=concordance&")).toBe(true);
        const params = new URLSearchParams(link.split("?")[1]);
        expect(params.get("q")).toBe("liberté.*");
        expect(params.get("author")).toBe('"A"');
        expect(params.get("title")).toBe('"T"');
        expect(params.get("head")).toBe('"Chap. I"');
        expect(link).not.toMatch(/philo_\w+_id|undefined/);
        expect(new URLSearchParams(concordanceLink("loi", doc).split("?")[1]).has("head")).toBe(false);
    });

    it("searches the Hub's collections for a word without a document", () => {
        expect(corpusSearchLink("droit naturel")).toBe("/search?words=droit%20naturel");
    });
});

describe("numbers", () => {
    it("keeps the periods of the time series config", () => {
        const labels = [1780, 1789, 1790, 1795, 1799, 1800, 1801];
        expect(periodRange(labels, { startDate: 1789, endDate: 1799 })).toEqual([1, 6]);
        expect(periodRange([1700, 1710, 1800], { startDate: 1700, endDate: 1800 })).toEqual([0, 3]);
    });

    it("gives percentages of the sum to two places", () => {
        expect(percentages([1, 1, 2])).toEqual(["25.00", "25.00", "50.00"]);
    });

    it("groups values by initial into two halves", () => {
        const [left, right] = groupByInitial(["abbé", "Amour", "bien", "chose", "droit"]);
        expect(left.map((g) => g.initial)).toEqual(["A", "B"]);
        expect(right.map((g) => g.initial)).toEqual(["C", "D"]);
        expect(left[0].values).toEqual(["abbé", "Amour"]);
        expect(groupByInitial([])).toEqual([[], []]);
    });

    it("draws every topic's line at 3:1 or more against white (1.4.11)", () => {
        const channel = (c) => (c / 255 <= 0.03928 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
        for (const color of topicColors(250)) {
            const [r, g, b] = color.match(/\d+/g).map(Number);
            const luminance = 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
            expect(1.05 / (luminance + 0.05)).toBeGreaterThanOrEqual(3);
        }
        expect(new Set(topicColors(100)).size).toBeGreaterThan(90);
    });
});
