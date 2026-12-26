import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { csvCell, toCsv } from '../src/csv.ts';
import { countSupport, datasetDate, oldestCheck, publish } from '../src/dataset.ts';
import { EVIDENCE, makeService } from './fixtures.ts';

const out = makeService().signOutEverywhere;
const service = makeService({
  signOutEverywhere: { ...out, limits: [{ kind: 'delay', text: 'It takes an hour.' }] },
  passwordChange: { signsOutOthers: 'yes', evidence: { ...EVIDENCE, checked: '2025-12-31' } },
});

describe('publish', () => {
  it('names the licence, version and newest check date', () => {
    const data = publish([service], '1.2.3');
    assert.equal(data.licence.id, 'CC0-1.0');
    assert.equal(data.version, '1.2.3');
    assert.equal(data.date, '2026-01-10');
    assert.equal(data.count, 1);
  });

  it('writes out inherited evidence and drops the editor hint', () => {
    const [entry] = publish([{ ...service, $schema: 'x' }], '1.0.0').services;
    assert.deepEqual(entry?.signOutEverywhere.limits?.[0]?.evidence, EVIDENCE);
    assert.ok(entry && !('$schema' in entry));
  });
});

describe('dates and counts', () => {
  it('uses the oldest check for an entry and the newest for the dataset', () => {
    assert.equal(oldestCheck(service), '2025-12-31');
    assert.equal(datasetDate([service]), '2026-01-10');
  });

  it('counts each support value, also when it is zero', () => {
    assert.deepEqual(countSupport([service]), { yes: 1, partial: 0, no: 0, unknown: 0 });
  });
});

describe('CSV', () => {
  it('quotes commas, quotes and line breaks', () => {
    assert.equal(csvCell('a,b'), '"a,b"');
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
    assert.equal(csvCell('plain'), 'plain');
  });

  it('stops spreadsheet formulas', () => {
    assert.equal(csvCell('=1+1'), "'=1+1");
    assert.equal(csvCell('@cmd'), "'@cmd");
  });

  it('has one header and one row for each service', () => {
    const lines = toCsv([service]).trimEnd().split('\r\n');
    assert.equal(lines.length, 2);
    assert.ok(lines[0]?.startsWith('id,name,'));
    assert.ok(lines[1]?.startsWith('example-chat,Example Chat,'));
  });
});
