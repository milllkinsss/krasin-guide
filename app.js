import { createState } from './state.js';
import { createRouter } from './router.js';
import { createOffline } from './offline.js';
import { createAudio } from './audio.js';
import { button, link, segment, escapeHtml as e } from './view.js';
import { icon } from './icons.js';
import { createPages } from './pages.js';

const root = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const announcement = document.querySelector('#announcement');
const state = createState(() => window.localStorage);
const dataNames = ['rooms','stories','terms','assets','gallery','help','translations'];
const navItems = [['/','map','map'],['/stories','stories','book-open'],['/visit','visit','list-checks'],['/help','help','circle-help']];
let pages;
let router;
let translations;
let filter = 'all';
let modal;
let audioTarget;
let notice = '';
let noticeTimer;

const t = (key, variables = {}) => translations[key][state.value.language === 'en' ? 1 : 0]
  .replace(/\{(\w+)\}/g, (match, name) => variables[name] ?? match);

function focusedControl() {
  const target = document.activeElement;
  if (!target?.dataset?.action) return '';
  const selectors = ['.header-controls', 'main', '#dialog'].filter(selector => target.closest(selector));
  const value = target.dataset.value;
  return `${selectors[0] ?? ''} [data-action="${CSS.escape(target.dataset.action)}"]${value === undefined ? '' : `[data-value="${CSS.escape(value)}"]`}`;
}

function restoreControl(selector) {
  if (selector) document.querySelector(selector)?.focus({ preventScroll:true });
}

function announce(message) {
  notice = message;
  announcement.textContent = '';
  requestAnimationFrame(() => { announcement.textContent = message; });
  paintToast();
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => { notice = ''; paintToast(); }, 3800);
}

function paintToast() {
  const toast = document.querySelector('#toast');
  if (!toast) return;
  toast.textContent = notice;
  toast.hidden = !notice;
}

const offline = createOffline(() => {
  const card = document.querySelector('#offline-card');
  if (card && pages) card.innerHTML = pages.offlineCard(router.path === '/settings');
  paintNetwork();
  if (modal?.type === 'offline') paintOfflineDialog();
});

const audio = createAudio(paintAudio);
function paintAudio() {
  const player = document.querySelector('#audio-player');
  if (!player || !translations) return;
  const mode = audio.mode;
  const active = ['playing','paused','loading'].includes(mode);
  const messages = {
    loading:'audioLoading', playing:'audioPlaying', paused:'audioPaused', stopped:'audioStopped',
    done:'audioDone', error:'audioError', unavailable:'audioUnavailable', 'no-voice':'audioNoVoice',
  };
  const focused = player.contains(document.activeElement);
  player.innerHTML = `<div class="audio ${active ? 'audio-active glass' : ''}">
    ${!active ? button(t('listen'),'listen',{symbol:'volume-2',className:'button audio-start'}) : ''}
    ${active ? `<div class="audio-state" role="status">${icon('volume-2')}${t(messages[mode])}</div><div class="audio-control">
      ${mode !== 'loading' ? button(t(mode === 'paused' ? 'resume' : 'pause'),mode === 'paused' ? 'audio-resume' : 'audio-pause',{symbol:mode === 'paused' ? 'play' : 'pause',className:'button secondary'}) : ''}
      ${button(t('stop'),'audio-stop',{symbol:'stop',className:'button secondary'})}</div>` : ''}
    ${!active && messages[mode] ? `<p class="fineprint" role="status">${t(messages[mode])}</p>` : ''}
  </div>`;
  if (focused) player.querySelector('button')?.focus({preventScroll:true});
}

function backInfo(path, previous) {
  if (path === '/' || path === '/stories' || path === '/visit' || path === '/help') return null;
  const old = previous || (path === '/settings' ? state.value.returnTo?.path : null);
  if (path.startsWith('/rooms/')) {
    if (old?.startsWith('/stories/')) return ['back','/stories'];
    return [old && old !== '/' ? 'back' : 'backMap','/'];
  }
  if (path.startsWith('/stories/')) return [old?.startsWith('/rooms/') ? 'backRoom' : 'backStories','/stories'];
  if (path === '/visit/summary') return ['back','/visit'];
  return [path === '/access/engine-room' ? 'backMap' : 'back',old && old !== path ? old : '/'];
}

