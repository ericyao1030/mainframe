// All the words live here, so they are easy to change.
const WORDS = {
  'deletes': ({ piece }) =>
    `${piece} deletes files. Deleting isn't ready yet, so nothing was run.`,
  'overwrites': ({ piece }) =>
    `${piece} can replace a file. That isn't ready yet, so nothing was run.`,
  'unknown-command': ({ piece }) =>
    `Mainframe can't tell what ${piece} will do, so it can't protect you. Run it anyway?`,
  'unknown-option': ({ piece, command }) =>
    `Mainframe doesn't know what ${piece} does with ${command}, so it can't protect you. Run it anyway?`,
  'pattern': ({ piece }) =>
    `Mainframe can't tell what ${piece} will turn into here, so it can't protect you. Run it anyway?`,
  'symbol': ({ piece }) =>
    `Mainframe can't work out the ${piece} in this line, so it can't protect you. Run it anyway?`,
  'changed-name': ({ piece }) =>
    `${piece} may not mean what it did when Mainframe opened, so Mainframe can't protect you. Run it anyway?`,
  // An open ' is usually an apostrophe, so it gets its own advice.
  'open-quote': ({ piece }) => (piece === "'"
    ? 'The \' is never closed. For an apostrophe, use double quotes: "don\'t stop"'
    : 'The " is never closed. Add another " at the end of the words.'),
  'open-block': ({ piece }) =>
    `${piece} starts something that this line never finishes. Put it all on one line.`,
  'ends-early': ({ piece }) => `Something is missing after the last ${piece}.`,
  'text-block': ({ piece }) =>
    `${piece} needs more than one line, and Mainframe runs one line at a time.`,
  'control-character': () =>
    'This line has a hidden character or a line break in it. Type it again as one line.',
  'too-long': () => 'This line is too long for Mainframe to check, so nothing was run.',
};

export function messageFor(result) {
  if (result.answer === 'harmless') return '';
  // A missing message must be loud: an empty one would look like a harmless line.
  if (!Object.hasOwn(WORDS, result.reason)) {
    throw new Error(`No words for the reason "${result.reason}"`);
  }
  return WORDS[result.reason](result);
}
