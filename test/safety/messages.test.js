import assert from 'node:assert/strict';
import test from 'node:test';
import { messageFor } from '../../src/safety/messages.js';

// The words are copied from the spec's message table, letter for letter.
// Each row: answer, reason, piece, command, words.
const rows = [
  ['destroys', 'deletes', 'rm', 'rm',
    "rm deletes files. Deleting isn't ready yet, so nothing was run."],
  ['destroys', 'overwrites', '>', '',
    "> can replace a file. That isn't ready yet, so nothing was run."],
  ['cannot-tell', 'unknown-command', 'python', 'python',
    "Mainframe can't tell what python will do, so it can't protect you. Run it anyway?"],
  ['cannot-tell', 'unknown-option', '-X', 'ls',
    "Mainframe doesn't know what -X does with ls, so it can't protect you. Run it anyway?"],
  ['cannot-tell', 'pattern', '*', 'ls',
    "Mainframe can't tell what * will turn into here, so it can't protect you. Run it anyway?"],
  ['cannot-tell', 'symbol', '$', '',
    "Mainframe can't work out the $ in this line, so it can't protect you. Run it anyway?"],
  ['cannot-tell', 'changed-name', 'ls', 'ls',
    "ls may not mean what it did when Mainframe opened, so Mainframe can't protect you. Run it anyway?"],
  ['not-finished', 'open-quote', "'", '',
    'The \' is never closed. For an apostrophe, use double quotes: "don\'t stop"'],
  ['not-finished', 'open-quote', '"', '',
    'The " is never closed. Add another " at the end of the words.'],
  ['not-finished', 'open-block', 'for', '',
    'for starts something that this line never finishes. Put it all on one line.'],
  ['not-finished', 'ends-early', '|', '',
    'Something is missing after the last |.'],
  ['not-finished', 'text-block', '<<', '',
    '<< needs more than one line, and Mainframe runs one line at a time.'],
  ['not-finished', 'control-character', '\t', '',
    'This line has a hidden character or a line break in it. Type it again as one line.'],
  ['not-finished', 'too-long', '', '',
    'This line is too long for Mainframe to check, so nothing was run.'],
  // Other pieces, to show that the examples are not fixed text.
  ['destroys', 'deletes', '-delete', 'find',
    "-delete deletes files. Deleting isn't ready yet, so nothing was run."],
  ['cannot-tell', 'unknown-option', '-Z', 'wc',
    "Mainframe doesn't know what -Z does with wc, so it can't protect you. Run it anyway?"],
  ['not-finished', 'open-block', 'while', '',
    'while starts something that this line never finishes. Put it all on one line.'],
];

for (const [answer, reason, piece, command, words] of rows) {
  test(`gives the words for ${reason} with ${JSON.stringify(piece)}`, () => {
    assert.equal(messageFor({ answer, reason, piece, command }), words);
  });
}

test('says nothing for a harmless line', () => {
  assert.equal(messageFor({ answer: 'harmless', reason: '', piece: '', command: '' }), '');
});

test('refuses a reason it does not know', () => {
  assert.throws(
    () => messageFor({ answer: 'destroys', reason: 'surprise', piece: '', command: '' }),
    /surprise/,
  );
});