function shell(path, content) {
  const active = path.startsWith('/stories') ? '/stories'
    : path.startsWith('/visit') ? '/visit' : path === '/help' ? '/help'
    : path === '/settings' ? null : '/';
  const back = backInfo(path,router.previous);
  return `<a class="skip-link" href="#main-content">${t('skip')}</a>
    <header class="topbar glass">
      <a class="brand" href="#/" data-route="/">
        <img src="./assets/icons/ship.svg" width="44" height="44" alt="">
        <span><strong>${t('brand')}</strong><small>${t('museum')}</small></span>
      </a>
      <div class="header-controls">
        ${segment(t('language'),'language',[['ru','RU'],['en','EN']],state.value.language)}
        <a class="icon-button settings-link" aria-label="${t('settings')}" ${path === '/settings' ? 'aria-current="page"' : ''} href="#/settings" data-route="/settings">${icon('settings')}</a>
      </div>
    </header>
    <main id="main-content" tabindex="-1" class="${path === '/' ? 'home' : 'inner'}">
      <div id="network-banner"></div>
      ${back ? `<div class="back-row">${button(t(back[0]),'back',{symbol:'arrow-left',value:back[1],className:'button back-button'})}</div>` : ''}
      ${content}
    </main>
    <nav class="bottom-nav glass" aria-label="${t('nav')}">${navItems.map(([href,key,symbol]) =>
      link(t(key),href,{symbol,className:'nav-item',extra:active === href ? 'aria-current="page"' : ''})
    ).join('')}</nav>
    <div id="toast" class="toast glass" aria-hidden="true" hidden></div>`;
}

function paintNetwork() {
  const banner = document.querySelector('#network-banner');
  if (!banner || !translations) return;
  const st = offline.status;
  banner.innerHTML = st.online ? '' : `<p class="network-banner">${icon('info')}${t(st.hasSaved ? 'offlineReady' : 'offlineMissing')}</p>`;
}

function render(path, scroll = window.scrollY, control = '') {
  const [section,id] = path.split('/').slice(1);
  const currentRoom = section === 'rooms' && path === '/rooms/' + id ? pages.room(id) : null;
  const story = section === 'stories' && path === '/stories/' + id ? pages.story(id) : null;
  let content;
  audioTarget = null;
  if (currentRoom) {
    content = pages.roomPage(currentRoom);
    audioTarget = pages.roomAudio(currentRoom);
  } else if (story) {
    content = pages.storyPage(story);
    const language = state.value.language;
    audioTarget = { phrases:[story.title[language],...story.paragraphs[language]], recording:story.audio?.[language] };
  } else {
    const routes = { '/':pages.home, '/stories':pages.storiesPage, '/visit':() => pages.visit(filter),
      '/visit/summary':pages.summary, '/help':pages.helpPage, '/settings':pages.settings,'/access/engine-room':pages.engine };
    content = Object.hasOwn(routes,path) ? routes[path]() : `<section class="article"><h1>${t('noPage')}</h1>${link(t('backMap'),'/',{symbol:'map'})}</section>`;
  }
  const language = state.value.language;
  document.documentElement.lang = language;
  document.documentElement.dataset.size = state.value.textSize;
  document.documentElement.dataset.background = new URLSearchParams(location.search).get('background') === 'gradient' ? 'gradient' : 'photo';
  root.innerHTML = shell(path,content);
  paintAudio();
  paintNetwork();
  paintToast();
  const heading = root.querySelector('h1')?.textContent;
  document.title = currentRoom || story || path !== '/' ? `${heading} · ${t('brand')}` : t('brand');
  window.scrollTo(0,scroll);
  restoreControl(control);
}

function showDialog(type, value) {
  modal = { type, value, trigger:document.activeElement, selector:focusedControl(), y:window.scrollY, zoom:1, changed:false };
  router.openDialog();
  buildDialog();
  document.body.classList.add('dialog-open');
  dialog.showModal();
  dialog.querySelector('[data-initial]')?.focus();
}

function hideDialog() {
  if (!modal) return;
  const closed = modal;
  modal = null;
  dialog.close();
  document.body.classList.remove('dialog-open');
  window.scrollTo(0,closed.y);
  if (closed.changed) render(router.path,closed.y,closed.selector);
  else if (closed.trigger?.isConnected) closed.trigger.focus({preventScroll:true});
  else restoreControl(closed.selector);
}

