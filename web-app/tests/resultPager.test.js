import { flushPromises, mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter, RouterView } from "vue-router";

vi.mock("@/api.js", async () => {
    const actual = await vi.importActual("@/api.js");
    return {
        ...actual,
        http: {
            get: vi.fn(() =>
                Promise.resolve({
                    data: {
                        count: 500,
                        results: [{ pairid: "p", source_philo_db: "frc", target_philo_db: "marat", source_author: "Rousseau" }],
                    },
                })
            ),
        },
    };
});

import ResultSummary from "../src/components/ResultSummary.vue";

describe("ResultSummary pager", () => {
    it("marks only the current page as current, not the links to other start values", async () => {
        const router = createRouter({
            history: createMemoryHistory(),
            routes: [{ path: "/seq-pair/search", name: "SeqPairResultsSummary", component: ResultSummary }],
        });
        router.push("/seq-pair/search?source_author=Rousseau&start=50");
        await router.isReady();
        const wrapper = mount(RouterView, {
            global: { plugins: [router], stubs: { Citations: true, PassagePair: true, ProgressSpinner: true } },
        });
        await flushPromises();
        const current = wrapper.findAll("nav[aria-label='Result pages'] [aria-current]");
        expect(current.map((link) => [link.text(), link.attributes("aria-current")])).toEqual([["2", "page"]]);
    });
});
