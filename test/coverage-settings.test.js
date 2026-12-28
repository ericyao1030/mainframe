import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const settings = JSON.parse(await readFile(new URL('../.c8rc.json', import.meta.url)));
const leftOut = ['src/main.js', 'src/preload.cjs', 'src/window/window.js'];

test('only the three named files are left out', () => {
  assert.deepEqual(settings.exclude, leftOut);
});
test('every left-out file has a reason', () => {
  assert.deepEqual(Object.keys(settings.reasonsForLeavingOut), leftOut);
  for (const reason of Object.values(settings.reasonsForLeavingOut)) assert.ok(reason.length > 20);
});
test('coverage must be 100% and count files no test loads', () => {
  assert.equal(settings.all, true);
  assert.equal(settings['check-coverage'], true);
  for (const kind of ['lines', 'branches', 'functions', 'statements']) assert.equal(settings[kind], 100);
});
