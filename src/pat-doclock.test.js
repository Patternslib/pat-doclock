import Pattern from "./pat-doclock";
import events from "@patternslib/patternslib/src/core/events";
import utils from "@patternslib/patternslib/src/core/utils";
import { jest } from "@jest/globals";

const mock_fetch = () =>
    Promise.resolve({
        text: () => Promise.resolve("okay"),
    });

describe("pat-doclock", () => {
    beforeEach(() => {
        global.fetch = jest.fn().mockImplementation(mock_fetch);
    });

    afterEach(() => {
        document.body.innerHTML = "";
    });

    it("is initialized correctly", async () => {
        document.body.innerHTML = `
            <form class="pat-doclock" data-pat-doclock="url: ./toggle-lock">
                <input name="aha" type="text" />
            </form>
        `;

        const instance = new Pattern(document.querySelector(".pat-doclock"));
        await events.await_pattern_init(instance);

        expect(instance.options.url).toBe("./toggle-lock");
        expect(global.fetch).not.toHaveBeenCalled();

        document.querySelector("input[name=aha]").dispatchEvent(new Event("input"));

        expect(global.fetch).toHaveBeenCalledTimes(1);
        expect(global.fetch).toHaveBeenLastCalledWith("./toggle-lock?lock=true");
        await utils.timeout(1);

        window.dispatchEvent(new Event("beforeunload"));

        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect(global.fetch).toHaveBeenLastCalledWith("./toggle-lock?unlock=true");
    });

    it("locks only once.", async () => {
        document.body.innerHTML = `
            <form class="pat-doclock" data-pat-doclock="url: ./toggle-lock">
                <input name="aha" type="text" />
                <textarea name="oho"></textarea>
            </form>
        `;

        const instance = new Pattern(document.querySelector(".pat-doclock"));
        await events.await_pattern_init(instance);

        document.querySelector("input[name=aha]").dispatchEvent(new Event("input"));
        document.querySelector("textarea[name=oho]").dispatchEvent(new Event("input"));

        expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    it("does not lock without an URL.", async () => {
        document.body.innerHTML = `
            <form class="pat-doclock">
                <input name="aha" type="text" />
            </form>
        `;

        const instance = new Pattern(document.querySelector(".pat-doclock"));
        await events.await_pattern_init(instance);

        document.querySelector("input[name=aha]").dispatchEvent(new Event("input"));

        expect(global.fetch).not.toHaveBeenCalled();
    });

    it("does not unlock if not locked.", async () => {
        document.body.innerHTML = `
            <form class="pat-doclock" data-pat-doclock="url: ./toggle-lock">
                <input name="aha" type="text" />
            </form>
        `;

        const instance = new Pattern(document.querySelector(".pat-doclock"));
        await events.await_pattern_init(instance);

        window.dispatchEvent(new Event("beforeunload"));

        expect(global.fetch).not.toHaveBeenCalled();
    });

    it("is only initialized on forms.", async () => {
        document.body.innerHTML = `
            <div class="pat-doclock" data-pat-doclock="url: ./toggle-lock">
                <input name="aha" type="text" />
            </div>
        `;

        const instance = new Pattern(document.querySelector(".pat-doclock"));
        await events.await_pattern_init(instance);

        document.querySelector("input[name=aha]").dispatchEvent(new Event("input"));

        expect(global.fetch).not.toHaveBeenCalled();
    });

    it("unlocks and gets destroyed when the form is removed.", async () => {
        document.body.innerHTML = `
            <div>
                <form class="pat-doclock" data-pat-doclock="url: ./toggle-lock">
                    <input name="aha" type="text" />
                </form>
            </div>
        `;

        const form = document.querySelector(".pat-doclock");
        const instance = new Pattern(form);
        await events.await_pattern_init(instance);

        const spy_destroy = jest.spyOn(instance, "destroy");

        form.querySelector("input[name=aha]").dispatchEvent(new Event("input"));
        expect(global.fetch).toHaveBeenCalledTimes(1);
        await utils.timeout(1);

        form.remove();
        // MutationObserver callbacks are called asynchronously.
        await utils.timeout(1);

        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect(global.fetch).toHaveBeenLastCalledWith("./toggle-lock?unlock=true");
        expect(spy_destroy).toHaveBeenCalledTimes(1);
        expect(form["pattern-doclock"]).toBeUndefined();
    });

    it("removes its event listeners and observer on destroy.", async () => {
        document.body.innerHTML = `
            <div>
                <form class="pat-doclock" data-pat-doclock="url: ./toggle-lock">
                    <input name="aha" type="text" />
                </form>
            </div>
        `;

        const form = document.querySelector(".pat-doclock");
        const instance = new Pattern(form);
        await events.await_pattern_init(instance);

        const spy_unlock = jest.spyOn(instance, "unlock");
        instance.destroy();
        expect(form["pattern-doclock"]).toBeUndefined();

        form.querySelector("input[name=aha]").dispatchEvent(new Event("input"));
        expect(global.fetch).not.toHaveBeenCalled();

        // Lock manually, the unlock must not be called anymore.
        await instance.lock();
        expect(global.fetch).toHaveBeenCalledTimes(1);

        window.dispatchEvent(new Event("beforeunload"));
        form.remove();
        await utils.timeout(1);

        expect(spy_unlock).not.toHaveBeenCalled();
        expect(global.fetch).toHaveBeenCalledTimes(1);
    });
});
