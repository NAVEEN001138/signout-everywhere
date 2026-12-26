import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Service } from '../src/model.ts';
import {
  checkCollection,
  checkDate,
  checkGuidance,
  checkLink,
  checkService,
  checkText,
  hostBelongsTo,
} from '../src/rules.ts';
import { EVIDENCE, makeService } from './fixtures.ts';

const CONTEXT = {
  fileName: 'example-chat.json',
  approvedDomains: ['example.com'],
  today: '2026-02-01',
};

describe('checkLink', () => {
  it('accepts a plain HTTPS link on the domain or a subdomain', () => {
    assert.deepEqual(checkLink('https://example.com/a?id=3#top', ['example.com']), []);
    assert.deepEqual(checkLink('https://help.example.com/a', ['example.com']), []);
  });

  const phishing: [string, string, RegExp][] = [
    ['another domain', 'https://example.net/', /not one of/],
    ['a name that only starts the same', 'https://example.com.attacker.test/', /not one of/],
    ['a name that only ends the same', 'https://notexample.com/', /not one of/],
    ['a user name that looks like the domain', 'https://example.com@attacker.test/', /user name/],
    ['plain HTTP', 'http://example.com/', /https/],
    ['a script address', 'javascript:alert(1)', /https/],
    ['a port', 'https://example.com:8443/', /port/],
    ['look-alike letters', 'https://ex\u0430mple.com/', /look-alike/],
    ['a redirect to another address', 'https://example.com/go?to=https%3A%2F%2Fa.test', /redirect/],
    ['a redirect without a scheme', 'https://example.com/go?to=//a.test', /redirect/],
    ['tracking', 'https://example.com/?utm_source=x', /tracking/],
    ['an address that is not normal', 'https://EXAMPLE.com/a/../b', /normal form/],
    ['text that is no address', 'example.com', /not a valid URL/],
  ];
  for (const [name, url, expected] of phishing) {
    it(`refuses ${name}`, () => {
      assert.match(checkLink(url, ['example.com']).join('\n'), expected);
    });
  }

  it('refuses shared hosts even when they are listed as a domain', () => {
    const problems = checkLink('https://example-help.github.io/', ['example-help.github.io']);
    assert.match(problems.join(), /shared/);
  });
});

describe('hostBelongsTo', () => {
  it('needs a full label match', () => {
    assert.equal(hostBelongsTo('a.b.example.com', ['example.com']), true);
    assert.equal(hostBelongsTo('badexample.com', ['example.com']), false);
    assert.equal(hostBelongsTo('com', ['example.com']), false);
  });
});

describe('checkDate', () => {
  it('refuses impossible and future dates', () => {
    assert.deepEqual(checkDate('2026-02-01', '2026-02-01'), []);
    assert.match(checkDate('2026-02-30', '2026-12-01').join(), /not a real date/);
    assert.match(checkDate('2026-02-02', '2026-02-01').join(), /future/);
  });
});

describe('checkText', () => {
  it('finds phone numbers and foreign web addresses', () => {
    assert.match(checkText('Call 1 (800) 555-0100 for help', ['example.com']).join(), /phone/);
    assert.match(checkText('Go to example-support.net now', ['example.com']).join(), /not one of/);
  });

  it('allows ordinary numbers and the service itself', () => {
    const text = 'Open help.example.com, wait 72 hours, then use the 6-digit code from 2026.';
    assert.deepEqual(checkText(text, ['example.com']), []);
  });
});

describe('checkService', () => {
  const problemsOf = (changes: Partial<Service>, context = CONTEXT): string =>
    checkService(makeService(changes), context).join('\n');

  it('accepts a good entry', () => {
    assert.equal(problemsOf({}), '');
  });

  it('needs the file name to match the id', () => {
    assert.match(
      problemsOf({}, { ...CONTEXT, fileName: 'other.json' }),
      /must match the file name/,
    );
  });

  it('refuses a domain that a maintainer has not approved', () => {
    assert.match(problemsOf({}, { ...CONTEXT, approvedDomains: [] }), /approved-domains/);
  });

  it('refuses a domain that no link uses', () => {
    const context = { ...CONTEXT, approvedDomains: ['example.com', 'example.org'] };
    assert.match(problemsOf({ domains: ['example.com', 'example.org'] }, context), /not used/);
  });

  it('refuses a domain in the wrong form', () => {
    for (const domain of [
      'Example.com',
      'https://example.com',
      '*.example.com',
      'com',
      '10.0.0.1',
    ]) {
      assert.match(problemsOf({ domains: [domain] }), /plain lower-case domain/, domain);
    }
  });

  it('needs an address when a step sends people to an official page', () => {
    const steps = ['Open the official help page'];
    const url = 'https://help.example.com/hacked';
    assert.match(
      problemsOf({ pages: { recovery: { steps, evidence: EVIDENCE } } }),
      /add its address/,
    );
    assert.equal(problemsOf({ pages: { recovery: { url, steps, evidence: EVIDENCE } } }), '');
  });

  it('looks inside limits, pages and extra sources', () => {
    const bad = { ...EVIDENCE, alsoSee: ['https://attacker.test/'] };
    const out = makeService().signOutEverywhere;
    const text = problemsOf({
      signOutEverywhere: {
        ...out,
        limits: [{ kind: 'other', text: 'Phone 020 7946 0000 now', evidence: bad }],
      },
      pages: { recovery: { url: 'https://attacker.test/x', evidence: bad } },
    });
    assert.match(text, /limits\[0\]\.evidence\.alsoSee\[0\]: host attacker\.test/);
    assert.match(text, /signOutEverywhere\.limits: contains something like a phone number/);
    assert.match(text, /pages\.recovery\.url: host attacker\.test/);
  });
});

describe('checkCollection', () => {
  it('finds repeated names, unused domains and wrong order', () => {
    const services = [makeService(), makeService({ id: 'copy', name: 'EXAMPLE chat' })];
    const problems = checkCollection(services, ['unused.test', 'example.com']).join('\n');
    assert.match(problems, /same name/);
    assert.match(problems, /unused\.test is not used/);
    assert.match(problems, /must be sorted/);
  });
});

describe('checkGuidance', () => {
  it('needs the exact host', () => {
    const link = {
      id: 'help',
      name: 'Help',
      url: 'https://help.example.org/',
      host: 'help.example.org',
      checked: '2026-01-01',
    };
    assert.deepEqual(checkGuidance([link], '2026-02-01'), []);
    assert.equal(checkGuidance([{ ...link, host: 'other.example.org' }], '2026-02-01').length, 1);
  });
});
