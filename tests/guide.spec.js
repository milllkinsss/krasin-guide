import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const bridgePhotos = ['r07-chart-desk','r07-wheelhouse'];
const title = page => page.getByRole('heading',{level:1});
const open = (page,path='/') => page.goto('/krasin-guide/#' + path);
const room = (page,id) => page.locator('[data-room="' + id + '"]');
const action = (page,name) => page.locator('[data-action="' + name + '"]');
const nav = page => page.getByRole('navigation').first();
const modal = page => page.locator('dialog');

test('eight room links, list mode, browser back, direct links, catalog and related routes', async ({page}) => {
  const errors = [];
  page.on('pageerror',error => errors.push(error.message));
  await open(page);
  await expect(title(page)).toHaveText('Осмотрите «Красин»');
  await expect(page.locator('.station')).toHaveCount(8);
  const titles = ['Выставочный зал у входа','Страницы истории','Мемориальные каюты экипажа','Кают-компания','Каюта капитана','Каюта начальника экспедиции','Штурманская и рулевая рубки','Радиорубка'];
  for (let i=1;i<=8;i++) {
    await room(page,'r0' + i).click();
    await expect(title(page)).toHaveText(titles[i-1]);
    await expect(page.locator('.article-intro')).not.toBeEmpty();
    if ([3,6].includes(i)) await expect(page.locator('.related')).toHaveCount(0);
    await page.goBack();
    await expect(title(page)).toHaveText('Осмотрите «Красин»');
  }
  await page.getByRole('button',{name:'Список',exact:true}).click();
  await expect(page.locator('.stop-teaser')).toHaveCount(8);
  await page.reload();
  await expect(page.locator('.room-tile.list')).toHaveCount(8);
  await nav(page).getByRole('link',{name:'Истории',exact:true}).click();
  await expect(page.locator('.story-card')).toHaveCount(4);
  for (let i=1;i<=4;i++) {
    await page.locator('.story-card').nth(i-1).click();
    await expect(page.locator('.story-prose p')).toHaveCount(3);
    await page.locator('summary').filter({hasText:'Источник'}).click();
    await expect(page.locator('.disclosure[open] p')).not.toBeEmpty();
    await expect(page.locator('.related a')).toHaveCount(2);
    await page.goBack();
    await expect(page.locator('.story-card')).toHaveCount(4);
  }
  await open(page,'/stories/h03');
  await page.locator('.related a').first().click();
  await expect(title(page)).toHaveText('Каюта капитана');
  await page.locator('.back-button').click();
  await expect(title(page)).toHaveText('Семья капитана в рейсе');
  await open(page,'/stories/h05');
  await expect(title(page)).toContainText('Такой страницы нет');
  await open(page,'/stories/h06');
  await expect(title(page)).toContainText('Такой страницы нет');
  expect(errors).toEqual([]);
});

test('manual location, independent marks, R07, summary and reset', async ({page}) => {
  await open(page);
  await page.getByRole('button',{name:'Где я?'}).click();
  await modal(page).getByRole('radio',{name:'Каюта капитана'}).check();
  await page.keyboard.press('Escape');
  await expect(modal(page)).not.toBeVisible();
  await expect(room(page,'r05')).not.toHaveClass(/is-selected/);
  await expect(page.getByRole('button',{name:'Где я?'})).toBeFocused();
  await page.getByRole('button',{name:'Где я?'}).click();
  await modal(page).getByRole('radio',{name:'Каюта капитана'}).check();
  await modal(page).getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect(room(page,'r05')).toHaveClass(/is-selected/);
  await expect(page.getByText('Осмотрено 0 из 8',{exact:true})).toBeVisible();
  for (const id of ['r04','r05','r07']) {
    await room(page,id).click();
    if (id === 'r07') {
      await expect(page.locator('.photo-r07-chart-desk')).toBeVisible();
      await page.getByRole('button',{name:'Рулевая рубка',exact:true}).click();
      await expect(page.locator('.photo-r07-wheelhouse')).toBeVisible();
    }
    await action(page,'mark').click();
    if (id === 'r07') {
      await page.getByRole('button',{name:'Штурманская рубка',exact:true}).click();
      await expect(action(page,'mark')).toHaveAttribute('aria-pressed','true');
    }
    await page.goBack();
  }
  await expect(room(page,'r05')).toContainText('Осмотрено');
  await expect(room(page,'r05')).toContainText('Я здесь');
  await page.getByText('Осмотрено 3 из 8',{exact:true}).click();
  await page.getByRole('button',{name:'Ещё не осмотрено'}).click();
  await expect(page.locator('.room-tile')).toHaveCount(5);
  await page.getByRole('link',{name:'Подвести итог'}).click();
  await expect(page.getByRole('heading',{name:'Уже отмечено'})).toBeVisible();
  await page.getByRole('button',{name:'Продолжить осмотр'}).click();
  await expect(title(page)).toHaveText('Выставочный зал у входа');
  await page.getByRole('link',{name:'Настройки'}).click();
  await page.getByRole('button',{name:'Крупный'}).click();
  await action(page,'clear-dialog').click();
  await modal(page).getByRole('button',{name:'Оставить отметки'}).click();
  await expect(modal(page)).not.toBeVisible();
  let state = await page.evaluate(() => JSON.parse(localStorage.getItem('krasin-guide-state')));
  expect(state.visitedRoomIds).toHaveLength(3);
  await action(page,'clear-dialog').click();
  await modal(page).getByRole('button',{name:'Очистить',exact:true}).click();
  await expect(modal(page)).not.toBeVisible();
  state = await page.evaluate(() => JSON.parse(localStorage.getItem('krasin-guide-state')));
  expect(state.visitedRoomIds).toHaveLength(0);
  expect(state.textSize).toBe('large');
  expect(state.selectedRoomId).toBe('r05');
  await page.locator('.back-button').click();
  await expect(title(page)).toHaveText('Выставочный зал у входа');
});

