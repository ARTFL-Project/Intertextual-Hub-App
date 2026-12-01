import { describe, it, expect, vi } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import { createGlobalConfig, createMockHttp, createTestConfig, createTestI18n, createTestPinia, createTestRouter } from "./helpers.js";
import { useMainStore } from "../src/stores/main.js";
import Footer from "../src/components/Footer.vue";
import Header from "../src/components/Header.vue";
import Kwic from "../src/components/Kwic.vue";
import kwicFixture from "./fixtures/kwic.json";
import TableOfContents from "../src/components/TableOfContents.vue";
import { databaseName, hubReaderLink, internetArchiveId, markDatabase } from "../src/hubTheme.js";

describe("the Hub's reader links", () => {
    it("names the database from the client's own path", () => {
        expect(databaseName("https://intertextual-hub.uchicago.edu/philologic/frc/")).toBe("frc");
        expect(databaseName("/philologic/Gldsmth18cfr")).toBe("Gldsmth18cfr");
    });

    it("sends objects below the document to /navigate/<db>/<ids>, root-relative, hits kept", () => {
        expect(hubReaderLink("/navigate/12/3?byte=456", "/philologic/marat/")).toBe("/navigate/marat/12/3?byte=456");
        expect(hubReaderLink("/navigate/12/3/1?byte=1&byte=9", "/philologic/ap/")).toBe("/navigate/ap/12/3/1?byte=1&byte=9");
        expect(hubReaderLink("navigate/7/2/4", "/philologic/revlawallhub/")).toBe("/navigate/revlawallhub/7/2/4");
    });

    it("leaves documents, tables of contents and reports to PhiloLogic", () => {
        for (const to of ["/navigate/12", "/navigate/12?byte=4", "/navigate/12/0?byte=4", "/navigate/12/table-of-contents",
                          "/bibliography?author=%22A%22", "/concordance?q=x", { name: "textNavigation" }, undefined]) {
            expect(hubReaderLink(to, "/philologic/frc/")).toBeNull();
        }
    });

    it("gives frc's Internet Archive record, and nothing elsewhere", () => {
        expect(internetArchiveId({ identifiers: "adressealassemb00fran" }, "/philologic/frc/")).toBe("adressealassemb00fran");
        expect(internetArchiveId({ identifiers: "x" }, "/philologic/ap/")).toBe("");
        expect(internetArchiveId({}, "/philologic/frc/")).toBe("");
    });

    it("marks the page with its database, for ap's date values", () => {
        markDatabase("/philologic/ap/");
        expect(document.documentElement.dataset.hubDb).toBe("ap");
    });
});

describe("the footer", () => {
    it("links back to the Hub, beside PhiloLogic's accessibility link", () => {
        const wrapper = mount(Footer, { global: createGlobalConfig() });
        const hub = wrapper.findAll("a").find((a) => a.text() === "Part of the Intertextual Hub");
        expect(hub.attributes("href")).toBe("/");
        expect(wrapper.findAll("a").some((a) => a.text() === "Accessibility")).toBe(true);
    });
});

async function mountToc(dbUrl, toc) {
    const http = createMockHttp({ "table_of_contents.py": toc });
    const pinia = createTestPinia();
    const config = createTestConfig({ header_in_toc: true });
    const router = createTestRouter({ name: "tableOfContents", path: "/navigate/1/table-of-contents" });
    await router.isReady();
    useMainStore().formData = { ...useMainStore().formData, report: "tableOfContents" };
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const wrapper = mount(TableOfContents, {
        global: {
            plugins: [pinia, createTestI18n(), router],
            provide: { $http: http, $dbUrl: dbUrl, $philoConfig: config },
            stubs: { Citations: { template: "<span />" }, ProgressSpinner: { template: "<div />" } },
            mocks: { $philoConfig: config, $dbUrl: dbUrl, $scrollTo: vi.fn() },
            directives: { scroll: { mounted() {}, unmounted() {} } },
        },
    });
    await flushPromises();
    await nextTick();
    return wrapper;
}

describe("the table of contents", () => {
    const toc = {
        toc: [
            { philo_type: "div1", label: "Discours préliminaire", philo_id: "1 1 0 0 0 0 0", href: "/navigate/1/1" },
            { philo_type: "div1", label: "Article premier", philo_id: "1 2 0 0 0 0 0", href: "/navigate/1/2" },
        ],
        citation: [],
        metadata_fields: { identifiers: "adressealassemb00fran" },
    };

    it("opens each entry in the Hub's reader, its label in French", async () => {
        const wrapper = await mountToc("/philologic/frc/", toc);
        const entries = wrapper.findAll("a.toc-section");
        expect(entries.map((a) => a.attributes("href"))).toEqual(["/navigate/frc/1/1", "/navigate/frc/1/2"]);
        expect(entries.every((a) => a.attributes("lang") === "fr")).toBe(true);
    });

    it("links frc's text to its Internet Archive record", async () => {
        const wrapper = await mountToc("/philologic/frc/", toc);
        const link = wrapper.find('.internet-archive a');
        expect(link.attributes("href")).toBe("https://archive.org/details/adressealassemb00fran");
        expect(wrapper.find(".internet-archive").text()).toBe("Go to Internet Archive: adressealassemb00fran");
        expect((await mountToc("/philologic/marat/", toc)).find(".internet-archive").exists()).toBe(false);
    });

    it("names the header button by its visible text (2.5.3)", async () => {
        const wrapper = await mountToc("/philologic/frc/", toc);
        const button = wrapper.find("#show-header");
        expect(button.attributes("aria-label")).toBeUndefined();
        expect(button.text()).toBe("Show Header");
        expect(button.attributes("aria-expanded")).toBe("false");
    });
});

