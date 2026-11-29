import { BasePattern } from "@patternslib/patternslib/src/core/basepattern";
import events from "@patternslib/patternslib/src/core/events";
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
    remove_observer = null;

    // fields on which to check for changes
    changing_fields = "input,select,textarea,fileupload,[contenteditable=true]";

    init() {
        if (this.el.tagName !== "FORM") {
            return;
        }

        // unlock when changing page
        events.add_event_listener(
            window,
            "beforeunload",
            `pat-doclock--unlock--${this.uuid}`,
            this.unlock.bind(this),
            { capture: true },
        );

        // unlock when the form gets removed from the DOM
        this.remove_observer = new MutationObserver((records) => {
            for (const record of records) {
                if (record.type !== "childList") {
                    continue;
                }
                for (const el of record.removedNodes) {
                    if (el === this.el) {
                        logger.debug("form removed");
                        this.unlock();
                        this.destroy();
                        return;
                    }
                }
            }
        });
        this.remove_observer.observe(this.el.parentNode, { childList: true });

        // lock when elements are changed
        for (const field of this.el.querySelectorAll(this.changing_fields)) {
            events.add_event_listener(
                field,
                "input",
                `pat-doclock--lock--${this.uuid}`,
                this.lock.bind(this),
            );
        }
    }

    destroy() {
        this.remove_observer?.disconnect();
        events.remove_event_listener(window, `pat-doclock--unlock--${this.uuid}`);
        for (const field of this.el.querySelectorAll(this.changing_fields)) {
            events.remove_event_listener(field, `pat-doclock--lock--${this.uuid}`);
        }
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
        const response = await fetch(`${this.options.url}?unlock=true`);
        const data = await response.text();
        this.inject_response(data);
        this._changed = false;
        logger.debug("unlocked");
    }
}

registry.register(Pattern);
export default Pattern;
export { Pattern };
