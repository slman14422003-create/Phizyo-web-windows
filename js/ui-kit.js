

const ICONS={};
function prepareIcons(){for(const k of Object.keys(ICONS))ICONS[k]=ICONS[k].replace(/<(rect|circle|ellipse) /g,'<$1 class="df" ').replace(/<path d="([^"]*)"/g,(m,d)=>/[zZ]/.test(d)?`<path class="df" d="${d}"`:m);}
const ico=(name,size=18)=>`<svg class="i-${name}" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" focusable="false" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]||ICONS.file}</svg>`;
const NAV=[['home','navm.home'],['patients','navm.patients'],['schedule','nav.appts'],['treatment','nav.treatment']];
let lastBadge=-1;
function appBadge(n){if(n===lastBadge)return;lastBadge=n;try{if(!navigator.setAppBadge)return;if(n>0)navigator.setAppBadge(n).catch(()=>{});else if(navigator.clearAppBadge)navigator.clearAppBadge().catch(()=>{})}catch{}}
let fnavSig='';
function navHTML(){const cur=page==='patient-detail'?'patients':page==='program-detail'?'treatment':page;
const act=document.activeElement,host=act&&act.closest&&act.closest('#fnav'),sel=host&&act.dataset.page?`[data-page="${act.dataset.page}"]`:null;
const left=todayLeft();appBadge(left);
const html=NAV.map(([k,l])=>{const badge=k==='home'?left:0,lbl=t(l);return `<button type="button" class="fnav-item${cur===k?' active':''}" data-page="${k}" ${cur===k?'aria-current="page"':''}${badge?` aria-label="${esc(lbl+', '+tn('nav.todayLeft',badge))}"`:''}><span class="fnav-ico">${ico(k,22)}${badge?`<span class="fnav-badge" aria-hidden="true">${badge>99?'99+':badge}</span>`:''}</span><span class="fnav-lbl">${lbl}</span></button>`}).join('');
if(fnavSig!==html){fnavSig=html;$('#fnav').innerHTML=`<div class="fnav-bar">${html}</div>`}
if(sel){const b=host.querySelector(sel);if(b&&b!==document.activeElement)b.focus({preventScroll:true})}}
function acctMenuHTML(){const st=db.settings,last=st.lastBackupAt?t('set.lastBackup')+': '+fmtDate(st.lastBackupAt):t('set.noBackup');
return `<div class="am-list"><button type="button" class="am-item" data-page="settings"><span class="am-ico">${ico('settings',18)}</span><span class="am-main">${t('nav.settings')}</span></button>
<div class="am-item am-row"><span class="am-ico">${ico('globe',18)}</span><label class="am-main" for="amLang">${t('set.language')}</label><select id="amLang">${Object.entries(LANGS).map(([k,v])=>`<option value="${k}" lang="${k}" ${lang===k?'selected':''}>${v.name}</option>`).join('')}</select></div>
<div class="am-item am-col"><div class="am-line"><span class="am-ico">${ico('sun',18)}</span><span class="am-main">${t('set.theme')}</span></div>${segHTML('data-theme-set',st.theme,themeOpts(),t('set.theme'))}</div>
<button type="button" class="am-item" data-action="export"><span class="am-ico">${ico('download',18)}</span><span class="am-main">${t('am.backup')}<small>${esc(last)}</small></span></button>
${installItemHTML()}<button type="button" class="am-item" data-page="guide"><span class="am-ico">${ico('guide',18)}</span><span class="am-main">${t('nav.guide')}</span></button></div>`}
function fillAcctMenu(){const m=$('#acctMenu');if(!m)return;const f=document.activeElement,id=f&&m.contains(f)&&f.id,sel=f&&m.contains(f)&&f.dataset&&(f.dataset.themeSet?`[data-theme-set="${f.dataset.themeSet}"]`:null);m.innerHTML=acctMenuHTML();const n=id?m.querySelector('#'+id):sel?m.querySelector(sel):null;if(n)n.focus({preventScroll:true})}
const initials=s=>(String(s||'?').trim()[0]||'?').toUpperCase();
function colorFor(s){let h=0;for(const c of String(s||''))h=(h*31+c.charCodeAt(0))%360;return `hsl(${h},43%,31%)`}
const avatar=(s,large=false)=>`<div class="person-avatar${large?' large':''}" style="background:${colorFor(s)}">${esc(initials(s))}</div>`;
const empty=(icon,title,desc,b)=>`<div class="empty"><div class="empty-icon" aria-hidden="true">${ico(icon,22)}</div><strong>${title}</strong>${desc?`<p>${desc}</p>`:''}${b?`<div class="empty-actions">${Array.isArray(b)?b.join(''):b}</div>`:''}</div>`;
const skelWrap=inner=>`<div class="skel-wrap" role="status" aria-live="polite"><span class="sr-only">${t('a11y.loading')}</span><div aria-hidden="true">${inner}</div></div>`;
const skelList=(n=4)=>skelWrap(`<div class="skel-list">${Array.from({length:n},()=>`<div class="skel-item"><span class="skel skel-av"></span><div class="skel-col"><span class="skel skel-line w60"></span><span class="skel skel-line w40"></span></div><span class="skel skel-pill"></span></div>`).join('')}</div>`);
const btn=(label,action,style='')=>`<button type="button" class="btn ${style}" data-action="${action}">${label}</button>`;
const patientTotals=p=>{const charged=sum((p.sessions||[]).filter(s=>isDone(s)||s.status==='noshow').map(s=>s.fee)),paid=sum((p.payments||[]).map(x=>x.amount));return {charged,paid,balance:charged-paid}};
function occurrences(from,count){const out=[];for(let i=0;i<count;i++){const d=new Date(from);d.setHours(0,0,0,0);d.setDate(d.getDate()+i);const key=d.toDateString();db.patients.forEach(p=>{const one=p.nextAppointment&&new Date(Number(p.nextAppointment)).toDateString()===key;if(one){out.push({p,date:new Date(Number(p.nextAppointment)),recurring:false,timed:true});return}if(((p.sessionDaysMask||0)>>d.getDay())&1&&schedActive(p,d)){const dt=new Date(d),timed=hasTime(p);if(timed)dt.setHours(Math.floor(p.sessionTimeMin/60),p.sessionTimeMin%60);else dt.setHours(23,59,59);out.push({p,date:dt,recurring:true,timed})}})}return out.sort((a,b)=>a.date-b.date)}
const occTime=x=>x.timed?fmtTime(x.date):t('sched.anytime');
const startOfToday=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const recurTag=()=>`<span class="tag green">${ico('repeat',11)} ${t('sched.recurring')}</span>`;
const dayKey=ms=>localISO(ms).slice(0,10);
const fmtN=n=>new Intl.NumberFormat(loc()).format(n);
const num1=n=>new Intl.NumberFormat(loc(),{maximumFractionDigits:1}).format(n);
const avgOf=a=>{const v=a.filter(x=>x!=null);return v.length?sum(v)/v.length:null};
const fmtAvg=v=>v==null?'—':num1(v);
const r1=v=>Math.round(v*10)/10;
const clinicName=()=>String(db.settings.clinicName||'').trim()||'My Phizyo';
const fileSafe=s=>String(s||'file').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,'-').trim().slice(0,80)||'file';
const dayAt=n=>{const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+n);return d.getTime()};
const isIos=()=>/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
