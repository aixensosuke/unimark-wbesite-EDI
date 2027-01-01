const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const root = path.join(__dirname, '..', 'FrontEnd');
const page = readFileSync(path.join(root, 'index.html'), 'utf8');
const main = readFileSync(path.join(root, 'js/main.js'), 'utf8');
const managerSource = readFileSync(path.join(root, 'js/cookie-manager.js'), 'utf8');
const css = readFileSync(path.join(root, 'css/cookie-consent.css'), 'utf8');
const footer = readFileSync(path.join(root, 'components/footer.html'), 'utf8');
const policy = readFileSync(path.join(root, 'components/cookie-policy.html'), 'utf8');

// Use the real page scripts and model script loading, including the important
// browser ordering: a script executes before its load event. No Firebase,
// third-party network, or real cookies are used in these tests.
function loadLanding({ preloaded = false } = {}) {
    assert.match(page, /<script src="js\/main\.js"><\/script>/);
    const head = [];
    const body = [];
    const ready = [];
    const timers = [];
    const element = tagName => ({
        tagName, className: '', innerHTML: '', classList: { add() {} },
        querySelector: () => null,
        addEventListener() {}
    });
    const document = {
        cookie: '',
        createElement: element,
        head: { appendChild: node => head.push(node) },
        body: { appendChild: node => body.push(node) },
        addEventListener: (name, callback) => {
            if (name === 'DOMContentLoaded') ready.push(callback);
        },
        getElementById: () => null,
        querySelector: selector => {
            if (selector === '.cookie-consent-modal') {
                return body.find(node => node.className === 'cookie-consent-modal') || null;
            }
            if (selector === 'link[href="/FrontEnd/css/cookie-consent.css"]') {
                return head.find(node => node.href === '/FrontEnd/css/cookie-consent.css') || null;
            }
            return null;
        }
    };
    const window = { addEventListener() {} };
    const context = vm.createContext({
        window, document, console: { log() {}, warn() {}, error() {} },
        setTimeout: callback => timers.push(callback)
    });
    vm.runInContext(main, context);
    // Stub only other component setup, not the DOMContentLoaded loader,
    // CookieManager, preference parsing, modal generation or delayed popup.
    vm.runInContext('initializeComponents = () => {}', context);
    if (preloaded) vm.runInContext(managerSource, context);
    ready[0]();

    const insertedScript = head.find(node => node.src === '/FrontEnd/js/cookie-manager.js');
    if (insertedScript) {
        vm.runInContext(managerSource, context);
        const initializedManager = window.cookieManager;
        insertedScript.onload();
        assert.equal(window.cookieManager, initializedManager,
            'loader must retain the initialized exported instance');
    }

    return { head, body, timers, window, insertedScript };
}

test('dynamically loaded script exports a single working manager', () => {
    const landing = loadLanding();
    assert.ok(landing.insertedScript);
    const manager = landing.window.cookieManager;
    assert.equal(manager.consentCookieName, 'unimark_cookie_consent');
    // Existing first-visit timer must still open the modal, and later
    // calls should reuse it rather than add a duplicate.
    assert.equal(landing.timers.length, 1);
    landing.timers.shift()();
    assert.equal(landing.body.length, 1);
    assert.match(landing.body[0].innerHTML, /Essential Only/);
    assert.match(landing.body[0].innerHTML, /id="cookie-analytics"/);
    manager.showConsentPopup();
    assert.equal(landing.body.length, 1);
});

test('a preloaded manager is reused without inserting another script', () => {
    const landing = loadLanding({ preloaded: true });
    assert.equal(landing.insertedScript, undefined);
    assert.equal(landing.window.cookieManager.consentCookieName, 'unimark_cookie_consent');
});

test('consent modal stylesheet is installed once for both loading paths', () => {
    assert.match(css, /\.cookie-consent-modal\.active/);
    for (const preloaded of [false, true]) {
        const landing = loadLanding({ preloaded });
        const links = landing.head.filter(node =>
            node.href === '/FrontEnd/css/cookie-consent.css' && node.rel === 'stylesheet');
        assert.equal(links.length, 1);
        landing.window.cookieManager.showConsentPopup();
        assert.equal(landing.head.filter(node => node.href === links[0].href).length, 1);
    }
});

test('footer provides a persistent route to the existing consent controls', () => {
    assert.match(footer, /<a href="\/FrontEnd\/components\/cookie-policy\.html">Cookie Preferences<\/a>/);
    assert.match(policy, /class="cookie-settings-button">Manage Cookie Preferences<\/button>/);
    assert.match(policy, /window\.cookieManager\.showConsentPopup\(\)/);
});
