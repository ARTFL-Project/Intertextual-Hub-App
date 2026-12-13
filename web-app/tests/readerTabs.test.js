import { mount, RouterLinkStub } from "@vue/test-utils";
import { beforeEach, describe, expect, it } from "vitest";
import ReaderTabs from "../src/components/reader/ReaderTabs.vue";
import { spoken } from "./spoken.js";

// Groups of passages in the order of the text; each other text cites passages by id, some of them twice
const groups = [[{ passageid: "a1" }, { passageid: "a2" }], [{ passageid: "b1" }], [{ passageid: "c1" }, { passageid: "c2" }]];
const cited = (side, author, title, date, ids) => ({
    direction: side,
    doc_metadata: { [`${side}_author`]: author, [`${side}_title`]: title, [`${side}_date`]: date },
    metadata: ids.map((passageid) => ({ passageid, [`${side}_head`]: `head of ${passageid}` })),
});

function mountTabs(props = {}) {
    return mount(ReaderTabs, {
        props: {
            tabIndex: 1,
            db: "revlawallhub",
            doc: "4/2",
            sourceCount: 0,
            targetCount: 2,
            reuseDirection: "target",
            intertextual: "true",
            intertextualMetadata: groups,
            ownDate: "1790-01-02",
            docsCited: [
                cited("source", "Rousseau", "Contrat social", "1762", ["c2", "a1", "c1", "a2", "zz"]),
                cited("source", "", "Anonymous pamphlet", "1790", ["b1"]),
                cited("source", "Marat", "L'Ami du peuple", "", ["a1"]),
            ],
            ...props,
        },
        global: { stubs: { RouterLink: RouterLinkStub, Citations: true, ProgressSpinner: true } },
    });
}

describe("the summary of reused passages", () => {
    beforeEach(() => localStorage.clear());

    it("numbers each text's chips by passage, once each, in the order of the text", () => {
        const wrapper = mountTabs();
        const rows = wrapper.findAll(".summary-list > li");
        expect(rows.length).toBe(3);
        const chips = rows.map((row) => row.findAll(".passage-chip").map((chip) => chip.text()));
        expect(chips).toEqual([["Passage 1", "Passage 3"], ["Passage 2"], ["Passage 1"]]);
        expect(rows[0].find(".passage-chip").attributes("title")).toBe("head of a1");
        expect(wrapper.get("#reuse-summary-heading").text()).toBe("3 passages reusing 3 earlier texts");
    });

    it("goes to a passage by the id of its first citation in the group", async () => {
        const wrapper = mountTabs();
        await wrapper.findAll(".summary-list > li")[0].findAll(".passage-chip")[1].trigger("click");
        expect(wrapper.emitted("go-to-passage")).toEqual([["c2"]]);
    });

    it("tells the years between the texts, and nothing without a date", () => {
        const gaps = mountTabs().findAll(".summary-list > li").map((row) => row.find(".summary-gap"));
        expect(gaps[0].text()).toBe("28 years earlier");
        expect(gaps[1].text()).toBe("same year");
        expect(gaps[2].exists()).toBe(false);
        const later = mountTabs({ ownDate: "1789", docsCited: [cited("target", "A", "T", "1790-05-05", ["a1"])], reuseDirection: "source", sourceCount: 1 });
        expect(later.get(".summary-gap").text()).toBe("1 year later");
        expect(later.get("#reuse-summary-heading").text()).toBe("3 passages reused in 1 later text");
    });

    it("shows the author only when there is one, the parts apart for a screen reader too", () => {
        const citations = mountTabs().findAll(".summary-citation");
        expect(citations.map((p) => p.findAll("[aria-hidden=true]").length)).toEqual([2, 1, 1]);
        expect(citations.map(spoken)).toEqual(["Rousseau, Contrat social, 1762", "Anonymous pamphlet, 1790", "Marat, L'Ami du peuple"]);
    });

    it("lists 24 chips and the rest behind a disclosure button", async () => {
        const many = Array.from({ length: 30 }, (_, i) => [{ passageid: `p${i}` }]);
        const wrapper = mountTabs({ intertextualMetadata: many, docsCited: [cited("source", "A", "T", "1700", many.map(([p]) => p.passageid))] });
        const more = wrapper.get(".chip-more");
        expect(wrapper.findAll(".passage-chip").length).toBe(24);
        expect(more.text()).toBe("6 more passages");
        expect(more.attributes("aria-expanded")).toBe("false");
        await more.trigger("click");
        expect(wrapper.findAll(".passage-chip").length).toBe(30);
        expect(more.text()).toBe("fewer passages");
        expect(more.attributes("aria-expanded")).toBe("true");
    });

    it("remembers Hide across texts and visits", async () => {
        const wrapper = mountTabs();
        const toggle = wrapper.get(".summary-toggle");
        expect(toggle.attributes("aria-expanded")).toBe("true");
        expect(toggle.attributes("aria-controls")).toBe("reuse-summary-list");
        expect(wrapper.get("#reuse-summary-list").element.style.display).toBe("");
        await toggle.trigger("click");
        expect(toggle.text()).toBe("Show texts sharing passages");
        expect(toggle.attributes("aria-expanded")).toBe("false");
        expect(localStorage.getItem("hub.hideReuseSummary")).toBe("true");
        const again = mountTabs();
        expect(again.get(".summary-toggle").attributes("aria-expanded")).toBe("false");
        expect(again.get("#reuse-summary-list").element.style.display).toBe("none");
        await again.get(".summary-toggle").trigger("click");
        expect(localStorage.getItem("hub.hideReuseSummary")).toBe("false");
    });

    it("marks the summary with the other side, whose ink its rule takes", () => {
        expect(mountTabs().get(".reuse-summary").classes()).toContain("side-source");
        const later = mountTabs({ reuseDirection: "source", sourceCount: 1, docsCited: [cited("target", "A", "T", "1791", ["a1"])] });
        expect(later.get(".reuse-summary").classes()).toContain("side-target");
    });
});

describe("the direction of reuse", () => {
    it("links both directions, the current one aria-current, and an empty one as disabled", () => {
        const wrapper = mountTabs({ sourceCount: 0, targetCount: 2 });
        expect(wrapper.get(".direction-toggle").attributes("aria-label")).toBe("Direction of reuse");
        const links = wrapper.findAllComponents(RouterLinkStub);
        expect(links.map((l) => l.text())).toEqual(["Reuses of earlier texts (2)"]);
        expect(links[0].props("to")).toBe("/navigate/revlawallhub/4/2?intertextual=true&direction=target");
        expect(links[0].attributes("aria-current")).toBe("true");
        const empty = wrapper.get("span.direction-option");
        expect(empty.text()).toBe("Reused in later texts (0)");
        expect(empty.attributes("aria-disabled")).toBe("true");
    });

    it("leaves the tab disabled without reuses", () => {
        const wrapper = mountTabs({ sourceCount: 0, targetCount: 0, docsCited: [] });
        const tab = wrapper.findAll("[role=tab]")[1];
        expect(tab.text()).toBe("No text reuses");
        expect(tab.attributes("disabled")).toBeDefined();
    });
});
