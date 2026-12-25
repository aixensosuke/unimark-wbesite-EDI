const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const template = readFileSync(path.join(__dirname, '../FrontEnd/accessibility.html'), 'utf8');
const source = readFileSync(path.join(__dirname, '../FrontEnd/js/accessibility.js'), 'utf8');

// Load the actual page's input names, IDs, values and initial checked state.
// A small DOM fixture models radio-group exclusivity and the browser's event API.
function loadPage(initialStorage) {
    const controls = new Map();
    const classes = new Set();
    const documentEvents = new Map();
    const storage = new Map();
    if (initialStorage !== undefined) storage.set('accessibilitySettings', initialStorage);

    for (const match of template.matchAll(/<input\b[^>]*>/g)) {
        const tag = match[0];
        const attr = name => tag.match(new RegExp('\\b' + name + '="([^"]*)"'))?.[1];
        const id = attr('id');
        if (!id) continue;
        const input = { id, name: attr('name'), value: attr('value'), type: attr('type') };
        let checked = /\schecked(?=\s|>)/.test(tag);
        const listeners = new Map();
        Object.defineProperty(input, 'checked', {
            get: () => checked,
            set: value => {
                checked = Boolean(value);
                if (checked && input.type === 'radio') {
                    for (const peer of controls.values()) {
                        if (peer !== input && peer.type === 'radio' && peer.name === input.name) {
                            peer.checked = false;
                        }
                    }
                }
            }
        });
        input.addEventListener = (event, fn) => listeners.set(event, fn);
        input.change = () => listeners.get('change')?.();
        controls.set(id, input);
    }

    assert.ok(template.includes('src="js/accessibility.js"'));
    const document = {
        addEventListener: (event, fn) => documentEvents.set(event, fn),
        querySelector: selector => selector === '.accessibility-container' ? {} : null,
        getElementById: id => controls.get(id) || null,
        querySelectorAll(selector) {
            const name = selector.match(/^input\[type="radio"\]\[name="([^"]+)"\]$/)?.[1];
            return [...controls.values()].filter(input => input.type === 'radio' && input.name === name);
        },
        body: {
            classList: {
                add(...names) {
                    for (const name of names) {
                        if (!name || /\s/.test(name)) throw new Error('Invalid CSS token');
                        classes.add(name);
                    }
                },
                remove(...names) {
                    names.forEach(name => classes.delete(name));
                }
            }
        }
    };
    const localStorage = {
        getItem: key => storage.get(key) ?? null,
        setItem: (key, value) => storage.set(key, value)
    };
    vm.runInNewContext(source, { document, localStorage, console: { error() {} } });
    documentEvents.get('DOMContentLoaded')();

    return {
        checked: id => controls.get(id).checked,
        classes,
        preferences: () => JSON.parse(storage.get('accessibilitySettings')),
        select(id) {
            const input = controls.get(id);
            input.checked = true;
            input.change();
        }
    };
}

test('saved theme and extra-large size match the page controls', () => {
    const page = loadPage(JSON.stringify({
        colorTheme: 'yellowBlue', fontSize: 'xlarge', targetSize: 'xlarge'
    }));
    assert.equal(page.checked('themeYellowBlue'), true);
    assert.equal(page.checked('fontSizeXLarge'), true);
    assert.equal(page.checked('targetSizeXLarge'), true);
    assert.equal(page.checked('themeDefault'), false);
    assert.ok(page.classes.has('theme-yellowBlue'));
    assert.ok(page.classes.has('font-size-xlarge'));
});

test('choosing a different radio updates styles and saved preferences', () => {
    const page = loadPage();
    page.select('themeDark');
    page.select('fontSizeXLarge');
    page.select('contentWidthVeryNarrow');
    assert.ok(page.classes.has('theme-dark'));
    assert.ok(!page.classes.has('theme-default'));
    assert.ok(page.classes.has('font-size-xlarge'));
    assert.ok(page.classes.has('content-width-veryNarrow'));
    assert.equal(page.preferences().colorTheme, 'dark');
    assert.equal(page.preferences().fontSize, 'xlarge');
    assert.equal(page.preferences().contentWidth, 'veryNarrow');
});

test('invalid stored preferences fall back while retaining valid preferences', () => {
    const page = loadPage(JSON.stringify({
        fontSize: null, targetSize: 'invalid value', highContrast: 'false',
        colorTheme: 'dark', reduceAnimations: true, unknownKey: true
    }));
    assert.equal(page.checked('fontSizeNormal'), true);
    assert.equal(page.checked('targetSizeStandard'), true);
    assert.equal(page.checked('themeDark'), true);
    assert.ok(page.classes.has('font-size-normal'));
    assert.ok(!page.classes.has('high-contrast'));
    assert.ok(page.classes.has('reduce-animations'));
    page.select('letterSpacingMaximum');
    assert.equal(page.preferences().unknownKey, undefined);
    assert.equal(page.preferences().highContrast, false);
});

test('missing or malformed storage keeps usable defaults', () => {
    for (const value of [undefined, '{', 'null', '[]', '"legacy"']) {
        const page = loadPage(value);
        assert.ok(page.classes.has('font-size-normal'));
        assert.equal(page.checked('themeDefault'), true);
        page.select('themeLight');
        assert.equal(page.preferences().colorTheme, 'light');
    }
});
