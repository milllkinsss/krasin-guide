import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
process.chdir(root);
const target = 'dist';
const includes = ['index.html','styles','src','data','assets','manifest.webmanifest'];
await rm(target, { recursive:true, force:true });
await mkdir(target);
await writeFile(`${target}/.nojekyll`, "");
for (const path of includes) await cp(path,`${target}/${path}`,{ recursive:true, filter: source => !source.endsWith('/images/originals') && !source.endsWith('src/audio.js') });

async function filesIn(directory) {
  const entries = await readdir(directory,{withFileTypes:true});
  const files = [];
  for (const entry of entries) {
    const path = directory + '/' + entry.name;
    if (entry.isDirectory()) files.push(...await filesIn(path));
    else if (!entry.name.startsWith('.')) files.push(path);
  }
  return files;
}

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const files = (await filesIn(target)).filter(path => !path.endsWith('/sw.js')).map(path => path.slice(target.length + 1)).sort();
const digests = {};
for (const path of files) digests[path] = hash(await readFile(`${target}/${path}`));
const worker = await readFile('sw.js','utf8');
const version = hash(JSON.stringify(digests) + worker).slice(0,16);
await writeFile(`${target}/sw.js`,worker.replace('__BUILD_VERSION__',version));
await writeFile(`${target}/offline-index.json`,JSON.stringify({ version, files, digests },null,2) + '\n');
console.log(`Krasin • ${version} • ${files.length} offline resources • dist/`);
