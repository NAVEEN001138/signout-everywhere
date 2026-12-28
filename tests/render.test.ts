import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import guidanceFile from '../data/guidance.json' with { type: 'json' };
import english from '../site/i18n/en.json' with { type: 'json' };
import hindi from '../site/i18n/hi.json' with { type: 'json' };
import { compareTranslations, type Translation, translator } from '../src/i18n.ts';
import type { GuidanceLink } from '../src/model.ts';
import { CONTENT_SECURITY_POLICY, renderPage } from '../src/render.ts';
import { escapeHtml, groupOf } from '../src/render-parts.ts';
import { EVIDENCE, makeService } from './fixtures.ts';

const guidance = guidanceFile.links as GuidanceLink[];
const base = {
  guidance,
  translation: english as Translation,
  version: '1.2.3',
  reportUrl: null,
};
const page = renderPage({ ...base, services: [makeService()] });

describe('renderPage', () => {
  it('shows steps, source and date without any script', () => {
    assert.match(page, /<li>Choose Sign out everywhere<\/li>/);
    assert.match(page, /<time datetime="2026-01-10">/);
    assert.match(page, />help\.example\.com\/<wbr>sessions<\/a>/);
  });

  it('puts the safety advice before the first service', () => {
    const safety = page.indexOf(escapeHtml(english.text.knowRisk));
    assert.ok(safety > 0 && safety < page.indexOf('data-service='));
  });

  it('escapes text from the data', () => {
    const name = '<img src=x onerror=alert(1)>"\'';
    const html = renderPage({ ...base, services: [makeService({ name })] });
    assert.doesNotMatch(html, /<img/);
    assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;&quot;&#39;/);
  });

  it('marks every outside link and shows its real address', () => {
    const outside = [...page.matchAll(/<a href="(https[^"]+)"([^>]*)>(.*?)<\/a>/g)];
    assert.ok(outside.length > 5);
    for (const [, href = '', attributes = '', text = ''] of outside) {
      assert.match(attributes, /rel="noopener noreferrer"/);
      assert.ok(
        href.startsWith(`https://${text.replaceAll('<wbr>', '')}`),
        `${href} is shown as ${text}`,
      );
    }
  });

  it('asks for nothing: the only fields are the search box and the ticks', () => {
    const inputs = [...page.matchAll(/<input[^>]*>/g)].map(([tag]) => tag);
    assert.equal(inputs.length, 2);
    assert.ok(inputs.every((tag) => /type="(?:search|checkbox)"/.test(tag)));
    assert.doesNotMatch(page, /<(?:form|textarea|select|iframe|img)\b/);
  });

  it('loads only its own files and has no inline code or style', () => {
    const loaded = [...page.matchAll(/<(?:script|link)[^>]*(?:src|href)="([^"]+)"/g)];
    assert.deepEqual(loaded.map((match) => match[1]).sort(), ['app.js', 'style.css']);
    assert.doesNotMatch(page, /<style|\sstyle=|\son\w+=|<script>/);
    assert.match(CONTENT_SECURITY_POLICY, /default-src 'none'/);
    assert.doesNotMatch(CONTENT_SECURITY_POLICY, /unsafe|\*|https?:/);
  });

  it('shows the source of a limit when it has its own', () => {
    const out = makeService().signOutEverywhere;
    const evidence = { ...EVIDENCE, source: 'https://help.example.com/limits' };
    const limits = [{ kind: 'delay' as const, text: 'It takes an hour.', evidence }];
    const html = renderPage({
      ...base,
      services: [makeService({ signOutEverywhere: { ...out, limits } })],
    });
    assert.match(html, /It takes an hour\.<p class="source">.*help\.example\.com\/limits"/);
  });

  it('marks an unreviewed translation on the page', () => {
    const services = [makeService()];
    const html = renderPage({ ...base, translation: hindi as Translation, services });
    assert.match(html, /<html lang="hi"/);
    assert.match(html, /class="draft"/);
    assert.match(html, /noindex/);
    assert.doesNotMatch(page, /class="draft"|noindex/);
  });

  it('shows a report link only when one is set', () => {
    const services = [makeService()];
    const html = renderPage({ ...base, services, reportUrl: 'https://example.org/report' });
    assert.match(html, />example\.org\/<wbr>report<\/a>/);
    assert.ok(page.includes(escapeHtml(english.text.aboutReportNoLink)));
  });
});

describe('groupOf', () => {
  it('puts email first and work tools last', () => {
    const group = (...categories: string[]): string => groupOf(makeService({ categories }));
    assert.equal(group('storage', 'email'), 'email');
    assert.equal(group('streaming', 'shopping'), 'money');
    assert.equal(group('work', 'chat'), 'work');
    assert.equal(group('chat'), 'social');
    assert.equal(group('gaming'), 'play');
    assert.throws(() => group('new-kind'), /no page group/);
  });
});

describe('translations', () => {
  it('keeps every language complete', () => {
    assert.deepEqual(compareTranslations(english as Translation, hindi as Translation), []);
  });

  it('finds missing, extra and changed texts', () => {
    const make = (text: Record<string, string>): Translation => ({
      language: { code: 'xx', name: 'Test', direction: 'ltr', status: 'ready' },
      text,
    });
    const problems = compareTranslations(
      make({ a: 'A {n}', b: 'B' }),
      make({ a: 'A {m}', c: 'C' }),
    );
    assert.equal(problems.length, 3);
  });

  it('fails on an unknown key or a missing value', () => {
    const t = translator(english as Translation);
    assert.throws(() => t('no-such-key'), /no text/);
    assert.throws(() => t('searchCount', { shown: 1 }), /needs a value/);
  });
});
