// Desktop build: bundles the web app for the Electron shell (Chromium 108 = Windows 7 → 11).
//   node build.mjs            -> dist-desktop/   (what electron-builder packs)
// No service worker, no PWA update flow: the installer is the update channel.
import * as esbuild from 'esbuild';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {lowerCss} from './scripts/css-legacy.mjs';

const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
const DIST=process.env.DIST||'dist-desktop';
const JS_T='chrome108',CSS_T='chrome108';
const read=p=>fs.readFileSync(p,'utf8');
const hash=(b,n=8)=>createHash('sha256').update(b).digest('hex').slice(0,n);
const write=(p,d)=>{fs.mkdirSync(path.dirname(path.join(DIST,p)),{recursive:true});fs.writeFileSync(path.join(DIST,p),d)};
const copy=p=>{fs.mkdirSync(path.dirname(path.join(DIST,p)),{recursive:true});fs.copyFileSync(p,path.join(DIST,p))};
const walk=d=>fs.existsSync(d)?fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]):[];
fs.rmSync(DIST,{recursive:true,force:true});
fs.mkdirSync(DIST,{recursive:true});

/* ---- i18n: the four full languages must have identical keys; fr/es/ur are partial overlays on en ---- */
const langs=['ar','en','fa','tr'],extraLangs=['fr','es','ur'];
const plural=/\.(zero|one|two|few|many|other)$/;
const keysets=langs.map(l=>{const d=JSON.parse(read(`data/i18n/${l}.json`));return {l,d,base:new Set(Object.keys(d).filter(k=>!(plural.test(k)&&k.replace(plural,'') in d)))}});
for(const k of keysets){for(const x of keysets[0].base)if(!k.base.has(x))throw new Error(`i18n ${k.l} missing ${x}`);for(const x of k.base)if(!keysets[0].base.has(x))throw new Error(`i18n ar missing ${x}`)}
for(const k of keysets)write(`data/i18n/${k.l}.json`,JSON.stringify(k.d));
for(const l of extraLangs){const d=JSON.parse(read(`data/i18n/${l}.json`));for(const x of Object.keys(d))if(!keysets[0].base.has(x)&&!plural.test(x))throw new Error(`i18n ${l} unknown ${x}`);write(`data/i18n/${l}.json`,JSON.stringify(d))}
for(const f of walk('data')){if(f.startsWith(path.join('data','i18n')))continue;write(f,f.endsWith('.json')?JSON.stringify(JSON.parse(read(f))):fs.readFileSync(f))}
for(const f of walk('fonts'))copy(f);
for(const f of ['icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png','manifest.webmanifest'])copy(f);

/* ---- JS ---- */
const html=read('index.html');
const block=n=>{const m=html.match(new RegExp(`<!--build:${n}-->([\\s\\S]*?)<!--/build:${n}-->`));if(!m)throw new Error('block '+n);return m[1]};
const jsList=['desktop/polyfills.js',...[...block('js').matchAll(/src="([^"]+)"/g)].map(m=>m[1])];
const cssList=[...block('css').matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
const tf=(code,loader)=>esbuild.transformSync(code,{loader,minify:true,target:loader==='css'?CSS_T:JS_T,legalComments:'none'}).code;
const js=tf(jsList.map(read).join('\n;\n'),'js');
const jsName=`assets/app.${hash(js)}.js`;write(jsName,js);
const chunks={};
for(const f of walk('js/lazy')){const n=path.basename(f,'.js');const c=tf(read(f),'js');const p=`chunks/${n}.${hash(c)}.js`;write(p,c);chunks[n]=p}

/* ---- CSS: layered bundle + standalone print sheet (unlayered). light-dark()/color-mix() are lowered for Chromium 108 ---- */
const layerReport=c=>{const page=c.match(/@page\{[^}]*\}/g)||[];return page.join('\n')+'\n@layer components.report{'+c.replace(/@page\{[^}]*\}/g,'')+'}'};
const css=tf(lowerCss(cssList.map(f=>f==='css/report.css'?layerReport(read(f)):read(f)).join('\n')),'css');
const cssName=`assets/app.${hash(css)}.css`;write(cssName,css);
write('css/report.css',tf(lowerCss(read('css/report.css')),'css'));
const preboot=tf(read('js/preboot.js'),'js');

/* ---- index.html ---- */
const files=walk(DIST).map(f=>path.relative(DIST,f).split(path.sep).join('/')).sort();
const id=hash(files.map(f=>f+':'+hash(fs.readFileSync(path.join(DIST,f)),16)).join('|'));
const BUILD={id,version:pkg.version,date:new Date().toISOString().slice(0,10),desktop:true};
write('version.json',JSON.stringify(BUILD));
const headInline=`<script>window.__BUILD=${JSON.stringify(BUILD)};window.__CHUNKS=${JSON.stringify(chunks)};</script><script>${preboot}</script>`;
let out=html.replace(/<!--build:head-->[\s\S]*?<!--\/build:head-->/,headInline).replace(/<!--build:css-->[\s\S]*?<!--\/build:css-->/,`<link rel="stylesheet" href="${cssName}">`).replace(/<!--build:js-->[\s\S]*?<!--\/build:js-->/,`<script defer src="${jsName}"></script>`);
const inl=[...out.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+createHash('sha256').update(m[1]).digest('base64')+"'");
out=out.replace("script-src 'self'","script-src 'self' "+inl.join(' '));
write('index.html',out);
console.log(`desktop build ${id} · v${pkg.version} · js ${(js.length/1024).toFixed(1)}KB · css ${(css.length/1024).toFixed(1)}KB · chunks ${Object.keys(chunks).join(',')}`);
