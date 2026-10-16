const STORAGE_KEY = 'text-edit-on';

const style = document.createElement('style');
style.textContent = `
  .text-edit-toggle { position: fixed; left: 16px; bottom: 16px; z-index: 2147483647; padding: 8px 12px;
    border-radius: 6px; border: 1px solid #888; background: #111; color: #fff; font: 13px system-ui; cursor: pointer; }
  .text-edit-toggle[aria-pressed="true"] { background: #c2410c; border-color: #c2410c; }
  .text-edit-toast { position: fixed; left: 16px; bottom: 60px; z-index: 2147483647; max-width: 420px; padding: 8px 12px;
    border-radius: 6px; background: #111; color: #fff; font: 13px system-ui; }
  .text-edit-toast[data-error] { background: #b91c1c; }
  html.text-edit-on *:hover { outline: 1px dashed #c2410c; }
  html.text-edit-on [contenteditable] { outline: 2px solid #c2410c; }
`;
document.head.append(style);

const toggle = document.createElement('button');
toggle.className = 'text-edit-toggle';
document.body.append(toggle);

const setMode = (on) => {
  document.documentElement.classList.toggle('text-edit-on', on);
  toggle.setAttribute('aria-pressed', String(on));
  toggle.textContent = on ? 'Editing text (click to stop)' : 'Edit text';
  try {
    sessionStorage.setItem(STORAGE_KEY, on ? '1' : '');
  } catch {}
};

const isOn = () => document.documentElement.classList.contains('text-edit-on');

const toast = (message, error) => {
  const el = document.createElement('div');
  el.className = 'text-edit-toast';
  if (error) el.dataset.error = '';
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), error ? 6000 : 2500);
};

const textNodes = (element) => {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) if (walker.currentNode.data.trim()) nodes.push(walker.currentNode);
  return nodes;
};

const save = async (oldText, newText) => {
  const response = await fetch('/__text-edit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ oldText, newText }),
  });
  const body = await response.json();
  if (response.ok) toast(`Saved to ${body.path}`);
  else toast(`Not saved: ${body.error}`, true);
};

const edit = (element) => {
  const snapshot = textNodes(element).map((node) => [node, node.data]);
  element.setAttribute('contenteditable', 'plaintext-only');
  element.focus();
  const finish = async () => {
    element.removeAttribute('contenteditable');
    element.removeEventListener('keydown', onKey);
    for (const [node, before] of snapshot) {
      if (node.isConnected && node.data.trim() !== before.trim()) await save(before, node.data);
    }
  };
  const onKey = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      element.blur();
    }
    if (event.key === 'Escape') {
      for (const [node, before] of snapshot) node.data = before;
      element.blur();
    }
  };
  element.addEventListener('keydown', onKey);
  element.addEventListener('blur', finish, { once: true });
};

toggle.addEventListener('click', () => setMode(!isOn()));

document.addEventListener(
  'click',
  (event) => {
    if (!isOn() || toggle.contains(event.target) || event.target.isContentEditable) return;
    event.preventDefault();
    event.stopPropagation();
    if (textNodes(event.target).length) edit(event.target);
  },
  true,
);

let initial = false;
try {
  initial = sessionStorage.getItem(STORAGE_KEY) === '1';
} catch {}
setMode(initial);
