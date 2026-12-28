// Puts words on the page and passes on button presses. It is left out of coverage,
// so every decision belongs in screen-text.js, which is tested.
import {
  INTRODUCTION, checkRows, headerText, questionRows, startButton, startErrorText,
} from '../screen-text.js';

const TONE = { seconds: 1, hertz: 440, volume: 0.1, fadeSeconds: 0.05 };

const state = { stage: 'ready', results: [], answers: {} };

const byId = (id) => document.getElementById(id);

// Always textContent, never innerHTML, because a detail can contain any text.
function showRow({ id, label, status, word, detail }) {
  const row = byId(id);
  row.dataset.status = status;
  row.querySelector('.label').textContent = label;
  row.querySelector('.word').textContent = word;
  row.querySelector('.detail').textContent = detail;
}

function showQuestion(question) {
  showRow(question);
  for (const button of answerButtons(question.id)) button.disabled = !question.canAnswer;
}

function answerButtons(id) {
  return byId(id).querySelectorAll('[data-answer]');
}

function update(changes) {
  Object.assign(state, changes);
  const { text, disabled } = startButton(state.stage);
  byId('start').textContent = text;
  byId('start').disabled = disabled;
  checkRows(state.results).forEach(showRow);
  questionRows(state).forEach(showQuestion);
}

function showError(error) {
  byId('error').textContent = startErrorText(error.message);
  update({ stage: 'stopped' });
}

async function showFacts() {
  try {
    const { title, version, facts } = headerText(await window.labTest.getFacts());
    byId('title').textContent = title;
    byId('version').textContent = version;
    byId('facts').textContent = facts;
  } catch (error) {
    showError(error);
  }
}

async function startChecks() {
  update({ stage: 'checking' });
  try {
    update({ results: await window.labTest.startChecks(), stage: 'done' });
  } catch (error) {
    showError(error);
  }
}

function playTone() {
  const audio = new AudioContext();
  const tone = audio.createOscillator();
  const volume = audio.createGain();
  const start = audio.currentTime;
  const end = start + TONE.seconds;
  tone.frequency.value = TONE.hertz;
  // Fading in and out avoids a click at each end.
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(TONE.volume, start + TONE.fadeSeconds);
  volume.gain.setValueAtTime(TONE.volume, end - TONE.fadeSeconds);
  volume.gain.linearRampToValueAtTime(0, end);
  tone.connect(volume).connect(audio.destination);
  tone.onended = () => audio.close();
  tone.start(start);
  tone.stop(end);
}

byId('introduction').textContent = INTRODUCTION;
byId('start').addEventListener('click', startChecks);
byId('play').addEventListener('click', playTone);
for (const { id } of questionRows(state)) {
  for (const button of answerButtons(id)) {
    button.addEventListener('click', () => {
      update({ answers: { ...state.answers, [id]: button.dataset.answer } });
    });
  }
}
update({});
showFacts();