function closeDialog() { router.closeDialog(); }

function buildDialog() {
  const { type,value } = modal;
  const language = state.value.language;
  let body = '';
  let title = '';
  dialog.className = 'dialog-' + type;
  const closeButton = () => button(t('close'),'close',{className:'button secondary'});
  const actions = content => `<div class="dialog-actions">${content}</div>`;

  switch (type) {
    case 'where': {
      title = t('placeTitle');
      const selected = state.value.selectedRoomId;
      const initial = value ?? selected;
      const options = [...data.rooms.map(item => [item.id,item.title[language],item.number]),['',t('unset'),null]];
      body = `<p>${t('placeText')}</p><form id="place-form">
        <fieldset><legend class="sr-only">${t('placeTitle')}</legend>
        ${options.map(([id,label,number]) => `<label class="place-option">
          <input type="radio" name="place" value="${id}" ${id === (initial ?? '') ? 'checked data-initial' : ''}>
          ${number ? `<span class="place-number" aria-hidden="true">${number}</span>` : ''}<span>${e(label)}</span>
        </label>`).join('')}</fieldset>
        ${actions(button(t('cancel'),'close') + `<button type="submit" class="button primary">${t('save')}</button>`)}</form>`;
      break;
    }
    case 'term': {
      const term = data.terms.find(item => item.id === value);
      title = term.title[language];
      body = `<p>${e(term.definition[language])}</p>${actions(closeButton())}`;
      break;
    }
    case 'photo': {
      const item = pages.asset(value);
      title = t('photo');
      body = `<div class="zoom-frame" tabindex="0"><img class="zoom-photo" src="./${item.full}" alt="${e(item.alt[language])}" draggable="false"></div>
        <p class="photo-caption">${e(item.caption[language])}</p>
        ${actions(button(t('zoomOut'),'zoom-out',{ symbol:'zoom-out',extra:'disabled' }) + button(t('zoomIn'),'zoom-in',{ symbol:'zoom-in' }) + closeButton())}`;
      break;
    }
    case 'offline':
      title = t('offline');
      body = '<div id="offline-modal-content"></div>';
      break;
    case 'clear':
      title = t('clearTitle');
      body = `<p>${t('clearBody')}</p>${actions(button(t('keepMarks'),'close',{className:'button primary',extra:'data-initial'}) +
        button(t('clear'),'clear-confirm',{className:'button secondary'}))}`;
      break;
  }
  dialog.innerHTML = `<div class="dialog-inner"><header class="dialog-header"><h2 id="dialog-title">${e(title)}</h2>
    ${button('','close',{symbol:'x',className:'icon-button',extra:`aria-label="${t('close')}"`})}
    </header>${body}</div>`;
  if (type === 'offline') paintOfflineDialog();
  if (type === 'photo') enablePinch();
}

function paintOfflineDialog() {
  const panel = dialog.querySelector('#offline-modal-content');
  if (!panel) return;
  const status = offline.status;
  const labels = { unsaved:'m04Start', saving:'m04Saving', saved:'m04Saved', partial:'m04Partial', error:'m04Error', updated:'m04Updated' };
  const message = status.reload ? 'm04Reload' : labels[status.kind];
  const primary = status.reload ? button(t('reload'),'retry',{className:'button primary'})
    : status.kind === 'saved' ? button(t('continue'),'close',{className:'button primary'})
    : button(t(status.kind === 'updated' ? 'updateGuide' : ['partial','error'].includes(status.kind) ? 'retry' : 'save'),'offline-save',
      {className:'button primary',extra:(!status.online || status.kind === 'saving') ? 'disabled' : ''});
  const note = !status.online ? t(status.hasSaved ? 'offlineReady' : 'onlineNeeded') : status.hasSaved && ['error','partial'].includes(status.kind) ? t('m04Old') : '';
  const oldFocus = panel.contains(document.activeElement);
  panel.innerHTML = `<div role="status" aria-live="polite"><p>${t(message)}</p>
    ${note ? `<p class="fineprint">${note}</p>` : ''}
    ${status.kind === 'saving' ? `<progress class="progress-bar" aria-label="${t('saving')}" ${status.total ? `value="${status.count}" max="${status.total}"` : ''}></progress>
    ${status.total ? `<p class="fineprint">${t('packageCount',{n:status.count,total:status.total})}</p>` : ''}` : ''}</div>
    <div class="dialog-actions">${primary}</div>`;
  if (oldFocus) (panel.querySelector('button:not([disabled])') ?? dialog.querySelector('header button'))?.focus({preventScroll:true});
}