describe("the header", () => {
    async function mountHeader(path, philoConfig = {}) {
        const http = createMockHttp({ "get_academic_citation.py": { citation: [], link: "https://example.org" } });
        const global = createGlobalConfig({
            http,
            route: { name: "textNavigation", path },
            philoConfig: { dbname: "Archives Parlementaires", link_to_home_page: "/", academic_citation: { link: "", collection: "", citation: [] }, ...philoConfig },
        });
        await global.plugins[2].isReady();
        return { wrapper: mount(Header, { global, attachTo: document.body }), http };
    }

    it("has the Hub's links at left, the database centred, PhiloLogic's at right (PARITY P-1)", async () => {
        const { wrapper } = await mountHeader("/navigate/1/2");
        const left = wrapper.findAll("#navbarContent .nav-item:not(.d-lg-none) a.nav-link").map((a) => [a.text(), a.attributes("href")]);
        expect(left).toEqual([
            ["Intertextual Hub", "/"],
            ["ARTFL Project", "https://artfl-project.uchicago.edu"],
            ["Textual Optics Lab", "https://textual-optics-lab.uchicago.edu"],
            ["NEH", "https://neh.gov"],
        ]);
        expect(wrapper.find(".navbar-brand").text()).toBe("Archives Parlementaires");
        expect(wrapper.text()).not.toContain("Go to home page");
        for (const a of wrapper.findAll("a.nav-link")) {
            const name = a.attributes("aria-label");
            if (name) expect(name.toLowerCase()).toContain(a.text().toLowerCase());
        }
        wrapper.unmount();
    });

    it("asks for a text's citation only when the citation dialog is opened", async () => {
        const { wrapper, http } = await mountHeader("/navigate/1/2", { academic_citation: { link: "", collection: "The Hub", citation: [] } });
        await flushPromises();
        expect(http.get.mock.calls.filter(([url]) => url.includes("get_academic_citation.py"))).toEqual([]);
        await wrapper.find("#academic-citation-link").trigger("click");
        await flushPromises();
        expect(http.get.mock.calls.map(([url]) => url)).toEqual(["/testdb/scripts/get_academic_citation.py?philo_id=1 2"]);
        wrapper.unmount();
    });
});

describe("KWIC (fixes to stock 5.2.12)", () => {
    async function mountKwic() {
        const http = createMockHttp({ "kwic.py": kwicFixture });
        const global = createGlobalConfig({
            http,
            route: { name: "kwic", path: "/kwic", query: { q: "liberty", report: "kwic" } },
            stubs: {
                ResultsSummary: { template: "<div />" }, Facets: { template: "<div />" }, Pages: { template: "<div />" },
                Citations: { template: "<span />" }, ProgressSpinner: { template: "<div />" },
            },
        });
        const store = useMainStore();
        store.formData = { ...store.formData, q: "liberty", report: "kwic", results_per_page: 25 };
        const wrapper = mount(Kwic, { global });
        await flushPromises();
        await nextTick();
        return wrapper;
    }

    it("keeps nothing focusable inside the aria-hidden visual lines (4.1.2)", async () => {
        const wrapper = await mountKwic();
        const hidden = wrapper.findAll('[aria-hidden="true"]');
        expect(hidden.length).toBeGreaterThan(0);
        for (const region of hidden) {
            for (const el of region.findAll("a[href], button, input, [tabindex]")) {
                expect(el.attributes("tabindex")).toBe("-1");
            }
        }
    });

    it("lets the keyboard reach each result through its accessible copy", async () => {
        const wrapper = await mountKwic();
        const links = wrapper.findAll(".accessible-kwic .kwic-biblio");
        expect(links.length).toBe(kwicFixture.results.length);
        for (const a of links) expect(a.attributes("tabindex")).toBeUndefined();
        expect(links[0].attributes("href")).toBe("/navigate/testdb/1/5?byte=57456");
    });

    it("names the Sort button by its text (2.5.3)", async () => {
        const wrapper = await mountKwic();
        const button = wrapper.find("#sort-button");
        expect(button.attributes("aria-label")).toBeUndefined();
        expect(button.text()).toBe("Sort");
    });
});
