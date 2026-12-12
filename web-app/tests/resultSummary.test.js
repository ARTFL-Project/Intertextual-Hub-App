import { flushPromises, mount, RouterLinkStub } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { nextTick, reactive } from "vue";

const route = reactive({ name: "SeqPairResultsSummary", fullPath: "/seq-pair/search?source_author=Rousseau", query: { source_author: "Rousseau" } });
const pair = (pairid) => ({
    pairid,
    passage_number: 1,
    source_philo_db: "frc",
    target_philo_db: "marat",
    source_philo_id: "1 0 0 0 0 0 0",
    target_philo_id: "2 0 0 0 0 0 0",
    source_author: "Rousseau",
    target_author: "Marat",
});
const searches = {
    Rousseau: { data: { count: 2, results: [pair("good"), pair("orphan")] } },
    Nobody: { data: { count: 0, results: [] } },
};

vi.mock("vue-router", () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/api.js", async () => {
    const actual = await vi.importActual("@/api.js");
    return {
        ...actual,
        http: {
            get: vi.fn((url) => {
                if (url.includes("search_alignments")) {
                    const author = new URL(url, "http://x").searchParams.get("source_author");
                    return author in searches ? Promise.resolve(searches[author]) : Promise.reject({ response: { status: 500 } });
                }
                if (url.endsWith("retrieve_passages/good")) {
                    return Promise.resolve({ data: [{ passageid: "p1", source_passage: "a", target_passage: "b" }] });
                }
                return Promise.reject({ response: { status: 404 } });
            }),
        },
    };
});

import ResultSummary from "../src/components/ResultSummary.vue";

const stubs = { RouterLink: RouterLinkStub, Citations: true, PassagePair: true, ProgressSpinner: true };

async function searchFor(wrapper, author) {
    route.query = author ? { source_author: author } : {};
    route.fullPath = `/seq-pair/search?source_author=${author}`;
    await nextTick();
    await flushPromises();
}

describe("ResultSummary", () => {
    it("tells when a pair's passages cannot be retrieved", async () => {
        route.query = { source_author: "Rousseau" };
        const wrapper = mount(ResultSummary, { global: { stubs } });
        await flushPromises();
        const buttons = wrapper.findAll(".pair-toggle button");
        await buttons[1].trigger("click");
        await flushPromises();
        expect(wrapper.findAll(".reuse-pair")[1].find("[role=alert]").text()).toBe("The passages of this pair could not be retrieved.");
        expect(buttons[1].attributes("aria-expanded")).toBe("false");
        expect(buttons[1].attributes("aria-controls")).toBeUndefined();
        await buttons[0].trigger("click");
        await flushPromises();
        expect(wrapper.findAll(".reuse-pair")[0].find("[role=alert]").exists()).toBe(false);
        expect(buttons[0].attributes("aria-expanded")).toBe("true");
        expect(buttons[0].attributes("aria-controls")).toBe("passages-0");
        expect(wrapper.find("#passages-0").exists()).toBe(true);
    });

    it("names each side of a pair in words, in its side's column", async () => {
        route.query = { source_author: "Rousseau" };
        const wrapper = mount(ResultSummary, { global: { stubs } });
        await flushPromises();
        const card = wrapper.findAll(".reuse-pair")[0];
        const labels = card.findAll(".pair-citations .side-label");
        expect(labels.map((label) => label.text())).toEqual(["Earlier", "Later"]);
        expect(labels[0].element.parentElement.classList).toContain("side-source");
        expect(labels[1].element.parentElement.classList).toContain("side-target");
        const citations = card.findAllComponents({ name: "Citations" });
        expect(citations.map((c) => c.props("direction"))).toEqual(["source", "target"]);
        expect(citations[0].element.parentElement).toBe(labels[0].element.parentElement);
    });

    it("says no matches, or a failed search, instead of a range and a pager", async () => {
        route.query = { source_author: "Rousseau" };
        const wrapper = mount(ResultSummary, { global: { stubs } });
        await flushPromises();
        expect(wrapper.find("h2").text()).toBe("Showing matches 1-2 of 2");
        await searchFor(wrapper, "Nobody");
        expect(wrapper.find("h2").text()).toBe("No matches found.");
        expect(wrapper.find("nav").exists()).toBe(false);
        await searchFor(wrapper, "Rousseau");
        await searchFor(wrapper, "");
        expect(wrapper.find("h2").text()).toBe("The search could not be completed.");
        expect(wrapper.find("nav").exists()).toBe(false);
    });
});
