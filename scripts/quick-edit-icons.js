/*
 * DA quick-edit (WYSIWYG) only: keeps ":name:" icon tokens rendered as icons.
 * DA converts tokens in the paragraph it settles, but paragraphs elsewhere on the page can
 * fall back to raw ":name:" text until the editor is refreshed. This sweeps the whole live
 * page after every edit and whenever its content changes. Published pages never load it.
 */
import { decorateIcons } from './aem.js';

// Same shape as DA's own icon pattern: starts with a letter, so times like 10:30: are skipped.
const ICON_TOKEN = /:([a-z][a-z0-9_-]*):/i;

// Text the author is typing in, or code samples, stays as written.
const SKIP = '.prosemirror-editor, [contenteditable="true"], code, pre, script, style';

/**
 * Turns ":name:" text into EDS icon spans and fills them.
 * @param {Element} root The element to sweep
 * @returns {boolean} true when any token was converted
 */
export function decorateIconText(root) {
  if (!root) return false;
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (ICON_TOKEN.test(node.nodeValue) && !node.parentElement?.closest(SKIP)
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  nodes.forEach((node) => {
    // split() with a capture group alternates text and icon names: [text, name, text, ...]
    const parts = node.nodeValue.split(new RegExp(ICON_TOKEN, 'gi'));
    node.replaceWith(...parts.map((part, i) => {
      if (i % 2 === 0) return part;
      const span = root.ownerDocument.createElement('span');
      span.className = `icon icon-${part.toLowerCase()}`;
      return span;
    }));
  });
  if (nodes.length) decorateIcons(root);
  return nodes.length > 0;
}

/**
 * Re-sweeps the live main whenever DA swaps content in, at most once per frame.
 * @param {Document} doc The page document
 */
export function watchIconText(doc) {
  const main = doc.querySelector('main');
  if (!main || main.dataset.iconWatch) return;
  main.dataset.iconWatch = 'true';
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      decorateIconText(doc.querySelector('main'));
    });
  }).observe(main, { childList: true, subtree: true, characterData: true });
}
