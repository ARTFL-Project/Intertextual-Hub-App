import { describe, expect, it } from "vitest";
import { pageItemsFor } from "../src/pagination.js";

const shown = (current, count) => pageItemsFor(current, count, 10).map((p) => p.number ?? "…").join(" ");

describe("pagination as bootstrap-vue's b-pagination-nav showed it (limit 10)", () => {
    it.each([
        [1, 30, "1 2 3 4 5 6 7 8 9 …"],
        [8, 30, "1 2 3 4 5 6 7 8 9 …"],
        [15, 30, "… 11 12 13 14 15 16 17 18 …"],
        [29, 30, "… 22 23 24 25 26 27 28 29 30"],
        [1, 4, "1 2 3 4"],
        [1, 1, "1"],
    ])("page %i of %i", (current, count, expected) => expect(shown(current, count)).toBe(expected));
});
