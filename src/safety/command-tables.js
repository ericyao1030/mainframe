// The spec's two tables, and its lists of commands that hide others, as data.
// The judging is in judge-command.js.

const deletes = [{ reason: 'deletes' }];
const overwrites = [{ reason: 'overwrites' }];

// "The destroying commands". A command is refused if any of its rules applies.
//   no condition  always
//   wordStart     a word starts with this
//   words         one of these words is there
//   option        one of these letters, alone or in a group, or this long option.
//                 Letters after one of valueLetters are its value, not options.
//                 Linux accepts a long option cut short, so only its start counts.
//   fileNames     more file names than `allowed`, unless a `safeOption` came first
export const destroyingCommands = new Map([
  ['rm', deletes],
  ['rmdir', deletes],
  ['cp', overwrites],
  ['mv', overwrites],
  ['unlink', deletes],
  ['shred', deletes],
  ['truncate', overwrites],
  ['dd', [{ reason: 'overwrites', wordStart: 'of=' }]],
  ['tee', [{ reason: 'overwrites', fileNames: { allowed: 0, safeOptions: ['-a', '--append'], valueLetters: '' } }]],
  ['ln', [{ reason: 'overwrites', option: { letters: 'f', long: /^--f/, valueLetters: '' } }]],
  ['find', [
    { reason: 'deletes', words: ['-delete'] },
    { reason: 'overwrites', words: ['-fprint', '-fprint0', '-fprintf', '-fls'] },
  ]],
  ['sed', [{ reason: 'overwrites', option: { letters: 'iI', long: /^--i/, valueLetters: 'ef' } }]],
  ['sort', [{ reason: 'overwrites', option: { letters: 'o', long: /^--o/, valueLetters: 'kt' } }]],
  ['uniq', [{ reason: 'overwrites', fileNames: { allowed: 1, safeOptions: [], valueLetters: 'fs' } }]],
]);

// After one of these, every later word could be the command that runs.
export const commandsThatHideOthers = new Set([
  'sudo', 'doas', 'command', 'builtin', 'exec', 'env', 'nohup', 'nice', 'time', 'xargs',
  'noglob', 'nocorrect', 'repeat', 'coproc', 'function', '-',
]);
export const findOptionsThatRun = new Set(['-exec', '-execdir', '-ok', '-okdir']);

// These are handed text that is a command line of its own. env -S splits its text.
export const shells = new Set(['sh', 'bash', 'zsh', 'dash', 'ksh', 'eval', 'env']);

// "The harmless commands". A command is named exactly as typed here.
//   options, valueOptions  the only ones accepted; a value option takes a value
//   numberOption   a number such as -5 is an option too
//   ungrouped      options are whole words, never grouped
//   dashDash       "--" means only names follow
//   names          how many other words may be there
//   accepts        what such a word may look like
//   namesFirst     such words come before the first option
//   plainText      every word is plain text
//   pattern        where * or ? may be: 'any' word, 'notFirst' (not at the start
//                  of one, or the name could be read as an option), or 'no'
const number = /^\d+$/;
const none = { options: [], valueOptions: [], names: 0, pattern: 'no' };
const takes = (options, valueOptions = [], more = {}) =>
  ({ options, valueOptions, names: Infinity, dashDash: true, pattern: 'any', ...more });

export const harmlessCommands = new Map([
  ['pwd', none],
  ['whoami', none],
  ['clear', none],
  ['history', { ...none, names: 1, accepts: number }],
  ['exit', { ...none, names: 1, accepts: number }],
  ['cd', { ...none, names: 1, pattern: 'any' }],
  ['ls', takes(['-1', '-a', '-A', '-l', '-h', '-F', '-R', '-r', '-S', '-t', '-d', '-p', '-i', '-s'])],
  ['cat', takes(['-n', '-b', '-e', '-s', '-t', '-v'])],
  ['head', takes([], ['-n', '-c'], { numberOption: true })],
  ['tail', takes(['-f'], ['-n', '-c'], { numberOption: true })],
  ['wc', takes(['-l', '-w', '-c', '-m'])],
  ['grep', takes(
    ['-i', '-n', '-v', '-r', '-R', '-c', '-l', '-L', '-w', '-x', '-o', '-h', '-H', '-E', '-F', '-s', '-q'],
    ['-e', '-A', '-B', '-C', '-m'],
  )],
  ['cut', takes(['-s'], ['-d', '-f', '-c'])],
  ['du', takes(['-h', '-s', '-a', '-k', '-c'], ['-d'])],
  ['df', takes(['-h', '-k'])],
  ['mkdir', takes(['-p', '-v'])],
  ['touch', takes([])],
  ['echo', { ...none, plainText: true, pattern: 'any' }],
  ['file', takes(['-b'], [], { pattern: 'notFirst' })],
  ['diff', takes(['-u', '-r', '-q', '-i', '-w', '-b', '-y'], [], { pattern: 'notFirst' })],
  ['sort', takes(['-r', '-n', '-u', '-f', '-b', '-h'], ['-k', '-t'], { pattern: 'notFirst' })],
  ['uniq', takes(['-c', '-d', '-u', '-i'], ['-f', '-s'], { names: 1, pattern: 'no' })],
  ['find', takes(
    ['-print', '-empty', '-not'],
    ['-name', '-iname', '-path', '-ipath', '-type', '-size', '-maxdepth', '-mindepth', '-mtime', '-mmin', '-newer'],
    { ungrouped: true, dashDash: false, namesFirst: true, pattern: 'notFirst' },
  )],
  ['date', { ...none, options: ['-u'], names: 1, accepts: /^\+/ }],
  ['cal', { ...none, names: Infinity, accepts: number }],
  ['uname', { ...none, options: ['-a', '-s', '-r', '-m', '-n', '-v', '-p'] }],
  ['which', { ...none, options: ['-a'], names: Infinity }],
  ['ps', { ...none, options: ['-e', '-f', '-a', '-A', '-x'], names: 1, accepts: /^aux$/ }],
]);
