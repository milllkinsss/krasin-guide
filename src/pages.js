import { icon } from './icons.js';
import { button, link, segment, disclosure, figure, escapeHtml as e } from './view.js';

const roomPath = id => '/rooms/' + id;
const storyPath = id => '/stories/' + id;
const num = value => String(value).padStart(2, '0');

const wordForms = {
  coaming: { ru: ['комингсом'], en: ['coaming'] },
  stairs: { ru: ['трапах','трапы'], en: ['stairs'] },
  superstructure: { ru: ['надстройку','надстройка'], en: ['superstructure'] },
  cabin: { ru: ['Каюта','каюту','каюты','каюте'], en: ['cabin','cabins'] },
  watch: { ru: ['вахтами','вахта'], en: ['watches','watch'] },
  wardroom: { ru: ['кают-компании','Кают-компания'], en: ['wardroom'] },
  deck: { ru: ['палубе','палубу'], en: ['deck'] },
  radiogram: { ru: ['радиола'], en: ['radiogram'] },
  bridge: { ru: ['мостик'], en: ['bridge'] },
  logbook: { ru: ['Судовой журнал'], en: ['logbook'] },
  'speaking-tube': { ru: ['переговорную трубу','переговорной трубы','переговорная труба','переговорные трубы','переговорными трубами'], en: ['speaking tubes','speaking tube'] },
  course: { ru: ['Курс'], en: ['course'] },
  knot: { ru: ['узлах','узел'], en: ['knots','knot'] },
  sextant: { ru: ['Секстант'], en: ['sextant'] },
  'echo-sounder': { ru: ['Эхолот'], en: ['echo sounder'] },
  telegraph: { ru: ['машинный телеграф'], en: ['engine order telegraph'] },
};