test('all details, glossary, three photos, help, engine and RU/EN', async ({page}) => {
  await open(page,'/rooms/r04');
  await page.locator('summary').filter({hasText:'Почему кресла закреплены?'}).click();
  await expect(page.locator('[data-block="r04.question"]')).toHaveAttribute('open','');
  await page.locator('[data-block="r04.details"] > summary').click();
  const catalogPhoto = page.locator('.photo-r04-wardroom button');
  await catalogPhoto.click();
  await expect(modal(page).getByRole('img')).toHaveAttribute('src',/r04-wardroom-full/);
  await expect.poll(() => modal(page).getByRole('img').evaluate(img => img.naturalWidth)).toBeGreaterThanOrEqual(1600);
  await modal(page).getByRole('button',{name:'Увеличить'}).click();
  await expect(modal(page).getByRole('button',{name:'Уменьшить'})).toBeEnabled();
  await page.keyboard.press('Escape');
  await expect(modal(page)).not.toBeVisible();
  await expect(catalogPhoto).toBeFocused();
  await page.getByRole('button',{name:'EN',exact:true}).click();
  await expect(title(page)).toHaveText('Wardroom');
  await expect(page.locator('[data-block="r04.details"]')).toHaveAttribute('open','');
  await expect(page.locator('[data-block="r04.question"]')).toHaveAttribute('open','');
  await page.locator('.term-list [data-value="radiogram"]').click();
  await expect(modal(page)).toContainText('A device combining a radio receiver and a record player');
  await page.goBack();
  await expect(modal(page)).not.toBeVisible();
  await open(page,'/rooms/r02');
  await page.locator('[data-block="r02.details"] > summary').click();
  for (const block of await page.locator('[data-block^="r02.era"] > summary').all()) await block.click();
  await expect(page.locator('[data-block^="r02.era"][open]')).toHaveCount(3);
  await open(page,'/rooms/r05');
  await page.locator('[data-block="r05.details.work"] > summary').click();
  await page.locator('[data-block="r05.details.captain"] > summary').click();
  await expect(page.locator('[data-block="r05.details.captain"]')).toContainText('In 1928');
  await open(page,'/rooms/r07');
  for (const [index,name] of ['Chart room','Wheelhouse'].entries()) {
    await page.locator('.room-tab-selector').getByRole('button',{name,exact:true}).click();
    await page.locator('.photo-' + bridgePhotos[index] + ' button').click();
    await expect.poll(() => modal(page).getByRole('img').evaluate(img => img.naturalWidth)).toBeGreaterThanOrEqual(1600);
    await page.keyboard.press('Escape');
  }
  await open(page,'/access/engine-room');
  await expect(page.locator('.access-badge')).toContainText('Guided tour only');
  await expect(action(page,'mark')).toHaveCount(0);
  await expect(action(page,'where')).toHaveCount(0);
  await open(page,'/help');
  await expect(page.locator('details')).toHaveCount(6);
  await expect(page.locator('details[open]')).toHaveCount(2);
  await page.getByText('How to listen to the text',{exact:true}).first().click();
  await expect(page.locator('[data-block="help.audio"]')).toHaveAttribute('open','');
});

