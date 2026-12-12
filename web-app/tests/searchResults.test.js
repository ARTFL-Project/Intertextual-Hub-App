import { flushPromises, mount, RouterLinkStub } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { reactive } from "vue";

const route = reactive({ name: "Search", fullPath: "/search?words=liberte", query: { words: "liberte" } });

vi.mock("vue-router", () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/api.js", async () => {
    const actual = await vi.importActual("@/api.js");
    return {
        ...actual,
        http: { get: vi.fn(() => Promise.resolve({ data: { results: [], doc_count: 1234 } })) },
    };
});

import SearchResults from "../src/components/SearchResults.vue";

async function mountWith(query) {
    route.query = query;
    const wrapper = mount(SearchResults, { global: { stubs: { RouterLink: RouterLinkStub, Citations: true, ProgressSpinner: true } } });
    await flushPromises();
    return wrapper.find("[role=status]").text().replace(/\s+/g, " ");
}

describe("SearchResults", () => {
    it("names the API's default of 100 when the link sets no limit", async () => {
        expect(await mountWith({ words: "liberte" })).toContain("Displaying first 100 results");
    });

    it("names the limit the form chose", async () => {
        const status = await mountWith({ words: "liberte", limit: "250" });
        expect(status).toContain("Displaying first 250 results");
        expect(status).toContain("or increase max results displayed");
        expect(await mountWith({ words: "liberte", limit: "500" })).not.toContain("increase max results");
    });
});
