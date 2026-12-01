import { describe, expect, it } from "vitest";

describe("the model comes from the address", () => {
    it("reads /topologic/<model>/...", async () => {
        window.history.replaceState({}, "", "/topologic/combo250/topic/3");
        const { model, routerBase } = await import("../src/config.js");
        expect(model).toBe("combo250");
        expect(routerBase).toBe("/topologic/combo250");
    });
});