test('background and width at all requested breakpoints', async ({page}) => {
  await open(page);
  const photoFile = await page.request.get('/krasin-guide/assets/images/krasin-winter.webp');
  expect(photoFile.ok()).toBeTruthy();
  expect((await photoFile.body()).length).toBe(64070);
  await expect(title(page)).toBeVisible({timeout:15000});
  const photoAppearance = await page.locator('#app').evaluate(element => {
    const computed = getComputedStyle(element,'::before');
    return [computed.filter, computed.backgroundImage];
  });
  expect(photoAppearance[0]).toBe('blur(3px)');
  expect(photoAppearance[1]).toContain('krasin-winter.webp');
  for (const width of [320,360,375,390,393,430,768,1024,1440,1600]) {
    await page.setViewportSize({width,height:850});
    const dimensions = await page.evaluate(() => [document.documentElement.scrollWidth,innerWidth]);
    expect(dimensions[0]).toBe(dimensions[1]);
  }
  await page.setViewportSize({width:320,height:750});
  await open(page,'/settings');
  await page.getByRole('button',{name:'Крупный'}).click();
  await open(page,'/rooms/r07');
  await page.getByRole('button',{name:'Рулевая рубка',exact:true}).click();
  await expect(title(page)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await open(page);
  const stops = await page.locator('.station').evaluateAll(items => items.map(item => {
    const {x,y,width,height} = item.getBoundingClientRect(); return {x,y,width,height};
  }));
  expect(stops).toHaveLength(8);
  for (const a of stops) {
    expect(a.height).toBeGreaterThanOrEqual(44);
    for (const b of stops.filter(other => other !== a)) {
      expect(a.x+a.width <= b.x || b.x+b.width <= a.x || a.y+a.height <= b.y || b.y+b.height <= a.y).toBeTruthy();
    }
  }
  await page.goto('/krasin-guide/?background=gradient');
  await expect.poll(() => page.locator('#app').evaluate(el => getComputedStyle(el,'::before').display)).toBe('none');
});

test('save whole offline package, reload with network off and use unseen materials', async ({page,context,browserName,request}) => {
  const dropConnection = browserName === 'webkit';
  if (dropConnection) {
    await request.post('/__test__/connection',{data:'open'});
    await page.goto('/disconnect/');
  } else await open(page);
  await action(page,'offline').click();
  await expect(modal(page)).toContainText('Гид сохранён.',{timeout:22000});
  await modal(page).getByRole('button',{name:'Продолжить осмотр'}).click();
  await expect(modal(page)).not.toBeVisible();
  const cached = await page.evaluate(async () => {
    for (const name of await caches.keys()) {
      const cache = await caches.open(name);
      const response = await cache.match(new URL('assets/images/krasin-winter.webp',location.href));
      if (response) return (await response.arrayBuffer()).byteLength;
    }
    return 0;
  });
  expect(cached).toBe(64070);
  if (dropConnection) {
    // Playwright's WebKit toggle can stop navigation before the Service Worker. Drop
    // the server connection instead and positively verify that the origin is unavailable.
    await request.post('/__test__/connection',{data:'closed'});
    await expect(request.get('/disconnect/',{timeout:3000,maxRetries:0})).rejects.toThrow();
  } else await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(title(page)).toHaveText('Осмотрите «Красин»');
  if (!dropConnection) await expect(page.getByText('Вы без сети. Сохранённый гид доступен.').first()).toBeVisible();
  await expect.poll(() => page.evaluate(async () => {
    const image = new Image();
    image.src = './assets/images/krasin-winter.webp';
    await image.decode();
    return image.naturalWidth;
  })).toBe(1600);
  await room(page,'r07').click();
  await expect.poll(() => page.locator('.photo-r07-chart-desk img').evaluate(img => img.naturalWidth)).toBe(960);
  await page.getByRole('button',{name:'EN',exact:true}).click();
  await page.locator('.term-list [data-value="echo-sounder"]').click();
  await expect(modal(page)).toContainText('return time of a sound signal');
  await page.keyboard.press('Escape');
  await nav(page).getByRole('link',{name:'Stories',exact:true}).click();
  await page.locator('.story-card').last().click();
  await expect(title(page)).toHaveText('Help the others first');
  await expect(page.locator('.story-prose p')).toHaveCount(3);
});

test('failed package update retains old data, successful retry activates new data', async ({page,request,context,browserName}) => {
  test.skip(browserName !== 'chromium','Shared version switch is exercised in Chromium');
  await request.post('/__test__/version',{data:'base'});
  await page.goto('/update/');
  await action(page,'offline').click();
  await expect(modal(page)).toContainText('Гид сохранён.',{timeout:22000});
  await page.keyboard.press('Escape');
  await request.post('/__test__/version',{data:'broken'});
  await page.reload();
  await expect(action(page,'offline')).toHaveText('Обновить гид');
  await action(page,'offline').click();
  await modal(page).getByRole('button',{name:'Обновить гид'}).click();
  await expect(modal(page)).toContainText('Ранее сохранённый комплект доступен.',{timeout:22000});
  await context.setOffline(true);
  await page.reload();
  await expect(title(page)).toHaveText('Осмотрите «Красин»');
  await context.setOffline(false);
  await request.post('/__test__/version',{data:'new'});
  await page.reload();
  await expect(action(page,'offline')).toHaveText('Обновить гид');
  await action(page,'offline').click();
  await modal(page).getByRole('button',{name:'Обновить гид'}).click();
  await expect(modal(page)).toContainText('Новая версия сохранена.',{timeout:22000});
  await modal(page).getByRole('button',{name:'Открыть обновлённый гид'}).click();
  await expect(page.locator('[data-offline-status]')).toHaveText('Гид сохранён');
});

test('no voice and controlled speech lifecycle', async ({page}) => {
  await page.addInitScript(() => {
    let active;
    let voice = false;
    window.krasinSpeech = { enable:() => { voice = true; }, end:() => active?.onend(), chunks:[] };
    class MockSpeech extends EventTarget {
      getVoices() { return voice ? [{localService:true,lang:'ru-RU'},{localService:false,lang:'en-GB'}] : []; }
      speak(utterance) {
        active = utterance;
        window.krasinSpeech.chunks.push(utterance.text);
        setTimeout(() => { if (active === utterance) utterance.onstart(); },0);
      }
      pause() {}
      resume() {}
      cancel() { active = undefined; }
    }
    Object.defineProperty(window,'speechSynthesis',{value:new MockSpeech()});
    Object.defineProperty(window,'SpeechSynthesisUtterance',{value:class { constructor(text){ this.text = text; } }});
  });
  await open(page,'/rooms/r07');
  await action(page,'listen').click();
  await expect(page.locator('#audio-player')).toContainText('не найден локальный голос');
  await page.evaluate(() => window.krasinSpeech.enable());
  await action(page,'listen').click();
  await expect(action(page,'audio-pause')).toBeVisible();
  await action(page,'audio-pause').click();
  await expect(page.locator('#audio-player')).toContainText('На паузе');
  await action(page,'audio-resume').click();
  await expect(action(page,'audio-pause')).toBeVisible();
  await page.getByRole('button',{name:'Рулевая рубка',exact:true}).click();
  await expect(action(page,'listen')).toBeVisible();
  await action(page,'listen').click();
  await expect(action(page,'audio-stop')).toBeVisible();
  await action(page,'audio-stop').click();
  await expect(page.locator('#audio-player')).toContainText('Воспроизведение остановлено');
  await action(page,'listen').click();
  await expect(action(page,'audio-pause')).toBeVisible();
  const utterances = await page.evaluate(() => {
    for (let i=0;i<160;i++) window.krasinSpeech.end();
    return window.krasinSpeech.chunks.join(' ');
  });
  expect(utterances).toContain('переговорные трубы');
  expect(utterances).toContain('Штурвал не управляет всем сразу');
  await expect(page.locator('#audio-player')).toContainText('Прослушивание завершено');
  await action(page,'listen').click();
  await expect(action(page,'audio-pause')).toBeVisible();
  await page.getByRole('button',{name:'EN',exact:true}).click();
  await expect(action(page,'listen')).toBeVisible();
  await action(page,'listen').click();
  await expect(page.locator('#audio-player')).toContainText('No local voice was found');
});

test('eight manual marks stay on the current card, undo and complete summary', async ({page}) => {
  await open(page,'/rooms/r01');
  for (let stop=1;stop<=8;stop++) {
    await expect(page.locator('.room-article')).toHaveAttribute('data-page-room','r0'+stop);
    await action(page,'mark').click();
    await expect(action(page,'mark')).toHaveAttribute('aria-pressed','true');
    await expect(page.locator('.room-article')).toHaveAttribute('data-page-room','r0'+stop);
    if (stop < 8) await page.locator('.next-link a').click();
  }
  await page.locator('.next-link a').click();
  await expect(page.getByText('Осмотрено 8 из 8',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Ещё не осмотрено'}).click();
  await expect(page.locator('.room-tile')).toHaveCount(0);
  await page.getByRole('link',{name:'Подвести итог'}).click();
  await expect(page.locator('.room-tile')).toHaveCount(8);
  await page.getByRole('button',{name:'Продолжить осмотр'}).click();
  await expect(page.locator('.room-tile')).toHaveCount(8);
  await room(page,'r04').click();
  await action(page,'mark').click();
  await page.reload();
  await expect(action(page,'mark')).toHaveAttribute('aria-pressed','false');
});

test('capture key screens on desktop and mobile', async ({page,browserName}) => {
  const directory = process.env.KRASIN_SCREENSHOTS;
  test.skip(browserName !== 'chromium' || !directory,'Screenshot output is enabled through KRASIN_SCREENSHOTS');
  for (const [kind,width,height] of [['mobile',390,844],['desktop',1440,1000]]) {
    await page.setViewportSize({width,height});
    for (const [name,url] of [
      ['home-photo','/krasin-guide/'],['home-gradient','/krasin-guide/?background=gradient'],
      ['wardroom','/krasin-guide/#/rooms/r04'],['captain','/krasin-guide/#/rooms/r05'],['wheelhouses','/krasin-guide/#/rooms/r07'],['story','/krasin-guide/#/stories/h01'],['stories','/krasin-guide/#/stories'],['visit','/krasin-guide/#/visit'],
    ]) {
      await page.goto(url);
      await expect(title(page)).toBeVisible();
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(img => img.decode()));
        const hero = document.querySelector('.atlas');
        if (hero && document.documentElement.dataset.background === 'photo') {
          const image = new Image();
          image.src = './assets/images/krasin-winter.webp';
          await image.decode();
        }
      });
      await page.screenshot({ path:directory + '/' + kind + '-' + name + '.png', animations:'disabled' });
    }
  }
});


