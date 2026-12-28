import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as screen from '../src/screen-text.js';

test('writes the header', () => {
  const header = screen.headerText({
    appVersion: '0.1.0-lab-test-1',
    system: 'macOS 15.3',
    build: 'Apple chip',
    sandbox: 'ON',
    when: '14 Jan 2027, 14:05',
  });
  assert.deepEqual(header, {
    title: 'MAINFRAME LAB TEST',
    version: 'version 0.1.0-lab-test-1',
    facts: 'macOS 15.3 · Apple chip build · sandbox ON · 14 Jan 2027, 14:05',
  });
});

test('labels the button', () => {
  assert.deepEqual(screen.startButton('ready'), { text: 'Start checks', disabled: false });
  assert.deepEqual(screen.startButton('checking'), { text: 'Checking…', disabled: true });
  assert.deepEqual(screen.startButton('done'), { text: 'Checks finished', disabled: true });
});

// The checks can be asked for only once, so there is nothing left to press.
test('does not say finished when the checks could not run', () => {
  assert.deepEqual(screen.startButton('stopped'), { text: 'Checks could not run', disabled: true });
});

const emptyRow = (id, label) => ({ id, label, status: 'waiting', word: '', detail: '' });

test('shows empty rows before results', () => {
  assert.deepEqual(screen.checkRows([]), [
    emptyRow('shell', 'Shell runs pwd'),
    emptyRow('trash', 'Test file reaches trash'),
    emptyRow('practice-folder', 'Practice folder'),
    emptyRow('saved-progress', 'Saved progress'),
  ]);
});

test('shows each result', () => {
  const rows = screen.checkRows([
    { id: 'shell', status: 'passed', detail: '' },
    { id: 'trash', status: 'failed', detail: 'the trash did not answer' },
    { id: 'practice-folder', status: 'not-checked', detail: 'mainframe-practice was already here' },
    { id: 'saved-progress', status: 'passed', detail: '' },
  ]);
  assert.deepEqual(
    rows.map(({ id, status, word, detail }) => [id, status, word, detail]),
    [
      ['shell', 'passed', 'PASSED', ''],
      ['trash', 'failed', 'FAILED', 'the trash did not answer'],
      ['practice-folder', 'not-checked', 'NOT CHECKED', 'mainframe-practice was already here'],
      ['saved-progress', 'passed', 'PASSED', ''],
    ],
  );
});

const LATER_QUESTIONS = [
  ['blur', 'Is the moving blur smooth?'],
  ['sound', 'Did you hear the sound?'],
];
const questionRow = (input, id) => screen.questionRows(input).find((one) => one.id === id);

test('waits for answers', () => {
  for (const stage of ['ready', 'checking', 'done']) {
    const rows = screen.questionRows({ stage, results: [], answers: {} });
    assert.deepEqual(rows.map((one) => one.id), ['put-back', 'blur', 'sound']);
    for (const [id, label] of LATER_QUESTIONS) {
      assert.deepEqual(questionRow({ stage, results: [], answers: {} }, id), {
        id, label, status: 'waiting', word: 'Waiting for you', detail: '', canAnswer: true,
      });
    }
  }
});

test('shows answers', () => {
  const results = [{ id: 'trash', status: 'passed', detail: '' }];
  for (const [answer, status, word] of [['yes', 'passed', 'PASSED'], ['no', 'failed', 'FAILED']]) {
    const answers = { 'put-back': answer, blur: answer, sound: answer };
    const rows = screen.questionRows({ stage: 'done', results, answers });
    for (const one of rows) {
      assert.deepEqual([one.status, one.word, one.canAnswer], [status, word, true], one.id);
    }
  }
});

test('asks about the test file only if it reached the trash', () => {
  const putBack = (stage, results, answers = {}) => {
    const { status, word, detail, canAnswer } = questionRow({ stage, results, answers }, 'put-back');
    return { status, word, detail, canAnswer };
  };
  const trash = (status) => [{ id: 'trash', status, detail: '' }];
  const waiting = { status: 'waiting', word: 'Waiting for the checks', detail: '', canAnswer: false };

  assert.deepEqual(putBack('ready', []), waiting);
  assert.deepEqual(putBack('checking', []), waiting);
  assert.deepEqual(putBack('done', trash('passed')), {
    status: 'waiting', word: 'Waiting for you', detail: '', canAnswer: true,
  });
  // An old answer must not show as passed when the file never got to the trash.
  for (const results of [trash('failed'), trash('not-checked'), []]) {
    assert.deepEqual(putBack('done', results, { 'put-back': 'yes' }), {
      status: 'not-checked',
      word: 'NOT CHECKED',
      detail: 'the file did not reach the trash',
      canAnswer: false,
    });
  }
});

// Without results nobody knows what happened to the test file.
test('closes the test file question when the checks could not run', () => {
  assert.deepEqual(questionRow({ stage: 'stopped', results: [], answers: { 'put-back': 'yes' } }, 'put-back'), {
    id: 'put-back',
    label: 'Can you put the test file back?',
    status: 'not-checked',
    word: 'NOT CHECKED',
    detail: 'the checks gave no results',
    canAnswer: false,
  });
});

test('explains a start error', () => {
  assert.equal(screen.startErrorText('broken'), 'The checks could not run: broken');
});

test('says what the checks will make', () => {
  assert.equal(
    screen.INTRODUCTION,
    'This makes a test file and a mainframe-practice folder in your home folder. It changes nothing already there.',
  );
});
