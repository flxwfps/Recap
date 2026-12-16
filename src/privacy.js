import { ext } from './shared/extension.js';
const main = document.querySelector('main');
const policy = await (await fetch(ext().runtime.getURL('PRIVACY.md'))).text();
for (const line of policy.split(/\r?\n/)) {
  if (!line.trim()) continue;
  const node = document.createElement(
    line.startsWith('# ') ? 'h1' : line.startsWith('## ') ? 'h2' : 'p'
  );
  node.textContent = line
    .replace(/^(?:##?|-) /, '')
    .replaceAll('**', '')
    .replaceAll(String.fromCharCode(96), '');
  main.append(node);
}
