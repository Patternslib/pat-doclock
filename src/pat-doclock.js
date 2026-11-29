import { BasePattern } from "@patternslib/patternslib/src/core/basepattern";
import logging from "@patternslib/patternslib/src/core/logging";
import Parser from "@patternslib/patternslib/src/core/parser";
import registry from "@patternslib/patternslib/src/core/registry";

const logger = logging.getLogger("pat.doclock");

export const parser = new Parser("doclock");
parser.add_argument("url", "");

class Pattern extends BasePattern {
    static name = "doclock";
    static trigger = ".pat-doclock";
    static parser = parser;

    _changed = false;

    // fields on which to check for changes
    changing_fields = "input,select,textarea,fileupload,[contenteditable=true]";

    init() {
        if (this.el.tagName !== "FORM") {
            return;
        }

        // Unlock when changing page.
        this.add_event_listener(window, "beforeunload", "unlock", () => this.unlock(), {
            capture: true,
        });

        // Lock when elements are changed.
        for (const field of this.el.querySelectorAll(this.changing_fields)) {
            this.add_event_listener(field, "input", "lock", () => this.lock());
        }

        // Unlock when a surrounding dialog is closed.
        // A closed dialog stays in the DOM, so this isn't handled by destroy.
        const dialog = this.el.closest("dialog");
        if (dialog) {
            this.add_event_listener(dialog, "close", "unlock-on-close", () =>
                this.unlock(),
            );
        }

        // Unlocking when the form is removed from the DOM is done in
        // ``destroy``, which is called automatically by Patternslib when the
        // element is disconnected from the document - also when an ancestor
        // like a modal is removed.
    }

    destroy() {
        if (this.destroyed) {
            return;
        }
        logger.debug("destroying");
        this.unlock();
        // Removes all instance scoped event listeners.
        super.destroy();
    }

    inject_response(data) {
        const data_el = document.createElement("div");
        data_el.innerHTML = data;

        const status = data_el.querySelector("#global-statusmessage");
        if (status) {
            for (const el of document.querySelectorAll("#global-statusmessage")) {
                logger.debug("replacing statusmessage");
                el.innerHTML = status.innerHTML;
                registry.scan(el);
            }
        }

        const content = data_el.querySelector("#content-core");
        if (content) {
            for (const el of document.querySelectorAll(
                ".quick-functions #saving-badge, .quick-functions #save-button",
            )) {
                logger.debug("replacing quick functions");
                el.outerHTML = content.innerHTML;
                registry.scan(el);
            }
        }

        logger.debug("initialization done");
    }

    async lock() {
        logger.debug("entering lock");
        if (this._changed) {
            logger.debug("already locked");
            return;
        }
        if (!this.options.url) {
            return;
        }
        logger.debug("locking");
        this._changed = true;
        const response = await fetch(`${this.options.url}?lock=true`);
        const data = await response.text();
        this.inject_response(data);
        logger.debug("locked");
    }

    async unlock() {
        logger.debug("entering unlock");
        if (!this._changed) {
            logger.debug("already unlocked");
            return;
        }
        if (!this.options.url) {
            return;
        }
        logger.debug("unlocking");
        // Mark as unlocked before the request. Prevents duplicate unlock
        // requests, e.g. on ``beforeunload`` followed by ``destroy``.
        this._changed = false;
        // ``keepalive`` lets the request outlive the page on ``beforeunload``.
        const response = await fetch(`${this.options.url}?unlock=true`, {
            keepalive: true,
        });
        const data = await response.text();
        this.inject_response(data);
        logger.debug("unlocked");
    }
}

registry.register(Pattern);
export default Pattern;
export { Pattern };
