import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import Citations from "../src/components/Citations.vue";

// PhiloLogic 5.2.12's tests of Citations.vue, for the Intertextual Hub theme: a link to an object below the
// document opens the Hub's reader, /navigate/<db>/<ids>; links to a document stay in PhiloLogic.
const i18n = createI18n({
    legacy: false,
    locale: "en",
    messages: { en: { citations: { citationGroup: "Citation", viewText: "View text {resultNumber}" } } },
});

function mountCitations(props = {}) {
    return mount(Citations, {
        props: {
            citation: [],
            resultNumber: "1",
            ...props,
        },
        global: {
            plugins: [i18n],
            provide: { $dbUrl: "http://localhost:3000/philologic/frc/" },
            stubs: { "router-link": { template: '<a class="router-link-stub"><slot /></a>', props: ["to"] } },
        },
    });
}

describe("Citations", () => {
    it("renders citation text from plain object", () => {
        const wrapper = mountCitations({
            citation: [{ label: "Voltaire", href: "" }],
        });
        expect(wrapper.text()).toContain("Voltaire");
    });

    it("renders multiple citations with separators", () => {
        const wrapper = mountCitations({
            citation: [
                { label: "Author", href: "" },
                { label: "Title", href: "" },
            ],
            separator: " | ",
        });
        expect(wrapper.text()).toContain("Author");
        expect(wrapper.text()).toContain("Title");
    });

    it("renders a link below the document as a link into the Hub's reader", () => {
        const wrapper = mountCitations({
            citation: [{ label: "Chapter 1", href: "/navigate/1/2/0?byte=1234&byte=1240" }],
        });
        expect(wrapper.find(".router-link-stub").exists()).toBe(false);
        const link = wrapper.find("a");
        expect(link.attributes("href")).toBe("/navigate/frc/1/2/0?byte=1234&byte=1240");
        expect(link.text()).toContain("Chapter 1");
    });

    it("keeps a document's table of contents, and other reports, in PhiloLogic", () => {
        for (const href of ["/navigate/1/table-of-contents", "/navigate/1?byte=12", "/bibliography?author=%22A%22"]) {
            const wrapper = mountCitations({ citation: [{ label: "Title", href }] });
            expect(wrapper.find(".router-link-stub").exists()).toBe(true);
        }
    });

    it("renders span for citations without href", () => {
        const wrapper = mountCitations({
            citation: [{ label: "No link", href: "" }],
        });
        expect(wrapper.find(".router-link-stub").exists()).toBe(false);
        expect(wrapper.find("a").exists()).toBe(false);
        expect(wrapper.text()).toContain("No link");
    });

    it("renders empty state for empty citation array", () => {
        const wrapper = mountCitations({ citation: [] });
        const citeEl = wrapper.find("cite");
        expect(citeEl.findAll(".citation").length).toBe(0);
    });
});
