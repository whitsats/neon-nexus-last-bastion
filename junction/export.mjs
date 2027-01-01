import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { sources } from './render.js';

const { buildSync }=createRequire(import.meta.url)('esbuild');
const root=fileURLToPath(new URL('.',import.meta.url));
const bundle=(file,opts)=>buildSync({absWorkingDir:root,entryPoints:[file],bundle:true,write:false,
  target:'es2022',minify:true,charset:'utf8',...opts}).outputFiles[0].text;
const files={};
for(const [id,path] of Object.entries(sources)) {
  const data=readFileSync(resolve(root,path));
  files[id]=`data:image/${path.endsWith('.svg')?'svg+xml':'png'};base64,${data.toString('base64')}`;
}
const css=bundle('styles.css',{loader:{'.svg':'dataurl','.png':'dataurl'}});
const js=bundle('main.js',{format:'iife',define:{'import.meta.stationArt':JSON.stringify(files)}});
const html=readFileSync(resolve(root,'index.html'),'utf8')
  .replace('<link rel="stylesheet" href="./styles.css">',()=>`<style>${css}</style>`)
  .replace('<script type="module" src="./main.js"></script>',()=>`<script type="module">${js}</script>`);
if(!html.includes('<style>') || !html.includes('<script type="module">')) throw new Error('Missing inline assets');
mkdirSync(resolve(root,'dist'),{recursive:true});
const preview=html.replace('<html lang="zh-CN">','<html lang="zh-CN" data-playtest>');
if(preview===html) throw new Error('Missing playtest marker');
for(const [name,content] of [['道岔试炼',html],['两章试玩',preview]]) {
  const out=resolve(root,'dist',`曙光防线-${name}.html`);
  writeFileSync(out,content);
  console.log(out,Buffer.byteLength(content),'bytes');
}
