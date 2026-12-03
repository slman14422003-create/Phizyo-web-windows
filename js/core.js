let I18N={ar:{},en:{},fa:{},tr:{},fr:{},es:{},ur:{}},REPORT_CSS='';
const EXT_ROWS=g=>(window.PhizyoExt&&window.PhizyoExt.rows?window.PhizyoExt.rows(g):[]);
const KEY='myphizyo.web.v2',LEGACY='phyzio.web.v1',SCHEMA=2,DB_NAME='myphizyo',DB_VERSION=1,UNDO_MS=7000;
const PALETTES=['terracotta','ocean','emerald','violet','rose','graphite'],MOTIONS=['system','on','off'],BUILD=window.__BUILD||{id:'dev',version:'dev',date:''},APP_VERSION=BUILD.id==='dev'?'dev':BUILD.version+' · '+BUILD.id,PREV_MS=600000;
const LANGS={ar:{dir:'rtl',loc:'ar-u-nu-latn',name:'العربية'},en:{dir:'ltr',loc:'en',name:'English'},fa:{dir:'rtl',loc:'fa',name:'فارسی'},tr:{dir:'ltr',loc:'tr',name:'Türkçe'},fr:{dir:'ltr',loc:'fr',name:'Français'},es:{dir:'ltr',loc:'es',name:'Español'},ur:{dir:'rtl',loc:'ur-u-nu-latn',name:'اردو'}};
const PAGES={};
const SESSION_STATUS=['done','cancelled','noshow','postponed'];
const isDone=s=>!s||!s.status||s.status==='done';
const isUndoc=s=>isDone(s)&&!String(s.notes||'').trim()&&!String(s.protocol||'').trim();
const slotMin=()=>Number(db.settings.defaultDuration)>0?Number(db.settings.defaultDuration):45;
const schedEnd=p=>p&&p.sessionStart&&p.sessionWeeks?p.sessionStart+p.sessionWeeks*7*864e5:0;
const schedActive=(p,d)=>{const e=schedEnd(p);if(!e)return true;const x=new Date(d);x.setHours(12,0,0,0);return x.getTime()>=p.sessionStart&&x.getTime()<e};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const uid=()=>Math.random().toString(36).slice(2,9)+Date.now().toString(36);
let lang='ar';
const loc=()=>LANGS[lang].loc;
const t=(k,p)=>{let s=(I18N[lang]&&I18N[lang][k])??I18N.en[k]??I18N.ar[k]??k;if(p)s=s.replace(/\{(\w+)\}/g,(m,n)=>p[n]??'');return s};
const pad=n=>String(n).padStart(2,'0');
const localISO=ms=>{const d=new Date(ms);return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`};
const today=()=>localISO(Date.now()).slice(0,10);
const fmtDate=v=>v?new Date(Number(v)).toLocaleDateString(loc(),{day:'numeric',month:'short',year:'numeric'}):'—';
const fmtTime=d=>d.toLocaleTimeString(loc(),{hour:'numeric',minute:'2-digit'});
const fmtMin=m=>fmtTime(new Date(2000,0,1,Math.floor(m/60),m%60));
const dayName=(i,style='short')=>new Date(2023,0,1+i).toLocaleDateString(loc(),{weekday:style});
const money=n=>'\u2066'+new Intl.NumberFormat(loc(),{maximumFractionDigits:2}).format(Number(n)||0)+'\u2069 '+(db.settings.currency||'€');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sum=a=>a.reduce((n,x)=>n+(Number(x)||0),0);
const AR_MARKS=/[ً-ٰٟۖ-ۭـ̀-ͯ]/g;
const AR_MAP={'ٱ':'ا','ى':'ي','ی':'ي','ې':'ي','ئ':'ي','ؤ':'و','ة':'ه','ہ':'ه','ھ':'ه','ک':'ك','ڪ':'ك','ء':'','ı':'i'};
function norm(s){return String(s??'').replace(/[\u0622\u0623\u0625\u0671]/g,'\u0627').normalize('NFKD').toLowerCase().replace(AR_MARKS,'').replace(/[٠-٩۰-۹]/g,c=>{const n=c.charCodeAt(0);return String(n>=0x6F0?n-0x6F0:n-0x660)}).replace(/[ٱىیېئؤةہھکڪءı]/g,c=>AR_MAP[c]??c).replace(/\s+/g,' ').trim()}
const DAYWORDS=[['احد','sunday','sun','pazar','يكشنبه'],['اثنين','monday','mon','pazartesi','دوشنبه'],['ثلاثاء','tuesday','tue','sali','سهشنبه'],['اربعاء','wednesday','wed','carsamba','چهارشنبه'],['خميس','thursday','thu','persembe','پنجشنبه'],['جمعه','friday','fri','cuma'],['سبت','saturday','sat','cumartesi','شنبه']];
const DAYLOOKUP=DAYWORDS.flatMap((ws,i)=>ws.map(w=>[norm(w),i])).sort((a,b)=>b[0].length-a[0].length);
const dayIndexOf=s=>{const n=norm(s);if(!n)return -1;const h=DAYLOOKUP.find(([w])=>n.includes(w));return h?h[1]:-1};
const parseTime=s=>{const m=norm(s).match(/(\d{1,2})[:.](\d{2})/);if(!m)return null;const h=+m[1],mi=+m[2];return h<24&&mi<60?h*60+mi:null};
const cleanPain=v=>v==null||v===''||Number(v)<0||!Number.isFinite(Number(v))?null:Number(v);
const DAY_SHORT={ar:['ح','ن','ث','ر','خ','ج','س'],fa:['ی','د','س','چ','پ','ج','ش'],en:['Su','Mo','Tu','We','Th','Fr','Sa'],tr:['Pz','Pt','Sa','Ça','Pe','Cu','Ct']};
const dayShort=i=>DAY_SHORT[lang][i];
const weekOrder=()=>lang==='ar'||lang==='fa'?[6,0,1,2,3,4,5]:[1,2,3,4,5,6,0];
const daysOf=p=>[0,1,2,3,4,5,6].filter(i=>((p.sessionDaysMask||0)>>i)&1);
const hasTime=p=>typeof p.sessionTimeMin==='number'&&p.sessionTimeMin>=0&&p.sessionTimeMin<1440;
const GM_SET=['ذكر','male','m','مرد','erkek'].map(norm),GF_SET=['أنثى','female','f','زن','kadin','kadın'].map(norm);
function normGender(g){const s=String(g??'').trim();if(!s)return '';if(s==='male'||s==='female')return s;const n=norm(s);if(GM_SET.includes(n))return 'male';if(GF_SET.includes(n))return 'female';return s}
const genderLabel=g=>g==='male'?t('g.male'):g==='female'?t('g.female'):g||'';
function ageFromBirth(v){if(!v||typeof v!=='string')return null;const d=new Date(v+'T12:00:00');if(Number.isNaN(d.getTime()))return null;const n=new Date();let a=n.getFullYear()-d.getFullYear();const m=n.getMonth()-d.getMonth();if(m<0||(m===0&&n.getDate()<d.getDate()))a--;return a>=0&&a<=130?a:null}
const patientAge=p=>{const a=ageFromBirth(p.birthDate);return a!=null?a:(p.age??'')};
function blank(){return {schemaVersion:SCHEMA,patients:[],cases:[],programs:[],favorites:[],files:[],settings:{theme:'dark',palette:'terracotta',reduceMotion:'system',onboarded:false,lastBackupAt:0,currency:'€',language:'ar',clinicName:'',notifications:false,recentSearches:[],defaultFee:'',defaultDuration:'',remindTemplate:''}}}
function upgradePatient(p){const o={...p};o.id=o.id||uid();['sessions','payments','assignments'].forEach(k=>{if(!Array.isArray(o[k]))o[k]=[]});
if(typeof o.sessionDaysMask!=='number'){let mask=0;const src=Array.isArray(o.sessionDays)?o.sessionDays:typeof o.sessionDays==='string'?o.sessionDays.split(/[،,;]/):[];src.forEach(s=>{const i=dayIndexOf(s);if(i>=0)mask|=1<<i});o.sessionDaysMask=mask}
if(typeof o.sessionTimeMin!=='number')o.sessionTimeMin=parseTime(o.sessionTime);
delete o.sessionDays;delete o.sessionTime;
o.sessions=o.sessions.map(s=>({...s,id:s.id||uid(),status:SESSION_STATUS.includes(s.status)?s.status:'done',painBefore:cleanPain(s.painBefore),painAfter:cleanPain(s.painAfter)}));
o.payments=o.payments.map(x=>({...x,id:x.id||uid()}));return o}
const BAD_KEYS=new Set(['__proto__','constructor','prototype']);
function cleanDeep(v,d=0){if(d>40)return null;if(Array.isArray(v))return v.map(x=>cleanDeep(x,d+1));if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v)){if(BAD_KEYS.has(k))continue;o[k]=cleanDeep(v[k],d+1)}return o}return v}
function cleanSettings(s){const o={...s};if(!['light','dark','system'].includes(o.theme))delete o.theme;if(typeof o.palette!=='string'||!/^[a-z]{3,12}$/.test(o.palette))delete o.palette;if(!['reduce','full','system'].includes(o.reduceMotion))delete o.reduceMotion;if(!LANGS[o.language])delete o.language;['currency','clinicName'].forEach(k=>{if(k in o)o[k]=String(o[k]??'').slice(0,80)});return o}
function migrate(d){const src=d&&typeof d==='object'?cleanDeep(d):{};const v=Number(src.schemaVersion)||0;const base=blank();const o={...base,...src,settings:{...base.settings,...cleanSettings(src.settings&&typeof src.settings==='object'?src.settings:{})}};delete o.exportedAt;delete o.app;
['patients','cases','programs','favorites','files'].forEach(k=>{if(!Array.isArray(o[k]))o[k]=[]});
if(v<2)o.patients=o.patients.map(upgradePatient);
o.cases=o.cases.map(x=>x.id?x:{...x,id:uid()});o.programs=o.programs.map(x=>x.id?x:{...x,id:uid()});
if(!LANGS[o.settings.language])o.settings.language='ar';
if(!Array.isArray(o.settings.recentSearches))o.settings.recentSearches=[];
o.patients.forEach(p=>{const g=normGender(p.gender);if(g!==p.gender)p.gender=g});
if(!PALETTES.includes(o.settings.palette))o.settings.palette='terracotta';
if(!MOTIONS.includes(o.settings.reduceMotion))o.settings.reduceMotion='system';
o.settings.lastBackupAt=Number(o.settings.lastBackupAt)||0;
const hadFlag=!!(src.settings&&typeof src.settings.onboarded==='boolean');
o.settings.onboarded=hadFlag?src.settings.onboarded:(o.patients.length+o.cases.length+o.programs.length+o.files.length>0);
o.schemaVersion=SCHEMA;return o}
let selMode=false,selIds=new Set(),db=blank(),page='home',query='',selectedId=null,detailTab='overview',idb=null,persisted=false,storeMode='idb',filesDb=null,updating=false,calMonth=null,calDay=null,plSort='next',plBal='all',plAppt='all',printState=null,treatTab='protocols',favOnly=false,apView='week',vtPatient=null,progId=null;
const guideCache={};
const CHUNKS=window.__CHUNKS||{},lazyP={},langP={};
function lazy(n){return lazyP[n]||(lazyP[n]=new Promise((res,rej)=>{let tries=0;const go=()=>{const e=document.createElement('script');e.src=CHUNKS[n]||'js/lazy/'+n+'.js';e.onload=()=>res();e.onerror=()=>{e.remove();if(++tries<3)return setTimeout(go,500*tries*tries);delete lazyP[n];rej(new Error(n))};document.head.append(e)};go()}))}
function loadLang(l){return CORE_LANGS.includes(l)?loadOne(l):Promise.all([loadOne(l),loadOne('en')]).then(()=>{})}
const CORE_LANGS=['ar','en','fa','tr'];
function loadOne(l){if(I18N[l]&&Object.keys(I18N[l]).length)return Promise.resolve();return langP[l]||(langP[l]=((window.__lang0&&window.__lang0.l===l&&window.__lang0.p)||Promise.resolve(null)).then(d=>d||fetch('data/i18n/'+l+'.json').then(r=>{if(!r.ok)throw new Error(l);return r.json()})).then(d=>{if(!d)throw new Error(l);I18N[l]=d}).catch(e=>{delete langP[l];throw e}))}
const PR={};
const hasKey=k=>!!I18N[lang]&&k in I18N[lang];
function tn(k,n,p){n=Number(n)||0;const lc=loc();const c=(PR[lc]||(PR[lc]=new Intl.PluralRules(lc))).select(n),key=hasKey(k+'.'+c)?k+'.'+c:hasKey(k+'.other')?k+'.other':k;return t(key,{...p,n:fmtN(n)})}
function idbOpen(){return new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error('none'));let r;try{r=indexedDB.open(DB_NAME,DB_VERSION)}catch(e){return rej(e)}r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv')};r.onsuccess=()=>{r.result.onversionchange=()=>{try{r.result.close()}catch{}idb=null};res(r.result)};r.onerror=()=>rej(r.error);r.onblocked=()=>rej(new Error('blocked'))})}
const idbGet=k=>new Promise((res,rej)=>{const r=idb.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const validRecord=rec=>!!rec&&typeof rec==='object'&&!!rec.data&&typeof rec.data==='object'&&Array.isArray(rec.data.patients)&&Array.isArray(rec.data.cases)&&Array.isArray(rec.data.programs);
const recSize=d=>d.patients.length+d.cases.length+d.programs.length+(Array.isArray(d.files)?d.files.length:0);
function readLegacy(){for(const k of [KEY,LEGACY]){try{const v=JSON.parse(localStorage.getItem(k)||'null');if(v&&typeof v==='object')return v}catch{}}return null}
function idbCommit(rec){return new Promise((res,rej)=>{const tx=idb.transaction('kv','readwrite'),st=tx.objectStore('kv');const g=st.get('main');g.onsuccess=()=>{const cur=g.result,m=st.get('meta');m.onsuccess=()=>{const meta=m.result||{},now=Date.now();if(validRecord(cur)&&(now-(meta.prevAt||0)>PREV_MS||recSize(rec.data)<recSize(cur.data))){st.put(cur,'prev');meta.prevAt=now}st.put(rec,'main');st.put({...meta,lastWrite:rec.savedAt,schema:SCHEMA,build:BUILD.id},'meta')}};tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);tx.onabort=()=>rej(tx.error)})}
function writeNow(){const rec={schemaVersion:SCHEMA,savedAt:Date.now(),data:db};if(idb)return idbCommit(rec);try{localStorage.setItem(KEY,JSON.stringify(db));return Promise.resolve()}catch(e){return Promise.reject(e)}}
let saveTimer=0,chain=Promise.resolve();
function save(){clearTimeout(saveTimer);saveTimer=setTimeout(flushSave,250)}
function flushSave(){clearTimeout(saveTimer);saveTimer=0;chain=chain.then(writeNow).catch(()=>toast(t('err.storage')));return chain}
let recovered=false;
async function initStore(){try{idb=await idbOpen()}catch{idb=null}
if(idb){let rec=null,from='';for(const k of ['main','prev']){try{const r=await idbGet(k);if(validRecord(r)){rec=r;from=k;break}}catch{}}
if(rec){try{db=migrate(rec.data);recovered=from!=='main';if(recovered||(Number(rec.data.schemaVersion)||0)<SCHEMA||Number(rec.schemaVersion)<SCHEMA)await writeNow()}catch{idb=null}}
else{const legacy=readLegacy();try{db=migrate(legacy);await writeNow();const back=await idbGet('main');if(!validRecord(back)||recSize(back.data)!==recSize(db)||back.data.patients.length!==db.patients.length)throw new Error('verify');if(legacy)try{localStorage.setItem('myphizyo.migratedAt',String(Date.now()))}catch{}}catch{idb=null;db=migrate(legacy)}}}
if(!idb){storeMode='ls';db=migrate(readLegacy())}
if(navigator.storage){try{persisted=!!(navigator.storage.persisted&&await navigator.storage.persisted());if(!persisted&&navigator.storage.persist)persisted=!!(await navigator.storage.persist())}catch{}}}
