import { describe, it, expect, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createI18n } from "vue-i18n";
import AccessControl from "../src/components/AccessControl.vue";

// The Intertextual Hub theme's login screen (deploy/philologic5-theme): PhiloLogic 5.2.12's tests of
// AccessControl.vue, with the Hub card's wording in place of the subscription, proxy and address texts.
const i18n = createI18n({ legacy: false, locale: "en", messages: { en: {} } });

function mountAccessControl(overrides = {}) {
    const mockHttp = {
        get: vi.fn().mockResolvedValue({ data: { access: false } }),
        post: vi.fn().mockResolvedValue({ data: { access: false } }),
        ...overrides.http,
    };
    return mount(AccessControl, {
        props: { clientIp: "192.168.1.1", domainName: "test.edu" },
        global: { plugins: [i18n], provide: { $http: mockHttp, $dbUrl: "/testdb" } },
        attachTo: overrides.attachTo,
    });
}

describe("AccessControl (Intertextual Hub)", () => {
    it("says what the Hub's own login card says, verbatim but for 'resource'", () => {
        const text = mountAccessControl().text().replace(/\s+/g, " ");
        expect(text).toContain("Access Restricted by our data use agreement");
        expect(text).toContain(
            "If you wish to gain access to this resource, please get in touch by email at artfl@artfl.uchicago.edu"
        );
        expect(text).toContain("If you have a username and password, please enter them here:");
        expect(text).not.toContain("ressource");
    });

    it("links the contact address as an email", () => {
        const link = mountAccessControl().find('a[href="mailto:artfl@artfl.uchicago.edu"]');
        expect(link.text()).toBe("artfl@artfl.uchicago.edu");
    });

    it("has no subscription, proxy or client address text, and no address in any attribute", () => {
        const wrapper = mountAccessControl();
        const html = wrapper.html();
        for (const absent of ["192.168.1.1", "test.edu", "subscri", "proxy", "ARTFL subscribing", "Requesting Computer Address"]) {
            expect(html).not.toContain(absent);
        }
    });

    it("renders username and password fields, labelled, with their purpose (1.3.5, 4.1.2)", () => {
        const wrapper = mountAccessControl();
        const username = wrapper.find("#username-input");
        const password = wrapper.find("#password-input");
        expect(username.attributes("type")).toBe("text");
        expect(username.attributes("autocomplete")).toBe("username");
        expect(password.attributes("type")).toBe("password");
        expect(password.attributes("autocomplete")).toBe("current-password");
        expect(wrapper.find('label[for="username-input"]').text()).toBe("Username");
        expect(wrapper.find('label[for="password-input"]').text()).toBe("Password");
    });

    it("sends credentials on form submit, in the body", async () => {
        const mockPost = vi.fn().mockResolvedValue({ data: { access: false } });
        const wrapper = mountAccessControl({ http: { post: mockPost } });
        await wrapper.find("#username-input").setValue("user1");
        await wrapper.find("#password-input").setValue("pass1");
        await wrapper.find("form").trigger("submit");
        expect(mockPost).toHaveBeenCalledWith("/testdb/scripts/access_request.py", {
            username: "user1",
            password: "pass1",
        });
    });

    it("sends no second request on Enter: the form's submit is enough", async () => {
        const mockPost = vi.fn().mockResolvedValue({ data: { access: false } });
        const wrapper = mountAccessControl({ http: { post: mockPost } });
        await wrapper.find("#password-input").setValue("pass1");
        await wrapper.find("#password-input").trigger("keyup", { key: "Enter" });
        expect(mockPost).not.toHaveBeenCalled();
    });

    it("attempts reload on successful login", async () => {
        const mockPost = vi.fn().mockResolvedValue({ data: { access: true } });
        const wrapper = mountAccessControl({ http: { post: mockPost } });
        await wrapper.find("#username-input").setValue("user1");
        await wrapper.find("#password-input").setValue("pass1");
        await wrapper.find("form").trigger("submit");
        await vi.waitFor(() => {
            expect(mockPost).toHaveBeenCalled();
            expect(wrapper.find("#login-error").exists()).toBe(false);
        });
    });

    it("announces a refusal in an alert region that is there before it (4.1.3)", async () => {
        const mockPost = vi.fn().mockResolvedValue({ data: { access: false } });
        const wrapper = mountAccessControl({ http: { post: mockPost } });
        const region = wrapper.find('[role="alert"]');
        expect(region.exists()).toBe(true);
        expect(region.text()).toBe("");
        await wrapper.find("#username-input").setValue("bad");
        await wrapper.find("#password-input").setValue("bad");
        await wrapper.find("form").trigger("submit");
        await vi.waitFor(() => {
            expect(wrapper.find('[role="alert"] #login-error').text()).toBe(
                "Your username or password don't match. Please try again."
            );
        });
        expect(wrapper.find("#password-input").attributes("aria-invalid")).toBe("true");
        expect(wrapper.find("#password-input").attributes("aria-describedby")).toBe("login-error");
        expect(wrapper.text()).not.toContain("If you have a username and password");
    });

    it("resets form fields on reset click", async () => {
        const wrapper = mountAccessControl();
        await wrapper.find("#username-input").setValue("user1");
        await wrapper.find("#password-input").setValue("pass1");
        await wrapper.find("button.btn-danger").trigger("click");
        expect(wrapper.find("#username-input").element.value).toBe("");
        expect(wrapper.find("#password-input").element.value).toBe("");
    });

    it("sends special characters in credentials as they are", async () => {
        const mockPost = vi.fn().mockResolvedValue({ data: { access: false } });
        const wrapper = mountAccessControl({ http: { post: mockPost } });
        await wrapper.find("#username-input").setValue("user@test");
        await wrapper.find("#password-input").setValue("p&ss=word");
        await wrapper.find("form").trigger("submit");
        expect(mockPost).toHaveBeenCalledWith("/testdb/scripts/access_request.py", {
            username: "user@test",
            password: "p&ss=word",
        });
    });

    it("clears error state on form reset", async () => {
        const mockPost = vi.fn().mockResolvedValue({ data: { access: false } });
        const wrapper = mountAccessControl({ http: { post: mockPost } });
        await wrapper.find("#username-input").setValue("bad");
        await wrapper.find("#password-input").setValue("bad");
        await wrapper.find("form").trigger("submit");
        await vi.waitFor(() => expect(wrapper.find("#login-error").exists()).toBe(true));
        await wrapper.find("button.btn-danger").trigger("click");
        expect(wrapper.find("#login-error").exists()).toBe(false);
        expect(wrapper.find("#password-input").attributes("aria-invalid")).toBeUndefined();
    });
});
