import { mount, RouterLinkStub } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

vi.mock("vue-router", () => ({ useRouter: () => ({ push: vi.fn() }), useRoute: () => ({ query: {}, params: {} }) }));

import PopoverMenu from "../src/components/PopoverMenu.vue";
import SortableTable from "../src/components/SortableTable.vue";
import TabSet from "../src/components/TabSet.vue";
import { cloudColor, contrastOnWhite } from "../src/words.js";

const stubs = { RouterLink: RouterLinkStub };

describe("SortableTable", () => {
    const columns = [
        { key: "name", label: "Topic", sortable: true },
        { key: "frequency", label: "Importance", sortable: true },
    ];
    const rows = [
        { name: 10, frequency: 0.2 },
        { name: 2, frequency: 0.5 },
        { name: 1, frequency: 0.1 },
    ];

    it("sorts numerically, says how in aria-sort, and links each row's first cell", async () => {
        const wrapper = mount(SortableTable, {
            props: { columns, rows, sortBy: "name", rowLink: (row) => `/topic/${row.name}` },
            global: { stubs },
        });
        const firstCells = () => wrapper.findAll("tbody tr td:first-child").map((td) => td.text());
        expect(firstCells()).toEqual(["1", "2", "10"]);
        expect(wrapper.findAll("th")[0].attributes("aria-sort")).toBe("ascending");
        expect(wrapper.findAllComponents(RouterLinkStub)[0].props("to")).toBe("/topic/1");
        await wrapper.findAll("th button")[1].trigger("click");
        await wrapper.findAll("th button")[1].trigger("click");
        expect(wrapper.findAll("th")[1].attributes("aria-sort")).toBe("descending");
        expect(firstCells()).toEqual(["2", "10", "1"]);
    });

    it("keeps ties in their order when sorting descending, as bootstrap-vue's stable sort did", async () => {
        const tied = [
            { name: 1, frequency: 0.5 },
            { name: 2, frequency: 0.5 },
            { name: 3, frequency: 0.1 },
        ];
        const wrapper = mount(SortableTable, { props: { columns, rows: tied, sortBy: "frequency", sortDesc: true }, global: { stubs } });
        expect(wrapper.findAll("tbody tr td:first-child").map((td) => td.text())).toEqual(["1", "2", "3"]);
    });
});

describe("TabSet", () => {
    it("is a tablist with roving tabindex and arrow keys that skip disabled tabs", async () => {
        const tabs = [{ id: "a", title: "A" }, { id: "b", title: "B", disabled: true }, { id: "c", title: "C" }];
        const wrapper = mount(TabSet, { props: { tabs, modelValue: 0, label: "Views" }, attachTo: document.body });
        const buttons = wrapper.findAll("[role=tab]");
        expect(buttons.map((b) => b.attributes("tabindex"))).toEqual(["0", "-1", "-1"]);
        expect(buttons[0].attributes("aria-selected")).toBe("true");
        await buttons[0].trigger("keydown", { key: "ArrowRight" });
        expect(wrapper.emitted("update:modelValue")[0]).toEqual([2]);
        expect(wrapper.findAll("[role=tabpanel]")[0].attributes("aria-labelledby")).toBe(buttons[0].attributes("id"));
        wrapper.unmount();
    });
});

describe("PopoverMenu", () => {
    it("opens on Enter-like click, moves focus in, and Escape closes it with focus back", async () => {
        const wrapper = mount(PopoverMenu, {
            slots: { trigger: "Du contrat social", title: "Choose between:", default: '<li><a href="/x">Read document</a></li>' },
            attachTo: document.body,
        });
        const trigger = wrapper.get("a[role=button]");
        expect(trigger.attributes("aria-expanded")).toBe("false");
        await trigger.trigger("click");
        await nextTick();
        expect(trigger.attributes("aria-expanded")).toBe("true");
        const menu = wrapper.get(`#${trigger.attributes("aria-controls")}`);
        expect(menu.attributes("role")).toBe("group");
        expect(document.activeElement.textContent).toBe("Read document");
        await menu.trigger("keydown", { key: "Escape" });
        expect(trigger.attributes("aria-expanded")).toBe("false");
        expect(document.activeElement).toBe(trigger.element);
        wrapper.unmount();
    });
});

describe("cloud colours", () => {
    it("keeps a colour that reads on white and darkens one that does not", () => {
        expect(cloudColor("#9c3c3c")).toBe("#9c3c3c");
        expect(contrastOnWhite(cloudColor("#ffcc00"))).toBeGreaterThanOrEqual(4.5);
        expect(contrastOnWhite(cloudColor("rgb(120, 200, 255)"))).toBeGreaterThanOrEqual(4.5);
    });
});
