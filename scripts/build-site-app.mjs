import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url)),out=resolve(root,'site/app');
const assets=['style.css','app.js','vendor/tokens.css','vendor/components.css','vendor/fonts/IBMPlexMono-Light.ttf','vendor/fonts/OFL.txt','skills/one-last-fix/scripts/gif.js','skills/one-last-fix/scripts/renderer.js','SECURITY.md','LICENSE.md','NOTICE.md'];
mkdirSync(out,{recursive:true});
for(const name of assets){const to=resolve(out,name);mkdirSync(dirname(to),{recursive:true});copyFileSync(resolve(root,name),to);}
const html=readFileSync(resolve(root,'index.html'),'utf8').replace('<html lang="en">','<html lang="en" class="theme-bento">');
writeFileSync(resolve(out,'index.html'),html);
console.log('Copied the exact local editor assets; no server or account integration is included.');
