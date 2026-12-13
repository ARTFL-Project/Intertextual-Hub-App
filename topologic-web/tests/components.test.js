import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";
import Citations from "../src/components/Citations.vue";
import ModelStatistics from "../src/components/ModelStatistics.vue";
import WordLink from "../src/components/WordLink.vue";

const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:p(.*)*", component: { template: "<div />" } }] });
const modelData = {
    corpus_size: 74785,
    vocabularySize: "6485",
    vectorization: "TFIDF",
    maxTf: 0.7,
    minTf: 0.0025,
    method: "nmf",
    topics: 100,
    appConfig: {
        citations: {
            frc: [
                { field: "author", style: {}, link: false },
                { field: "title", style: { "font-style": "italic" }, link: true },
            ],
        },
    },
};
const global = { plugins: [router], provide: { modelData } };

// The text a screen reader reads: no aria-hidden parts, spaces normalised
function spoken(wrapper) {
    const copy = wrapper.element.cloneNode(true);
    copy.querySelectorAll("[aria-hidden=true]").forEach((el) => el.remove());
    return copy.textContent.replace(/\s+/g, " ").trim();
}

describe("Citations", () => {
    it("links the title to the document's topics and the full text to PhiloLogic", () => {
        const doc = { doc_id: "5", philo_type: "doc", metadata: { philo_type: "doc", philo_doc_id: "22357", author: "Anon", title: "Adresse" } };
        const wrapper = mount(Citations, { props: { doc, philoDb: "frc" }, global });
        const links = wrapper.findAll("a");
        expect(links[0].attributes("href")).toBe("/document/frc/22357");
        expect(links[0].text()).toBe("Adresse");
        expect(links[1].text()).toBe("Navigate to full text");
        expect(links[1].attributes("href")).toBe("/philologic/frc/navigate/22357/table-of-contents/");
        expect(wrapper.find(".separator [aria-hidden]").text()).toBe("●");
        expect(spoken(wrapper.get(".citation"))).toMatch(/^Anon, Adresse/);
    });

    it("links the full text of a listed document, whose type is in its metadata only (as the API sends lists)", () => {
        const doc = { doc_id: 9, score: 0.2, metadata: { philo_type: "div1", philo_div1_id: "67 15", philo_id: "67 15 0 0 0 0 0", title: "T" } };
        const wrapper = mount(Citations, { props: { doc, philoDb: "frc" }, global });
        const full = wrapper.findAll("a").find((a) => a.text() == "Navigate to full text");
        expect(full.attributes("href")).toBe("/philologic/frc/navigate/67/15/");
    });

    it("does not link the document being shown", () => {
        const doc = { doc_id: "", philo_type: "doc", metadata: { philo_type: "doc", philo_doc_id: "1", author: "A", title: "T" } };
        const wrapper = mount(Citations, { props: { doc, philoDb: "frc" }, global });
        expect(wrapper.findAll("a").map((a) => a.text())).toEqual(["Navigate to full text"]);
    });
});

describe("WordLink", () => {
    it("is a button that opens a menu with real links (2.1.1, D5)", async () => {
        const metadata = { philo_db: "frc", author: "Anon", title: "Adresse", head: "" };
        const wrapper = mount(WordLink, { props: { word: "loi", metadata }, global, attachTo: document.body });
        const trigger = wrapper.find("[role=button]");
        expect(trigger.attributes("aria-expanded")).toBe("false");
        await trigger.trigger("click");
        await flushPromises();
        expect(trigger.attributes("aria-expanded")).toBe("true");
        const hrefs = wrapper.findAll(".hub-popover-menu a").map((a) => a.attributes("href"));
        expect(hrefs[0]).toBe("/word/loi");
        expect(hrefs[1]).toMatch(/^\/philologic\/frc\/query\?report=concordance&q=loi\.\*&author=%22Anon%22&title=%22Adresse%22$/);
        wrapper.unmount();
    });

    it("without a document, searches the Hub's collections", async () => {
        const wrapper = mount(WordLink, { props: { word: "loi" }, global, attachTo: document.body });
        await wrapper.find("[role=button]").trigger("click");
        await flushPromises();
        const last = wrapper.findAll(".hub-popover-menu a").at(-1);
        expect(last.attributes("href")).toBe("/search?words=loi");
        expect(last.text()).toBe("Find most relevant documents");
        wrapper.unmount();
    });
});

describe("ModelStatistics", () => {
    it("shows the statistics from a button and moves focus to them", async () => {
        const wrapper = mount(ModelStatistics, { global, attachTo: document.body });
        const button = wrapper.find("#show-stats");
        expect(button.element.tagName).toBe("BUTTON");
        await button.trigger("click");
        await flushPromises();
        expect(wrapper.text()).toContain("74785 documents with 6485 unique tokens");
        expect(wrapper.text()).toContain("more than 30% and less than 0.25% of documents");
        expect(document.activeElement.textContent).toContain("74785 documents");
        wrapper.unmount();
    });
});
