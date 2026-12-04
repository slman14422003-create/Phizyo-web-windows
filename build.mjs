import * as esbuild from 'esbuild';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {lowerCss} from './scripts/css-legacy.mjs';
const pkg=JSON.parse(fs.readFileSync('package.json','utf8'));
// DESKTOP=1 -> Electron build (Chromium 108 / Windows 7+), output in dist-desktop
const DESKTOP=process.env.DESKTOP==='1';
const DIST=process.env.DIST||(DESKTOP?'dist-desktop':'dist');
const JS_T=DESKTOP?'chrome108':'es2022',CSS_T=DESKTOP?'chrome108':'chrome120';
const read=p=>fs.readFileSync(p,'utf8');
const hash=(b,n=8)=>createHash('sha256').update(b).digest('hex').slice(0,n);
const write=(p,d)=>{fs.mkdirSync(path.dirname(path.join(DIST,p)),{recursive:true});fs.writeFileSync(path.join(DIST,p),d)};
const copy=(p)=>{fs.mkdirSync(path.dirname(path.join(DIST,p)),{recursive:true});fs.copyFileSync(p,path.join(DIST,p))};
const walk=d=>fs.existsSync(d)?fs.readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(d,e.name)):[path.join(d,e.name)]):[];
fs.rmSync(DIST,{recursive:true,force:true});
fs.mkdirSync(DIST,{recursive:true});

const langs=['ar','en','fa','tr'];
const extraLangs=['fr','es','ur'];
const plural=/\.(zero|one|two|few|many|other)$/;
const keysets=langs.map(l=>{const d=JSON.parse(read(`data/i18n/${l}.json`));return {l,d,base:new Set(Object.keys(d).filter(k=>!(plural.test(k)&&k.replace(plural,'') in d)))}});
for(const k of keysets){for(const x of keysets[0].base)if(!k.base.has(x))throw new Error(`i18n ${k.l} missing ${x}`);for(const x of k.base)if(!keysets[0].base.has(x))throw new Error(`i18n ar missing ${x}`)}
for(const k of keysets)write(`data/i18n/${k.l}.json`,JSON.stringify(k.d));
for(const l of extraLangs){const d=JSON.parse(read(`data/i18n/${l}.json`));for(const x of Object.keys(d))if(!keysets[0].base.has(x)&&!plural.test(x))throw new Error(`i18n ${l} unknown ${x}`);write(`data/i18n/${l}.json`,JSON.stringify(d))}

for(const f of walk('data')){if(f.startsWith(path.join('data','i18n')))continue;write(f,f.endsWith('.json')?JSON.stringify(JSON.parse(read(f))):fs.readFileSync(f))}
for(const f of walk('fonts'))copy(f);
for(const f of ['icon-180.png','icon-192.png','icon-512.png','icon-maskable-512.png'])copy(f);
for(const f of walk('screenshots'))copy(f);
if(fs.existsSync('_headers'))copy('_headers');

const html=read('index.html');
const block=n=>{const m=html.match(new RegExp(`<!--build:${n}-->([\\s\\S]*?)<!--/build:${n}-->`));if(!m)throw new Error(n);return m[1]};
const jsList=[...block('js').matchAll(/src="([^"]+)"/g)].map(m=>m[1]);
if(DESKTOP)jsList.unshift('desktop/polyfills.js');
const cssList=[...block('css').matchAll(/href="([^"]+)"/g)].map(m=>m[1]);
if(fs.existsSync('css/fonts.css'))cssList.splice(1,0,'css/fonts.css');

let jsSrc=jsList.map(read).join('\n;\n');
if(DESKTOP){const k="location.protocol==='file:'";if(!jsSrc.includes(k))throw new Error('desktop: SW guard not found');jsSrc=jsSrc.split(k).join(k+"||location.protocol==='app:'")}
const js=esbuild.transformSync(jsSrc,{loader:'js',minify:true,target:JS_T,legalComments:'none'}).code;
const jsName=`assets/app.${hash(js)}.js`;write(jsName,js);
const chunks={};
for(const f of walk('js/lazy')){const n=path.basename(f,'.js');const c=esbuild.transformSync(read(f),{loader:'js',minify:true,target:JS_T,legalComments:'none'}).code;const p=`chunks/${n}.${hash(c)}.js`;write(p,c);chunks[n]=p}
const lowerIf=c=>DESKTOP?lowerCss(c):c;
const css=esbuild.transformSync(lowerIf(cssList.map(read).join('\n')),{loader:'css',minify:true,target:CSS_T,legalComments:'none'}).code;
const cssName=`assets/app.${hash(css)}.css`;write(cssName,css);
write('css/report.css',esbuild.transformSync(lowerIf(read('css/report.css')),{loader:'css',minify:true,target:CSS_T}).code);
const preboot=esbuild.transformSync(read('js/preboot.js'),{loader:'js',minify:true}).code;

let manifest=JSON.parse(read('manifest.webmanifest'));
const shots=walk(path.join(DIST,'screenshots')).filter(f=>f.endsWith('.png')).map(f=>{const b=fs.readFileSync(f),w=b.readUInt32BE(16),h=b.readUInt32BE(20);return {src:'screenshots/'+path.basename(f),sizes:`${w}x${h}`,type:'image/png',form_factor:w>=h?'wide':'narrow',label:'My Phizyo'}});
manifest.screenshots=shots;if(!shots.length)delete manifest.screenshots;
write('manifest.webmanifest',JSON.stringify(manifest));
write('offline.html',read('offline.html'));

const fonts=walk(path.join(DIST,'fonts')).filter(f=>f.endsWith('.woff2')).map(f=>'fonts/'+path.basename(f));
const files=walk(DIST).map(f=>path.relative(DIST,f).split(path.sep).join('/')).filter(f=>!f.startsWith('screenshots/')&&f!=='_headers').sort();
const id=hash(files.map(f=>f+':'+hash(fs.readFileSync(path.join(DIST,f)),16)).join('|'));
const date=new Date().toISOString().slice(0,10);
const BUILD={id,version:pkg.version,date};
write('version.json',JSON.stringify(BUILD));
const headInline=`<script>window.__BUILD=${JSON.stringify(BUILD)};window.__CHUNKS=${JSON.stringify(chunks)};</script><script>${preboot}</script>`+fonts.map(f=>`<link rel="preload" as="font" type="font/woff2" href="${f}" crossorigin>`).join('');
let out=html.replace(/<!--build:head-->[\s\S]*?<!--\/build:head-->/,headInline).replace(/<!--build:css-->[\s\S]*?<!--\/build:css-->/,`<link rel="stylesheet" href="${cssName}">`).replace(/<!--build:js-->[\s\S]*?<!--\/build:js-->/,`<script defer src="${jsName}"></script>`);
const inl=[...out.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+createHash('sha256').update(m[1]).digest('base64')+"'");
out=out.replace("script-src 'self'","script-src 'self' "+inl.join(' '));
write('index.html',out);

const pre=[...files,'index.html'].filter((f,i,a)=>a.indexOf(f)===i&&f!=='sw.js').map(f=>'./'+f);
let sw=read('sw.js');
sw=sw.replace("const BUILD='dev';",`const BUILD='${id}';`).replace('const PRECACHE=[];',`const PRECACHE=${JSON.stringify(pre)};`);
if(!sw.includes(id))throw new Error('sw');
write('sw.js',sw);
console.log(`build ${id} · js ${(js.length/1024).toFixed(1)}KB · css ${(css.length/1024).toFixed(1)}KB · chunks ${Object.keys(chunks).join(',')} · precache ${pre.length} · fonts ${fonts.length} · screenshots ${shots.length}`);
