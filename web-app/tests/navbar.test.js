import { mount, RouterLinkStub } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";

vi.mock("vue-router", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import ReaderNavBar from "../src/components/reader/ReaderNavBar.vue";

describe("the table of contents (N-5, D18)", () => {
    it("shows 100 entries each side of the current one and loads 200 more either way", async () => {
        window.IntersectionObserver = class {
            observe() {}
            disconnect() {}
        };
        window.matchMedia = () => ({ matches: false });
        const entries = Array.from({ length: 500 }, (_, i) => ({ philo_id: `1 ${i + 1}`, philo_type: "div1", label: `Part ${i + 1}` }));
        const wrapper = mount(ReaderNavBar, {
            props: { db: "marat", prev: "1 249", next: "", entries, position: 250, tocReady: true, currentPhiloId: "1 251" },
            global: { stubs: { RouterLink: RouterLinkStub } },
        });
        expect(wrapper.get("#next-obj").attributes("disabled")).toBeDefined();
        expect(wrapper.get("#prev-obj").attributes("aria-label")).toBe("Previous section");
        await wrapper.get("#show-toc").trigger("click");
        expect(wrapper.get("#show-toc").attributes("aria-expanded")).toBe("true");
        expect(wrapper.findAll("#toc-content li").length).toBe(200);
        const current = wrapper.findAllComponents(RouterLinkStub).find((l) => l.attributes("aria-current") == "page");
        expect(current.props("to")).toBe("/navigate/marat/1/251");
        await wrapper.get(".toc-more.before button").trigger("click");
        expect(wrapper.findAll("#toc-content li").length).toBe(350);
        expect(wrapper.find(".toc-more.before").exists()).toBe(false);
        await wrapper.get(".toc-more.after button").trigger("click");
        expect(wrapper.findAll("#toc-content li").length).toBe(500);
        await wrapper.get("#toc-content").trigger("keydown", { key: "Escape" });
        expect(wrapper.find("#toc-content").exists()).toBe(false);
    });
});

describe("the section bar's label", () => {
    const entries = [
        { philo_id: "1 1", philo_type: "div1", label: "Séance du 4 août" },
        { philo_id: "1 1 1", philo_type: "div2", label: "Décret" },
        { philo_id: "1 2", philo_type: "div1", label: "Séance du 5 août" },
    ];
    const mountBar = (props) =>
        mount(ReaderNavBar, {
            props: { db: "ap", prev: "", next: "", entries, position: 1, tocReady: true, currentPhiloId: "1 1 1", ...props },
            global: { stubs: { RouterLink: RouterLinkStub } },
        });

    it("tells the section's place among the table of contents' entries and its head", () => {
        const label = mountBar().get(".section-label");
        expect(label.get(".section-position").text()).toBe("Section 2 of 3");
        expect(label.get(".section-head").text()).toBe("Décret");
        expect(label.get(".section-head").attributes("lang")).toBe("fr");
    });

    it("says nothing until the table of contents is in, or for a section it does not list", () => {
        expect(mountBar({ tocReady: false }).get(".section-label").text()).toBe("");
        expect(mountBar({ currentPhiloId: "9 9" }).get(".section-label").text()).toBe("");
    });

    it("points the contents button at its list only while the list is open", async () => {
        const wrapper = mountBar();
        const toggle = wrapper.get("#show-toc");
        expect(toggle.attributes("aria-controls")).toBeUndefined();
        await toggle.trigger("click");
        expect(toggle.attributes("aria-controls")).toBe("toc-content");
        expect(wrapper.find("#toc-content").exists()).toBe(true);
    });
});
