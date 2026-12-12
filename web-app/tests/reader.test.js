import { flushPromises, mount, RouterLinkStub } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { reactive } from "vue";

const calls = [];
const route = reactive({ name: "TextNavigation", params: { philoDb: "hub18thcfrench", doc: "100/14/1" }, query: {}, hash: "", fullPath: "/navigate/hub18thcfrench/100/14/1" });
let textStatus = 200;
const push = vi.fn();

vi.mock("vue-router", () => ({ useRoute: () => route, useRouter: () => ({ push }) }));
vi.mock("bootstrap", () => ({
    Modal: class {
        show() {}
        hide() {}
        dispose() {}
    },
    Popover: class {
        static getInstance() {
            return null;
        }
        dispose() {}
        show() {}
        hide() {}
    },
}));
vi.mock("glightbox", () => ({ default: () => ({ open() {}, destroy() {} }) }));
vi.mock("@/api.js", async () => {
    const actual = await vi.importActual("@/api.js");
    return {
        ...actual,
        http: {
            get: vi.fn((url, config = {}) => {
                calls.push(["GET", url, config.params || {}]);
                if (url.includes("/get_text/")) {
                    if (textStatus != 200) return Promise.reject({ response: { status: textStatus } });
                    if (config.params?.intertextual) return Promise.resolve({ data: laterSide });
                    return Promise.resolve({
                        data: { text: "<p>texte</p>", doc_metadata: { philo_db: "hub18thcfrench", title: "T" }, prev: "", next: "100 15 1", imgs: {}, docs_cited: [] },
                    });
                }
                if (url.includes("check_for_alignments")) return Promise.resolve({ data: { source_count: 3, target_count: 1 } });
                if (url.includes("get_table_of_contents")) return Promise.resolve({ data: { toc: [], current_obj_position: 0 } });
                return Promise.resolve({ data: [] });
            }),
            post: vi.fn(() => Promise.resolve({ data: [] })),
        },
    };
});

const laterSide = {
    text: "<p>texte</p>",
    doc_metadata: { target_philo_db: "revlawallhub", target_title: "Décret", target_date: "1790" },
    intertextual_metadata: [[{ passageid: "x1", pairid: "p1" }]],
    docs_cited: [{ direction: "source", doc_metadata: { source_author: "Rousseau", source_title: "Contrat social", source_date: "1762" }, metadata: [{ passageid: "x1" }] }],
    prev: "4 1",
    next: "",
    imgs: {},
};

import TextNavigation from "../src/components/reader/TextNavigation.vue";

const mountReader = () =>
    mount(TextNavigation, { global: { stubs: { RouterLink: RouterLinkStub }, provide: { modelData: { topics_words: [] } } }, attachTo: document.body });

describe("the reading view's requests", () => {
    beforeEach(() => {
        calls.length = 0;
        textStatus = 200;
        push.mockClear();
        Object.assign(route, { params: { philoDb: "hub18thcfrench", doc: "100/14/1" }, query: {}, fullPath: "/navigate/hub18thcfrench/100/14/1" });
        window.matchMedia = () => ({ matches: false });
        window.IntersectionObserver = class {
            observe() {}
            disconnect() {}
        };
        window.scrollTo = () => {};
    });

    it("asks for the table of contents only once the text is served (D13), and the slashed alignment URL (D1)", async () => {
        const wrapper = mountReader();
        await flushPromises();
        const urls = calls.map(([, url]) => url);
        expect(urls[0]).toBe("/intertextual-hub-api/get_text/hub18thcfrench");
        expect(urls).toContain("/intertextual-hub-api/check_for_alignments/hub18thcfrench/");
        expect(urls).toContain("/intertextual-hub-api/get_similar_docs/hub18thcfrench");
        const toc = urls.indexOf("/philologic/hub18thcfrench/scripts/get_table_of_contents.py");
        expect(toc).toBeGreaterThan(0);
        expect(calls[toc][2]).toEqual({ philo_id: "100 14 1" });
        expect(calls[0][2]).toMatchObject({ philo_id: "100 14 1" });
        expect(wrapper.text()).toContain("Text reuses");
        wrapper.unmount();
    });

    it("shows the login card on a 403 and asks for no table of contents", async () => {
        textStatus = 403;
        const wrapper = mountReader();
        await flushPromises();
        expect(calls.some(([, url]) => url.includes("get_table_of_contents"))).toBe(false);
        expect(wrapper.text()).toContain("Access Restricted by our data use agreement");
        expect(wrapper.text()).toContain("this resource");
        expect(wrapper.find("#access-password").attributes("type")).toBe("password");
        expect(wrapper.find("#access-username").attributes("autocomplete")).toBe("username");
        wrapper.unmount();
    });

    it("shows an error, not the login card, on any other failure (D14)", async () => {
        textStatus = 500;
        const wrapper = mountReader();
        await flushPromises();
        expect(wrapper.find("[role=alert]").text()).toContain("could not be loaded (the server answered 500)");
        expect(wrapper.text()).not.toContain("Access Restricted");
        wrapper.unmount();
    });

    it("inks a later-side text in its side's colour and sums up the earlier texts it reuses", async () => {
        Object.assign(route, { params: { philoDb: "revlawallhub", doc: "4/2" }, query: { intertextual: "true", direction: "target" }, fullPath: "/navigate/revlawallhub/4/2?intertextual=true&direction=target" });
        const wrapper = mountReader();
        await flushPromises();
        expect(wrapper.get(".reader").classes()).toContain("text-side-target");
        expect(wrapper.get("#reuse-summary-heading").text()).toBe("1 passage reusing 1 earlier text");
        expect(wrapper.get(".reuse-summary").classes()).toContain("side-source");
        expect(wrapper.get(".summary-gap").text()).toBe("28 years earlier");
        wrapper.unmount();
    });

    it("ends the text with the section's Previous and Next, and a back-to-top button shown once the bar sticks", async () => {
        Object.assign(route, { params: { philoDb: "revlawallhub", doc: "4/2" }, query: { intertextual: "true", direction: "target" }, fullPath: "/navigate/revlawallhub/4/2?intertextual=true&direction=target" });
        const wrapper = mountReader();
        await flushPromises();
        const [previous, next] = wrapper.get(".section-nav-end").findAll("button");
        expect(next.attributes("disabled")).toBeDefined();
        await previous.trigger("click");
        expect(push).toHaveBeenCalledWith("/navigate/revlawallhub/4/1");
        const button = wrapper.get("#back-to-top");
        expect(button.attributes("aria-label")).toBe("Back to top");
        expect(button.classes()).not.toContain("visible");
        await wrapper.findComponent({ name: "ReaderNavBar" }).vm.$emit("stuck", true);
        expect(button.classes()).toContain("visible");
        wrapper.unmount();
    });
});
