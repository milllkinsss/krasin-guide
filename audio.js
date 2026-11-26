export function speechChunks(phrases, limit = 220) {
  const result = [];
  for (const phrase of phrases) {
    if (!phrase) continue;
    for (const sentence of phrase.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [phrase]) {
      const words = sentence.trim().split(/\s+/);
      let chunk = '';
      for (const word of words) {
        if (chunk && chunk.length + word.length + 1 > limit) {
          result.push(chunk);
          chunk = '';
        }
        chunk += (chunk ? ' ' : '') + word;
      }
      if (chunk) result.push(chunk);
    }
  }
  return result;
}

export function createAudio(onChange) {
  const synthesis = window.speechSynthesis;
  let mode = 'idle';
  let generation = 0;
  let media;
  let utterance;
  let launchTimer;
  let voices = [];
  const updateVoices = () => { voices = synthesis?.getVoices() ?? []; };
  updateVoices();
  synthesis?.addEventListener('voiceschanged', updateVoices);

  function update(next) {
    if (next === mode) return;
    mode = next;
    onChange();
  }

  function stop(next = 'idle') {
    generation++;
    clearTimeout(launchTimer);
    if (media) {
      media.pause();
      media.removeAttribute('src');
      media.load();
      media = null;
    }
    if (utterance) {
      synthesis.cancel();
      if (synthesis.paused) synthesis.resume();
      utterance = null;
    }
    update(next);
  }

  function waitForStart(token) {
    clearTimeout(launchTimer);
    launchTimer = setTimeout(() => {
      if (generation === token && mode === 'loading') stop('error');
    }, 8000);
  }

  return {
    get mode() { return mode; },
    stop,
    start({ recording, phrases }, language) {
      stop();
      const token = generation;
      if (recording) {
        const source = new URL(recording, document.baseURI);
        if (source.origin !== location.origin) { update('error'); return; }
        media = new Audio(source.href);
        media.addEventListener('playing', () => { if (token === generation) update('playing'); });
        media.addEventListener('ended', () => { if (token === generation) stop('done'); });
        media.addEventListener('error', () => { if (token === generation) stop('error'); });
        update('loading');
        waitForStart(token);
        media.play().catch(() => { if (token === generation) stop('error'); });
        return;
      }
      if (!synthesis || typeof SpeechSynthesisUtterance !== 'function') { update('unavailable'); return; }
      updateVoices();
      const localVoices = voices.filter(voice => voice.localService && voice.lang.toLowerCase().split('-')[0] === language);
      const preferred = language === 'ru' ? ['ru-ru'] : ['en-gb', 'en-us'];
      const voice = preferred.map(lang => localVoices.find(item => item.lang.toLowerCase() === lang)).find(Boolean) ?? localVoices[0];
      if (!voice) { update('no-voice'); return; }
      const chunks = speechChunks(phrases);
      if (!chunks.length) { update('unavailable'); return; }
      let index = 0;
      const speak = () => {
        utterance = new SpeechSynthesisUtterance(chunks[index]);
        utterance.lang = voice.lang;
        utterance.voice = voice;
        utterance.onstart = () => {
          if (generation === token) { clearTimeout(launchTimer); if (mode !== 'paused') update('playing'); }
        };
        utterance.onend = () => {
          if (generation !== token) return;
          index++;
          if (index === chunks.length) stop('done');
          else speak();
        };
        utterance.onerror = () => { if (generation === token) stop('error'); };
        synthesis.speak(utterance);
      };
      update('loading');
      waitForStart(token);
      try { speak(); }
      catch { stop('error'); }
    },
    pause() {
      if (mode !== 'playing') return;
      if (media) media.pause();
      else synthesis?.pause();
      update('paused');
    },
    resume() {
      if (mode !== 'paused') return;
      if (media) {
        const token = generation;
        media.play().catch(() => { if (token === generation) stop('error'); });
      } else {
        synthesis?.resume();
        update('playing');
      }
    },
  };
}
