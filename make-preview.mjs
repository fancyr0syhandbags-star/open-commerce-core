import {readFileSync,writeFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('./public/'+f,import.meta.url),'utf8');
const html=read('index.html').replace('<title>Open Commerce｜營運工作室</title>','<title>Open Commerce｜獨立互動示範</title>').replace('<link rel="stylesheet" href="/style.css">','<style>'+read('style.css')+'</style>').replace('<script src="/app.js"></script>','<script>window.OC_DEMO=true;\n'+read('app.js').replace(/<\/script/gi,'<\\/script')+'</script>');
writeFileSync(new URL('./preview.html',import.meta.url),html);
console.log('Wrote preview.html: standalone synthetic data, browser-local storage, no external network.');
