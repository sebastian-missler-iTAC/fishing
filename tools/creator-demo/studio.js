import { catalog, defaults, randomLook } from './look.js';
import { icon } from './icons.js';
import { createPreview } from './preview.js';

const $ = selector => document.querySelector(selector);
const stage = $('#stage');
const parts = $('#parts');
const canvas = $('#preview');
const status = $('#status');
const drafts = { girl: { ...defaults.girl }, guy: { ...defaults.guy } };
let look = drafts.girl;
let preview;
try {
  preview = createPreview(canvas, parts, look);
} catch (error) {
  if (!/WebGL/i.test(error.message)) throw error;
  $('#unavailable').hidden = false;
}

const rows = new Map();
for (const { title, rows: sectionRows } of catalog) {
  const section = document.createElement('section');
  section.className = 'option-section';
  const heading = document.createElement('h3');
  heading.textContent = title;
  section.append(heading);
  for (const [key, title, choices] of sectionRows) {
    const row = document.createElement('div');
    row.className = 'option-row';
    const name = document.createElement('span');
    name.className = 'option-label';
    name.id = 'label-' + key;
    name.textContent = title;
    const buttons = document.createElement('div');
    buttons.className = 'option-buttons';
    buttons.setAttribute('role', 'group');
    buttons.setAttribute('aria-labelledby', name.id);
    row.append(name, buttons);
    section.append(row);
    rows.set(key, { name, row, buttons });
    for (const { id, label } of choices) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'choice';
      button.title = label;
      button.dataset.id = id;
      button.setAttribute('aria-label', label);
      if (id.startsWith('#')) {
        const dot = document.createElement('span');
        dot.className = 'color-dot';
        dot.style.backgroundColor = id;
        button.append(dot);
      } else {
        button.innerHTML = icon(id);
      }
      button.addEventListener('click', () => {
        if (key === 'body') look = drafts[id];
        else look[key] = id;
        update();
      });
      buttons.append(button);
    }
  }
  $('#options').append(section);
}

function update() {
  const onePiece = look.top === 'overalls' || look.top === 'dress';
  for (const [key, { name, row, buttons }] of rows) {
    const locked = key === 'bottom' && onePiece;
    row.classList.toggle('inactive', locked);
    if (key === 'bottom') name.textContent = locked ? 'Built-in bottom' : 'Bottom';
    for (const button of buttons.children) {
      button.disabled = locked;
      button.setAttribute('aria-pressed', !locked && look[key] === button.dataset.id);
    }
  }
  preview?.setLook(look);
}

for (const [id, label] of [['idle', 'Idle'], ['walk', 'Walk'], ['wave', 'Wave']]) {
  const button = document.createElement('button');
  button.type = 'button';
  button.innerHTML = icon(id, 'icon') + label;
  button.setAttribute('aria-pressed', id === 'idle');
  button.addEventListener('click', () => {
    for (const peer of button.parentElement.children) peer.setAttribute('aria-pressed', peer === button);
    preview?.setPose(id);
  });
  $('.poses').append(button);
}
for (const button of document.querySelectorAll('button[data-mode]')) {
  button.addEventListener('click', () => {
    stage.dataset.mode = button.dataset.mode;
    parts.hidden = button.dataset.mode !== 'sheet';
    for (const peer of button.parentElement.children) peer.setAttribute('aria-pressed', peer === button);
    preview?.setMode(button.dataset.mode);
  });
}

const turn = $('#turn');
turn.innerHTML = icon('turn', 'icon');
turn.addEventListener('click', () => {
  const turning = turn.getAttribute('aria-pressed') !== 'true';
  turn.setAttribute('aria-pressed', turning);
  preview?.setTurning(turning);
});
const random = $('#random');
random.insertAdjacentHTML('afterbegin', icon('random', 'icon'));
random.addEventListener('click', () => {
  look = randomLook();
  drafts[look.body] = look;
  update();
});
const save = $('#export');
save.insertAdjacentHTML('afterbegin', icon('export', 'icon'));
save.addEventListener('click', () => {
  const json = JSON.stringify({ version: 1, ...look }, null, 2) + '\n';
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  const download = document.createElement('a');
  download.href = url;
  download.download = 'driftwood-look.json';
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status.textContent = 'Look exported.';
});
update();
