// \p{M} covers accents typed as a separate mark, as in many Mac file names.
const PLAIN = /[\p{L}\p{M}\p{Nd}._\-/,:+@%]/u;
const ENDS_A_WORD = ' ;|&<>()';

// Longest first, so that || is never read as two |.
const OPERATORS = ['&&', '||', '|&', ';;', '>(', '<(', '|', '&', ';', '(', ')', '`'];
// These may stand between two commands without making the line doubtful.
const JOINERS = ['|', '||', '&&', ';'];

const REDIRECTS = ['&>>', '>>|', '>>!', '<<<', '&>', '>>', '>|', '>!', '>&', '<<', '<>', '>', '<'];
// These can replace a file. >> only adds to the end, and the others are too unusual to judge.
const OVERWRITING = ['>', '>|', '>!', '&>', '>&'];
// >& before a number or - joins or closes outputs. Before anything else it writes a file.
const JOINS_OUTPUTS = /^>&(\d+|-)(?=$|[ ;|&<>()])/;

// A command can follow these, so they are not mistaken for its name.
const BEFORE_A_COMMAND = ['if', 'then', 'else', 'elif', 'while', 'until', 'do', '!', '{'];
// NAME=value, NAME+=value or NAME[0]=value in front of a command.
const SETTING = /^[\p{L}_][\p{L}\p{M}\p{Nd}_]*(\[[^\]]*\])?\+?=/u;

// A line ending in one of these is waiting for another command.
const NEEDS_A_COMMAND = ['|', '|&', '&&', '||'];
// What closes each shell word that opens a block.
const CLOSED_BY = { for: 'done', while: 'done', until: 'done', select: 'done', if: 'fi', case: 'esac', '{': '}' };
const CLOSERS = Object.values(CLOSED_BY);

// A longer line could freeze the check.
const LONGEST_LINE = 1000;

// Inside double quotes a shell drops a \ only before these.
const ESCAPABLE_IN_DOUBLE_QUOTES = '$`"\\';

export function readLine(line) {
  if (line.length > LONGEST_LINE) return unfinished('too-long', '');
  const hidden = line.match(/\p{Cc}/u);
  if (hidden) return unfinished('control-character', hidden[0]);
  const { problem, commands, overwrites, symbols, appends, substitutions } = scan(line);
  // What was found is kept: a delete that can be seen is refused, finished or not.
  const found = { commands, overwrites, symbols, appends };
  addFromInsideQuotes(found, line, substitutions);
  return problem ? unfinished(problem.reason, problem.piece, found) : { problem: null, ...found };
}

