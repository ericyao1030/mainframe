import assert from 'node:assert/strict';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { isAllowedUrl } from '../src/window-rules.js';

// Spaces, an apostrophe and an accent: labs put apps in folders named like this.
const appFolder = "/Apps/Maya's é/app/src";
const address = (file) => pathToFileURL(file).href;

test("allows the app's own files", () => {
  assert.equal(isAllowedUrl(address(`${appFolder}/window/index.html`), appFolder), true);
});

test('refuses other files', () => {
  const outside = [
    address('/etc/passwd'),
    address(`${appFolder}-other/x.js`),
    `${address(appFolder)}/../secret.js`,
    `${address(appFolder)}/%2e%2e/secret.js`,
    `${address(appFolder)}/.%2E/secret.js`,
  ];
  for (const url of outside) assert.equal(isAllowedUrl(url, appFolder), false, url);
});

test('refuses everything else', () => {
  const others = [
    'https://example.com',
    'http://localhost',
    'ws://x',
    'data:text/html,x',
    'blob:x',
    'file://server/x',
    `file://server${new URL(address(appFolder)).pathname}/window/index.html`,
    `${address(appFolder)}/..%2fsecret.js`,
    `${address(appFolder)}/window%2Findex.html`,
    `${address(appFolder)}/%zz`,
    `${address(appFolder)}/%`,
    `${address(appFolder)}/%ff`,
    'not an address',
    '',
  ];
  for (const url of others) assert.equal(isAllowedUrl(url, appFolder), false, url);
});
