import assert from 'node:assert/strict';
import { test } from 'node:test';
import { systemFacts } from '../src/system-facts.js';

const facts = (changes) =>
  systemFacts({
    appVersion: '0.1.0-lab-test-1',
    platform: 'linux',
    arch: 'x64',
    macVersion: '',
    readOsRelease: async () => '',
    noSandbox: false,
    now: new Date(2027, 0, 14, 14, 5),
    ...changes,
  });

test('names the Mac version', async () => {
  let reads = 0;
  const readOsRelease = async () => {
    reads += 1;
    return '';
  };
  const { system, appVersion } = await facts({ platform: 'darwin', macVersion: '15.3', readOsRelease });
  assert.equal(system, 'macOS 15.3');
  assert.equal(appVersion, '0.1.0-lab-test-1');
  assert.equal(reads, 0);
});

test('names the Linux version', async () => {
  for (const line of ['PRETTY_NAME="Ubuntu 22.04.5 LTS"', 'PRETTY_NAME=Ubuntu 22.04.5 LTS']) {
    const readOsRelease = async () => `NAME="Ubuntu"\n${line}\nID=ubuntu\n`;
    assert.equal((await facts({ readOsRelease })).system, 'Ubuntu 22.04.5 LTS');
  }
});

test('says when Linux cannot be named', async () => {
  const unreadable = async () => {
    throw new Error('ENOENT: no such file');
  };
  const unnamed = async () => 'NAME="Ubuntu"\nID=ubuntu\n';
  for (const readOsRelease of [unreadable, unnamed]) {
    assert.equal((await facts({ readOsRelease })).system, 'Linux, version unknown');
  }
});

test('names the build', async () => {
  const builds = [
    ['darwin', 'arm64', 'Apple chip'],
    ['darwin', 'x64', 'Intel Mac'],
    ['linux', 'x64', '64-bit Linux'],
    ['linux', 'arm64', 'linux arm64'],
  ];
  for (const [platform, arch, build] of builds) {
    assert.equal((await facts({ platform, arch })).build, build);
  }
});

test('says if the sandbox is on', async () => {
  assert.equal((await facts({ noSandbox: true })).sandbox, 'OFF');
  assert.equal((await facts({ noSandbox: false })).sandbox, 'ON');
});

test('writes the date and time', async () => {
  assert.equal((await facts({ now: new Date(2027, 0, 14, 14, 5) })).when, '14 Jan 2027, 14:05');
  assert.equal((await facts({ now: new Date(2027, 8, 3, 9, 7) })).when, '3 Sep 2027, 09:07');
});
