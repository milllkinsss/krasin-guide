export const currentPath = () => {
  const hash = location.hash.slice(1);
  if (!hash) return '/';
  return hash.startsWith('/') ? hash : '/not-found';
};
export const href = path => '#' + path;

export function createRouter(onRoute, onCloseDialog) {
  let path = currentPath();
  const scrollByPath = new Map();
  const start = history.state?.krasin ? history.state : { krasin: true };
  history.replaceState({ ...start, modal: false }, '');
  history.scrollRestoration = 'manual';

  function saveScroll() {
    scrollByPath.set(path, window.scrollY);
    history.replaceState({ ...history.state, scrollY: window.scrollY }, '');
  }

  function change(next, scroll = 0) {
    const old = path;
    path = next;
    onRoute(path, old, scroll);
  }

  addEventListener('popstate', event => {
    onCloseDialog();
    const next = currentPath();
    if (next !== path) change(next, event.state?.scrollY ?? scrollByPath.get(next) ?? 0);
  });

  return {
    get previous() { return history.state?.from ?? null; },
    get path() { return path; },
    go(next, options = {}) {
      if (next === path) return;
      saveScroll();
      const point = options.scroll ?? (next === '/' || next === '/stories' ? scrollByPath.get(next) : 0) ?? 0;
      const target = { krasin: true, from: path, scrollY: point };
      history.pushState(target, '', href(next));
      change(next, point);
    },
    back(fallback, fallbackScroll) {
      if (history.state?.from) history.back();
      else this.go(fallback, { scroll: fallbackScroll });
    },
    openDialog() {
      history.pushState({ ...history.state, modal: true }, '');
    },
    closeDialog() {
      if (history.state?.modal) history.back();
      else onCloseDialog();
    },
  };
}