// Reads one text. What it holds in $(...) or `...` inside double quotes is only listed, not read.
function scan(line) {
  const reading = {
    line, i: 0, word: null, command: null, redirect: null,
    commands: [], overwrites: [], symbols: [], appends: [], substitutions: [],
    openQuote: null, openBlocks: [], textBlock: null, waiting: null,
    closesParen: false, closesBacktick: false,
  };
  while (reading.i < line.length) readNext(reading);
  endWord(reading);
  reading.problem = findProblem(reading);
  dropRedirect(reading);
  // A ) in a case pattern or in ${...} closes nothing, so it cannot show where a $( ends.
  if (/\bcase\b|\$\{/.test(line)) reading.closesParen = false;
  return reading;
}

function unfinished(reason, piece, found = { commands: [], overwrites: [], symbols: [], appends: [] }) {
  return { problem: { reason, piece }, ...found };
}

function findProblem({ openQuote, textBlock, openBlocks, redirect, waiting }) {
  // An open quote hides the rest of the line, so nothing after it can be trusted.
  if (openQuote) return { reason: 'open-quote', piece: openQuote };
  const endsEarly = redirect ?? waiting;
  return [
    textBlock && { reason: 'text-block', ...textBlock },
    openBlocks[0] && { reason: 'open-block', ...openBlocks[0] },
    endsEarly && { reason: 'ends-early', ...endsEarly },
  ].filter(Boolean).sort((a, b) => a.at - b.at)[0];
}

function readNext(reading) {
  const char = reading.line[reading.i];
  if (char === ' ') {
    endWord(reading);
    reading.i += 1;
  } else if (char === "'") readSingleQuoted(reading);
  else if (char === '"') readDoubleQuoted(reading);
  else if (char === '\\') readEscaped(reading);
  else if (!readRedirect(reading) && !readOperator(reading)) readPlain(reading);
}

function readRedirect(reading) {
  const { line, i, word } = reading;
  // Every redirect starts with one of these. Looking first is much quicker on long lines.
  if (!'&<>'.includes(line[i])) return false;
  let piece = REDIRECTS.find((redirect) => line.startsWith(redirect, i));
  // >( and <( start a command. They are not redirects.
  if (!piece || line.startsWith('>(', i) || line.startsWith('<(', i)) return false;
  const joined = line.slice(i).match(JOINS_OUTPUTS)?.[0];
  piece = joined ?? piece;
  // In 2> the digits belong to the redirect. In a2> they are the end of a word.
  const number = word && !piece.startsWith('&') && /^\d+$/.test(line.slice(word.at, i)) ? word.text : '';
  if (number) reading.word = null;
  else endWord(reading);
  dropRedirect(reading);
  reading.waiting = null;
  const note = { piece: number + piece, at: i - number.length };
  noteRedirect(reading, note);
  if (!joined) reading.redirect = note;
  reading.i += piece.length;
  return true;
}

function noteRedirect(reading, note) {
  const redirect = note.piece.replace(/^\d+/, '');
  if (note.piece === '>>') return;
  if (redirect === '<<') reading.textBlock ??= note;
  if (OVERWRITING.includes(redirect)) reading.overwrites.push(note);
  else reading.symbols.push(note);
}

// A redirect that never got a file name. Only >> has not been noted already.
function dropRedirect(reading) {
  if (reading.redirect?.piece === '>>') reading.symbols.push(reading.redirect);
  reading.redirect = null;
}

function readOperator(reading) {
  const { line, i } = reading;
  const piece = OPERATORS.find((operator) => line.startsWith(operator, i));
  if (!piece) return false;
  endWord(reading);
  dropRedirect(reading);
  if (!JOINERS.includes(piece) || !reading.command) reading.symbols.push({ piece, at: i });
  if (piece.endsWith('(')) reading.openBlocks.push({ closer: ')', piece: '(', at: i });
  // A ) or ` with no opener here ends a $( or ` that began before this text.
  if (piece === ')' && !closeBlock(reading, piece)) reading.closesParen = true;
  if (piece === '`') reading.closesBacktick = true;
  reading.waiting = NEEDS_A_COMMAND.includes(piece) ? { piece, at: i } : null;
  reading.command = null;
  reading.i += piece.length;
  return true;
}

// Only listed characters are trusted. A list of dangerous ones would fail as soon as we forgot one.
function readPlain(reading) {
  const { line, i } = reading;
  const char = String.fromCodePoint(line.codePointAt(i));
  if (char === '*' || char === '?') markPattern(reading);
  else if (!isAllowed(reading, char)) reading.symbols.push({ piece: char, at: i });
  addText(reading, char);
}

function isAllowed({ line, i, word, command, redirect }, char) {
  // zsh reads =rm as the path of rm, and a first word such as X=1 is a setting.
  if (char === '=') return Boolean(word && (command || redirect));
  if (char === '~') return !word && (i + 1 === line.length || `/${ENDS_A_WORD}`.includes(line[i + 1]));
  return PLAIN.test(char);
}

function markPattern(reading) {
  const word = startWord(reading);
  if (word.pattern === 'none') word.pattern = word.text ? 'later' : 'start';
}

function startWord(reading) {
  reading.waiting = null;
  reading.word ??= { text: '', quoted: false, pattern: 'none', at: reading.i };
  return reading.word;
}

function addText(reading, char) {
  startWord(reading).text += char;
  reading.i += char.length;
}

function readSingleQuoted(reading) {
  const word = startWord(reading);
  word.quoted = true;
  let close = reading.line.indexOf("'", reading.i + 1);
  if (close === -1) {
    reading.openQuote = "'";
    close = reading.line.length;
  }
  word.text += reading.line.slice(reading.i + 1, close);
  reading.i = close + 1;
}

function readDoubleQuoted(reading) {
  const { line, i: open } = reading;
  const word = startWord(reading);
  word.quoted = true;
  for (reading.i += 1; reading.i < line.length && line[reading.i] !== '"'; reading.i += 1) {
    let char = line[reading.i];
    if ('$`!\\'.includes(char)) reading.symbols.push({ piece: char, at: reading.i });
    if (char === '\\' && ESCAPABLE_IN_DOUBLE_QUOTES.includes(line[reading.i + 1])) {
      reading.i += 1;
      char = line[reading.i];
    }
    word.text += char;
  }
  if (reading.i === line.length) reading.openQuote = '"';
  listSubstitutions(reading, open, reading.i);
  reading.i += 1;
}

// The shell runs $(...) and `...` even inside double quotes.
function listSubstitutions(reading, open, close) {
  let backticks = 0;
  // \\ is matched so that the ` in \\` is not taken to be escaped.
  for (const found of reading.line.slice(open + 1, close).matchAll(/\\\\|\\`|\$\(|`/g)) {
    const [token] = found;
    if (token === '\\\\') continue;
    const isBacktick = token.endsWith('`');
    reading.substitutions.push({
      at: open,
      start: open + 1 + found.index + token.length,
      end: close,
      closer: isBacktick ? 'closesBacktick' : 'closesParen',
      // Every second ` in the quotes is a closer, so only the others can need more of the line.
      // An escaped one is plain text here: it is read after, but not counted.
      mayReadOn: !isBacktick || (token === '`' && (backticks++) % 2 === 0),
    });
  }
}

// Reads what follows each $( or ` as a line: up to the end of the quotes, and on to the end of
// the whole line if it was not closed there, because that quote may belong inside it.
// Each stretch is visited once and each text read once, or a crafted line would freeze the check.
function addFromInsideQuotes(found, line, substitutions) {
  const byStretch = new Map();
  const byText = new Map();
  const kept = new Set();

  const follow = ({ start, end, closer, mayReadOn }, offset, at) => {
    const inner = visit(offset + start, offset + end, at);
    if (mayReadOn && !inner[closer]) visit(offset + start, line.length, at);
  };

  const visit = (from, to, at) => {
    const stretch = `${from}-${to}`;
    if (byStretch.has(stretch)) return byStretch.get(stretch);
    const text = line.slice(from, to);
    if (!byText.has(text)) {
      byText.set(text, scan(text));
      keep(byText.get(text), at);
    }
    const reading = byText.get(text);
    byStretch.set(stretch, reading);
    for (const substitution of reading.substitutions) follow(substitution, from, at);
    return reading;
  };

  // Everything found inside quotes takes the position of the quote, and is kept once.
  const keep = (reading, at) => {
    const placed = (note) => ({ ...note, at });
    for (const list of ['commands', 'overwrites', 'symbols', 'appends']) {
      for (const item of reading[list]) {
        // A note is told apart by its piece alone. This is quicker, and there can be very many.
        const key = `${list} ${item.piece ?? JSON.stringify(item, (name, value) => (name === 'at' ? undefined : value))}`;
        if (kept.has(key)) continue;
        kept.add(key);
        found[list].push(item.words ? { at, words: item.words.map(placed) } : placed(item));
      }
    }
  };

  for (const substitution of substitutions) follow(substitution, 0, substitution.at);
  // Back into the order of the line.
  for (const list of Object.values(found)) list.sort((a, b) => a.at - b.at);
}

function readEscaped(reading) {
  const next = reading.line.codePointAt(reading.i + 1);
  if (next === undefined) {
    reading.waiting = { piece: '\\', at: reading.i };
    reading.i += 1;
    return;
  }
  // Started here so that the word's position is that of the \.
  startWord(reading).quoted = true;
  reading.i += 1;
  addText(reading, String.fromCodePoint(next));
}

function endWord(reading) {
  const { word } = reading;
  if (!word) return;
  reading.word = null;
  if (reading.redirect) {
    readFileName(reading, word);
    return;
  }
  if (!reading.command) {
    countBlock(reading, word);
    if (readBeforeCommand(reading, word)) return;
    reading.command = { at: word.at, words: [] };
    reading.commands.push(reading.command);
  }
  reading.command.words.push(word);
  // In zsh, a command can start again after } always.
  const { words } = reading.command;
  if (!word.quoted && word.text === 'always' && words.at(-2)?.text === '}') reading.command = null;
}

// Only an unquoted word where a command could start opens or closes a block.
function countBlock(reading, { text, quoted, at }) {
  if (quoted) return;
  if (Object.hasOwn(CLOSED_BY, text)) reading.openBlocks.push({ closer: CLOSED_BY[text], piece: text, at });
  else if (CLOSERS.includes(text)) closeBlock(reading, text);
}

// A closer belongs to the nearest earlier opener of its kind.
function closeBlock({ openBlocks }, closer) {
  const nearest = openBlocks.findLastIndex((block) => block.closer === closer);
  if (nearest !== -1) openBlocks.splice(nearest, 1);
  return nearest !== -1;
}

function readBeforeCommand(reading, word) {
  // A setting's = has been noted already, as it is in a first word.
  if (SETTING.test(reading.line.slice(word.at, reading.i))) return true;
  if (word.quoted || !BEFORE_A_COMMAND.includes(word.text)) return false;
  // ! and { were noted as characters just now. Once is enough.
  if (reading.symbols.at(-1)?.at === word.at) reading.symbols.pop();
  reading.symbols.push({ piece: word.text, at: word.at });
  return true;
}

// The name after a redirect is not one of the command's words.
function readFileName(reading, word) {
  const { redirect } = reading;
  reading.redirect = null;
  if (redirect.piece !== '>>') return;
  reading.appends.push(word);
  // A pattern may turn into several files, or into none.
  if (word.pattern !== 'none') reading.symbols.push(redirect);
}
