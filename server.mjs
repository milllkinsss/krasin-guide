import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = resolve('dist');
const updatedHelp = ' \n';
const indexJSON = JSON.parse(await readFile(resolve(root,'offline-index.json'),'utf8'));
let update = 'base';
let disconnected = false;
const type = {
  html:'text/html', css:'text/css', js:'text/javascript', svg:'image/svg+xml',
  png:'image/png', webp:'image/webp', json:'application/json', webmanifest:'application/manifest+json',
};
createServer(async (request,response) => {
  const pathname = new URL(request.url,'http://localhost').pathname;
  if (pathname === '/__test__/version' && request.method === 'POST') {
    const chunks = [];
    for await (const part of request) chunks.push(part);
    update = Buffer.concat(chunks).toString();
    response.end('OK');
    return;
  }
  if (pathname === '/__test__/connection' && request.method === 'POST') {
    const chunks = [];
    for await (const part of request) chunks.push(part);
    disconnected = Buffer.concat(chunks).toString() === 'closed';
    response.end('OK');
    return;
  }
  if (pathname === '/krasin-guide') {
    response.writeHead(301,{ Location:'/krasin-guide/' }).end();
    return;
  }
  if (disconnected && pathname.startsWith('/disconnect/')) { request.socket.destroy(); return; }
  if (['/canonical/index.html','/canonical/legacy-index'].includes(pathname)) {
    response.writeHead(307,{ Location:'/canonical/' }).end();
    return;
  }
  const sandbox = pathname.startsWith('/update/');
  const relative = pathname.replace(/^\/(?:krasin-guide\/|update\/|disconnect\/|canonical\/)*/, '') || 'index.html';
  const file = resolve(root,relative);
  if (!file.startsWith(root + '/')) { response.writeHead(404).end(); return; }
  if (sandbox && update === 'broken' && relative === 'assets/images/krasin-winter.webp') {
    response.writeHead(503).end();
    return;
  }
  try {
    let body = await readFile(file);
    if (sandbox && update !== 'base') {
      if (relative === 'data/help.json') body = Buffer.concat([body,Buffer.from(updatedHelp)]);
      if (relative === 'offline-index.json') {
        const hash = input => createHash('sha256').update(input).digest('hex');
        const newHelp = Buffer.concat([await readFile(resolve(root,'data/help.json')),Buffer.from(updatedHelp)]);
        const digests = { ...indexJSON.digests, 'data/help.json':hash(newHelp) };
        const version = hash(JSON.stringify(digests)).slice(0,16);
        body = JSON.stringify({ ...indexJSON, digests, version });
      }
    }
    response.writeHead(200,{
      'Content-Type': type[relative.split('.').at(-1)] ?? 'application/octet-stream',
      'Cache-Control':'no-store',
    }).end(body);
  } catch { response.writeHead(404).end(); }
}).listen(4187,'127.0.0.1');
