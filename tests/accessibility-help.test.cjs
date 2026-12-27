const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..', 'FrontEnd');
const page = readFileSync(path.join(root, 'accessibility.html'), 'utf8');
const script = readFileSync(path.join(root, 'js', 'accessibility.js'), 'utf8');
const styles = readFileSync(path.join(root, 'css', 'styles.css'), 'utf8');

function loadDialog() {
    let focused;
    function element() {
        const listeners = new Map();
        const node = {
            addEventListener(type, listener) { listeners.set(type, listener); },
            dispatch(type, event = {}) { listeners.get(type)?.({ target: node, ...event }); },
            focus() { focused = node; }
        };
        return node;
    }
    const help = element();
    const close = element();
    const dialog = Object.assign(element(), {
        open: false,
        showModal() {
            assert.equal(this.open, false, 'cannot open the dialog twice');
            this.open = true;
            close.focus(); // model the native dialog's autofocus step
        },
        close() {
            assert.equal(this.open, true, 'cannot close a closed dialog');
            this.open = false;
            this.dispatch('close');
        },
        getBoundingClientRect() { return { left: 50, right: 450, top: 50, bottom: 500 }; },
        querySelector(selector) { return selector === '.close-modal' ? close : null; }
    });
    const document = {
        addEventListener() {},
        getElementById(id) {
            return { accessibilityHelp: help, accessibilityHelpModal: dialog }[id] || null;
        }
    };
    const context = vm.createContext({ document });
    vm.runInContext(script, context);
    vm.runInContext('setupModalFunctionality()', context);
    return { help, close, dialog, focused: () => focused };
}

test('the help control opens a labelled native dialog, initially closed, with a named autofocus close button', () => {
    const dialog = page.match(/<dialog\b([^>]*\bid="accessibilityHelpModal"[^>]*)>([\s\S]*?)<\/dialog>/);
    assert.ok(dialog, 'help should have native dialog semantics');
    assert.doesNotMatch(dialog[1], /\sopen(?:\s|=|$)/);
    assert.match(dialog[1], /aria-labelledby="accessibilityHelpTitle"/);
    assert.match(dialog[2], /<h3\b[^>]*id="accessibilityHelpTitle"/);
    assert.match(dialog[2], /<button\b(?=[^>]*class="close-modal")(?=[^>]*\bautofocus\b)[^>]*>Close<\/button>/);
    assert.match(page, /<button\b(?=[^>]*id="accessibilityHelp")(?=[^>]*aria-haspopup="dialog")(?=[^>]*aria-controls="accessibilityHelpModal")[^>]*>/);
});

test('the actual help handler opens the native modal, guards repeated opens, and restores focus on Close', () => {
    const { help, close, dialog, focused } = loadDialog();
    help.focus();
    help.dispatch('click');
    assert.equal(dialog.open, true);
    assert.equal(focused(), close);
    help.dispatch('click');
    assert.equal(dialog.open, true);
    close.dispatch('click');
    assert.equal(dialog.open, false);
    assert.equal(focused(), help);
});

test('native cancellation (Escape) restores focus and allows reopening; inside clicks do not dismiss', () => {
    const { help, dialog, focused } = loadDialog();
    help.dispatch('click');
    dialog.dispatch('click', { target: {} });
    assert.equal(dialog.open, true);
    dialog.dispatch('click', { clientX: 449, clientY: 250 }); // panel scrollbar
    assert.equal(dialog.open, true);
    dialog.close(); // browser-driven cancel/close, not an application key handler
    assert.equal(focused(), help);
    help.dispatch('click');
    assert.equal(dialog.open, true);
    dialog.dispatch('click', { clientX: 10, clientY: 10 }); // outside panel, on backdrop
    assert.equal(dialog.open, false);
    assert.equal(focused(), help);
});

test('the help dialog remains hidden when closed and has a scrollable, viewport-bounded panel, backdrop and focus styling', () => {
    assert.match(styles, /#accessibilityHelpModal:not\(\[open\]\)\s*\{[^}]*display:\s*none;/);
    const dialog = styles.match(/#accessibilityHelpModal\s*\{([^}]+)\}/);
    assert.ok(dialog);
    assert.match(dialog[1], /max-height:\s*calc\(100% - 2rem\);/);
    assert.match(dialog[1], /overflow-y:\s*auto;/);
    assert.match(styles, /#accessibilityHelpModal::backdrop\s*\{[^}]*background:/);
    assert.match(styles, /#accessibilityHelpModal \.close-modal:focus-visible\s*\{[^}]*outline:/);
});
