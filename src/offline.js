export function createOffline(onChange) {
  const isAvailable = 'serviceWorker' in navigator && 'caches' in window && window.isSecureContext;
  let status = { kind:'unsaved', hasSaved:false, online:navigator.onLine, count:0, total:0, reload:false };
  let worker;
  let requestId = 0;

  function update(delta) {
    status = { ...status, ...delta };
    onChange();
  }

  async function send(message, onProgress = () => {}) {
    if (!worker) throw new Error('Service Worker unavailable');
    return new Promise((resolve, reject) => {
      const channel = new MessageChannel();
      let timer;
      const close = () => { clearTimeout(timer); channel.port1.close(); };
      const arm = () => {
        clearTimeout(timer);
        timer = setTimeout(() => { close(); reject(new Error('Offline operation timed out')); }, 45000);
      };
      channel.port1.onmessage = ({ data }) => {
        if (data.type === 'progress') { arm(); onProgress(data); }
        else { close(); resolve(data); }
      };
      arm();
      try { worker.postMessage(message, [channel.port2]); }
      catch (error) { close(); reject(error); }
    });
  }

  let ready;
  async function init() {
    if (!isAvailable) return;
    try {
      const registration = await navigator.serviceWorker.register('./sw.js', { updateViaCache:'none' });
      worker = (await navigator.serviceWorker.ready).active || registration.active;
      await check();
    } catch { update({ kind:'error' }); }
  }

  async function check() {
    if (!worker || status.kind === 'saving' || status.reload) return;
    const id = ++requestId;
    try {
      const result = await send({ type:'status' });
      if (requestId === id && status.kind !== 'saving' && !status.reload) update(result);
    } catch { /* Keep the last known status until the next check. */ }
  }

  addEventListener('online', () => { update({ online:true }); void check(); });
  addEventListener('offline', () => update({ online:false }));

  return {
    get status() { return status; },
    init() { ready ??= init(); return ready; },
    async save() {
      if (status.kind === 'saving' || status.reload || !status.online) return;
      requestId++;
      update({ kind:'saving', count:0, total:0 });
      try {
        await (ready ??= init());
        const result = await send({ type:'save' }, data => update({ count:data.count, total:data.total }));
        update(result);
      } catch { update({ kind:'error' }); }
    },
  };
}