test('semantics and measurable contrast in key screens', async ({page,browserName}) => {
  test.skip(browserName !== 'chromium','Accessibility scan is run in Chromium');
  await page.setViewportSize({width:390,height:844});
  for (const route of ['/', '/rooms/r04', '/stories/h01', '/visit', '/settings']) {
    await open(page,route);
    await expect(title(page)).toBeVisible();
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
    expect(violations.map(({ id,nodes }) => [id,nodes.map(node => node.target)])).toEqual([]);
  }
});

test('root-hosted build and solid glass fallback keep controls readable', async ({page}) => {
  // Change the feature query only. This exercises the normal fallback in the sheet.
  const base = await page.request.get('/styles/app.css');
  const style = (await base.text()).replaceAll('backdrop-filter: blur(1px)','unsupported-glass-property: none');
  await page.route('**/styles/app.css', route => route.fulfill({contentType:'text/css',body:style}));
  await page.goto('/');
  await expect(title(page)).toHaveText('Осмотрите «Красин»');
  const fills = await page.locator('.bottom-nav').evaluate(element => {
    const actual = getComputedStyle(element).backgroundImage;
    const solid = getComputedStyle(document.documentElement).getPropertyValue('--glass-solid').trim();
    return [actual,solid];
  });
  expect(fills[0]).toContain('linear-gradient');
  await room(page,'r04').click();
  await expect(title(page)).toHaveText('Кают-компания');
});