function zoomTo(next, center) {
  const frame = dialog.querySelector('.zoom-frame');
  const photo = dialog.querySelector('.zoom-photo');
  if (!photo || !modal) return;
  const old = modal.zoom;
  const value = Math.max(1,Math.min(4,next));
  const x = center?.x ?? frame.clientWidth / 2;
  const y = center?.y ?? frame.clientHeight / 2;
  const target = { left:(frame.scrollLeft + x) * value / old - x, top:(frame.scrollTop + y) * value / old - y };
  modal.zoom = value;
  photo.style.setProperty('--zoom',value);
  frame.scrollTo(target);
  dialog.querySelector('[data-action="zoom-in"]').disabled = value === 4;
  dialog.querySelector('[data-action="zoom-out"]').disabled = value === 1;
}

function enablePinch() {
  const frame = dialog.querySelector('.zoom-frame');
  let distance = 0;
  const pinch = touches => Math.hypot(touches[0].clientX - touches[1].clientX,touches[0].clientY - touches[1].clientY);
  frame.addEventListener('touchstart', event => {
    if (event.touches.length === 2) distance = pinch(event.touches);
  }, {passive:true});
  frame.addEventListener('touchmove', event => {
    if (event.touches.length !== 2 || !distance) return;
    event.preventDefault();
    const next = pinch(event.touches);
    const bounds = frame.getBoundingClientRect();
    zoomTo(modal.zoom * next / distance, {
      x:(event.touches[0].clientX + event.touches[1].clientX)/2 - bounds.left,
      y:(event.touches[0].clientY + event.touches[1].clientY)/2 - bounds.top,
    });
    distance = next;
  }, {passive:false});
  frame.addEventListener('touchend', () => { distance = 0; }, {passive:true});
}

let data;
async function load() {
  data = Object.fromEntries(await Promise.all(dataNames.map(async name => {
    try {
      const response = await fetch(`./data/${name}.json`);
      if (!response.ok) throw new Error(name);
      return [name, await response.json()];
    } catch (error) {
      if (name === 'gallery') return [name, {}];
      if (name === 'stories') return [name, []];
      throw error;
    }
  })));
  translations = data.translations;
  data.stories = data.stories.filter(item => item.published && item.paragraphs.ru.length && item.paragraphs.en.length);
  pages = createPages(data,state,t,() => offline.status);
  router = createRouter((path,previous,scroll) => {
    audio.stop();
    if (previous === '/settings' && path !== '/settings') state.update({returnTo:null});
    if (/^\/rooms\/r0[1-8]$/.test(path)) state.update({ lastOpenedRoomId:path.slice(-3) });
    render(path,scroll);
    document.querySelector('main').focus({preventScroll:true});
  }, hideDialog);
  if (/^\/rooms\/r0[1-8]$/.test(router.path)) state.update({ lastOpenedRoomId:router.path.slice(-3) });
  render(router.path,history.state?.scrollY ?? 0);
  void offline.init();
  document.addEventListener('visibilitychange', () => { if (document.hidden) audio.stop(); });
}

