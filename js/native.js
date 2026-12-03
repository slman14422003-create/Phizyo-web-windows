(function(){
const d=document.documentElement,reduce=()=>d.dataset.motion==='reduce'||(d.dataset.motion!=='full'&&matchMedia('(prefers-reduced-motion:reduce)').matches);
const buzz=ms=>{if(reduce()||!navigator.vibrate)return;try{navigator.vibrate(ms)}catch{}};
const HAPTIC='.btn,.tb-btn,.fnav-item,.fab,.hm-tile,.seg button,.swatch,.am-item,.sheet-item,.tab,.toast-btn,.pg-save';
document.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;const b=e.target.closest&&e.target.closest(HAPTIC);if(b&&!b.disabled)buzz(6)},{passive:true});
document.addEventListener('contextmenu',e=>{if(e.pointerType==='touch'&&e.target.closest&&e.target.closest('button,.fnav,.topbar,.hm-tile'))e.preventDefault()});
const setVH=()=>d.style.setProperty('--vh',innerHeight*.01+'px');setVH();addEventListener('resize',setVH,{passive:true});addEventListener('orientationchange',setVH);
let sy=0,ticking=false;const top=document.getElementById('topbar');
addEventListener('scroll',()=>{if(ticking)return;ticking=true;requestAnimationFrame(()=>{ticking=false;const y=scrollY;if(top)top.classList.toggle('is-stuck',y>6);sy=y})},{passive:true});
addEventListener('pageshow',e=>{if(e.persisted)d.classList.remove('is-leaving')});
document.addEventListener('visibilitychange',()=>d.classList.toggle('is-paused',document.visibilityState==='hidden'));
})();
