import { judgeCommand } from './judge-command.js';
import { readLine } from './read-line.js';

// From least to most serious. An unfinished line beats them all and is answered at once.
const SERIOUSNESS = ['harmless', 'cannot-tell', 'destroys'];

const harmless = () => ({ answer: 'harmless', reason: '', piece: '', command: '' });
const found = (answer, reason, { piece, at }) => ({ at, answer, reason, piece, command: '' });

// The words that may no longer mean what they did when Mainframe opened.
function changedWords({ commands, appends }, changedNames) {
  const everything = changedNames === 'all';
  const names = (word) => everything || changedNames.includes(word.text);
  const note = (word, command) => (
    { at: word.at, answer: 'cannot-tell', reason: 'changed-name', piece: word.text, command });
  // Quotes do not stop a new meaning from running a command, so first words always count.
  // Later words count only unquoted. With 'all', only first words and >> words are looked at,
  // quoted or not, so that no line that does something is called harmless.
  const inCommands = commands.flatMap(({ words }) => words
    .filter((word, i) => (i === 0 || (!everything && !word.quoted)) && names(word))
    .map((word) => note(word, words[0].text)));
  const added = appends
    .filter((word) => (everything || !word.quoted) && names(word))
    .map((word) => note(word, ''));
  return [...inCommands, ...added];
}

// The most serious part decides. Of equals, the one furthest left, then the one listed first.
function decide(parts) {
  const rank = ({ answer }) => SERIOUSNESS.indexOf(answer);
  const [worst] = parts.filter(rank).sort((a, b) => rank(b) - rank(a) || a.at - b.at);
  if (!worst) return harmless();
  const { answer, reason, piece, command } = worst;
  return { answer, reason, piece, command };
}

const notFinished = (problem) => ({ answer: 'not-finished', ...problem, command: '' });

export function checkLine(line, { changedNames } = {}) {
  // A forgotten list would quietly call a changed command harmless.
  if (changedNames !== 'all' && !Array.isArray(changedNames)) {
    throw new TypeError("checkLine needs changedNames: a list of names, or 'all'");
  }

  const judge = ({ commands, overwrites, symbols, appends }) => decide([
    ...changedWords({ commands, appends }, changedNames),
    ...overwrites.map((note) => found('destroys', 'overwrites', note)),
    ...symbols.map((note) => found('cannot-tell', 'symbol', note)),
    ...commands.map(({ words, at }) => ({ at, ...judgeCommand(words, { readAgain }) })),
  ]);

  // The shell never waits for handed text, so a delete seen in it counts, finished or not.
  const judgeHanded = (text) => {
    const { problem, ...read } = readLine(text);
    const result = judge(read);
    return problem && result.answer !== 'destroys' ? notFinished(problem) : result;
  };

  // Only for this one check: many evals hand on the same text millions of times.
  const remembered = new Map();
  const readAgain = (text) => {
    if (!remembered.has(text)) remembered.set(text, judgeHanded(text));
    return remembered.get(text);
  };

  const { problem, ...read } = readLine(line);
  return problem ? notFinished(problem) : judge(read);
}
