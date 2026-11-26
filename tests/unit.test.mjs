import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { normalize, createState, contentVersion } from '../src/state.js';
import { speechChunks } from '../src/audio.js';

const json = async name => JSON.parse(await readFile(new URL('../data/' + name + '.json',import.meta.url)));
test('Legacy, malformed and duplicate state entries are normalized', () => {
  const state = normalize({ visitedRoomIds:['r02','r02','r08','r09',null], selectedRoomId:'unknown', language:'en', homeView:'list' });
  assert.deepEqual(state.visitedRoomIds,['r02','r08']);
  assert.equal(state.selectedRoomId,null);
  assert.equal(state.contentVersion,contentVersion);
  assert.equal(state.language,'en');
  assert.equal(state.homeView,'list');
  assert.deepEqual(normalize(null).visitedRoomIds,[]);
});

test('LocalStorage denial still permits independent location and visit marks', () => {
  const store = createState(() => { throw Error('denied'); });
  store.update({language:'en',selectedRoomId:'r04',textSize:'large'});
  assert.equal(store.writable,false);
  assert.deepEqual(store.toggleVisit('r04'),{marked:true,count:1});
  store.update({visitedRoomIds:[]});
  assert.equal(store.value.language,'en');
  assert.equal(store.value.selectedRoomId,'r04');
  assert.equal(store.value.textSize,'large');
});

test('All museum objects and links resolve in both languages', async () => {
  const [rooms,stories,terms,assets] = await Promise.all(['rooms','stories','terms','assets'].map(json));
  assert.equal(rooms.length,8);
  assert.equal(terms.length,16);
  assert.deepEqual(stories.map(story => story.id),['h01','h02','h03','h04']);
  assert.deepEqual(assets,[]);
  const present = (entry,key) => ['ru','en'].every(lang => entry[key][lang].length);
  for (const room of rooms) {
    assert.ok(present(room,'title') && present(room,'shortTitle') && present(room,'teaser'));
    for (const id of room.storyIds) assert.ok(stories.find(item => item.id === id).roomIds.includes(room.id));
    for (const id of room.termIds) assert.ok(terms.some(item => item.id === id));
    for (const id of room.assetIds) assert.ok(assets.some(item => item.id === id));
    for (const content of room.tabs ?? [room]) {
      assert.ok(['intro','observe','rule'].every(key => present(content,key)));
      for (const detail of content.details) {
        assert.ok(present(detail,'title'));
        if (detail.eras) assert.ok(detail.eras.every(era => present(era,'title') && present(era,'text')));
        else assert.ok(present(detail,'text'));
      }
      if (content.question) assert.ok(present(content.question,'label') && present(content.question,'answer'));
    }
  }
  for (const story of stories) {
    assert.ok(story.published);
    assert.ok(['title','person','year','teaser','source'].every(key => present(story,key)));
    assert.ok(['ru','en'].every(lang => story.paragraphs[lang].length === 3 && story.paragraphs[lang].every(Boolean)));
  }
  assert.ok(terms.every(term => present(term,'definition')));
  for (const asset of assets) {
    assert.ok((await stat(asset.image)).size && (await stat(asset.full)).size);
    assert.ok(['caption','alt','credit'].every(key => present(asset,key)));
  }
});

test('Audio chunks preserve the supplied phrases and limit each utterance', () => {
  const input = ['Штурманская рубка','Посмотрите на карту. Найдите, где можно было работать.','Курс: ' + 'направление '.repeat(40).trim()];
  const chunks = speechChunks(input,80);
  assert.equal(chunks.join(' '),input.join(' '));
  assert.ok(chunks.length > input.length);
  assert.ok(chunks.every(chunk => chunk.length <= 80));
});

test('Offline index contains exact deployed bytes including the winter photograph', async () => {
  const pkg = JSON.parse(await readFile('dist/offline-index.json','utf8'));
  assert.ok(pkg.files.includes('assets/images/krasin-winter.webp'));
  assert.ok(pkg.files.includes('data/rooms.json'));
  for (const file of pkg.files) {
    const bytes = await readFile('dist/' + file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),pkg.digests[file]);
  }
});

test('Illustration and photo galleries resolve offline without including acquisition originals', async () => {
  const gallery = await json('gallery');
  const index = await jsonFromBuild();
  assert.equal(Object.values(gallery).flat().length,24);
  assert.ok(index.files.includes('assets/images/krasin-profile.svg'));
  assert.ok(index.files.includes('data/gallery.json'));
  assert.ok(!index.files.some(path => path.includes('/originals/')));
  for (const images of Object.values(gallery)) {
    assert.equal(new Set(images.map(image => image.id)).size, images.length);
    for (const image of images) {
      for (const path of [image.image,image.full]) assert.ok(index.files.includes(path),path);
      for (const field of ['caption','alt']) assert.ok(image[field].ru && image[field].en);
    }
  }
  async function jsonFromBuild() {
    return JSON.parse(await readFile('dist/offline-index.json','utf8'));
  }
});
