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
