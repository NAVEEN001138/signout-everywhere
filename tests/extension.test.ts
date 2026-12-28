import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { before, describe, it } from 'node:test';
import guidanceFile from '../data/guidance.json' with { type: 'json' };
import config from '../extension/config.json' with { type: 'json' };
import manifest from '../extension/manifest.json' with { type: 'json' };
import { findService, websiteHost } from '../extension/match.js';
import popupText from '../extension/text.json' with { type: 'json' };
import english from '../site/i18n/en.json' with { type: 'json' };
import type { Translation } from '../src/i18n.ts';
import { latestToday, loadDataset } from '../src/load.ts';
import type { GuidanceLink } from '../src/model.ts';
import { renderPopup } from '../src/render-popup.ts';
import { makeService } from './fixtures.ts';

const ROOT = resolve(import.meta.dirname, '..');
const base = {
  guidance: guidanceFile.links as GuidanceLink[],
  translation: english as Translation,
  popupText,
};

describe('websiteHost', () => {
  it('reads the host of a website', () => {
    assert.equal(websiteHost('https://www.netflix.com/browse?x=1'), 'netflix.com');
    assert.equal(websiteHost('http://MAIL.Google.com:8080/'), 'mail.google.com');
    assert.equal(websiteHost('https://github.com./settings'), 'github.com');
  });

  it('ignores everything that is not a website', () => {
    for (const address of [undefined, '', 'text', 'chrome://settings', 'file:///C:/a.html']) {
      assert.equal(websiteHost(address), null);
    }
  });

  it('is not fooled by a user name in front of the host', () => {
    assert.equal(websiteHost('https://netflix.com@example.org/'), 'example.org');
  });
});

describe('findService', () => {
  const services = [
    { id: 'shop', sites: ['shop.example', 'shop.test'] },
    { id: 'shop-cloud', sites: ['cloud.shop.example'] },
    { id: 'console', sites: ['console.test', 'games.test', 'shop.test'] },
  ];

  it('accepts the site and the names below it', () => {
    assert.equal(findService('shop.example', services), 'shop');
    assert.equal(findService('account.shop.example', services), 'shop');
  });

  it('refuses names that only look like the site', () => {
    for (const host of ['shop.example.org', 'notshop.example', 'shop-example', 'example']) {
      assert.equal(findService(host, services), null, host);
    }
  });

  it('prefers the longest site, then the service that lists it first', () => {
    assert.equal(findService('my.cloud.shop.example', services), 'shop-cloud');
    assert.equal(findService('shop.test', services), 'shop');
    assert.equal(findService('shop.test', services.toReversed()), 'shop');
  });
});

describe('findService with the real data', () => {
  let services: { id: string; sites: string[] }[] = [];
  before(async () => {
    const alsoOn: Record<string, string[]> = config.alsoOn;
    const dataset = await loadDataset(ROOT, latestToday());
    services = dataset.services.map(({ id, domains }) => ({
      id,
      sites: [...domains, ...(alsoOn[id] ?? [])],
    }));
  });

  it('finds every service from its own first site', () => {
    for (const { id, sites } of services) assert.equal(findService(sites[0] ?? '', services), id);
  });

  it('tells apart services that share a site', () => {
    const expected = {
      'mail.google.com': 'google',
      'music.youtube.com': 'google',
      'aws.amazon.com': 'aws-builder-id',
      'amazon.in': 'amazon',
      'outlook.live.com': 'microsoft',
      'account.microsoft.com': 'microsoft',
      'xbox.com': 'xbox',
      'web.whatsapp.com': 'whatsapp',
      'netflix.com.example.org': null,
    };
    for (const [host, id] of Object.entries(expected)) {
      assert.equal(findService(host, services), id, host);
    }
  });
});

describe('the extension manifest', () => {
  it('asks only for the tab where the person clicks', () => {
    assert.deepEqual(manifest.permissions, ['activeTab']);
    for (const key of ['host_permissions', 'content_scripts', 'background']) {
      assert.ok(!(key in manifest), key);
    }
  });

  it('may load only its own files and connect to nothing', () => {
    const policy = manifest.content_security_policy.extension_pages;
    assert.match(policy, /^default-src 'none'/);
    assert.doesNotMatch(policy, /unsafe|\*|https?:|connect-src/);
  });

  it('fits the limits of the browser stores', () => {
    assert.ok(manifest.name.length <= 45);
    assert.ok(manifest.description.length <= 132);
  });

  it('has icons of the promised size', async () => {
    for (const [size, path] of Object.entries(manifest.icons)) {
      const png = await readFile(join(ROOT, 'extension', path));
      assert.equal(png.toString('latin1', 1, 4), 'PNG');
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [Number(size), Number(size)]);
    }
  });
});

describe('renderPopup', () => {
  const popup = renderPopup({
    ...base,
    services: [makeService()],
    alsoOn: { 'example-chat': ['chat.test'] },
  });

  it('puts the safety advice before the first service', () => {
    const safety = popup.indexOf(popupText.knowShort);
    assert.ok(safety > 0 && safety < popup.indexOf('data-service='));
  });

  it('lists the sites of each service', () => {
    assert.match(popup, /data-service="example-chat" data-sites="example\.com chat\.test"/);
  });

  it('opens every link in a new tab, because a popup cannot follow one', () => {
    const links = [...popup.matchAll(/<a [^>]*>/g)].map(([tag]) => tag);
    assert.ok(links.length > 3);
    assert.ok(links.every((tag) => tag.includes('target="_blank" rel="noopener noreferrer"')));
  });

  it('has one field, the search box, and no inline code or style', () => {
    assert.deepEqual(popup.match(/<input[^>]*>/g)?.length, 1);
    assert.doesNotMatch(popup, /<(?:form|textarea|select|iframe|img|style)\b|\sstyle=|\son\w+=/);
    assert.doesNotMatch(popup, /<script>/);
  });

  it('escapes text from the data', () => {
    const name = '<img src=x onerror=alert(1)>"';
    const html = renderPopup({ ...base, services: [makeService({ name })], alsoOn: {} });
    assert.doesNotMatch(html, /<img/);
  });

  it('refuses extra sites for a service that does not exist', () => {
    const input = { ...base, services: [makeService()], alsoOn: { nobody: ['nobody.test'] } };
    assert.throws(() => renderPopup(input), /no service "nobody"/);
  });
});
