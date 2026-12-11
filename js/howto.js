let htN = 0;
const HTK = {
  ios: { title: "ht.ios.title", sub: "ht.ios.sub", pre: "ht.ios.", scenes: ["ios1", "ios2", "ios3", "ios4", "ios5", "ios6"] },
  backup: { title: "ht.bk.title", sub: "ht.bk.sub", pre: "ht.bk.", scenes: ["bk1", "bk2", "bk3", "bk4"] },
  restore: { title: "ht.rs.title", sub: "ht.rs.sub", pre: "ht.rs.", scenes: ["rs1", "rs2", "rs3", "rs4"] }
};
const htI = {
  share: '<path d="M0-8v11M-4-4 0-8l4 4M-6 0h-.5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2H6"/>',
  back: '<path d="M3-6-4 0l7 6"/>',
  fwd: '<path d="M-3-6 4 0l-7 6"/>',
  book: '<path d="M-9-5q4.5-1.5 9 1 4.5-2.5 9-1v11q-4.5-1.5-9 1-4.5-2.5-9-1zM0-4v11"/>',
  tabs: '<path d="M-7-3h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM-4-6h10a2 2 0 0 1 2 2v8"/>',
  plus: '<rect x="-8" y="-8" width="16" height="16" rx="4"/><path d="M0-3.5v7M-3.5 0h7"/>',
  check: '<path d="M-4.5 0.5l3 3 6-7"/>',
  down: '<path d="M0-6v9M-4 0l4 4 4-4M-6 7h12"/>',
  up: '<path d="M0 4v-9M-4-1l4-4 4 4M-6 7h12"/>',
  doc: '<path d="M-6-8h8l5 5v11a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-14a2 2 0 0 1 2-2zM2-8v5h5"/>',
  folder: '<path d="M-8-4a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-12a2 2 0 0 1-2-2z"/>',
  mail: '<rect x="-8" y="-6" width="16" height="12" rx="2.5"/><path d="m-8-4 8 6 8-6"/>',
  chat: '<path d="M-8-4a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3h-5l-4 3.5V5h-1a3 3 0 0 1-3-3z"/>',
  air: '<circle r="2"/><path d="M-4.5-4.5a6.5 6.5 0 0 0 0 9M4.5-4.5a6.5 6.5 0 0 1 0 9M-8-8a11 11 0 0 0 0 16M8-8a11 11 0 0 1 0 16"/>',
  shield: '<path d="M0-10 9-6v6c0 5.5-4 8.5-9 10.5-5-2-9-5-9-10.5v-6z"/><path d="M-4 0l3 3 5-6"/>',
  x: '<path d="M-3-3l6 6M3-3l-6 6"/>',
  lock: '<rect x="-4" y="-1" width="8" height="6" rx="1.5"/><path d="M-2.5-1v-2a2.5 2.5 0 0 1 5 0v2"/>',
  reload: '<path d="M5-3a5.5 5.5 0 1 0 1 4M5-6.5v3.5h-3.5"/>',
  db: '<ellipse cx="0" cy="-5" rx="6" ry="2.5"/><path d="M-6-5v10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-10M-6 0c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5"/>',
  chev: '<path d="m-2-4 4 4-4 4"/>',
  user: '<circle cx="0" cy="-3" r="3.5"/><path d="M-7 8c0-4 3-6 7-6s7 2 7 6"/>'
};
const htIc = (k, x, y, c = "", s = 1) => `<g class="ht-st ${c}" transform="translate(${x} ${y}) scale(${s})">${htI[k]}</g>`;
const htApp = (n, x, y, s) => `<use href="#ha${n}" x="${x}" y="${y}" width="${s}" height="${s}"/>`;
const htTx = (s, x, y, c = "") => `<text class="ht-tx ${c}" x="${x}" y="${y}">${esc(s)}</text>`;
const htGlow = (x, y, w, h, r, c = "ht-glow") => `<rect class="${c}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const htFing = (sx, sy, tx, ty, c = "") => `<g class="ht-fing ${c}" style="--sx:${sx}px;--sy:${sy}px;--tx:${tx}px;--ty:${ty}px"><circle class="ht-f1" r="16"/><circle class="ht-f2" r="8"/></g>`;
const htRip = (x, y, c = "") => `<circle class="ht-rip ${c}" cx="${x}" cy="${y}" r="11"/>`;
const htTap = (sx, sy, tx, ty, late) => htRip(tx, ty, late ? "late" : "") + htFing(sx, sy, tx, ty, late ? "late" : "");
const htCheckBadge = (x, y, r, c = "") => `<g class="ht-c ${c}"><circle class="ht-acc" cx="${x}" cy="${y}" r="${r}"/>${htIc("check", x, y, "ht-sw", r / 10)}</g>`;
const htVars = () => ({ settings: t("nav.settings"), data: t("set.g.data"), export: t("set.export"), import: t("set.import"), restoreBtn: t("ob.restoreBtn"), replace: t("backup.replace"), undo: t("undo") });
const htReduced = () => typeof motionReduced === "function" && motionReduced();
const htWrap = (n, body) => `<svg class="ht-svg" viewBox="0 0 280 340" aria-hidden="true" focusable="false"><defs><linearGradient id="hg${n}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" class="ht-g1"/><stop offset="1" class="ht-g2"/></linearGradient><clipPath id="hc${n}"><rect x="61" y="18" width="158" height="304" rx="24"/></clipPath><symbol id="ha${n}" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="url(#hg${n})"/><path d="M7 26h9l5-12 7 21 5-14 3 5h7" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></symbol></defs><circle class="ht-halo" cx="140" cy="172" r="130"/><circle class="ht-d1" cx="30" cy="70" r="5"/><circle class="ht-d2" cx="252" cy="262" r="7"/><path class="ht-d3" d="M250 52v12M244 58h12"/>${body}</svg>`;
const htPhone = (n, inner) => `<ellipse class="ht-shadow" cx="140" cy="334" rx="72" ry="4.5"/><rect class="ht-body" x="55" y="12" width="170" height="316" rx="30"/><g clip-path="url(#hc${n})"><rect class="ht-scr" x="61" y="18" width="158" height="304"/>${inner}</g><rect class="ht-isl" x="118" y="23" width="44" height="12" rx="6"/><text class="ht-sb" x="86" y="32">9:41</text><g class="ht-bat"><rect x="190" y="26" width="16" height="7" rx="2"/><rect x="207" y="28" width="1.6" height="3" rx=".8"/></g>`;
const htPage = (n, y) => `${htApp(n, 71, y, 22)}<rect class="ht-ink2" x="99" y="${y + 4}" width="52" height="7" rx="3.5"/><rect class="ht-ln" x="99" y="${y + 15}" width="34" height="5" rx="2.5"/>${[0, 1, 2].map((i) => `<rect class="ht-card" x="71" y="${y + 34 + i * 52}" width="138" height="44" rx="10"/><circle class="ht-accs" cx="91" cy="${y + 56 + i * 52}" r="10"/><rect class="ht-ink2" x="108" y="${y + 46 + i * 52}" width="62" height="6" rx="3"/><rect class="ht-ln" x="108" y="${y + 58 + i * 52}" width="84" height="5" rx="2.5"/>`).join("")}`;
const htBar = (hl) => `<rect class="ht-bar" x="61" y="252" width="158" height="70"/><rect class="ht-pill" x="71" y="258" width="138" height="24" rx="12"/>${htIc("lock", 92, 270, "", 0.9)}<rect class="ht-ln2" x="104" y="267" width="62" height="6" rx="3"/>${htIc("reload", 194, 270, "", 0.9)}${hl === "share" ? `<circle class="ht-pulse" cx="140" cy="297" r="15"/>` : ""}${htIc("back", 90, 297)}${htIc("fwd", 115, 297)}${htIc("share", 140, 295, hl === "share" ? "ht-sa" : "")}${htIc("book", 165, 297)}${htIc("tabs", 190, 297)}<rect class="ht-ink2" x="110" y="314" width="60" height="4" rx="2"/>`;
const htSet = (n, mode) => {
  const bk = mode === "bk";
  const body = `<g class="${bk ? "ht-scrl" : ""}"><rect class="ht-card" x="71" y="70" width="138" height="56" rx="12"/>${[0, 1, 2].map((i) => `<circle class="ht-accs" cx="88" cy="${80 + i * 18}" r="6"/><rect class="ht-ink2" x="100" y="${77 + i * 18}" width="${[52, 64, 44][i]}" height="5" rx="2.5"/><rect class="ht-ln" x="176" y="${76 + i * 18}" width="22" height="7" rx="3.5"/>`).join("")}${htTx(t("set.g.data"), 140, 146, "ht-lb ht-at")}<rect class="ht-card" x="71" y="154" width="138" height="96" rx="14"/><rect class="ht-accs" x="81" y="163" width="22" height="22" rx="7"/>${htIc("down", 92, 174, "ht-sa", 0.8)}<rect class="ht-ink2" x="111" y="167" width="60" height="6" rx="3"/><rect class="ht-ln" x="111" y="178" width="40" height="5" rx="2.5"/><rect class="ht-btn" x="81" y="192" width="118" height="22" rx="11"/>${htTx(t("set.export"), 140, 206.5, "ht-on")}<rect class="ht-btn2" x="81" y="220" width="118" height="22" rx="11"/>${htTx(t("set.import"), 140, 234.5)}</g>`;
  const bar = `<rect class="ht-scr" x="61" y="36" width="158" height="30"/>${htTx(t("nav.settings"), 140, 56, "ht-tt")}`;
  return body + bar;
};
const HTS = {
  ios1: (n) => htPhone(n, `${htPage(n, 48)}${htBar("")}${htGlow(71, 258, 138, 24, 12)}`) + `<g class="ht-warn ht-c"><circle class="ht-card2" cx="238" cy="92" r="21"/><g transform="translate(238 92)"><circle class="ht-st ht-sa" r="12"/><g class="ht-needle"><path class="ht-acc" d="M0-9 3.2 0h-6.4z"/><path class="ht-ln2" d="M0 9 3.2 0h-6.4z"/></g></g></g><text class="ht-lb" x="238" y="127">Safari</text>`,
  ios2: (n) => htPhone(n, `${htPage(n, 48)}${htBar("share")}${htTap(198, 214, 140, 297)}`),
  ios3: (n) => htPhone(n, `${htPage(n, 48)}${htBar("")}<rect class="ht-dim" x="61" y="18" width="158" height="304"/><g class="ht-sheetg"><rect class="ht-sheet" x="61" y="100" width="158" height="250" rx="20"/><rect class="ht-grab" x="125" y="106" width="30" height="4" rx="2"/>${htApp(n, 73, 120, 26)}<rect class="ht-ink2" x="106" y="124" width="60" height="7" rx="3.5"/><rect class="ht-ln2" x="106" y="136" width="40" height="5" rx="2.5"/><circle class="ht-ln" cx="203" cy="133" r="8"/>${htIc("x", 203, 133, "", 0.8)}${["#58a6ff", "#43c77a", "#f0b04a", "#ef7e8e"].map((c, i) => `<circle cx="${88 + i * 35}" cy="172" r="12" fill="${c}" opacity=".85"/><rect class="ht-ln" x="${77 + i * 35}" y="190" width="22" height="4" rx="2"/>`).join("")}<g class="ht-lst"><rect class="ht-card" x="71" y="208" width="138" height="150" rx="12"/>${[0, 1, 2].map((i) => `<rect class="ht-ln2" x="82" y="${216 + i * 30}" width="14" height="14" rx="4"/><rect class="ht-ink2" x="104" y="${220 + i * 30}" width="${[64, 50, 72][i]}" height="6" rx="3"/><rect class="ht-ln" x="71" y="${238 + i * 30}" width="138" height="1"/>`).join("")}<rect class="ht-hl" x="72" y="299" width="136" height="29" rx="8"/>${htIc("plus", 90, 313, "ht-sa", 0.9)}${htTx(t("ht.l.addHome"), 152, 316, "ht-at")}${htGlow(71, 298, 138, 30, 10)}</g></g>${htFing(140, 306, 140, 246, "swipe")}${htRip(150, 257, "late")}${htFing(196, 214, 150, 257, "late")}`),
  ios4: (n) => htPhone(n, `${htPage(n, 48)}<rect class="ht-dim" x="61" y="18" width="158" height="304"/><g class="ht-sheetg"><rect class="ht-sheet" x="61" y="56" width="158" height="290" rx="20"/>${htTx(t("cancel"), 94, 81, "ht-mt")}<rect class="ht-accs" x="166" y="66" width="46" height="21" rx="10.5"/>${htTx(t("ht.l.add"), 189, 80.5, "ht-at")}${htGlow(166, 66, 46, 21, 10.5)}<rect class="ht-card" x="71" y="102" width="138" height="66" rx="12"/>${htApp(n, 81, 114, 42)}<text class="ht-tx ht-tt" x="164" y="132">My Phizyo</text><rect class="ht-ln" x="132" y="139" width="64" height="1.2"/><rect class="ht-ln2" x="132" y="147" width="60" height="5" rx="2.5"/><rect class="ht-card" x="71" y="180" width="138" height="52" rx="12"/><rect class="ht-ink2" x="83" y="192" width="90" height="6" rx="3"/><rect class="ht-ln" x="83" y="205" width="112" height="5" rx="2.5"/><rect class="ht-ln" x="83" y="216" width="70" height="5" rx="2.5"/></g>${htTap(150, 230, 189, 76)}`),
  ios5: (n) => {
    const cols = [86, 122, 158, 194], hues = ["#7c8cf8", "#5fd0a5", "#f0b04a", "#ef7e8e", "#58b7e8", "#b18cf2", "#e08a5b", "#6fb3a8", "#9aa7f0", "#e7a1c4", "#7fc87a", "#f2c14e"];
    let k = 0, icons = "";
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      if (r === 2 && c === 1) continue;
      icons += `<rect x="${cols[c] - 14}" y="${52 + r * 46}" width="28" height="28" rx="8" fill="${hues[k++ % 12]}" opacity=".8"/>`;
    }
    const dock = cols.map((x, i) => `<rect x="${x - 13}" y="278" width="26" height="26" rx="8" fill="${hues[(i + 5) % 12]}" opacity=".8"/>`).join("");
    return htPhone(n, `<rect class="ht-hl" x="61" y="18" width="158" height="304"/>${icons}<rect class="ht-slot" x="108" y="144" width="28" height="28" rx="8"/><g class="ht-c ht-popi"><use href="#ha${n}" x="108" y="144" width="28" height="28"/></g><text class="ht-lb ht-ink" x="122" y="186">My Phizyo</text><rect class="ht-card" x="67" y="270" width="146" height="42" rx="16" opacity=".8"/>${dock}<g transform="translate(122 158)"><path class="ht-spark" d="M0-24v-8M0 24v8M-24 0h-8M24 0h8M-17-17l-5-5M17-17l5-5M-17 17l-5 5M17 17l5 5"/></g><rect class="ht-open" x="61" y="18" width="158" height="304" rx="24"/>${htTap(176, 230, 122, 158)}`);
  },
  ios6: (n) => `<circle class="ht-halo" cx="140" cy="170" r="120"/><g class="ht-warn ht-c"><circle class="ht-accs" cx="140" cy="62" r="20"/><circle class="ht-st ht-sa" cx="140" cy="62" r="20"/><text class="ht-tx ht-tt ht-at" x="140" y="68" style="font-size:18px">!</text></g><rect class="ht-card" x="20" y="108" width="92" height="124" rx="18"/><circle class="ht-card2" cx="66" cy="148" r="20"/><g transform="translate(66 148)"><circle class="ht-st ht-sa" r="12"/><g class="ht-needle"><path class="ht-acc" d="M0-9 3.2 0h-6.4z"/><path class="ht-ln2" d="M0 9 3.2 0h-6.4z"/></g></g><text class="ht-lb" x="66" y="188">Safari</text><g transform="translate(66 211)">${htIc("db", "0", "0", "ht-sa", 1.1)}</g><rect class="ht-card" x="168" y="108" width="92" height="124" rx="18"/>${htApp(n, 196, 128, 40)}<text class="ht-lb" x="214" y="188">My Phizyo</text><g transform="translate(214 211)" class="ht-fillb">${htIc("db", "0", "0", "ht-sa", 1.1)}</g><path class="ht-dash" d="M120 170H160"/><g class="ht-file"><g transform="translate(106 156)"><rect class="ht-card2" x="-10" y="-13" width="20" height="26" rx="4"/><text class="ht-lb ht-at" x="0" y="3" style="font-size:6px">JSON</text></g></g>${htTx(t("ht.l.backupFile"), 140, 262, "ht-lb")}`,
  bk1: (n) => htPhone(n, `${htSet(n, "bk")}${htGlow(71, 154, 138, 96, 14, "ht-glowL")}${htFing(150, 296, 150, 214, "swipe")}`),
  bk2: (n) => htPhone(n, `${htTx(t("nav.settings"), 140, 56, "ht-tt")}<rect class="ht-card" x="71" y="76" width="138" height="78" rx="14"/><rect class="ht-accs" x="83" y="88" width="24" height="24" rx="8"/>${htIc("down", 95, 100, "ht-sa", 0.85)}<rect class="ht-ink2" x="116" y="91" width="64" height="6" rx="3"/><rect class="ht-ln" x="116" y="103" width="44" height="5" rx="2.5"/><g class="ht-c ht-press"><rect class="ht-btn" x="83" y="120" width="114" height="26" rx="13"/>${htTx(t("set.export"), 140, 137, "ht-on")}</g><circle class="ht-ringbg" cx="140" cy="214" r="26"/><circle class="ht-ring" cx="140" cy="214" r="26"/><g class="ht-c ht-ok"><circle class="ht-acc" cx="140" cy="214" r="21"/>${htIc("check", 140, 214, "ht-sw", 1.6)}</g><g class="ht-fade">${htTx(t("backup.ready"), 140, 262, "ht-tt")}<rect class="ht-card" x="102" y="274" width="76" height="24" rx="9"/>${htIc("doc", 116, 286, "ht-sa", 0.8)}<text class="ht-lb ht-at" x="148" y="289" style="font-size:7.5px">JSON</text></g>${htTap(190, 60, 140, 133)}`),
  bk3: (n) => htPhone(n, `${htPage(n, 48)}<rect class="ht-dim" x="61" y="18" width="158" height="304"/><g class="ht-sheetg"><rect class="ht-sheet" x="61" y="74" width="158" height="270" rx="20"/><rect class="ht-grab" x="125" y="80" width="30" height="4" rx="2"/><rect class="ht-accs" x="73" y="94" width="30" height="30" rx="9"/>${htIc("doc", 88, 109, "ht-sa", 1.15)}<text class="ht-tx ht-tt" x="158" y="105" style="font-size:7.5px">myphizyo-backup.json</text><rect class="ht-ln2" x="113" y="113" width="46" height="5" rx="2.5"/>${[["#58a6ff", "air", "AirDrop"], ["#4c8dff", "mail", t("ht.l.mail")], ["#43c77a", "chat", t("ht.l.msg")]].map((a, i) => `<circle cx="${92 + i * 48}" cy="154" r="14" fill="${a[0]}" opacity=".9"/>${htIc(a[1], 92 + i * 48, 154, "ht-sw", 0.95)}<text class="ht-lb" x="${92 + i * 48}" y="182">${esc(a[2])}</text>`).join("")}<rect class="ht-card" x="71" y="196" width="138" height="96" rx="12"/><rect class="ht-ln2" x="82" y="207" width="14" height="14" rx="4"/><rect class="ht-ink2" x="104" y="211" width="68" height="6" rx="3"/><rect class="ht-ln" x="71" y="228" width="138" height="1"/><rect class="ht-hl" x="72" y="229" width="136" height="31" rx="8"/>${htIc("folder", 90, 244, "ht-sa", 0.95)}${htTx(t("ht.l.saveFiles"), 152, 247, "ht-at")}${htGlow(71, 228, 138, 33, 10)}<rect class="ht-ln" x="71" y="260" width="138" height="1"/><rect class="ht-ln2" x="82" y="271" width="14" height="14" rx="4"/><rect class="ht-ink2" x="104" y="275" width="54" height="6" rx="3"/></g>${htTap(196, 300, 140, 244)}`),
  bk4: (n) => `<circle class="ht-halo" cx="140" cy="170" r="124"/><rect class="ht-card" x="36" y="62" width="208" height="196" rx="20"/>${htTx(t("ht.l.weekly"), 140, 92, "ht-tt")}<rect class="ht-ln" x="56" y="102" width="168" height="1"/>${[0, 1, 2, 3].map((k) => {
    const d = [1, 3, 5, 0][k];
    return [0, 1, 2, 3, 4, 5, 6].map((i) => i === d ? "" : `<circle class="ht-ln" cx="${62 + i * 26}" cy="${126 + k * 30}" r="6"/>`).join("") + `<g class="ht-ck ht-c" style="--i:${k}"><circle class="ht-acc" cx="${62 + d * 26}" cy="${126 + k * 30}" r="10"/>${htIc("check", 62 + d * 26, 126 + k * 30, "ht-sw", 1)}</g>`;
  }).join("")}<rect class="ht-accs" x="68" y="274" width="144" height="28" rx="14"/>${htTx(t("set.lastBackup"), 140, 292, "ht-at")}<g class="ht-shield ht-c"><circle class="ht-card2" cx="238" cy="66" r="21"/>${htIc("shield", 238, 66, "ht-sa", 1.2)}</g>`,
  rs1: (n) => htPhone(n, `${htSet(n, "rs")}${htGlow(81, 220, 118, 22, 11)}${htTap(196, 290, 140, 231)}`),
  rs2: (n) => htPhone(n, `${htPage(n, 48)}<rect class="ht-dim" x="61" y="18" width="158" height="304"/><g class="ht-sheetg"><rect class="ht-sheet" x="61" y="50" width="158" height="300" rx="20"/>${htTx(t("cancel"), 92, 76, "ht-mt")}${htTx(t("ht.l.files"), 140, 76, "ht-tt")}<rect class="ht-pill" x="71" y="88" width="138" height="20" rx="10"/><circle class="ht-ln2" cx="86" cy="98" r="4"/><rect class="ht-ln2" x="96" y="96" width="46" height="4" rx="2"/><rect class="ht-card" x="71" y="120" width="138" height="170" rx="12"/>${[0, 1, 2, 3].map((i) => {
    const y = 120 + i * 42, hi = i === 1;
    return (hi ? `<rect class="ht-hl" x="72" y="${y + 1}" width="136" height="40" rx="8"/>` : "") + htIc("doc", 90, y + 21, hi ? "ht-sa" : "", 1.05) + (hi ? `<text class="ht-tx ht-at" x="150" y="${y + 19}" style="font-size:7px">myphizyo-backup.json</text><rect class="ht-ln2" x="110" y="${y + 27}" width="40" height="4" rx="2"/>` : `<rect class="ht-ink2" x="108" y="${y + 14}" width="${[70, 0, 58, 66][i]}" height="6" rx="3"/><rect class="ht-ln" x="108" y="${y + 26}" width="38" height="4" rx="2"/>`) + (i < 3 ? `<rect class="ht-ln" x="71" y="${y + 42}" width="138" height="1"/>` : "");
  }).join("")}${htGlow(71, 162, 138, 42, 10)}<g class="ht-c ht-okt"><circle class="ht-acc" cx="196" cy="183" r="8"/>${htIc("check", 196, 183, "ht-sw", 0.8)}</g></g>${htTap(196, 300, 140, 184)}`),
  rs3: (n) => htPhone(n, `${htPage(n, 48)}<rect class="ht-dim" x="61" y="18" width="158" height="304"/><g class="ht-sheetg" style="animation-name:ht-pop;transform-box:fill-box;transform-origin:center"><rect class="ht-sheet" x="74" y="112" width="132" height="116" rx="18"/>${htTx(t("backup.confirmTitle"), 140, 138, "ht-tt")}<rect class="ht-ln2" x="90" y="150" width="100" height="5" rx="2.5"/><rect class="ht-ln2" x="98" y="161" width="84" height="5" rx="2.5"/><rect class="ht-btn2" x="84" y="184" width="54" height="26" rx="13"/>${htTx(t("cancel"), 111, 201)}<rect class="ht-btn" x="144" y="184" width="54" height="26" rx="13"/>${htTx(t("backup.replace"), 171, 201, "ht-on")}${htGlow(144, 184, 54, 26, 13)}</g>${htTap(196, 262, 171, 197)}`),
  rs4: (n) => htPhone(n, `${htTx(t("nav.patients"), 140, 56, "ht-tt")}${[0, 1, 2, 3].map((i) => `<g class="ht-row" style="--i:${i}"><rect class="ht-card" x="71" y="${74 + i * 46}" width="138" height="40" rx="12"/><circle cx="92" cy="${94 + i * 46}" r="11" fill="${["#e9a27f", "#7fb7a4", "#8fa6e9", "#d98fb5"][i]}"/>${htIc("user", 92, 94 + i * 46, "ht-sw", 0.8)}<rect class="ht-ink2" x="110" y="${86 + i * 46}" width="${[58, 46, 62, 50][i]}" height="6" rx="3"/><rect class="ht-ln" x="110" y="${98 + i * 46}" width="78" height="5" rx="2.5"/><rect class="ht-accs" x="176" y="${88 + i * 46}" width="24" height="12" rx="6"/></g>`).join("")}<g class="ht-ok2 ht-c"><circle class="ht-acc" cx="198" cy="51" r="11"/>${htIc("check", 198, 51, "ht-sw", 1)}</g><g class="ht-toast"><rect class="ht-toast-bg" x="71" y="274" width="138" height="32" rx="16"/><text class="ht-toast-t" x="124" y="294">${esc(t("backup.restored"))}</text><text class="ht-toast-t" x="188" y="294" style="font-weight:800;text-decoration:underline">${esc(t("undo"))}</text></g>`)
};
function htScene(name) {
  const n = ++htN;
  return htWrap(n, HTS[name](n));
}
function htTexts(kind, i) {
  const k = HTK[kind], v = htVars();
  return { t: t(k.pre + (i + 1) + ".t", v), b: t(k.pre + (i + 1) + ".b", v) };
}
function htHTML(kind, o = {}) {
  return `<div class="ht${kind === "ios" ? " is-demo" : ""}${o.inline ? " is-inline" : ""}" data-kind="${kind}" data-step="0"${o.auto ? ' data-auto="1"' : ""}${o.tabs ? ' data-tabs="1"' : ""}></div>`;
}
function htRender(root) {
  const kind = root.dataset.kind, k = HTK[kind], inline = root.classList.contains("is-inline");
  root.innerHTML = `${inline ? "" : `<p class="ht-sub">${esc(t(k.sub))}</p>`}${root.dataset.tabs ? `<div class="ht-tabs" role="tablist" aria-label="${esc(t("ht.tabs"))}">${["backup", "restore"].map((x) => `<button type="button" class="ht-tab" role="tab" aria-selected="${x === kind}" data-ht="tab:${x}">${esc(t("ht.tab." + x))}</button>`).join("")}</div>` : ""}<div class="ht-stage"><div class="ht-art"></div></div><div class="ht-cap" aria-live="polite"><span class="ht-num" aria-hidden="true"></span><div class="ht-txt"><h3 class="ht-t"></h3><p class="ht-b"></p></div></div><div class="ht-nav" role="group" aria-label="${esc(t("ht.nav"))}"><button type="button" class="ht-arr" data-ht="prev" aria-label="${esc(t("ob.back"))}">${ico("chevr", 18)}</button><div class="ht-dots">${k.scenes.map((_, i) => `<button type="button" class="ht-dot" data-ht="go:${i}" aria-label="${esc(t("ht.of", { n: i + 1, total: k.scenes.length }))}"></button>`).join("")}</div><button type="button" class="ht-arr" data-ht="next" aria-label="${esc(t("ob.next"))}">${ico("chevr", 18)}</button></div>`;
}
function htDraw(root) {
  const kind = root.dataset.kind, k = HTK[kind], i = Number(root.dataset.step) || 0, x = htTexts(kind, i), last = k.scenes.length - 1;
  root.querySelector(".ht-art").innerHTML = htScene(k.scenes[i]);
  root.querySelector(".ht-num").textContent = String(i + 1);
  root.querySelector(".ht-t").textContent = x.t;
  root.querySelector(".ht-b").textContent = x.b;
  root.querySelectorAll(".ht-dot").forEach((d, j) => {
    d.classList.toggle("on", j === i);
    if (j === i) d.setAttribute("aria-current", "step");
    else d.removeAttribute("aria-current");
  });
  root.querySelector("[data-ht=prev]").disabled = i === 0;
  root.querySelector("[data-ht=next]").disabled = i === last;
}
function htGo(root, i) {
  const n = HTK[root.dataset.kind].scenes.length;
  i = Math.max(0, Math.min(n - 1, i));
  if (String(i) === root.dataset.step && root.querySelector(".ht-art svg")) return;
  root.dataset.step = String(i);
  htDraw(root);
}
function htStop(root) {
  clearInterval(root._ht);
  delete root.dataset.auto;
}
function htAuto(root) {
  if (htReduced() || !root.dataset.auto) return;
  clearInterval(root._ht);
  root._ht = setInterval(() => {
    if (!root.isConnected) {
      clearInterval(root._ht);
      return;
    }
    if (document.hidden || document.documentElement.classList.contains("is-paused")) return;
    const n = HTK[root.dataset.kind].scenes.length;
    htGo(root, (Number(root.dataset.step) + 1) % n);
  }, 5400);
}
function htBoot(scope) {
  (scope || document).querySelectorAll(".ht:not([data-ready])").forEach((r) => {
    r.dataset.ready = "1";
    if (r.dataset.kind === "ios") {
      idmMount(r);
      return;
    }
    htRender(r);
    htDraw(r);
    htAuto(r);
  });
}
function htArt(name) {
  return `<div class="ob-art"><div class="ht-art">${htScene(name)}</div></div>`;
}
function openHowto(kind) {
  const k = HTK[kind] ? kind : "ios";
  openModal(t(HTK[k].title), htHTML(k, { tabs: k !== "ios" }), { hideOk: true, sheet: true });
  htBoot($("#modalRoot"));
}
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest("[data-ht]");
  if (!b) return;
  const root = b.closest(".ht");
  if (!root || b.disabled) return;
  htStop(root);
  const p = b.dataset.ht.split(":"), a = p[0], v = p[1], i = Number(root.dataset.step) || 0;
  if (a === "prev") htGo(root, i - 1);
  else if (a === "next") htGo(root, i + 1);
  else if (a === "go") htGo(root, Number(v));
  else if (a === "tab" && v !== root.dataset.kind) {
    root.dataset.kind = v;
    root.dataset.step = "0";
    htRender(root);
    htDraw(root);
    const m = root.closest("dialog"), ti = m && m.querySelector(".modal-title");
    if (ti) ti.textContent = t(HTK[v].title);
    const tb = root.querySelector(".ht-tab[aria-selected=true]");
    if (tb) tb.focus({ preventScroll: true });
  }
});
document.addEventListener("pointerdown", (e) => {
  const s = e.target.closest && e.target.closest(".ht-stage");
  if (s) s._x = e.clientX;
}, { passive: true });
document.addEventListener("pointerup", (e) => {
  const s = e.target.closest && e.target.closest(".ht-stage");
  if (!s || s._x == null) return;
  const dx = e.clientX - s._x;
  s._x = null;
  if (Math.abs(dx) < 44) return;
  const root = s.closest(".ht");
  if (!root) return;
  const rtl = document.documentElement.dir === "rtl", fw = dx > 0 === rtl, i = Number(root.dataset.step) || 0;
  htStop(root);
  htGo(root, fw ? i + 1 : i - 1);
}, { passive: true });
document.addEventListener("keydown", (e) => {
  if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
  const root = e.target.closest && e.target.closest(".ht");
  if (!root || e.target.matches("input,textarea,select")) return;
  const rtl = document.documentElement.dir === "rtl", fw = e.key === "ArrowRight" !== rtl, i = Number(root.dataset.step) || 0;
  e.preventDefault();
  htStop(root);
  htGo(root, fw ? i + 1 : i - 1);
});
window.APP_ACTS = Object.assign(window.APP_ACTS || {}, { "howto-ios": () => openHowto("ios"), "howto-backup": () => openHowto("backup"), "howto-restore": () => openHowto("restore") });