test('room cards remain available if the stories file fails to load', async ({page}) => {
  await page.route('**/data/stories.json', route => route.fulfill({status:503,body:''}));
  await open(page,'/rooms/r05');
  await expect(title(page)).toHaveText('Каюта капитана');
  await expect(page.locator('.related')).toHaveCount(0);
  await nav(page).getByRole('link',{name:'Истории',exact:true}).click();
  await expect(page.getByText('Истории не загрузились.')).toBeVisible();
});

test('offline navigation on a host that redirects index.html', async ({page,context,browserName}) => {
  test.skip(browserName !== 'chromium','Chromium tests this host with network emulation');
  await page.goto('/canonical/');
  await action(page,'offline').click();
  await expect(modal(page)).toContainText('Гид сохранён.',{timeout:22000});
  const savedCanonical = await page.evaluate(async () => {
    const name = (await caches.keys()).find(key => key.includes('canonical') && !key.endsWith(':metadata'));
    const cache = await caches.open(name);
    const url = new URL('index.html',location.href);
    const saved = await cache.match(url);
    const legacy = await fetch(new URL('legacy-index',location.href));
    await cache.put(url,legacy.clone());
    return { saved:saved?.redirected, legacy:legacy.redirected };
  });
  expect(savedCanonical).toEqual({saved:false,legacy:true});
  await context.setOffline(true);
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(title(page)).toHaveText('Осмотрите «Красин»');
  await room(page,'r07').click();
  await expect.poll(() => page.locator('.photo-r07-chart-desk img').evaluate(img => img.naturalWidth)).toBe(960);
});

