/*
 * DA quick-edit (WYSIWYG) only. Workaround for a DA bug: when an author clicks from one
 * paragraph to another, DA can leave the previous paragraph's inline editor open, so it keeps
 * showing raw text (":name:" instead of icons) until the editor is refreshed.
 * This watches the page and, when it finds an editor that isn't focused and has nothing
 * pending, asks DA to settle it through DA's own focus/blur handlers, so DA's copy of the
 * document stays in sync. Published pages never load this file.
 */

const EDITOR = '.prosemirror-editor';
const RETRY_MS = 1000; // don't nudge the same editor again while DA is still settling it

const nudged = new WeakMap();

/** Open editors DA left behind: not focused, no settle scheduled, not nudged recently. */
function findStale(doc) {
  const now = Date.now();
  return [...doc.querySelectorAll(EDITOR)].filter((editor) => editor.view
    && !editor.view.hasFocus()
    && !editor.settleTimer
    && now - (nudged.get(editor) ?? 0) > RETRY_MS);
}

function settleStaleEditors(doc) {
  const stale = findStale(doc);
  if (!stale.length) return;
  stale.forEach((editor) => nudged.set(editor, Date.now()));
  const active = [...doc.querySelectorAll(EDITOR)].find((editor) => editor.view?.hasFocus());
  if (active) {
    // DA's focus handler settles every other editor and keeps this one as the current editor.
    active.view.dom.dispatchEvent(new FocusEvent('focus'));
    return;
  }
  // Nothing is being edited: DA's blur handler settles each editor shortly after.
  stale.forEach((editor) => editor.view.dom.dispatchEvent(new FocusEvent('blur')));
}

/**
 * Starts watching the page for editors DA left open.
 * @param {Document} doc The page document
 */
export default function watchQuickEdit(doc) {
  const main = doc.querySelector('main');
  if (!main) return;
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    // wait a little so DA's own settle runs first; this only cleans up what it missed
    setTimeout(() => {
      queued = false;
      settleStaleEditors(doc);
    }, 300);
  }).observe(main, { childList: true, subtree: true });
  main.dataset.quickEditWatch = 'true';
}
