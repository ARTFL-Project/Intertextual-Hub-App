import { mount, RouterLinkStub } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import CitationSeparator from "../src/components/CitationSeparator.vue";
import Citations from "../src/components/Citations.vue";
import { citationParts } from "../src/utils.js";
import { spoken } from "./spoken.js";

describe("the citation's field names", () => {
    it("names each part by its field, the year fallback included", () => {
        expect(citationParts({ author: "Rousseau", title: "Du contrat social", date: "1762" }, "frc").map((p) => p.name)).toEqual([
            "author",
            "title",
            "date",
        ]);
        expect(citationParts({ source_author: "A", source_head: "H", source_title: "T", year: 1790 }, "hub18thcfrench", { direction: "source" }).map((p) => p.name)).toEqual([
            "author",
            "head",
            "title",
            "year",
        ]);
    });

    it("puts the name on each part as data-field, for the reader's title to style", () => {
        const wrapper = mount(Citations, {
            props: { docPair: { source_author: "Rousseau", source_title: "Du contrat social", source_date: "1762" }, philoDb: "frc", direction: "source", nolink: true },
            global: { stubs: { RouterLink: RouterLinkStub } },
        });
        const parts = wrapper.findAll("[data-field]");
        expect(parts.map((p) => p.attributes("data-field"))).toEqual(["author", "title", "date"]);
        expect(wrapper.get('[data-field="author"]').text()).toContain("Rousseau");
    });
});

describe("the dots between a citation's parts", () => {
    it("are a comma and a space to a screen reader, or a space after a part that ends in punctuation", () => {
        const pause = (after) => mount(CitationSeparator, { props: { after } }).get(".visually-hidden").element.textContent;
        expect(pause("Odes, cantates")).toBe(",\u00a0");
        expect(pause(1723)).toBe(",\u00a0");
        expect(pause("")).toBe(",\u00a0");
        expect(pause("1670-1741.")).toBe("\u00a0");
        expect(pause("Discours sur les Gardes nationales /")).toBe("\u00a0");
        expect(mount(CitationSeparator).get("[aria-hidden=true]").text()).toBe("●");
        expect(mount(CitationSeparator).classes()).toContain("position-relative");
    });

    it("keep the parts apart in what a screen reader reads, the dots still shown", () => {
        const wrapper = mount(Citations, {
            props: { docPair: { source_author: "Rousseau, Jean-Baptiste, 1670-1741.", source_title: "Odes, cantates", source_date: "1723-01-01" }, philoDb: "frc", direction: "source", nolink: true },
            global: { stubs: { RouterLink: RouterLinkStub } },
        });
        expect(spoken(wrapper)).toBe("Rousseau, Jean-Baptiste, 1670-1741. Odes, cantates, 1723");
        expect(wrapper.findAll(".separator [aria-hidden=true]").map((dot) => dot.text())).toEqual(["●", "●"]);
    });
});
