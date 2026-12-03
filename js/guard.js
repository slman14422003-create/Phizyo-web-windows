(function(){
const LOG=[],MAX=30;let lastToast=0,burst=0,burstAt=0;
const note=(kind,msg)=>{LOG.push({k:kind,m:String(msg||'').slice(0,160),t:Date.now()});if(LOG.length>MAX)LOG.shift();window.__errlog=LOG};
const tell=()=>{const n=Date.now();if(n-lastToast<15000)return;lastToast=n;try{if(typeof toast==='function'&&typeof t==='function')toast(t('err.runtime'))}catch{}};
const benign=m=>/ResizeObserver|AbortError|Script error|Non-Error promise|The operation was aborted|NetworkError|Load failed|Failed to fetch/i.test(m||'');
addEventListener('error',e=>{const m=e&&e.message;note('error',m);if(benign(m))return;const n=Date.now();if(n-burstAt>5000){burstAt=n;burst=0}if(++burst>20)return;tell()});
addEventListener('unhandledrejection',e=>{const r=e&&e.reason,m=r&&r.message||String(r);note('reject',m);if(benign(m)){e.preventDefault();return}tell()});
const GUARDED=new Set(['export','import','clear-data','install-app','check-update','persist-ask','replay-tour']),lastClick=new Map();
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-action]');if(!b||!GUARDED.has(b.dataset.action))return;const k=b.dataset.action,n=Date.now();if(n-(lastClick.get(k)||0)<700){e.stopImmediatePropagation();e.preventDefault();return}lastClick.set(k,n)},true);
const q=[];let idle=false;
window.whenIdle=fn=>{q.push(fn);if(idle)return;idle=true;const run=()=>{idle=false;const d=q.splice(0,q.length);d.forEach(f=>{try{f()}catch(x){note('idle',x&&x.message)}})};('requestIdleCallback'in window)?requestIdleCallback(run,{timeout:1500}):setTimeout(run,200)};
window.safeJSON=(s,d=null)=>{try{return JSON.parse(s)}catch{return d}};
addEventListener('offline',()=>note('net','offline'));
})();
