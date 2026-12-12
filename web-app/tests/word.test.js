import { flushPromises, mount, RouterLinkStub } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { nextTick, reactive } from "vue";

const route = reactive({ name: "wordUse", params: { word: "liberte" }, query: {} });
const vectors = {
    liberte: {
        overall_movers: { max_up: "egalite", max_down: "franchise" },
        evolution: { 1700: [{ word: "franchise", size: 1, color: 1 }], 1725: [{ word: "egalite", size: 1, color: 1 }] },
        movers: [{ max_up: "egalite", max_down: "franchise" }],
    },
    rarissime: { overall_movers: { max_up: "", max_down: "" }, evolution: { 1775: [{ word: "mot", size: 1, color: 1 }] }, movers: [] },
};

vi.mock("vue-router", () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/api.js", async () => {
    const actual = await vi.importActual("@/api.js");
    return {
        ...actual,
        http: {
            get: vi.fn((url) => {
                const word = decodeURIComponent(url.split("/").pop());
                if (url.includes("get_word_data")) {
                    const known = word in vectors;
                    return Promise.resolve({
                        data: {
                            documents: known ? [{ doc_id: 1, score: 1, metadata: { philo_db: "frc", title: "T", philo_id: "1" } }] : [],
                            topic_distribution: { data: [0.5, 0.2] },
                            similar_words_by_topic: [],
                            similar_words_by_cooc: [],
                        },
                    });
                }
                if (url.includes("get_similar_words")) return Promise.resolve({ data: ["liberte"] });
                if (url.includes("get_word_vectors")) {
                    return word in vectors ? Promise.resolve({ data: vectors[word] }) : Promise.reject({ response: { status: 500 } });
                }
                return Promise.reject(new Error(url));
            }),
        },
    };
});

import Word from "../src/components/Word.vue";

const modelData = { topics_words: [{ description: "a" }, { description: "b" }] };

async function mountAt(word) {
    route.params.word = word;
    const wrapper = mount(Word, { global: { provide: { modelData }, stubs: { RouterLink: RouterLinkStub } } });
    await flushPromises();
    return wrapper;
}

async function goTo(wrapper, word) {
    route.params.word = word;
    await nextTick();
    await flushPromises();
}

const evolution = (wrapper) => wrapper.findAll("[role=tabpanel]")[1];

describe("Word usage: the evolution tab", () => {
    it("says so when a word has no vectors, on a fresh load and after moving from a word that had them", async () => {
        const fresh = await mountAt("libertee");
        expect(evolution(fresh).text()).toContain("No evolution over time is available for libertee");
        expect(evolution(fresh).text()).not.toContain("only occurs in");
        fresh.unmount();

        const wrapper = await mountAt("liberte");
        expect(evolution(wrapper).text()).toContain("moved up the most");
        await goTo(wrapper, "libertee");
        expect(evolution(wrapper).text()).toContain("No evolution over time is available for libertee");
        expect(evolution(wrapper).text()).not.toContain("moved up the most");
        expect(evolution(wrapper).findAll(".word-link")).toHaveLength(0);
        wrapper.unmount();
    });

    it("forgets a single period when the next word has several", async () => {
        const wrapper = await mountAt("rarissime");
        expect(evolution(wrapper).text()).toContain("The term rarissime only occurs in 1775");
        await goTo(wrapper, "liberte");
        expect(evolution(wrapper).text()).not.toContain("only occurs in");
        expect(evolution(wrapper).text()).toContain("moved up the most");
        expect(evolution(wrapper).findAll(".word-link").map((w) => w.text())).toContain("egalite");
        wrapper.unmount();
    });
});
