export const contentVersion = '2026-11-23-content-v2';
const key = 'krasin-guide-state';
const roomId = value => typeof value === 'string' && /^r0[1-8]$/.test(value);

export function normalize(stored = {}) {
  const value = stored && typeof stored === 'object' ? stored : {};
  const strings = list => Array.isArray(list) ? list.filter(item => typeof item === 'string') : [];
  return {
    language: value.language === 'en' ? 'en' : 'ru',
    textSize: value.textSize === 'large' ? 'large' : 'standard',
    homeView: value.homeView === 'list' ? 'list' : 'overview',
    selectedRoomId: roomId(value.selectedRoomId) ? value.selectedRoomId : null,
    visitedRoomIds: [...new Set(strings(value.visitedRoomIds).filter(roomId))],
    lastOpenedRoomId: roomId(value.lastOpenedRoomId) ? value.lastOpenedRoomId : null,
    r07Tab: value.r07Tab === 'wheelhouse' ? 'wheelhouse' : 'chartroom',
    expandedBlocks: [...new Set(strings(value.expandedBlocks))],
    collapsedDefaults: [...new Set(strings(value.collapsedDefaults))],
    contentVersion,
    returnTo: typeof value.returnTo?.path === 'string' && value.returnTo.path.startsWith('/')
      ? { path: value.returnTo.path, scrollY: Math.max(0, Number(value.returnTo.scrollY) || 0) } : null,
  };
}

export function createState(storage) {
  let value = normalize();
  let writable = true;
  try { value = normalize(JSON.parse(storage().getItem(key))); }
  catch { writable = false; }
  return {
    get value() { return value; },
    get writable() { return writable; },
    update(delta) {
      value = normalize({ ...value, ...delta });
      try {
        storage().setItem(key, JSON.stringify(value));
        writable = true;
      } catch { writable = false; }
      return writable;
    },
    toggleVisit(id) {
      const marked = !value.visitedRoomIds.includes(id);
      this.update({ visitedRoomIds: marked ? [...value.visitedRoomIds, id] : value.visitedRoomIds.filter(room => room !== id) });
      return { marked, count: value.visitedRoomIds.length };
    },
  };
}
