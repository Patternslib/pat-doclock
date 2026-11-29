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
        expect(global.fetch).toHaveBeenLastCalledWith("./toggle-lock?unlock=true", {
            keepalive: true,
        });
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
        expect(global.fetch).toHaveBeenLastCalledWith("./toggle-lock?unlock=true", {
            keepalive: true,
        });
        expect(spy_destroy).toHaveBeenCalledTimes(1);
        expect(form["pattern-doclock"]).toBeUndefined();
    });

    it("unlocks when an ancestor of the form is removed.", async () => {
        // E.g. when a modal containing the form gets closed.
        document.body.innerHTML = `
            <dialog id="modal">
                <div class="modal-panel-body">
                    <form class="pat-doclock" data-pat-doclock="url: ./toggle-lock">
                        <input name="aha" type="text" />
                    </form>
                </div>
            </dialog>
        `;

        const form = document.querySelector(".pat-doclock");
        const instance = new Pattern(form);
        await events.await_pattern_init(instance);

        form.querySelector("input[name=aha]").dispatchEvent(new Event("input"));
        expect(global.fetch).toHaveBeenCalledTimes(1);
        await utils.timeout(1);

        document.querySelector("#modal").remove();
        // MutationObserver callbacks are called asynchronously.
        await utils.timeout(1);

        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect(global.fetch).toHaveBeenLastCalledWith("./toggle-lock?unlock=true", {
            keepalive: true,
        });
        expect(instance.destroyed).toBe(true);
    });

    it("unlocks when the surrounding dialog is closed.", async () => {
        // A closed dialog stays in the DOM, so this is not covered by destroy.
        document.body.innerHTML = `
            <dialog id="modal">
                <form class="pat-doclock" data-pat-doclock="url: ./toggle-lock">
                    <input name="aha" type="text" />
                </form>
            </dialog>
        `;

        const form = document.querySelector(".pat-doclock");
        const instance = new Pattern(form);
        await events.await_pattern_init(instance);

        form.querySelector("input[name=aha]").dispatchEvent(new Event("input"));
        expect(global.fetch).toHaveBeenCalledTimes(1);
        await utils.timeout(1);

        document.querySelector("#modal").dispatchEvent(new Event("close"));

        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect(global.fetch).toHaveBeenLastCalledWith("./toggle-lock?unlock=true", {
            keepalive: true,
        });
        expect(instance.destroyed).toBe(false);
        await utils.timeout(1);

        // Editing again, e.g. after re-opening the dialog, locks again.
        form.querySelector("input[name=aha]").dispatchEvent(new Event("input"));
        expect(global.fetch).toHaveBeenCalledTimes(3);
        expect(global.fetch).toHaveBeenLastCalledWith("./toggle-lock?lock=true");
    });

    it("does not unlock on removal if not locked.", async () => {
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

        document.body.innerHTML = "";
        await utils.timeout(1);

        expect(instance.destroyed).toBe(true);
        expect(global.fetch).not.toHaveBeenCalled();
    });

    it("unlocks on destroy and removes its event listeners.", async () => {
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

        form.querySelector("input[name=aha]").dispatchEvent(new Event("input"));
        expect(global.fetch).toHaveBeenCalledTimes(1);
        await utils.timeout(1);

        instance.destroy();
        expect(form["pattern-doclock"]).toBeUndefined();
        expect(global.fetch).toHaveBeenCalledTimes(2);
        expect(global.fetch).toHaveBeenLastCalledWith("./toggle-lock?unlock=true", {
            keepalive: true,
        });
        await utils.timeout(1);

        // No more locking or unlocking after destroy.
        form.querySelector("input[name=aha]").dispatchEvent(new Event("input"));
        window.dispatchEvent(new Event("beforeunload"));
        form.remove();
        await utils.timeout(1);

        expect(global.fetch).toHaveBeenCalledTimes(2);
    });
});
