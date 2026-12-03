const iosNeedsInstall=()=>isIos()&&!isStandalone();
const IOS_LOGO='<path d="M5 25h9l5-12 8 24 6-17 4 5h7" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>';
const iosFit=(s,w)=>Math.min(10,Math.max(6.5,w/(s.length*.56))).toFixed(1);
function iosArtHTML(){
const row=(y,w)=>`<rect x="30" y="${y}" width="${w}" height="8" rx="4" class="ia-mute"/>`;
const tool=(x,d)=>`<path d="${d}" class="ia-ico"/>`;
return `<svg class="ia-svg" viewBox="0 0 220 400" role="img" aria-hidden="true" focusable="false">
<defs><linearGradient id="iaG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F0B497"/><stop offset="1" stop-color="#D9825F"/></linearGradient></defs>
<rect x="8" y="4" width="204" height="392" rx="38" class="ia-body"/><rect x="16" y="12" width="188" height="376" rx="31" class="ia-screen"/><rect x="82" y="19" width="56" height="15" rx="7.5" fill="#000"/>
<g class="ia-s ia-s0"><rect x="30" y="52" width="40" height="40" rx="10" fill="url(#iaG)"/><g transform="translate(34 56) scale(.66)">${IOS_LOGO}</g><rect x="78" y="62" width="70" height="9" rx="4.5" class="ia-ink"/><rect x="78" y="78" width="46" height="7" rx="3.5" class="ia-mute"/>${row(116,160)}${row(134,140)}${row(152,150)}${row(170,100)}<rect x="30" y="198" width="160" height="70" rx="14" class="ia-card"/>
<rect x="16" y="326" width="188" height="62" rx="0" class="ia-bar"/><path d="M16 326h188" class="ia-line"/>
${tool(0,'M44 352l-7 6 7 6')}${tool(0,'M72 352l7 6-7 6')}
<circle class="ia-ring" cx="110" cy="358" r="18"/><circle class="ia-ring r2" cx="110" cy="358" r="18"/>
<path class="ia-ico ia-hl" d="M110 347v16M104.5 352.5l5.5-5.5 5.5 5.5M103 357.5h-2.5v11h19v-11H117"/>
${tool(0,'M148 349h14v18l-7-5-7 5z')}<rect x="176" y="349" width="14" height="14" rx="3" class="ia-ico"/>
<circle class="ia-touch" cx="110" cy="372" r="11"/></g>
<g class="ia-s ia-s1"><rect x="16" y="12" width="188" height="376" rx="31" class="ia-dim"/><g class="ia-sheet"><rect x="16" y="100" width="188" height="288" rx="26" class="ia-sheetbg"/><rect x="96" y="108" width="28" height="4" rx="2" class="ia-mute"/>
<rect x="30" y="128" width="160" height="34" rx="12" class="ia-card"/><rect x="42" y="141" width="70" height="8" rx="4" class="ia-mute"/>
<rect x="30" y="170" width="160" height="34" rx="12" class="ia-card"/><rect x="42" y="183" width="90" height="8" rx="4" class="ia-mute"/>
<g class="ia-pick"><rect x="30" y="212" width="160" height="40" rx="12" class="ia-hlrow"/><rect x="40" y="222" width="20" height="20" rx="5" class="ia-ico ia-hl" fill="none"/><path d="M50 227v10M45 232h10" class="ia-ico ia-hl"/><text x="68" y="236" class="ia-t" style="font-size:${iosFit(t('ob.iosAddHome'),114)}px">${esc(t('ob.iosAddHome'))}</text></g>
<rect x="30" y="260" width="160" height="34" rx="12" class="ia-card"/><rect x="42" y="273" width="60" height="8" rx="4" class="ia-mute"/>
<circle class="ia-touch t2" cx="150" cy="240" r="11"/></g></g>
<g class="ia-s ia-s2"><rect x="16" y="12" width="188" height="376" rx="31" class="ia-dim"/><g class="ia-sheet s2"><rect x="16" y="44" width="188" height="344" rx="26" class="ia-sheetbg"/>
<rect x="28" y="62" width="40" height="8" rx="4" class="ia-mute"/><rect x="78" y="62" width="56" height="8" rx="4" class="ia-ink" opacity=".7"/>
<g class="ia-addbtn"><rect x="146" y="54" width="46" height="24" rx="12" class="ia-hlrow"/><text x="169" y="70" class="ia-t c ia-acc">${esc(t('ob.iosAdd'))}</text></g>
<rect x="28" y="96" width="164" height="76" rx="14" class="ia-card"/><rect x="40" y="108" width="52" height="52" rx="13" fill="url(#iaG)"/><g transform="translate(44 112) scale(.9)">${IOS_LOGO}</g><text x="102" y="138" class="ia-t">My Phizyo</text>
<rect x="28" y="184" width="164" height="22" rx="8" class="ia-card"/><rect x="40" y="192" width="90" height="6" rx="3" class="ia-mute"/>
<circle class="ia-touch t3" cx="169" cy="66" r="11"/></g></g>
<g class="ia-s ia-s3"><rect x="16" y="12" width="188" height="376" rx="31" class="ia-wall"/>
${[0,1,2,3].map(r=>[0,1,2,3].map(c=>(r===1&&c===2)?'':`<rect x="${32+c*42}" y="${60+r*64}" width="34" height="34" rx="9" class="ia-slot"/>`).join('')).join('')}
<g class="ia-newapp"><rect x="116" y="124" width="34" height="34" rx="9" fill="url(#iaG)"/><g transform="translate(118.5 126.5) scale(.6)">${IOS_LOGO}</g><circle cx="133" cy="141" r="26" class="ia-glow"/></g>
<rect x="28" y="326" width="164" height="50" rx="22" class="ia-dock"/></g></svg>`}
function iosInstallHTML(){
const steps=['ob.ios1','ob.ios2','ob.ios3','ob.ios4'];
return `<h2 class="ob-title" id="obTitle" tabindex="-1">${t('ob.iosT')}</h2><p class="ob-sub">${t('ob.iosS')}</p><div class="ob-ios" data-s="0"><div class="ia-stage" aria-hidden="true">${iosArtHTML()}</div><div class="ia-side"><ol class="ia-steps">${steps.map((k,i)=>`<li><button type="button" class="ia-step${i===0?' on':''}" data-ios-s="${i}"><span class="ia-n">${fmtN(i+1)}</span><span>${t(k)}</span></button></li>`).join('')}</ol><p class="ia-note"><b>${t('ob.iosWhy')}</b> ${t('ob.iosNote')}</p></div></div>`}
