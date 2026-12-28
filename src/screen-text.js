// The words on the screen. It imports nothing, because the page loads it too.

export function headerText({ appVersion, system, build, sandbox, when }) {
  return {
    title: 'MAINFRAME LAB TEST',
    version: `version ${appVersion}`,
    facts: `${system} · ${build} build · sandbox ${sandbox} · ${when}`,
  };
}

const BUTTONS = {
  ready: { text: 'Start checks', disabled: false },
  checking: { text: 'Checking…', disabled: true },
  done: { text: 'Checks finished', disabled: true },
  // The checks can be asked for only once, so there is nothing left to press.
  stopped: { text: 'Checks could not run', disabled: true },
};

export function startButton(stage) {
  return { ...BUTTONS[stage] };
}

const WORDS = { passed: 'PASSED', failed: 'FAILED', 'not-checked': 'NOT CHECKED' };

function row(id, label, status, word = '', detail = '') {
  return { id, label, status, word, detail };
}

const CHECKS = [
  ['shell', 'Shell runs pwd'],
  ['trash', 'Test file reaches trash'],
  ['practice-folder', 'Practice folder'],
  ['saved-progress', 'Saved progress'],
];

export function checkRows(results) {
  return CHECKS.map(([id, label]) => {
    const result = results.find((one) => one.id === id);
    if (!result) return row(id, label, 'waiting');
    return row(id, label, result.status, WORDS[result.status], result.detail);
  });
}

const QUESTIONS = [
  ['put-back', 'Can you put the test file back?'],
  ['blur', 'Is the moving blur smooth?'],
  ['sound', 'Did you hear the sound?'],
];

const ANSWERS = { yes: 'passed', no: 'failed' };

function questionRow(id, label, answer) {
  const status = ANSWERS[answer];
  const shown = status ? row(id, label, status, WORDS[status]) : row(id, label, 'waiting', 'Waiting for you');
  return { ...shown, canAnswer: true };
}

// The file can only be put back if it got into the trash, so any other outcome
// closes the question and ignores an answer.
function putBackBlocked(stage, results) {
  const [id, label] = QUESTIONS[0];
  const notChecked = (why) => ({ ...row(id, label, 'not-checked', WORDS['not-checked'], why), canAnswer: false });
  // Without results nobody knows what happened to the file, so do not guess.
  if (stage === 'stopped') return notChecked('the checks gave no results');
  if (stage !== 'done') return { ...row(id, label, 'waiting', 'Waiting for the checks'), canAnswer: false };
  if (results.find((one) => one.id === 'trash')?.status === 'passed') return null;
  return notChecked('the file did not reach the trash');
}

export function questionRows({ stage, results, answers }) {
  return QUESTIONS.map(([id, label]) => {
    const blocked = id === 'put-back' && putBackBlocked(stage, results);
    return blocked || questionRow(id, label, answers[id]);
  });
}

export const INTRODUCTION =
  'This makes a test file and a mainframe-practice folder in your home folder. It changes nothing already there.';

export function startErrorText(message) {
  return `The checks could not run: ${message}`;
}