root.addEventListener('click', event => {
  if (!pages) return;
  const skip = event.target.closest('.skip-link');
  if (skip) {
    event.preventDefault();
    document.querySelector('main').focus();
    return;
  }
  const route = event.target.closest('[data-route]');
  if (route && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
    event.preventDefault();
    const next = route.dataset.route;
    if (next === '/settings' && router.path !== next) state.update({ returnTo:{path:router.path,scrollY:window.scrollY} });
    router.go(next);
    return;
  }
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const { action,value } = control.dataset;
  const focus = focusedControl();
  const scroll = window.scrollY;
  switch (action) {
    case 'slide': {
      const strip = control.closest('.museum-gallery').querySelector('.photo-strip');
      const image = strip.querySelector(`[data-value="${CSS.escape(value)}"]`);
      if (image) strip.scrollTo({left:image.closest('figure').offsetLeft,behavior:'instant'});
      return;
    }
    case 'back': router.back(value,state.value.returnTo?.scrollY); return;
    case 'retry': location.reload(); return;
    case 'where': case 'term': case 'photo': showDialog(action,value); return;
    case 'offline':
      showDialog('offline');
      if (offline.status.kind === 'unsaved' && offline.status.online) void offline.save();
      return;
    case 'clear-dialog': showDialog('clear'); return;
    case 'listen': audio.start(audioTarget,state.value.language); return;
    case 'audio-pause': audio.pause(); return;
    case 'audio-resume': audio.resume(); return;
    case 'audio-stop': audio.stop('stopped'); return;
    case 'language':
      if (state.value.language === value) return;
      audio.stop();
      state.update({language:value});
      break;
    case 'size': state.update({textSize:value}); break;
    case 'view': state.update({homeView:value}); break;
    case 'room-tab':
      if (state.value.r07Tab === value) return;
      audio.stop();
      state.update({r07Tab:value});
      break;
    case 'filter': filter = value; break;
    case 'continue':
      if (!value) filter = 'all';
      router.go(value ? '/rooms/' + value : '/visit');
      return;
    case 'mark': {
      const change = state.toggleVisit(value);
      announce(t(change.marked ? 'markedMessage' : 'unmarkedMessage',{n:change.count}) + (state.writable ? '' : ' ' + t('markTemporary')));
      break;
    }
    default: return;
  }
  render(router.path,scroll,focus);
});

root.addEventListener('toggle', event => {
  const id = event.target.dataset.block;
  if (!id || !event.target.isConnected) return;
  const opened = new Set(state.value.expandedBlocks);
  const collapsed = new Set(state.value.collapsedDefaults);
  const defaultOpen = id === 'help.use' || id === 'help.vessel';
  const open = event.target.open;
  const storedOpen = opened.has(id) || (defaultOpen && !collapsed.has(id));
  if (storedOpen === open) return;
  if (open) { opened.add(id); collapsed.delete(id); }
  else { opened.delete(id); if (defaultOpen) collapsed.add(id); }
  state.update({ expandedBlocks:[...opened],collapsedDefaults:[...collapsed] });
}, true);

dialog.addEventListener('cancel', event => { event.preventDefault(); closeDialog(); });
dialog.addEventListener('click', event => {
  if (event.target === dialog) { closeDialog(); return; }
  switch (event.target.closest('[data-action]')?.dataset.action) {
    case 'close': closeDialog(); break;
    case 'retry': location.reload(); break;
    case 'offline-save': void offline.save(); break;
    case 'clear-confirm':
      state.update({visitedRoomIds:[]});
      modal.changed = true;
      announce(t('cleared'));
      closeDialog();
      break;
    case 'zoom-in': zoomTo(modal.zoom + .5); break;
    case 'zoom-out': zoomTo(modal.zoom - .5); break;
  }
});
dialog.addEventListener('submit', event => {
  if (event.target.id !== 'place-form') return;
  event.preventDefault();
  state.update({ selectedRoomId:new FormData(event.target).get('place') || null });
  modal.changed = true;
  closeDialog();
});

function photoFailure(event) {
  if (!(event.target instanceof HTMLImageElement) || !event.target.closest('.photo-button,.zoom-frame')) return;
  const parent = event.target.parentElement;
  const error = document.createElement('p');
  error.className = 'fineprint';
  error.textContent = t('photoError');
  parent.replaceWith(error);
}
dialog.addEventListener('error',photoFailure,true);
root.addEventListener('error',photoFailure,true);

load().catch(() => {
  const isEnglish = state.value.language === 'en';
  document.documentElement.lang = isEnglish ? 'en' : 'ru';
  root.innerHTML = `<main class="inner"><h1>${isEnglish ? 'The guide’s materials could not be loaded.' : 'Не удалось загрузить материалы гида.'}</h1>
    <button type="button" class="button primary">${isEnglish ? 'Try again' : 'Повторить'}</button></main>`;
  root.querySelector('button').onclick = () => location.reload();
});
