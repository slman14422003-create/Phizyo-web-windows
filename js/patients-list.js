const filtersActive=()=>plSort!=='next'||plBal!=='all'||plAppt!=='all';
function patientsView(){
let list=listItems('patients');
if(plBal==='dues')list=list.filter(p=>patientTotals(p).balance>0.005);else if(plBal==='clear')list=list.filter(p=>patientTotals(p).balance<=0.005);
if(plAppt!=='all'){const d1=dayAt(1),d7=dayAt(7);list=list.filter(p=>{const n=nextTime(p);return plAppt==='today'?n<d1:plAppt==='week'?n<d7:n===Infinity})}
const byName=(a,b)=>String(a.name||'').localeCompare(String(b.name||''),loc());
const cmp={recent:(a,b)=>(b.createdAt||0)-(a.createdAt||0),name:byName,dues:(a,b)=>patientTotals(b).balance-patientTotals(a).balance||byName(a,b),next:(a,b)=>{const x=nextTime(a),y=nextTime(b);return x===y?byName(a,b):x===Infinity?1:y===Infinity?-1:x-y}};
return [...list].sort(cmp[plSort]||cmp.recent)}
function patientFilters(){
const sel=(id,label,cur,opts)=>`<div class="field"><label for="${id}">${label}</label><select id="${id}">${opts.map(([v,k])=>`<option value="${v}" ${cur===v?'selected':''}>${t(k)}</option>`).join('')}</select></div>`;
return `<div class="sheet-filters">${sel('plSort',t('pl.sort'),plSort,[['recent','pl.sortRecent'],['name','pl.sortName'],['dues','pl.sortDues'],['next','pl.sortNext']])}${sel('plBal',t('th.balance'),plBal,[['all','pl.all'],['dues','pl.dues'],['clear','pl.clear']])}${sel('plAppt',t('pl.fAppt'),plAppt,[['all','pl.all'],['today','pl.apptToday'],['week','pl.apptWeek'],['none','pl.apptNone']])}<button type="button" class="btn ghost small" data-action="pl-reset">${t('pl.reset')}</button></div>`}
function openFilterSheet(){openModal(t('pl.filter'),patientFilters(),{sheet:true,hideOk:true,focus:'#plSort'})}
function plReset(){plSort='next';plBal='all';plAppt='all';[['plSort',plSort],['plBal',plBal],['plAppt',plAppt]].forEach(([id,v])=>{const s=document.getElementById(id);if(s)s.value=v});updateResults()}
function nextLabel(p){const n=nextTime(p);if(n===Infinity)return '';const d=new Date(n),a=Number(p.nextAppointment),timed=(a&&a>=startOfToday().getTime()&&n===a)||hasTime(p),day=d.toLocaleDateString(loc(),{weekday:'short',day:'numeric',month:'short'});return timed?day+' · '+fmtTime(d):day}
function patientRow(p){const tt=patientTotals(p),owes=tt.balance>0.005,sub=p.diagnosis?esc(p.diagnosis):esc(nextLabel(p)),ph=normPhone(p.phone),call=/^\+?\d{5,20}$/.test(ph),vt=vtPatient===p.id&&!!document.startViewTransition;
return `<div class="pr-wrap" style="--n:${call?2:1}"><div class="pr-actions">${call?`<a class="pr-act call" href="tel:${ph}" tabindex="0" aria-label="${esc(t('pl.swipeCall')+': '+p.name)}">${ico('phone',20)}<span>${t('pl.swipeCall')}</span></a>`:''}<button type="button" class="pr-act del" data-quick-del="${p.id}" aria-label="${esc(t('delete')+': '+p.name)}">${ico('trash',20)}<span>${t('delete')}</span></button></div><div class="pr-row" data-open-patient="${p.id}" tabindex="0" role="button"><div class="pr-main"><div class="pr-name"${vt?' data-vt style="view-transition-name:pt-name"':''}>${esc(p.name)}</div>${sub?`<div class="pr-sub">${sub}</div>`:''}</div>${owes?`<div class="pr-bal">${money(tt.balance)}</div>`:''}</div></div>`}
function quickDeletePatient(id){const p=db.patients.find(x=>x.id===id);if(!p)return;let r;undoable(t('del.patient.done'),()=>{r=removeItem(db.patients,id)},()=>restoreItem(r))}
const swipe=(()=>{let st=null,openRow=null,suppress=0;const sgn=()=>LANGS[lang].dir==='rtl'?1:-1,trayW=row=>row.parentNode.querySelector('.pr-actions').offsetWidth;
const setX=(row,a,anim)=>{row.style.transition=anim?'transform .18s ease-out':'none';row.style.transform=a?`translateX(${sgn()*a}px)`:''};
const close=()=>{if(openRow){setX(openRow,0,true);openRow.parentNode.classList.remove('is-open');openRow=null}};
document.addEventListener('pointerdown',e=>{const row=e.target.closest&&e.target.closest('.pr-row');if(openRow&&row!==openRow&&!e.target.closest('.pr-actions'))close();if(!row||selMode||e.pointerType==='mouse'||e.button>0)return;st={row,x:e.clientX,y:e.clientY,t:e.timeStamp,a0:row===openRow?trayW(row):0,a:0,lock:false,id:e.pointerId}});
document.addEventListener('pointermove',e=>{if(!st||e.pointerId!==st.id)return;const dx=e.clientX-st.x,dy=e.clientY-st.y;if(!st.lock){if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){st=null;return}if(Math.abs(dx)>8&&Math.abs(dx)>Math.abs(dy)*1.4){st.lock=true;try{st.row.setPointerCapture(e.pointerId)}catch{}}else return}
const w=trayW(st.row);st.a=Math.max(0,Math.min(w*1.12,st.a0+dx*sgn()));setX(st.row,st.a,false)});
const end=e=>{if(!st||e.pointerId!==st.id)return;const s=st;st=null;if(!s.lock)return;suppress=e.timeStamp+350;const w=trayW(s.row),v=(s.a-s.a0)/Math.max(1,e.timeStamp-s.t);if(s.a>w*.45||v>.5){if(openRow&&openRow!==s.row)close();openRow=s.row;setX(s.row,w,true);s.row.parentNode.classList.add('is-open')}else{if(openRow===s.row)openRow=null;setX(s.row,0,true);s.row.parentNode.classList.remove('is-open')}};
document.addEventListener('pointerup',end);document.addEventListener('pointercancel',end);
document.addEventListener('click',e=>{if(suppress&&e.timeStamp<suppress){e.stopPropagation();e.preventDefault();return}const row=e.target.closest&&e.target.closest('.pr-row');if(openRow&&row===openRow){close();e.stopPropagation();e.preventDefault();return}if(openRow&&e.target.closest('.pr-act'))close()},true);
return {close}})();
