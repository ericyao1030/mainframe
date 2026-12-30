import { commandsThatHideOthers, destroyingCommands, findOptionsThatRun, harmlessCommands, shells } from './command-tables.js';

const harmless = () => ({ answer: 'harmless', reason: '', piece: '', command: '' });
const destroys = (reason, piece, command) => ({ answer: 'destroys', reason, piece, command });
const cannotTell = (reason, piece, command) => ({ answer: 'cannot-tell', reason, piece, command });

// /bin/rm and RM are both rm: a Mac ignores capitals in program names.
const nameOf = (word) => word.text.split('/').pop().toLowerCase();

const isOption = (text) => text.length > 1 && text.startsWith('-');

// The letters of a group such as -ln, stopping after one that takes a value.
function lettersOf(text, valueLetters) {
  if (!isOption(text) || text.startsWith('--')) return [];
  const letters = [...text.slice(1)];
  const end = letters.findIndex((letter) => valueLetters.includes(letter));
  return end < 0 ? letters : letters.slice(0, end + 1);
}

// True if the group ends in a letter that takes a value, so the next word is it.
function takesNextWord(text, valueLetters) {
  const letters = lettersOf(text, valueLetters);
  return letters.length === text.length - 1 && valueLetters.includes(letters.at(-1));
}

function findOption(args, { letters, long, valueLetters }) {
  for (let i = 0; i < args.length; i += 1) {
    const text = args[i];
    if (text === '--') return undefined;
    if (long.test(text) || lettersOf(text, valueLetters).some((letter) => letters.includes(letter))) return text;
    // Here "--" is a value, not the end of the options.
    if (args[i + 1] === '--' && takesNextWord(text, valueLetters)) i += 1;
  }
  return undefined;
}

// A Mac stops reading tee's and uniq's options at the first file name,
// so every word after it is a file name too, even -a or -c.
function hasTooManyNames(args, { allowed, safeOptions, valueLetters }) {
  let names = 0;
  let safe = false;
  let namesOnly = false;
  for (let i = 0; i < args.length; i += 1) {
    const text = args[i];
    if (names === 0 && !namesOnly && text === '--') {
      namesOnly = true;
    } else if (names === 0 && !namesOnly && isOption(text)) {
      const letters = lettersOf(text, valueLetters);
      safe ||= safeOptions.includes(text) || letters.some((letter) => safeOptions.includes(`-${letter}`));
      if (takesNextWord(text, valueLetters)) i += 1;
    } else {
      names += 1;
    }
  }
  return !safe && names > allowed;
}

// The text that shows a rule applies, or undefined.
function pieceFor(rule, args, command) {
  if (rule.wordStart) return args.some((text) => text.startsWith(rule.wordStart)) ? command : undefined;
  if (rule.words) return args.find((text) => rule.words.includes(text));
  if (rule.option) return findOption(args, rule.option);
  if (rule.fileNames) return hasTooManyNames(args, rule.fileNames) ? command : undefined;
  return command;
}

function destroyedBy(words) {
  const command = words[0].text;
  const args = words.slice(1).map((word) => word.text);
  for (const rule of destroyingCommands.get(nameOf(words[0])) ?? []) {
    const piece = pieceFor(rule, args, command);
    if (piece !== undefined) return destroys(rule.reason, piece, command);
  }
  return undefined;
}

// Where a command could start: the first word and, after a command that hides
// others, every later word. One pass, so sudo typed 40 times is still quick.
function startsIn(words) {
  const name = nameOf(words[0]);
  let hiding = commandsThatHideOthers.has(name);
  const starts = [0];
  for (let i = 1; i < words.length; i += 1) {
    if (hiding) starts.push(i);
    hiding ||= name === 'find' && findOptionsThatRun.has(words[i].text);
  }
  return starts;
}

// env -S takes its text as the next word or attached to the option. A plain word
// is left out: it is already checked as a place where a command could start.
function splitByEnv(texts) {
  return texts.flatMap((text) => {
    const handed = text.replace(/^(-[A-Za-z0-9]*?S|--s[a-z-]*=)/, '');
    return handed !== text || /[\s\\]/.test(text) ? [handed] : [];
  });
}

// Reads each word after a shell as its own line, and for eval all of them joined.
function readHandedText(words, readAgain) {
  const texts = words.slice(1).map((word) => word.text);
  if (nameOf(words[0]) === 'env') return splitByEnv(texts).map(readAgain);
  if (nameOf(words[0]) === 'eval' && texts.length > 1) texts.push(texts.join(' '));
  return texts.map(readAgain);
}

// What an option word is: { value } if it takes one ('' means the next word),
// {} if it takes none, undefined if it is not listed.
function readOption(text, rules) {
  if (rules.valueOptions.includes(text)) return { value: '' };
  if (rules.options.includes(text) || (rules.numberOption && /^-\d+$/.test(text))) return {};
  if (rules.ungrouped) return undefined;
  for (let i = 1; i < text.length; i += 1) {
    const option = `-${text[i]}`;
    if (rules.valueOptions.includes(option)) return { value: text.slice(i + 1) };
    if (!rules.options.includes(option)) return undefined;
  }
  return {};
}

// Judge a command from the harmless table, one word at a time.
function judgeListed(words, rules) {
  const command = words[0].text;
  const unknown = (piece) => cannotTell('unknown-option', piece, command);
  const unclear = (piece) => cannotTell('pattern', piece, command);
  if (rules.plainText) return harmless();
  let namesOnly = false;
  let optionSeen = false;
  let names = 0;
  for (let i = 1; i < words.length; i += 1) {
    const { text, pattern } = words[i];
    const risky = rules.pattern === 'no' ? pattern !== 'none'
      : rules.pattern === 'notFirst' && pattern === 'start' && !namesOnly;
    if (risky) return unclear(text);
    if (!namesOnly && rules.dashDash && text === '--') {
      namesOnly = true;
    } else if (!namesOnly && isOption(text)) {
      optionSeen = true;
      const option = readOption(text, rules);
      if (!option) return unknown(text);
      if (option.value && pattern !== 'none') return unclear(text);
      if (option.value?.startsWith('-')) return unknown(text);
      if (option.value === '') {
        i += 1;
        const value = words[i];
        if (!value) return unknown(text);
        if (value.pattern !== 'none') return unclear(value.text);
        if (value.text.startsWith('-')) return unknown(value.text);
      }
    } else {
      names += 1;
      const tooMany = names > rules.names || (rules.namesFirst && optionSeen);
      if (tooMany || (rules.accepts && !rules.accepts.test(text))) return unknown(text);
    }
  }
  return harmless();
}

export function judgeCommand(words, { readAgain }) {
  const command = words[0].text;
  let unfinished;
  for (const start of startsIn(words)) {
    const rest = words.slice(start);
    const destroyed = destroyedBy(rest);
    if (destroyed) return destroyed;
    if (!shells.has(nameOf(rest[0]))) continue;
    const answers = readHandedText(rest, readAgain);
    const found = answers.find(({ answer }) => answer === 'destroys');
    if (found) return found;
    if (start === 0) unfinished = answers.find(({ answer }) => answer === 'not-finished');
  }
  // The shell does not wait for the rest of handed text, so it only asks.
  if (unfinished) return cannotTell('symbol', unfinished.piece, command);
  const rules = harmlessCommands.get(command);
  if (rules) return judgeListed(words, rules);
  if (words[0].pattern !== 'none') return cannotTell('pattern', command, command);
  return cannotTell('unknown-command', command, command);
}
