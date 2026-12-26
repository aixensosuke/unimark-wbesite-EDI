const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const root = path.join(__dirname, '..', 'FrontEnd');
const page = readFileSync(path.join(root, 'index.html'), 'utf8');
const script = readFileSync(path.join(root, 'js', 'main.js'), 'utf8');
const styles = readFileSync(path.join(root, 'css', 'styles.css'), 'utf8');

test('landing scroll affordance is a native keyboard-accessible, labelled fragment link', () => {
    const link = page.match(/<a\b(?=[^>]*class="scroll-indicator")([^>]*)>([\s\S]*?)<\/a>/);
    assert.ok(link, 'scroll indicator should be a native link, not a clickable div');
    assert.match(link[1], /href="#key-features"/);
    assert.match(link[1], /\bdata-native-scroll\b/);
    assert.match(link[2], /<span>Explore features<\/span>/);
    assert.match(link[2], /aria-hidden="true"/);
    assert.equal([...page.matchAll(/id="key-features"/g)].length, 1);
    assert.match(page, /<section\b[^>]*id="key-features"[^>]*>/);
});

test('fragment navigation does not depend on the remote authentication module', () => {
    assert.doesNotMatch(page, /querySelector\(['"]\.scroll-indicator['"]\)\??\.addEventListener/);
    assert.ok(script.includes('a[href^="#"]:not([data-native-scroll])'),
        'shared script must leave native links to the browser');
});

test('native scroll indicator has a visible focus state and stops animating on focus', () => {
    const focus = styles.match(/\.scroll-indicator:focus-visible\s*\{([^}]+)\}/);
    assert.ok(focus);
    assert.match(focus[1], /outline:\s*3px solid #fff;/);
    assert.match(focus[1], /animation:\s*none;/);
});

test('reduced-motion users can jump to features without bouncing or smooth scrolling', () => {
    assert.match(styles, /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{\s*html\s*\{[^}]*scroll-behavior:\s*auto;[^}]*\}\s*\.scroll-indicator\s*\{[^}]*animation:\s*none;[^}]*\}/s);
});
