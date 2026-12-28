import {cp,mkdir} from 'node:fs/promises';
await mkdir('dist/server',{recursive:true});
await cp('worker.mjs','dist/server/index.js');
await cp('.openai/hosting.json','dist/.openai/hosting.json');
await cp('drizzle','dist/drizzle',{recursive:true});
