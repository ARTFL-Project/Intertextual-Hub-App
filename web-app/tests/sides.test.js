import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { reactive } from "vue";

const route = reactive({ query: {} });
vi.mock("vue-router", () => ({ useRoute: () => route, useRouter: () => ({ push: vi.fn() }) }));

import PassagePair from "../src/components/PassagePair.vue";
import SimilarPassageForm from "../src/components/SimilarPassageForm.vue";

const passage = (metadata) => ({
    passageid: "p1",
    source_context_before: "avant",
    source_passage: "le passage",
    source_context_after: "après",
    target_context_before: "avant",
    target_passage: "le passage repris",
    target_context_after: "après",
    ...(metadata ? { metadata } : {}),
});
const ids = { sourcePhiloDb: "frc", sourcePhiloId: "1 0 0 0 0 0 0", targetPhiloDb: "marat", targetPhiloId: "2 0 0 0 0 0 0" };
const mountPair = (metadata) => mount(PassagePair, { props: { passage: passage(metadata), ...ids }, global: { stubs: { Citations: true, ProgressSpinner: true } } });

describe("each side of a passage pair", () => {
    it("is named in words above its passage, with or without the pair's citations", () => {
        for (const wrapper of [mountPair(), mountPair({ source_title: "A", target_title: "B" })]) {
            expect(wrapper.findAll(".side-label").map((label) => label.text())).toEqual(["Earlier", "Later"]);
            expect(wrapper.get(".source-passage").element.closest(".side-source")).not.toBeNull();
            expect(wrapper.get(".target-passage").element.closest(".side-target")).not.toBeNull();
        }
    });

    it("takes its side's class on the citation columns too", () => {
        const wrapper = mountPair({ source_title: "A", target_title: "B" });
        const headings = wrapper.findAll("h3");
        expect(headings.map((h) => h.text())).toEqual(["Earlier use", "Later use"]);
        expect(headings[0].element.parentElement.classList).toContain("side-source");
        expect(headings[1].element.parentElement.classList).toContain("side-target");
    });
});

describe("the text reuse form", () => {
    it("names its columns Earlier text and Later text, each marked with its side", () => {
        const wrapper = mount(SimilarPassageForm, { global: { stubs: { DateField: true } } });
        const legends = wrapper.findAll("legend");
        expect(legends.map((l) => l.text())).toEqual(["Earlier text", "Later text"]);
        expect(legends[0].element.closest(".side-source")).not.toBeNull();
        expect(legends[1].element.closest(".side-target")).not.toBeNull();
        expect(legends[1].element.closest(".reuse-target-column")).not.toBeNull();
    });
});
