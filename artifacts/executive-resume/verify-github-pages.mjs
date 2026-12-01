import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const source = path.dirname(fileURLToPath(import.meta.url));
const docs = path.resolve(source, '../../docs');
const html = await readFile(path.join(docs, 'index.html'), 'utf8');
const original = await readFile(path.join(source, 'index.html'), 'utf8');
const bodyText = text => text.split('<body>')[1].split('</body>')[0]
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, '')
  .replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
assert.equal(bodyText(html), bodyText(original), 'Visible content must not change');
assert.equal(await readFile(path.join(docs, 'facts.json'), 'utf8'),
  await readFile(path.join(source, 'facts.json'), 'utf8'));
assert.equal((await stat(path.join(docs, '.nojekyll'))).size, 0);
assert(!/<base\b/.test(html), 'No base URL assumptions');

// This server can read only docs/, never the original application directory.
let mount = '/';
const requests = [];
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    requests.push(pathname);
    if (!pathname.startsWith(mount)) throw new Error('Outside mount');
    const file = path.resolve(docs, pathname.slice(mount.length) || 'index.html');
    if (!file.startsWith(docs + path.sep)) throw new Error('Outside docs');
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': ({
      '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript',
      '.json': 'application/json', '.svg': 'image/svg+xml', '.ttf': 'font/ttf',
    })[path.extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));

try {
  for (mount of ['/', '/executive-resume/']) {
    const page = `http://127.0.0.1:${server.address().port}${mount}`;
    assert.equal((await fetch(page)).status, 200);
    const assets = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(match => match[1])
      .filter(url => !url.startsWith('#') && !/^(?:https:|mailto:)/.test(url));
    for (const asset of assets) {
      assert(asset.startsWith('./'), `Nonrelative asset: ${asset}`);
      const response = await fetch(new URL(asset, page));
      assert(response.ok, `Missing asset: ${asset}`);
      if (asset.endsWith('.css')) {
        const css = await response.text();
        for (const match of css.matchAll(/url\((?:"([^"]*)"|'([^']*)'|([^)]*))\)/g)) {
          const resource = match[1] ?? match[2] ?? match[3];
          if (resource.startsWith('data:')) continue;
          assert(resource.startsWith('./'), `Nonrelative CSS resource: ${resource}`);
          assert((await fetch(new URL(resource, response.url))).ok);
        }
      }
    }

    // Execute the actual production JS with a minimal DOM harness, using real HTTP
    // for the relative facts fetch. No source application modules are imported.
    const elements = new Map();
    function element(id) {
      if (!elements.has(id)) elements.set(id, {
        textContent: '', hidden: false, disabled: false, style: {}, value: '',
        listeners: {}, attributes: {}, classList: { add() {} },
        addEventListener(event, listener) { this.listeners[event] = listener; },
        setAttribute(key, value) { this.attributes[key] = value; },
        getAttribute(key) { return this.attributes[key]; },
        querySelector() { return element('theme-label'); },
      });
      return elements.get(id);
    }
    const chips = [...html.matchAll(/class="chip">([^<]+)<\/button>/g)].map((match, index) => {
      const chip = element(`chip-${index}`);
      chip.textContent = match[1].replaceAll('&amp;', '&');
      return chip;
    });
    let factsLoad;
    const document = {
      documentElement: element('root'),
      createElement: () => ({ relList: { supports: () => true } }),
      getElementById: element,
      querySelectorAll: selector => selector === '#chips .chip' ? chips : [],
    };
    const scriptPath = html.match(/<script type="module"[^>]*src="([^"]+)"/)[1];
    const bundle = await (await fetch(new URL(scriptPath, page))).text();
    assert(bundle.includes('fetch("./facts.json"'), 'Facts fetch must remain relative');
    vm.runInNewContext(bundle, {
      document, window: {}, localStorage: { setItem() {} },
      fetch(url, options) {
        assert.equal(url, './facts.json');
        factsLoad = fetch(new URL(url, page), options);
        return factsLoad;
      },
    });
    await factsLoad;
    for (let attempt = 0; attempt < 50 && element('q').disabled; attempt++) {
      await new Promise(resolve => setTimeout(resolve, 10));
    }
    assert.equal(element('q').disabled, false, element('ambStatus').textContent);
    for (const chip of chips) {
      chip.listeners.click();
      assert(element('ansS').textContent.startsWith('Source: '));
      assert.notEqual(element('ansA').textContent, "I don't have verified information about that.");
    }
    const ask = question => {
      element('q').value = question;
      element('askForm').listeners.submit({ preventDefault() {} });
      return element('ansA').textContent;
    };
    assert.match(ask('What was his role on the 348 MWp project?'), /ADVISED Sojitz/);
    assert.match(ask('What energy infrastructure has he delivered?'), /USD \$ 96 M/);
    assert.equal(ask('What is his salary?'), "I can't discuss salary or compensation.");
    assert.equal(ask('What is his favorite meal?'), "I don't have verified information about that.");
    element('themeToggle').listeners.click();
    assert.equal(element('root').getAttribute('data-theme'), 'dark');
    assert(requests.includes(`${mount}facts.json`));
    console.log(`PASS ${mount}: assets, local fonts, relative facts fetch, all question chips, advisory credit, dollar spacing, refusals, fallback and theme toggle.`);
  }
  console.log('PASS: visible content and facts unchanged; .nojekyll is empty.');
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
}