export function createPages(data, state, translate, currentOffline) {
  const { rooms, stories, terms, assets, help } = data;
  const room = id => rooms.find(entry => entry.id === id);
  const story = id => stories.find(entry => entry.id === id);
  const gallery = data.gallery ?? {};
  const imageById = new Map([...assets, ...Object.values(gallery).flat()].map(image => [image.id, image]));
  const asset = id => imageById.get(id);
  const t = translate;
  const l = value => value[state.value.language];
  const text = value => e(l(value));
  const visited = id => state.value.visitedRoomIds.includes(id);
  const selected = id => state.value.selectedRoomId === id;
  const count = () => state.value.visitedRoomIds.length;
  const progress = () => t('progress', { n: count() });
  const act = (key, action, options) => button(t(key), action, options);
  const pageHead = (title, intro = '') => `<header class="page-heading"><h1>${e(title)}</h1>${intro ? `<p>${e(intro)}</p>` : ''}</header>`;

  function block(id, title, body, expandedLabel, defaultOpen = false) {
    const open = state.value.expandedBlocks.includes(id) || (defaultOpen && !state.value.collapsedDefaults.includes(id));
    return disclosure(id, title, body, open, expandedLabel);
  }

  function status(id, includeUnvisited = false) {
    const labels = [
      visited(id) ? ['circle-check', t('visited')] : includeUnvisited ? ['', t('unvisited')] : null,
      selected(id) ? ['map-pin', t('here')] : null,
    ].filter(Boolean);
    return labels.length ? `<span class="room-status">${labels.map(([symbol,label]) => `<span>${symbol ? icon(symbol) : ''}${e(label)}</span>`).join('')}</span>` : '';
  }

  function progressBar() {
    return `<progress class="progress-bar" max="8" value="${count()}" aria-label="${e(progress())}"></progress>`;
  }

  function roomTile(item, mode) {
    const list = mode === 'list';
    const title = text(mode === 'overview' ? item.shortTitle : item.title);
    return `<a class="room-tile ${mode} ${visited(item.id) ? 'is-visited' : ''} ${selected(item.id) ? 'is-selected' : ''}"
        data-route="${roomPath(item.id)}" href="#${roomPath(item.id)}" data-room="${item.id}">
      <span class="stop-icon" aria-hidden="true">${mode === 'visit' && visited(item.id) ? icon('check') : mode === 'overview' ? icon(item.icon) : num(item.number)}</span>
      <span class="stop-content">
        <span class="stop-title">${title}</span>
        ${list ? `<span class="stop-teaser">${text(item.teaser)}</span>` : ''}
        ${status(item.id, mode === 'visit')}
      </span>
      ${mode === 'overview' ? `<span class="stop-number" aria-hidden="true">${num(item.number)}</span><span class="sr-only">${e(t('number', { n: item.number }))}</span>` : icon('chevron-right','trail')}
    </a>`;
  }

  function offlineCard(fullTitle = false) {
    const status = currentOffline();
    const saved = status.kind === 'saved';
    const caption = !status.online ? (status.hasSaved ? 'offlineReady' : 'offlineMissing') : status.kind;
    const label = status.kind === 'updated' ? 'updateGuide' : saved || status.kind === 'saving' ? 'openGuide' : 'saveGuide';
    const buttonKey = !fullTitle && status.kind === 'unsaved' ? 'save' : label;
    return `<section class="utility-card glass offline-card">
      <span class="utility-icon">${icon(saved ? 'circle-check' : 'download')}</span>
      <div><h2>${t('offline')}</h2><p data-offline-status>${t(caption)}</p></div>
      ${act(buttonKey, 'offline', { className: fullTitle ? 'button primary' : 'button secondary', symbol: 'download' })}
    </section>`;
  }

  function station(item) {
    return `<a class="station ${visited(item.id) ? 'is-visited' : ''} ${selected(item.id) ? 'is-selected' : ''}"
        href="#${roomPath(item.id)}" data-route="${roomPath(item.id)}" data-room="${item.id}">
      <span class="station-num">${num(item.number)}${visited(item.id) ? icon('check') : ''}</span>
      <span>${text(item.shortTitle)}</span>${selected(item.id) ? icon('map-pin') : ''}
      <span class="sr-only">${status(item.id,true)}</span></a>`;
  }

  function home() {
    const mode = state.value.homeView;
    const selectedRoom = room(state.value.selectedRoomId);
    return `<header class="atlas-heading"><div><h1>${t('homeTitle')}</h1>
      <p>${t(mode === 'list' ? 'selectList' : 'homeSubtitle')}</p></div>
      ${segment(t('switchView'), 'view', [['overview',t('overview')],['list',t('list')]], mode)}
      </header>
      <section class="atlas" aria-label="${t('rooms')}">
        ${mode === 'overview' ? `<div class="chart">
          <div class="chart-mast"><span class="plate-name">${icon('map')}${t('chartTitle')}</span>
          <span class="plate-kind">${t('schematic')}</span></div>
          <div class="station-row north">${rooms.slice(0,4).map(station).join('')}</div>
          <div class="vessel-drawing"><img src="./assets/images/krasin-profile.svg" alt="${t('profile')}"></div>
          <div class="station-row south">${rooms.slice(4).map(station).join('')}</div>
        </div>` : `<div class="atlas-list row-list">${rooms.map(item => roomTile(item,'list')).join('')}</div>`}
        <div class="atlas-foot"><a href="#/visit" data-route="/visit" class="atlas-progress">${icon('circle-check')}
          <span>${e(progress())}</span>${progressBar()}</a>
          ${button(selectedRoom ? t('whereSelected',{roomTitle:l(selectedRoom.shortTitle)}) : t('where'),'where',{symbol:'map-pin', className:'button locate'})}</div>
      </section>
      <div id="offline-card" class="home-offline">${offlineCard()}</div>`;
  }

  function termsIn(value, item) {
    const source = l(value);
    const language = state.value.language;
    const lookup = new Map(item.termIds.flatMap(id => wordForms[id][language].map(form => [form.toLowerCase(), id])));
    const forms = [...lookup.keys()].sort((a, b) => b.length - a.length);
    const pattern = new RegExp(`(?<![\\p{L}])(?:${forms.join('|')})(?![\\p{L}])`, 'giu');
    const included = new Set();
    let html = '';
    let end = 0;
    for (const match of source.matchAll(pattern)) {
      const id = lookup.get(match[0].toLowerCase());
      if (!id || included.has(id)) continue;
      included.add(id);
      const wordEnd = match.index + match[0].length;
      const punctuation = source.slice(wordEnd).match(/^[,.:;!?»”)]*/)[0];
      html += e(source.slice(end, match.index)) + `<span class="term-phrase">${button(match[0], 'term', { value:id, className:'term-button' })}${e(punctuation)}</span>`;
      end = wordEnd + punctuation.length;
    }
    return html + e(source.slice(end));
  }

  const tabContent = item => item.tabs?.find(tab => tab.id === state.value.r07Tab) ?? item;

  function roomAudio(item) {
    const content = tabContent(item);
    const details = content.details.flatMap(detail => [
      l(detail.title),
      ...(detail.eras ? detail.eras.flatMap(era => [l(era.title), l(era.text)]) : [l(detail.text)]),
    ]);
    const phrases = [l(item.title), ...(content !== item ? [l(content.title)] : []), l(content.intro),
      t('observe'), l(content.observe),
      ...(content.question ? [l(content.question.label), l(content.question.answer)] : []),
      t('rule'), l(content.rule), ...details];
    const photos = [content.assetId, ...content.details.map(detail => detail.assetId)].filter(Boolean);
    for (const id of photos) phrases.push(l(asset(id).caption));
    return { phrases, recording: content.audio?.[state.value.language] ?? item.audio?.[state.value.language] };
  }

  function photoGallery(images) {
    if (!images.length) return '';
    const language = state.value.language;
    return `<section class="museum-gallery" aria-label="${t('photo')}">
      <div class="photo-strip">${images.map(image => figure(image,language)).join('')}</div>
      ${images.length > 1 ? `<div class="gallery-nav">${images.map((image,i) => button(String(i+1),'slide',{
        value:image.id, className:'slide-index', extra:`aria-label="${i+1}. ${e(l(image.caption))}"`
      })).join('')}</div>` : ''}
    </section>`;
  }

  function roomPage(item) {
    const content = tabContent(item);
    const images = (gallery[item.id] ?? []).filter(image => !image.tab || image.tab === content.id);
    if (content.assetId && !images.some(image => image.id === content.assetId)) images.push(asset(content.assetId));
    const prefix = content === item ? item.id : item.id + '.' + content.id;
    const [detail, extra] = content.details;
    const next = rooms[item.number];
    const detailHtml = `<h3>${text(detail.title)}</h3>
      ${detail.eras ? detail.eras.map(era => block(era.id, l(era.title), `<p>${termsIn(era.text, item)}</p>`)).join('')
        : `<p>${termsIn(detail.text,item)}</p>`}
      ${detail.assetId ? figure(asset(detail.assetId), state.value.language) : ''}
      ${extra ? block(extra.id, l(extra.title), `<p>${termsIn(extra.text,item)}</p>`) : ''}`;
    const current = selected(item.id);
    const isVisited = visited(item.id);
    const relatedStories = item.storyIds.map(story).filter(Boolean);
    return `<article class="article room-article" data-page-room="${item.id}">
      <header class="article-heading">
        ${!item.tabs ? `<span class="article-emblem">${icon(item.icon)}</span>` : ''}
        <div><p class="eyebrow">${t('number', {n: item.number})}</p>
        <h1>${text(item.title)}</h1><p class="group-label">${t(item.group)}</p></div>
      </header>
      ${item.tabs ? `<div class="room-tab-selector">${segment(t('roomTabs'),'room-tab',item.tabs.map(tab => [tab.id,l(tab.title)]),content.id)}</div>` : ''}
      ${photoGallery(images)}
      <div id="audio-player"></div>
      <div class="reading-card glass">
        <p class="article-intro">${termsIn(content.intro,item)}</p>
        <section class="callout observe"><h2>${icon('eye')}${t('observe')}</h2><p>${termsIn(content.observe,item)}</p></section>
        ${content.question ? block(prefix + '.question', l(content.question.label), `<p>${termsIn(content.question.answer,item)}</p>`, t('hideAnswer')) : ''}
        <section class="callout rule"><h2>${icon('hand')}${t('rule')}</h2><p>${termsIn(content.rule,item)}</p></section>
        ${block(detail.id, t('more'), detailHtml, t('collapse'))}
        <div class="term-list" aria-label="${e(t('glossary'))}">${item.termIds.map(id => button(l(terms.find(term => term.id === id).title), 'term', { value:id, className: 'term-button' })).join('')}</div>
      </div>
      ${relatedStories.length ? `<section class="related"><h2>${t('roomStories')}</h2>
        ${relatedStories.map(entry => link(l(entry.title),storyPath(entry.id),{symbol:'book-open',end:'chevron-right',className:'button surface'})).join('')}</section>` : ''}
      <div class="room-actions">
        ${act('current', 'where', { symbol:'map-pin', value:item.id, extra:`aria-pressed="${current}"` })}
        ${act(isVisited ? 'marked' : item.tabs ? 'markBoth' : 'mark', 'mark', { symbol:'circle-check', value:item.id, className:'button primary', extra:`aria-pressed="${isVisited}"` })}
      </div>
      ${current ? `<p class="fineprint">${t('currentActive')}</p>` : ''}
      ${item.id === 'r03' ? `<p class="fineprint">${t('markGroup')}</p>` : ''}
      <div class="next-link">${link(next ? t('nextRoom', { title:l(next.title) }) : t('openVisit'), next ? roomPath(next.id) : '/visit', { end:'chevron-right',className:'button surface' })}
        ${next ? `<p class="fineprint">${t('order')}</p>` : ''}</div>
    </article>`;
  }

  function storiesPage() {
    return `<section class="stories-page">${pageHead(t('storiesTitle'),t('storiesIntro'))}
      ${stories.length ? `<div class="story-grid">${stories.map(item => `
        <a class="story-card glass" href="#${storyPath(item.id)}" data-route="${storyPath(item.id)}">
          ${gallery[item.id]?.length ? `<img class="story-thumb" src="./${e(gallery[item.id][0].image)}" alt="${text(gallery[item.id][0].alt)}">` : ''}
          <span class="story-year">${text(item.year)}</span>
          <h2>${text(item.title)}</h2><p class="story-person">${text(item.person)}</p>
          <p>${text(item.teaser)}</p><span class="story-action">${t('readStory')}${icon('chevron-right')}</span>
        </a>`).join('')}</div>` : `<p>${t('storiesEmpty')}</p>${act('retry','retry')}${link(t('backMap'),'/')}`}
      </section>`;
  }

  function storyPage(item) {
    const next = stories[stories.indexOf(item) + 1];
    return `<article class="article story-article">
      <header class="story-heading"><span class="story-year">${text(item.year)}</span>
        <h1>${text(item.title)}</h1><p class="story-person">${text(item.person)}</p></header>
      <div id="audio-player"></div>
      ${photoGallery(gallery[item.id] ?? [])}
      <div class="reading-card glass story-prose">${l(item.paragraphs).map(body => `<p>${e(body)}</p>`).join('')}</div>
      <section class="related"><h2>${t('storyRooms')}</h2>
        ${item.roomIds.map(id => link(l(room(id).title),roomPath(id),{symbol:'map',end:'chevron-right',className:'button surface'})).join('')}
      </section>
      ${block(item.id + '.source',t('source'),`<p>${text(item.source)}</p>`)}
      <div class="next-link">${link(t(next ? 'nextStory' : 'allStories'), next ? storyPath(next.id) : '/stories', { end:'chevron-right', className:'button surface' })}</div>
    </article>`;
  }

  function visit(filter) {
    const results = filter === 'remaining' ? rooms.filter(item => !visited(item.id)) : rooms;
    return `<section class="article">
      ${pageHead(t('visit'))}
      <div class="visit-meter glass"><h2>${e(progress())}</h2><p>${t('visitIntro')}</p>${progressBar()}</div>
      <div class="visit-filter">${segment(t('filter'),'filter',[['all',t('all')],['remaining',t('notYet')]],filter)}</div>
      ${count() === 0 ? `<div class="message"><p>${t('visitEmpty')}</p>${link(t('chooseRoom'),'/',{symbol:'map'})}</div>` : ''}
      ${count() === 8 ? `<div class="message"><p>${t('visitComplete')}</p>${!results.length ? act('showAll','filter',{value:'all'}) : ''}</div>` : ''}
      <div class="row-list">${results.map(item => roomTile(item,'visit')).join('')}</div>
      <div class="next-link">${link(t('summaryAction'),'/visit/summary',{className:'button primary',end:'chevron-right'})}</div>
      <p class="fineprint">${t('localMarks')}</p>
    </section>`;
  }

  function summary() {
    const marked = rooms.filter(item => visited(item.id));
    const other = rooms.filter(item => !visited(item.id));
    return `<section class="article">
      ${pageHead(t('summary'))}
      <div class="visit-meter glass"><h2>${e(progress())}</h2>
        <p>${e(t(count() === 8 ? 'summaryAll' : count() ? 'summarySome' : 'summaryZero', { n:count() }))}</p>${progressBar()}</div>
      ${[['summaryMarked',marked],['summaryRemaining',other]].filter(([,list]) => list.length).map(([title,list]) => `
        <section class="summary-group"><h2>${t(title)}</h2><div class="row-list">${list.map(item => roomTile(item,'visit')).join('')}</div></section>`).join('')}
      <div class="room-actions">
        ${button(t('continue'),'continue',{ symbol:'book-open',className:'button primary',value:other[0]?.id ?? '' })}
        ${link(t('backMap'),'/',{symbol:'map'})}
      </div><p class="fineprint">${t('summaryNote')}</p>
    </section>`;
  }

  function helpPage() {
    return `<section class="article">${pageHead(t('help'))}
      <div class="help-sections">${help.sections.map(section => {
        const body = l(section.body).map(line => section.ordered ? `<li>${e(line)}</li>` : `<p>${e(line)}</p>`).join('');
        return block('help.' + section.id, l(section.title), section.ordered ? `<ol>${body}</ol>` : body, undefined, section.open);
      }).join('')}</div>
      ${link(t('engine'),'/access/engine-room',{symbol:'mechanism',className:'button surface engine-help'})}
      ${photoGallery(gallery.about ?? [])}
      <section class="reading-card glass about"><h2>${t('about')}</h2>${l(help.about).map(line => `<p>${e(line)}</p>`).join('')}</section>
    </section>`;
  }

  function settings() {
    return `<section class="article">${pageHead(t('settings'))}
      <section class="settings-card glass"><h2>${t('language')}</h2>
        ${segment(t('language'),'language',[['ru','Русский'],['en','English']],state.value.language)}</section>
      <section class="settings-card glass"><h2>${t('textSize')}</h2>
        ${segment(t('textSize'),'size',[['standard',t('standard')],['large',t('large')]],state.value.textSize)}</section>
      <div id="offline-card">${offlineCard(true)}</div>
      <section class="settings-card glass"><h2>${t('visitMarks')}</h2>
        ${act('clearAction','clear-dialog',{symbol:'list-checks'})}</section>
    </section>`;
  }

  function engine() {
    return `<article class="article engine-article">
      <header class="article-heading"><span class="article-emblem">${icon('mechanism')}</span><h1>${t('engine')}</h1></header>
      ${photoGallery(gallery.x01 ?? [])}
      <section class="reading-card glass"><p class="access-badge">${icon('lock-keyhole')}${t('engineBadge')}</p><p>${t('engineText')}</p></section>
      <div class="next-link">${link(t('backMap'),'/',{symbol:'map',className:'button primary'})}</div>
    </article>`;
  }

  return { home, room, story, asset, roomPage, roomAudio, storiesPage, storyPage, visit, summary, helpPage, settings, engine, offlineCard };
}