test('gallery assets and individual zoom views survive an offline reload', async ({page,context,browserName}) => {
  test.skip(browserName !== 'chromium','Browser network emulation');
  await open(page);
  const gallery = await page.evaluate(() => fetch('./data/gallery.json').then(response => response.json()));
  await action(page,'offline').click();
  await expect(modal(page)).toContainText('Гид сохранён.',{timeout:30000});
  await page.keyboard.press('Escape');
  await context.setOffline(true);
  await page.reload();
  for (const [id,images] of Object.entries(gallery)) {
    const route = id === 'x01' ? '/access/engine-room' : (id.startsWith('r') ? '/rooms/' : '/stories/') + id;
    await open(page,route);
    for (const image of images) {
      if (image.tab) await page.locator('[data-action="room-tab"][data-value="' + image.tab + '"]').click();
      const figure = page.locator('.museum-gallery .photo-' + image.id);
      await expect(figure.locator('figcaption small, figcaption a')).toHaveCount(0);
      const slide = page.locator('[data-action="slide"][data-value="' + image.id + '"]');
      if (await slide.count()) await slide.click();
      const decoded = await figure.locator('img').evaluate(async element => {await element.decode();return element.naturalWidth});
      expect(decoded).toBeGreaterThan(0);
      await figure.getByRole('button').click();
      await expect(modal(page).locator('.photo-caption small, .photo-caption a')).toHaveCount(0);
      await expect(modal(page).locator('.zoom-photo')).toHaveAttribute('src','./'+image.full);
      expect(await modal(page).locator('img').evaluate(async img=>{await img.decode();return img.naturalWidth})).toBeGreaterThanOrEqual(decoded);
      await page.keyboard.press('Escape');
    }
  }
});

test('GitHub Pages project path resolves direct links and scopes PWA data locally', async ({page}) => {
  const requests = [];
  page.on('request', request => requests.push(new URL(request.url())));
  await page.setViewportSize({width:390, height:844});
  const response = await page.goto('/krasin-guide#/rooms/r02');
  expect(response.status()).toBe(200);
  const project = new URL('/krasin-guide/',response.url());
  await expect(page).toHaveURL(project.href + '#/rooms/r02');
  await expect(title(page)).toHaveText('Страницы истории');
  await expect(page.locator('.photo-r02-exhibition img')).toBeVisible();
  await expect(page.locator('.photo-r02-exhibition-wide')).toHaveCount(0);
  await page.getByRole('button',{name:'EN',exact:true}).click();
  await expect(title(page)).toHaveText('Pages of History');
  await page.reload();
  await expect(title(page)).toHaveText('Pages of History');

  const manifestURL = await page.locator('link[rel=manifest]').evaluate(link => link.href);
  const manifest = await (await page.request.get(manifestURL)).json();
  expect(new URL(manifest.scope,manifestURL).href).toBe(project.href);
  expect(new URL(manifest.start_url,manifestURL).href).toBe(project.href);
  expect(manifest.display).toBe('standalone');
  for (const icon of manifest.icons) {
    const url = new URL(icon.src,manifestURL);
    expect(url.href.startsWith(project.href)).toBeTruthy();
    expect((await page.request.get(url.href)).ok()).toBeTruthy();
  }

  const worker = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return { scope:registration.scope, script:registration.active.scriptURL };
  });
  expect(worker).toEqual({scope:project.href, script:new URL('sw.js',project).href});
  await page.goto(project.href + '#/rooms/r01');
  await expect(title(page)).toBeVisible();
  await expect(page.locator('.museum-gallery')).toHaveCount(0);
  expect((await page.request.get(new URL('rooms/r02',project).href)).status()).toBe(404);
  expect(requests.every(url => url.origin === project.origin &&
    (url.pathname === '/krasin-guide' || url.pathname.startsWith(project.pathname)))).toBeTruthy();
});
