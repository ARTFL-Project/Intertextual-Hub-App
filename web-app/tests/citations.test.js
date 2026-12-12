import { mount, RouterLinkStub } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import Citations from "../src/components/Citations.vue";
import { citationParts } from "../src/utils.js";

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
