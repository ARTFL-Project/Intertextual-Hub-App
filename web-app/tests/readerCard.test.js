import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const poppers = [];
vi.mock("@popperjs/core", () => ({
    createPopper: vi.fn(() => {
        const instance = { update: vi.fn(() => Promise.resolve()), forceUpdate: vi.fn(), destroy: vi.fn() };
        poppers.push(instance);
        return instance;
    }),
}));
vi.mock("vue-router", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("bootstrap", () => ({
    Popover: class {
        static getInstance() {
            return null;
        }
        dispose() {}
    },
}));
vi.mock("glightbox", () => ({ default: () => ({ open() {}, destroy() {}, on() {} }) }));

import { createPopper } from "@popperjs/core";
import ReaderText from "../src/components/reader/ReaderText.vue";

const observers = [];
class FakeResizeObserver {
    constructor(callback) {
        this.callback = callback;
        this.observed = [];
        this.disconnect = vi.fn();
        observers.push(this);
    }
    observe(el) {
        this.observed.push(el);
    }
}

const html =
    '<p><span class="passage-marker" n="0"></span><span class="passage-0" n="0">premier</span> et ' +
    '<span class="passage-marker" n="1"></span><span class="passage-1" n="1">second</span></p>';
const metadata = [[{ target_philo_db: "frc", target_title: "A" }], [{ target_philo_db: "frc", target_title: "B" }]];

const mountText = () =>
    mount(ReaderText, {
        props: { html, db: "revlawallhub", philoId: "4 2", direction: "source", intertextualMetadata: metadata },
        global: { stubs: { Citations: true } },
        attachTo: document.body,
    });

const marker = (wrapper, n) => wrapper.find(`.passage-marker[n="${n}"] button`).element;

describe("the passage card", () => {
    let wrapper;

    beforeEach(async () => {
        poppers.length = 0;
        observers.length = 0;
        createPopper.mockClear();
        window.ResizeObserver = FakeResizeObserver;
        window.matchMedia = () => ({ matches: true });
        window.scrollTo = () => {};
        wrapper = mountText();
        await flushPromises();
    });

    afterEach(() => wrapper.unmount());

    it("is placed at once, not on Popper's next tick, when it opens", async () => {
        marker(wrapper, 1).focus();
        await flushPromises();
        expect(wrapper.find(".passage-card").exists()).toBe(true);
        expect(createPopper).toHaveBeenCalledTimes(1);
        expect(poppers[0].forceUpdate).toHaveBeenCalledTimes(1);
    });

    it("is placed again, not rebuilt, when its hovered marker is then pressed", async () => {
        await wrapper.find('.passage-marker[n="1"]').trigger("mouseenter");
        await flushPromises();
        marker(wrapper, 1).focus();
        await flushPromises();
        expect(createPopper).toHaveBeenCalledTimes(1);
        expect(poppers[0].destroy).not.toHaveBeenCalled();
        expect(poppers[0].update).toHaveBeenCalled();
    });

    it("is measured again whenever its size changes, so a height other than the first one moves it", async () => {
        marker(wrapper, 1).focus();
        await flushPromises();
        const card = wrapper.find(".passage-card").element;
        expect(observers).toHaveLength(1);
        expect(observers[0].observed).toEqual([card]);
        poppers[0].update.mockClear();
        observers[0].callback([{ target: card }]);
        expect(poppers[0].update).toHaveBeenCalledTimes(1);
    });

    it("leaves its own marker above it, and only that marker", async () => {
        marker(wrapper, 1).focus();
        await flushPromises();
        expect(marker(wrapper, 1).classList).toContain("owns-card");
        expect(marker(wrapper, 0).classList).not.toContain("owns-card");
        marker(wrapper, 0).focus();
        await flushPromises();
        expect(marker(wrapper, 0).classList).toContain("owns-card");
        expect(marker(wrapper, 1).classList).not.toContain("owns-card");
        expect(observers[0].disconnect).toHaveBeenCalled();
    });

    it("hides on Escape and lets go of its marker and its observer (1.4.13)", async () => {
        marker(wrapper, 1).focus();
        await flushPromises();
        document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
        await flushPromises();
        expect(wrapper.find(".passage-card").exists()).toBe(false);
        expect(marker(wrapper, 1).classList).not.toContain("owns-card");
        expect(observers[0].disconnect).toHaveBeenCalled();
        expect(poppers[0].destroy).toHaveBeenCalled();
    });

    it("opens the passage on a click on its marker", async () => {
        await wrapper.find('.passage-marker[n="1"]').trigger("mouseenter");
        await flushPromises();
        await wrapper.find('.passage-marker[n="1"] button').trigger("click");
        expect(wrapper.emitted("open-passage")?.[0][0].n).toBe("1");
        expect(wrapper.find(".passage-card").exists()).toBe(false);
    });
});
