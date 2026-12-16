import { getResults, onResultsChange } from '../lib/drops.js';
import { renderCard, describeCard, cropBackground } from './render-card.js';

const DOWNLOAD_URL_LIFETIME_MS = 10000;

const canvas = document.getElementById('card-canvas');
const nameInput = document.getElementById('card-name');
const downloadButton = document.getElementById('download-png');
const copyButton = document.getElementById('copy-image');
const statusLine = document.getElementById('export-status');

const fileInput = document.getElementById('background-file');
const choose = document.getElementById('choose-background');
const reset = document.getElementById('reset-background');
let background = null;
let recap = null;
let nameEdited = false;
let latestRender = Promise.resolve();

function cardYear() {
  return recap?.year ?? new Date().getFullYear();
}

function fileName() {
  return `recap-${cardYear()}.png`;
}

function render() {
  const input = { playerName: nameInput.value, year: cardYear(), events: recap?.events ?? [], background };
  canvas.setAttribute('aria-label', describeCard(input));
  latestRender = renderCard(canvas, input);
}

function applyRecap(next) {
  recap = next ?? null;
  if (!nameEdited) nameInput.value = recap?.playerName ?? '';
  render();
}

function showStatus(kind, text) {
  const icon = document
    .getElementById(kind === 'done' ? 'icon-done' : 'icon-problem')
    .content.cloneNode(true);
  const message = document.createElement('span');
  message.textContent = text;
  statusLine.dataset.kind = kind;
  statusLine.replaceChildren(icon, message);
}

function clearStatus() {
  delete statusLine.dataset.kind;
  statusLine.replaceChildren();
}

async function cardBlob() {
  await latestRender;
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('The card could not be encoded as a PNG.'))),
      'image/png'
    );
  });
}

async function downloadCard() {
  clearStatus();
  try {
    const url = URL.createObjectURL(await cardBlob());
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName();
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), DOWNLOAD_URL_LIFETIME_MS);
    showStatus('done', `Saved ${fileName()}`);
  } catch (error) {
    console.warn(error);
    showStatus('problem', 'Couldn’t make the PNG. Try again.');
  }
}

async function copyCard() {
  clearStatus();
  try {
    const blob = await cardBlob();
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    showStatus('done', 'Copied to clipboard');
  } catch (error) {
    console.warn(error);
    showStatus('problem', 'Couldn’t copy the image. Use Download PNG instead.');
  }
}

function setBackground(next) {
  background?.close();
  background = next;
  reset.disabled = !next;
  choose.textContent = next ? 'Change background' : 'Choose background';
  clearStatus();
  render();
}

choose.addEventListener('click', () => fileInput.click());
reset.addEventListener('click', () => setBackground(null));
fileInput.addEventListener('change', async () => {
  const file = fileInput.files[0];
  fileInput.value = '';
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    showStatus('problem', 'Choose a JPG, PNG or WebP image.');
    return;
  }
  choose.disabled = reset.disabled = copyButton.disabled = downloadButton.disabled = true;
  statusLine.textContent = 'Loading background…';
  let source;
  try {
    source = await createImageBitmap(file);
    setBackground(cropBackground(source));
  } catch {
    showStatus('problem', 'Could not open that image. Try a smaller JPG, PNG or WebP.');
  } finally {
    source?.close();
    choose.disabled = copyButton.disabled = downloadButton.disabled = false;
    reset.disabled = !background;
  }
});

nameInput.addEventListener('input', () => {
  nameEdited = true;
  clearStatus();
  render();
});
downloadButton.addEventListener('click', downloadCard);
copyButton.addEventListener('click', copyCard);
onResultsChange(applyRecap);
applyRecap(await getResults());
