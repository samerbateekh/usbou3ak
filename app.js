'use strict';
const URL_ = 'https://tddkzbbksudpqksmdjbj.supabase.co';
const KEY = 'sb_publishable_6gGQ-P_3vZwZcyS0BVdpxw_DjYYb7GZ'; // مفتاح عام، الحماية بقاعدة البيانات
const DAYS = ['الأحد','الإثنين','الثلاثا','الأربعا','الخميس','الجمعة','السبت'];
const MONTHS = ['كانون الثاني','شباط','آذار','نيسان','أيار','حزيران','تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول'];
const CO = {airhomes:'Air Homes', brand:'البراند'};
const app = document.getElementById('app');
let data = null, view = 'decide', loadedAt = null, open = null; // open = كود القطعة المفتوحة
let team = null, boss = null, report = false, linking = false, wake = {}; // boss = رقم المدير المفتوح
let books = null, sales = null, asks = null;
let company = 'airhomes', detail = null; // كل شركة لحالها
try { if (CO[localStorage.getItem('co')]) company = localStorage.getItem('co'); } catch {}

const store = {
  get(){ try { return JSON.parse(localStorage.getItem('s')); } catch { return this.mem || null; } },
  set(v){ this.mem = v; try { v ? localStorage.setItem('s', JSON.stringify(v)) : localStorage.removeItem('s'); } catch {} }
};
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids.filter(k => k != null)); return n; };

async function auth(grant, body){
  const r = await fetch(`${URL_}/auth/v1/token?grant_type=${grant}`, {method:'POST', headers:{apikey:KEY,'Content-Type':'application/json'}, body:JSON.stringify(body)});
  if (!r.ok) { const e = new Error('auth'); e.status = r.status; throw e; }
  const j = await r.json();
  store.set({access:j.access_token, refresh:j.refresh_token});
}
async function fetchPieces(retry = true){
  const s = store.get();
  const r = await fetch(`${URL_}/rest/v1/pieces?select=*&stage=neq.${encodeURIComponent('ملغى')}&order=publish_date.asc.nullslast,code.asc`,
    {headers:{apikey:KEY, Authorization:`Bearer ${s.access}`}, cache:'no-store'});
  if (r.status === 401 && retry) { await auth('refresh_token', {refresh_token:s.refresh}); return fetchPieces(false); }
  if (!r.ok) throw new Error('load ' + r.status);
  return r.json();
}

// الفريق (مدراء وبوتاتهن). إذا ما انقرا بيضل null وبتقول الصفحة هيك
async function fetchTeam(){
  try {
    const r = await fetch(`${URL_}/rest/v1/team?select=*&order=ord.asc`, {headers:authHeaders(), cache:'no-store'});
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

// تاريخ اسطنبول بصيغة YYYY-MM-DD
const today = () => new Intl.DateTimeFormat('en-CA', {timeZone:'Europe/Istanbul'}).format(new Date());
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0,10); };

const stuck = p => p.status === 'واقفة' && p.stage !== 'منشور';
const mine = p => !stuck(p) && p.stage !== 'منشور' && (p.status === 'ناطرة سامر' || p.stage === 'جاهز للموافقة' || p.stage === 'تصوير');
const late = p => p.publish_date && p.publish_date < today() && p.stage !== 'منشور';
function look(p){
  if (stuck(p)) return ['stop', 'واقف: ' + (p.block_reason || 'السبب غير معروف')];
  if (p.stage === 'منشور') return ['ok', 'منشور'];
  if (mine(p)) return ['you', p.stage === 'تصوير' ? 'عليك تصوّر' : p.stage === 'جاهز للموافقة' ? 'ناطر موافقتك' : 'ناطرك: ' + p.stage];
  if (p.stage === 'موافق عليه') return ['ok', 'جاهز'];
  return ['go', 'ماشي: ' + p.stage];
}
const ICONS = {
  home:'<path d="M3 11 12 4l9 7M5 10v10h14V10M10 20v-6h4v6"/>',
  check:'<path d="M20 6 9 17l-5-5"/>', pen:'<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  team:'<circle cx="9" cy="8" r="3.5"/><path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5a3.5 3.5 0 0 1 0 6M18 14c2 1 3 3 3 6"/>',
  chat:'<path d="M4 5h16v11H9l-5 4V5z"/>',
  list:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'
};
function icon(name){ const s = document.createElement('span'); s.setAttribute('aria-hidden','true'); s.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[name]}</svg>`; return s; }
const STAGES = ['فكرة','سكربت وبريف','تصوير','إنتاج','جاهز للموافقة','موافق عليه','منشور'];
const dayName = d => DAYS[new Date(d+'T00:00:00Z').getUTCDay()];
const when = p => p.publish_date ? `${dayName(p.publish_date)} ${+p.publish_date.slice(8)}` : 'بلا يوم نشر';
function card(p){
  const [cls, state] = look(p);
  const txt = el('span','txt', el('b','',p.title || p.code), el('span','st',state), el('small','',`${when(p)} · ${p.code}`));
  const c = button('card ' + cls, () => { open = open === p.code ? null : p.code; render(); }, el('span','thumb', p.kind || '؟'), txt);
  c.setAttribute('aria-expanded', open === p.code);
  return open === p.code ? el('div','', c, panel(p)) : c;
}
const list = items => el('div','list', ...items.map(card));
function week(){
  const start = today();
  return el('div','week', ...[...Array(7)].map((_,i) => {
    const d = addDays(start,i), states = own().filter(p => p.publish_date === d).map(p => look(p)[0]);
    const s = ['stop','you','go','ok'].find(x => states.includes(x));
    return el('div', i ? 'd' : 'd today', dayName(d).replace('ال',''), el('b','',String(+d.slice(8))), el('u', s || ''));
  }));
}
async function decide(p, action, extra = {}, retry = true){
  const s = store.get();
  const r = await fetch(`${URL_}/rest/v1/rpc/owner_decide`, {method:'POST',
    headers:{apikey:KEY, Authorization:`Bearer ${s.access}`, 'Content-Type':'application/json'},
    body:JSON.stringify({p_code:p.code, p_action:action, p_expected_stage:p.stage, ...extra})});
  if (r.status === 401 && retry) { await auth('refresh_token', {refresh_token:s.refresh}); return decide(p, action, extra, false); }
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'error ' + r.status);
}
// المعاينة: ملف خاص اسمه كود القطعة، برابط مؤقت لصاحب اللوحة بس
const authHeaders = () => ({apikey:KEY, Authorization:`Bearer ${store.get().access}`});
async function preview(p, slot){
  try {
    const r = await fetch(`${URL_}/storage/v1/object/sign/previews/${encodeURIComponent(p.code)}`, {method:'POST',
      headers:{...authHeaders(), 'Content-Type':'application/json'}, body:JSON.stringify({expiresIn:3600})});
    if (!r.ok) { slot.textContent = 'ما في معاينة لهالقطعة لسا'; return; }
    const src = `${URL_}/storage/v1${(await r.json()).signedURL}`;
    // آيفون بيعرض الفيديو جوّا <img> صامت وبلا أزرار، فمنقرر من نوع الملف
    const video = () => { const v = el('video','media'); v.controls = true; v.playsInline = true; v.preload = 'metadata'; v.src = src + '#t=0.1'; slot.replaceChildren(v); };
    const stop = new AbortController(), head = await fetch(src, {signal:stop.signal});
    const type = head.headers.get('content-type') || ''; stop.abort();
    if (type.startsWith('video/')) return video();
    const img = el('img','media'); img.alt = 'معاينة';
    img.onerror = video;
    img.src = src; slot.replaceChildren(img);
  } catch { slot.textContent = 'ما قدرت جيب المعاينة.'; }
}
function uploader(p, slot, msg){
  const input = el('input'); input.type = 'file'; input.accept = 'image/*,video/*'; input.hidden = true;
  const b = button('second', () => input.click(), 'ارفع ملف تجربة');
  input.onchange = async () => {
    const f = input.files[0]; if (!f) return;
    b.disabled = true; b.textContent = 'عم يترفع…'; msg.hidden = true;
    try {
      const r = await fetch(`${URL_}/storage/v1/object/previews/${encodeURIComponent(p.code)}`, {method:'POST',
        headers:{...authHeaders(), 'Content-Type':f.type, 'x-upsert':'true'}, body:f});
      if (!r.ok) throw 0;
      await preview(p, slot);
    } catch { msg.textContent = 'ما انرفع الملف. الحد 50 ميغا.'; msg.hidden = false; }
    b.disabled = false; b.textContent = 'ارفع ملف تجربة'; input.value = '';
  };
  return el('div','col', b, input);
}
function panel(p, shown){
  const box = el('div','panel'), msg = el('div','err'); msg.hidden = true;
  const run = async (action, extra) => {
    box.querySelectorAll('button').forEach(b => b.disabled = true);
    try { await decide(p, action, extra); open = null; detail = null; await load(); }
    catch (e) {
      msg.textContent = e.message === 'stage changed' ? 'القطعة تغيرت من وقت ما فتحتها. حدّث الصفحة وراجعها.' : 'ما انحفظ. جرّب مرة تانية.';
      msg.hidden = false; box.querySelectorAll('button').forEach(b => b.disabled = false);
    }
  };
  const slot = shown || el('div','sub','عم جيب المعاينة…');
  if (!shown) box.append(slot);
  preview(p, slot);
  if (p.samer_note) box.append(el('div','sub', 'ملاحظتك: ' + p.samer_note));
  if (stuck(p)) box.append(el('div','box col', ...[['وقفت بمرحلة', p.stage], ['ليش', p.block_reason], ['البديل', p.tried], ['الخطوة الجاية', p.next_step],
    ['صاحبها', p.owner], ['رئيسه', p.company === 'brand' ? 'مدير البراند الشخصي' : 'مدير ايرهومز']].map(([k, v]) => el('div','', el('div','lab',k), el('div','', v || 'غير معروف'))), askBox('piece', p.code)));
  if (/^https:\/\//.test(p.file_url || '')) { const a = el('a','file','افتح الملف'); a.href = p.file_url; a.target = '_blank'; a.rel = 'noopener noreferrer'; box.append(a); }
  const row = el('div','row');
  if (!p.code.startsWith('TEST-')) { box.append(el('div','sub','الأزرار هلق للتجربة بس، على قطع TEST.')); return box; }
  if (p.stage === 'جاهز للموافقة' && !stuck(p)) row.append(button('primary', () => run('approve'), icon('check'), 'موافق'));
  if (p.stage === 'فكرة') row.append(button('primary', () => run('pick'), 'اختار الفكرة'));
  if (p.stage === 'تصوير') row.append(button('primary', () => run('shot'), 'صوّرت'));
  if (p.stage === 'جاهز للموافقة' || p.stage === 'موافق عليه') row.append(button('second', () => {
    const note = el('textarea'); note.placeholder = 'شو بدك يتغير؟'; note.rows = 3;
    const send = back => () => note.value.trim() ? run('edit', {p_note:note.value, p_back:back}) : note.focus();
    row.replaceChildren(note, button('second', send('سكربت وبريف'), 'رجّعها للسكربت'), button('second', send('إنتاج'), 'رجّعها للإنتاج'));
    note.focus();
  }, icon('pen'), 'تعديل'));
  if (p.stage !== 'منشور') { let sure = false; const x = button('link', () => { if (sure) return run('cancel'); sure = true; x.textContent = 'اكبس كمان مرة للإلغاء'; }, 'إلغاء القطعة'); row.append(x); }
  box.append(row, uploader(p, slot, msg), msg);
  return box;
}
function button(cls, onclick, ...kids){ const b = el('button', cls, ...kids); b.onclick = onclick; return b; }

const own = () => data.filter(p => p.company === company);
function go(v){ report = false; view = v; open = null; detail = null; boss = null; linking = false; render(); scrollTo(0,0); }

const num = n => String(n).padStart(2,'0');
const todo = p => stuck(p) ? (p.block_reason || 'السبب غير معروف') : ({'فكرة':'اختار','تصوير':'صوّر','جاهز للموافقة':'وافق'}[p.stage] || 'شوف') + ' ‹';
function box(cls, label, value, ...kids){ return el('div','box ' + cls, el('div','lab',label), el('div','big',num(value)), ...kids); }
const unfolded = new Set(); // أقسام «قرارك» المفتوحة، كلها مطوية بالأول
function tapBox(cls, label, value, keys, ...kids){
  const b = button('box ' + cls, () => {
    keys.forEach(k => unfolded.add(k)); render();
    document.getElementById('sec-' + keys[0])?.scrollIntoView({block:'start', behavior:'smooth'});
  }, el('div','lab',label), el('div','big',num(value)), ...kids);
  return b;
}
function fold(key, title, count, draw){
  const on = unfolded.has(key);
  const head = button('fold', () => { on ? unfolded.delete(key) : unfolded.add(key); render(); },
    el('span','',`${title} (${count})`), el('span','', on ? '▴' : '▾'));
  head.setAttribute('aria-expanded', on);
  const body = !on ? null : !count ? el('div','empty','ما في شي هون') : el('div','col', ...draw());
  const s = el('div','col', head, body); s.id = 'sec-' + key;
  return s;
}
const section = ([key, title, items]) => fold(key, title, items.length, () => [el('div','list', ...items.map(x =>
  button('line ' + look(x)[0], () => { detail = x.code; render(); scrollTo(0,0); }, el('u'), el('span','',x.title || x.code), el('small','',todo(x)))))]);
function renderDecide(){
  const p = own().find(x => x.code === detail);
  if (p) return renderPiece(p);
  detail = null;
  const t = today(), end = addDays(t, 6), all = own(), waiting = all.filter(mine), halted = all.filter(stuck);
  const ready = all.filter(x => ['موافق عليه','منشور'].includes(x.stage) && !stuck(x) && x.publish_date >= t && x.publish_date <= end);
  const first = waiting.map(x => x.publish_date).filter(Boolean).sort()[0];
  const note = !first ? '' : first < t ? 'في قطعة فات موعدها' : first === t ? 'أقربها اليوم' : `أقربها ${dayName(first)} ${+first.slice(8)}`;
  const approve = waiting.filter(x => x.stage === 'جاهز للموافقة'), pick = waiting.filter(x => x.stage === 'فكرة'), shoot = waiting.filter(x => x.stage === 'تصوير');
  const other = waiting.filter(x => !approve.includes(x) && !pick.includes(x) && !shoot.includes(x));
  const mineSecs = [['approve','بدها موافقتك',approve], ['pick','أفكار تختار منها',pick], ['shoot','بدها تصويرك',shoot], ['other','ناطرة ردك',other]].filter(x => x[2].length);
  if (!mineSecs.length) mineSecs.push(['approve','ناطر قرارك',[]]);
  app.append(el('h1','', MONTHS[+t.slice(5,7)-1], el('span','',' ' + t.slice(0,4))));
  app.append(tapBox('lead', 'ناطر قرارك', waiting.length, mineSecs.map(x => x[0]), el('div','note', note), el('div','ph p2'), el('div','ph p1')),
    el('div','two', tapBox('bad','واقف', halted.length, ['stuck']), tapBox('good','جاهز هالأسبوع', ready.length, ['ready'])));
  const counts = STAGES.map(s => all.filter(x => x.stage === s).length), max = Math.max(1, ...counts);
  const names = ['فكرة','سكربت','تصوير','إنتاج','موافقتك','موافق','منشور'];
  app.append(el('div','box', el('div','lab','القطع بكل مرحلة'), el('div','chart', ...counts.map((n,i) => {
    const bar = el('u'); bar.style.height = `${Math.max(2, Math.round(n / max * 104))}px`;
    return el('div', i === 4 ? 'bar hot' : 'bar', el('b','',String(n)), bar, el('small','',names[i]));
  }))));
  app.append(el('div','col secs', ...[...mineSecs, ['stuck','الواقف',halted], ['ready','جاهز هالأسبوع',ready]].map(section)));
}
function renderPiece(p){
  fresh().filter(x => x.kind === 'piece' && x.code === p.code).forEach(x => seen.add(x.id));
  const [cls, state] = look(p), at = STAGES.indexOf(p.stage);
  const slot = el('div','stage','عم جيب المعاينة…');
  const steps = el('div','steps', ...STAGES.map((_,n) => el('u', n < at ? 'on' : n === at ? 'now' : '')));
  steps.setAttribute('role','img'); steps.setAttribute('aria-label', `المرحلة: ${p.stage}`);
  app.append(button('back', () => { detail = null; render(); }, '→ رجوع'),
    el('div','hero', slot, el('div','info', el('b','',p.title || p.code),
      el('div','meta', el('span','st ' + cls, state), el('span','',`${when(p)} · ${p.code}`)), steps)), panel(p, slot));
}
function renderWeek(){
  const start = today(), days = [...Array(7)].map((_,i) => addDays(start,i));
  const inWeek = own().filter(p => days.includes(p.publish_date));
  const ready = inWeek.filter(p => ['موافق عليه','منشور'].includes(p.stage) && !stuck(p)).length;
  app.append(el('h1','','أسبوعك', el('span','',` ${ready} من ${inWeek.length} جاهزين`)), week());
  if (!inWeek.length) app.append(el('div','empty','ما في قطع هالأسبوع'));
  for (const d of days) {
    const items = inWeek.filter(p => p.publish_date === d);
    if (items.length) app.append(el('h2','', `${dayName(d)} ${+d.slice(8)} ${MONTHS[+d.slice(5,7)-1]}`), list(items));
  }
}
function renderRest(){
  const end = addDays(today(), 6), all = own();
  const rest = all.filter(p => !mine(p) && !stuck(p) && !late(p) && p.stage !== 'منشور');
  app.append(el('h1','','الباقي'));
  for (const [title, items] of [['واقف', all.filter(stuck)], ['فات موعدها', all.filter(p => late(p) && !stuck(p))],
    ['ماشي هالأسبوع', rest.filter(p => p.publish_date && p.publish_date <= end)], ['بعدين', rest.filter(p => p.publish_date > end)],
    ['بلا يوم نشر', rest.filter(p => !p.publish_date)], ['منشور', all.filter(p => p.stage === 'منشور')]]) {
    if (items.length) app.append(el('h2','', `${title} (${items.length})`), list(items));
  }
}
const dot = s => s === 'في شي واقف' ? 'stop' : s === 'ماشي' ? 'ok' : 'unk';
// التنبيه الفوري: رابط ومفتاح المدير بينحفظوا بقاعدة البيانات وما بينقروا من جديد
async function rpc(name, body){
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, {method:'POST', headers:{...authHeaders(), 'Content-Type':'application/json'}, body:JSON.stringify(body)});
  if (!r.ok) throw new Error(name + ' ' + r.status);
  return r.json();
}
function wakeBox(co = company){
  const state = wake[co];
  const toggle = button('second', () => { linking = !linking; render(); },
    state === 'set' ? 'التنبيه الفوري: مربوط ✓' : state === 'none' ? 'اربط التنبيه الفوري' : 'التنبيه الفوري: غير معروف');
  toggle.setAttribute('aria-expanded', linking);
  if (!linking) return [toggle];
  const url = el('input'); url.type = 'url'; url.placeholder = 'رابط الـ webhook'; url.dir = 'ltr'; url.autocomplete = 'off';
  const key = el('input'); key.type = 'password'; key.placeholder = 'المفتاح'; key.dir = 'ltr'; key.autocomplete = 'new-password';
  const msg = el('div','err'); msg.hidden = true;
  const save = button('primary', async () => {
    save.disabled = true; msg.hidden = true;
    try { await rpc('owner_set_wake', {p_company:co, p_url:url.value, p_key:key.value}); wake[co] = 'set'; linking = false; render(); }
    catch { msg.textContent = 'ما انحفظ. تأكد إن الرابط بيبلش بـ https والمفتاح كامل.'; msg.hidden = false; save.disabled = false; }
  }, 'حفظ');
  return [toggle, el('div','col', url, key, save, msg)];
}
// «ماشي» بلا تحديث من يومين ما بتنحسب
const eff = x => x.state === 'ماشي' && !(Date.now() - Date.parse(x.state_at) < 48 * 3600e3) ? 'غير معروف' : x.state;
const stateTime = x => x.state_at ? new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Istanbul', day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit'}).format(new Date(x.state_at)) : '';
const groupOf = m => team.filter(x => !x.manager && x.company === m.company && x.grp === m.grp);
function renderTeam(){
  app.append(...(boss === null ? [el('h1','','الفريق')] : []));
  if (!team) return app.append(el('div','empty','ما قدرت اقرأ الفريق، فما بعرف شو وضعه.'));
  const bosses = team.filter(x => x.manager && x.grp !== 'bookings' && (x.company === company || x.company === 'shared'));
  const m = bosses.find(x => x.id === boss);
  if (!m) {
    boss = null;
    if (!bosses.some(x => x.company === company)) app.append(el('div','empty','لسا ما ضفنا مدير هالقسم'));
    app.append(...tgBox());
    return app.append(...bosses.map(b => {
      const bots = groupOf(b), group = b.grp === 'followup'; // المتابعة مجموعة، مو بوت إلو رئيس
      const stops = (group ? bots : [b, ...bots]).filter(x => eff(x) === 'في شي واقف').length;
      const state = stops ? 'في شي واقف' : group ? (bots.every(x => eff(x) === 'ماشي') ? 'ماشي' : 'غير معروف') : eff(b);
      const info = [b.company === 'shared' ? 'مشترك للشركتين' : '', stops ? stops + ' واقف' : '', b.grp === 'site' ? b.note : '', bots.length ? bots.length + ' بوتات' : ''].filter(Boolean).join(' · ');
      return button('box boss ' + dot(state), () => { boss = b.id; report = false; linking = false; render(); scrollTo(0,0); },
        el('div','lab',b.name), el('div','big',state), el('div','note', info + ' ‹'));
    }));
  }
  const bots = groupOf(m);
  app.append(button('back', () => { boss = null; linking = false; render(); }, '→ رجوع'), el('h1','',m.name));
  if (m.grp === '' || m.report) {
    const rep = button('second', () => { report = !report; render(); }, 'آخر تقرير');
    rep.setAttribute('aria-expanded', report);
    app.append(rep);
    if (report) app.append(el('div','empty report', m.report || 'ما وصل تقرير لسا'));
  }
  if (m.grp === '') app.append(...wakeBox()); // التنبيه الفوري لمدير الشركة بس
  if (m.grp !== '' && m.grp !== 'followup') app.append(el('div','list', botRow(m)));
  if (bots.length) app.append(el('h2','', `بوتات القسم (${bots.length})`), el('div','list', ...bots.map(botRow)));
}
// الحجوزات (ايرهومز بس): قرارات ناطرة، ومعها مدير القسم وبوتاته
async function fetchBooks(){
  try {
    const r = await fetch(`${URL_}/rest/v1/booking_items?select=*&order=due_at.asc.nullslast,id.asc`, {headers:authHeaders(), cache:'no-store'});
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
const bookWaiting = () => (books || []).filter(x => x.status === 'ناطرة سامر');
const dueText = x => x.due_at ? 'المهلة ' + new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Istanbul', day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit'}).format(new Date(x.due_at)) : 'بلا مهلة';
function bookItem(x){
  const note = el('textarea'); note.rows = 2; note.placeholder = 'شو قرارك؟';
  const msg = el('div','err'); msg.hidden = true;
  const send = button('primary', async () => {
    if (!note.value.trim()) return note.focus();
    send.disabled = true; msg.hidden = true;
    try { await rpc('owner_booking_decide', {p_id:x.id, p_note:note.value}); note.value = ''; await load(); }
    catch { msg.textContent = 'ما انحفظ. حدّث الصفحة وجرّب.'; msg.hidden = false; send.disabled = false; }
  }, 'ابعت قراري');
  const late_ = x.due_at && Date.parse(x.due_at) < Date.now();
  const card_ = el('div','box', el('div','col', el('div','lab', x.flat), el('b','',x.issue), x.need ? el('div','sub',x.need) : null,
    el('div', late_ ? 'st stop' : 'note', dueText(x) + (late_ ? ' (فاتت)' : '')), note, send, msg));
  card_.id = 'item-' + x.code;
  return card_;
}
function renderBook(){
  app.append(el('h1','','الحجوزات'));
  if (!books) app.append(el('div','empty','ما قدرت اقرأ الحجوزات، فما بعرف إذا في شي ناطرك.'));
  else {
    const waiting = bookWaiting(), decided = books.filter(x => x.status === 'انقرر');
    app.append(el('h2','', `ناطرة قرارك (${waiting.length})`));
    if (!waiting.length) app.append(el('div','empty','ما وصل شي ناطر قرارك'));
    app.append(...waiting.map(bookItem));
    if (decided.length) app.append(el('h2','', `قررت، ناطر التنفيذ (${decided.length})`), el('div','list', ...decided.map(x =>
      el('div','line unk', el('u'), el('span','', `${x.flat}: ${x.issue}`), el('small','',x.samer_note || '')))));
    const closed = lastDone(books.filter(x => x.status === 'مسكّر'));
    app.append(el('div','col secs', fold('b-closed', 'خلصت', closed.length, () => closed.map(x => doneCard(`${x.flat} · ${doneAt(x)}`, x.issue, x.samer_note, x.result)))));
  }
  if (!team) return app.append(el('div','empty','ما قدرت اقرأ فريق الحجوزات'));
  const m = team.find(x => x.manager && x.grp === 'bookings');
  if (!m) return;
  const bots = groupOf(m);
  const rep = button('second', () => { report = !report; render(); }, 'آخر تقرير');
  rep.setAttribute('aria-expanded', report);
  app.append(el('h2','',m.name), rep, ...wakeBox('bookings'));
  if (report) app.append(el('div','empty report', m.report || 'ما وصل تقرير لسا'));
  app.append(el('div','list', botRow(m)), el('h2','', `بوتات القسم (${bots.length})`), el('div','list', ...bots.map(botRow)));
}
// المبيعات: لكل شركة لحالها. القرار بيتسجل هون، والإرسال شغل المدير
async function fetchSales(){
  try {
    const r = await fetch(`${URL_}/rest/v1/sales_items?select=*&order=id.asc`, {headers:authHeaders(), cache:'no-store'});
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
const salesOf = st => (sales || []).filter(x => x.company === company && x.status === st);
function saleItem(x){
  const msg = el('div','err'); msg.hidden = true;
  const box = el('div','box col', el('div','lab', [x.source, x.heat, x.code].filter(Boolean).join(' · ')), el('b','',x.subject),
    x.draft ? el('div','sub','المسودة: ' + x.draft) : null);
  box.id = 'item-' + x.code;
  const run = async (ok, note) => {
    box.querySelectorAll('button').forEach(b => b.disabled = true); msg.hidden = true;
    try { await rpc('owner_sales_decide', {p_id:x.id, p_ok:ok, p_note:note, p_seen:x.updated_at}); box.querySelectorAll('textarea').forEach(n => n.value = ''); await load(); }
    catch { msg.textContent = 'ما انحفظ. يمكن المسودة تغيرت، حدّث الصفحة وراجعها.'; msg.hidden = false; box.querySelectorAll('button').forEach(b => b.disabled = false); }
  };
  const row = el('div','row', button('primary', () => run(true, null), icon('check'), 'موافق'), button('second', () => {
    const note = el('textarea'); note.rows = 3; note.placeholder = 'شو بدك يتغير؟';
    row.replaceChildren(note, button('second', () => note.value.trim() ? run(false, note.value) : note.focus(), 'ابعت التعديل'));
    note.focus();
  }, icon('pen'), 'تعديل'));
  box.append(row, msg);
  return box;
}
const saleStuck = x => Object.assign(el('div','box col', el('b','',x.subject), ...[['ليش', x.block_reason], ['البديل', x.tried], ['الخطوة الجاية', x.next_step]].map(([k, v]) => el('div','', el('div','lab',k), el('div','', v || 'غير معروف'))), askBox('sales', x.code)), {id:'item-' + x.code});
const saleDone = x => el('div','line unk', el('u'), el('span','',x.subject), el('small','', x.decision === 'موافق' ? 'وافقت' : x.samer_note || 'تعديل'));
// آخر عشرة خلصوا، الأحدث أول
const lastDone = items => items.sort((a, b) => Date.parse(b.updated_at) - Date.parse(a.updated_at)).slice(0, 10);
const doneCard = (lab, title, said, result) => el('div','box col', el('div','lab', lab), el('b','',title),
  said ? el('div','sub','قرارك: ' + said) : null, el('div','', result || 'ما انكتبت نتيجة'));
const doneAt = x => new Intl.DateTimeFormat('en-GB', {timeZone:'Europe/Istanbul', day:'numeric', month:'numeric', hour:'2-digit', minute:'2-digit'}).format(new Date(x.updated_at));
function renderSales(){
  app.append(el('h1','','المبيعات'));
  if (!sales) return app.append(el('div','empty','ما قدرت اقرأ المبيعات، فما بعرف إذا في شي ناطرك.'));
  app.append(el('div','col secs wide', ...[['s-wait','مسودات بدها موافقتك','ناطرة سامر',saleItem], ['s-stuck','الواقف','واقف',saleStuck], ['s-done','قررت، ناطر التنفيذ','انقرر',saleDone], ['s-closed','خلصت','مسكّر', x => doneCard(doneAt(x), x.subject, x.samer_note || x.decision, x.result)]]
    .map(([key, title, st, draw]) => { const items = st === 'مسكّر' ? lastDone(salesOf(st)) : salesOf(st); return fold(key, title, items.length, () => items.map(draw)); })));
}
// سؤال أو قرار على شي واقف: سؤال وجواب، مو شات
async function fetchAsks(){
  try {
    const r = await fetch(`${URL_}/rest/v1/asks?select=*&order=id.asc`, {headers:authHeaders(), cache:'no-store'});
    return r.ok ? await r.json() : null;
  } catch { return null; }
}
function askBox(kind, code){
  if (!code.startsWith('TEST-')) return el('div','sub','السؤال هلق للتجربة بس، على TEST.');
  if (!asks) return el('div','sub','ما قدرت اقرأ الأسئلة.');
  const mineAsks = asks.filter(a => a.kind === kind && a.code === code);
  const box = el('div','col', ...mineAsks.map(a => el('div','col', el('div','', el('div','lab','سؤالك'), el('div','', a.question)),
    el('div','', el('div','lab','الرد'), el('div', a.answer ? '' : 'note', a.answer || 'ناطر رد')))));
  if (mineAsks.some(a => !a.answer)) return box;
  const note = el('textarea'); note.rows = 2; note.placeholder = 'اسأل أو قرّر';
  const msg = el('div','err'); msg.hidden = true;
  const send = button('second', async () => {
    if (!note.value.trim()) return note.focus();
    send.disabled = true; msg.hidden = true;
    try { await rpc('owner_ask', {p_kind:kind, p_code:code, p_text:note.value}); note.value = ''; await load(); }
    catch { msg.textContent = 'ما انبعت. حدّث الصفحة وجرّب.'; msg.hidden = false; send.disabled = false; }
  }, 'ابعت');
  box.append(note, send, msg);
  return box;
}
// تنبيه تلغرام لسامر: المفتاح بينحفظ بقاعدة البيانات وما بينقرا من جديد
let tg;
const TG_MSG = {nostart:'ما وصلتني رسالة منك. افتح البوت تبعك بتلغرام، اكبس Start، وبعدين «تأكد».', badtoken:'المفتاح ما انقبل. انسخه من BotFather مرة تانية.', wait:'لسا ما وصل الرد. استنى شوي واكبس «تأكد».'};
function tgBox(){
  const toggle = button('second', () => { linking = !linking; render(); }, tg === 'set' ? 'تنبيه تلغرام: شغال ✓' : 'اربط تنبيه تلغرام');
  toggle.setAttribute('aria-expanded', linking);
  if (!linking) return [toggle];
  const key = el('input'); key.type = 'password'; key.placeholder = 'مفتاح البوت من BotFather'; key.dir = 'ltr'; key.autocomplete = 'new-password';
  const msg = el('div','sub'); msg.hidden = true;
  const say = t => { msg.textContent = t; msg.hidden = false; };
  const check = async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise(r => setTimeout(r, 2500));
      tg = await rpc('owner_tg_check', {}).catch(() => 'wait');
      if (tg !== 'wait') break;
    }
    if (tg === 'set') { key.value = ''; linking = false; render(); } else say(TG_MSG[tg] || 'حط المفتاح واكبس «حفظ».');
  };
  const save = button('primary', async () => {
    if (!key.value.trim()) return key.focus();
    save.disabled = true; say('عم تأكد…');
    try { await rpc('owner_tg_set', {p_token:key.value}); await check(); }
    catch { say(TG_MSG.badtoken); }
    save.disabled = false;
  }, 'حفظ');
  const again = button('link', async () => { say('عم تأكد…'); await check(); }, 'تأكد');
  return [toggle, el('div','col', el('div','sub','بتلغرام افتح \u2066@BotFather\u2069، ابعت \u2066/newbot\u2069، واختار اسم. بعدين افتح البوت الجديد واكبس Start، والزق مفتاحه هون.'), key, save, again, msg)];
}
const botRow = b => el('div','line ' + dot(eff(b)), el('u'), el('span','',b.name),
  el('small','', [eff(b) === b.state ? b.note || b.state : eff(b), stateTime(b)].filter(Boolean).join(' · ')));
// ناطرك: كل شي بدو قرارك بيضل ظاهر لحتى تقرر. «جديد» = آخر يوم ولسا ما فتحته
const seen = {
  list(){ try { return JSON.parse(localStorage.getItem('seen')) || []; } catch { return this.mem || []; } },
  add(id){ const v = [...this.list().filter(x => x !== id), id].slice(-200); this.mem = v; try { localStorage.setItem('seen', JSON.stringify(v)); } catch {} }
};
function fresh(){
  const days = t => Math.floor((Date.now() - Date.parse(t)) / 864e5), known = seen.list(), out = [];
  const add = (id, at, co, v, kind, code, title) => out.push({id:`${id}|${at}`, at, co, v, kind, code, title, days:days(at), isNew: days(at) < 1 && !known.includes(`${id}|${at}`)});
  for (const p of data) if (mine(p)) add('p|' + p.code, p.updated_at, p.company, 'decide', 'piece', p.code, p.title || p.code);
  for (const x of sales || []) if (x.status === 'ناطرة سامر') add('s|' + x.code, x.updated_at, x.company, 'sales', 'sales', x.code, x.subject);
  for (const x of books || []) if (x.status === 'ناطرة سامر') add('b|' + x.code, x.updated_at, 'airhomes', 'book', 'book', x.code, `${x.flat}: ${x.issue}`);
  for (const a of asks || []) if (a.answer && days(a.answered_at) < 1 && !known.includes(`a|${a.id}|${a.answered_at}`)) add('a|' + a.id, a.answered_at, a.company, a.kind === 'sales' ? 'sales' : 'decide', a.kind, a.code, 'وصلك رد: ' + a.code);
  return out.sort((a, b) => b.isNew - a.isNew || Date.parse(b.at) - Date.parse(a.at));
}
// بتفتح على الشغلة بالظبط: من شريط «جديد» أو من رابط تلغرام
function goTo(kind, code){
  fresh().filter(x => x.kind === kind && x.code === code).forEach(x => seen.add(x.id));
  const item = kind === 'piece' ? data.find(p => p.code === code) : kind === 'sales' ? (sales || []).find(x => x.code === code) : (books || []).find(x => x.code === code);
  if (!item) return render();
  company = kind === 'book' ? 'airhomes' : item.company; report = false; boss = null; linking = false; open = null; detail = null;
  view = kind === 'piece' ? 'decide' : kind;
  if (kind === 'piece') detail = code;
  if (kind === 'sales') unfolded.add({'ناطرة سامر':'s-wait', 'واقف':'s-stuck', 'انقرر':'s-done'}[item.status] || 's-closed');
  if (kind === 'book' && item.status === 'مسكّر') unfolded.add('b-closed');
  render();
  const at = document.getElementById('item-' + code);
  if (at) at.scrollIntoView({block:'center'}); else scrollTo(0,0);
}
function fromLink(){
  const m = location.hash.match(/^#go=(piece|sales|book):([\w-]+)$/);
  if (!m || !data) return;
  history.replaceState(null, '', location.pathname);
  goTo(m[1], m[2]);
}
let allNews = false;
const since = x => x.isNew ? 'جديد' : !(x.days >= 1) ? 'اليوم' : x.days === 1 ? 'من مبارح' : `من ${x.days} يوم`;
function newStrip(items){
  if (!items.length) return null;
  const more = items.length > 3 ? button('link', () => { allNews = !allNews; render(); }, allNews ? 'اطوي' : `شوف الكل (${items.length})`) : null;
  return el('div','news', el('div','lab', `ناطرك (${items.length})`), ...items.slice(0, allNews ? items.length : 3).map(x =>
    button('line you', () => { seen.add(x.id); allNews = false; goTo(x.kind, x.code); }, el('u'), el('span','',x.title),
      el('small', x.isNew ? 'hot' : '', since(x) + ' · ' + (x.co === 'brand' ? 'البراند' : 'Air Homes')))), more);
}
function render(){
  const top = el('div','switch', ...Object.entries(CO).map(([k, name]) => {
    const n = data.filter(p => p.company === k && mine(p)).length;
    const b = button(k === company ? 'on' : '', () => { company = k; linking = false; try { localStorage.setItem('co', k); } catch {} go(view); }, name, n ? el('i','',String(n)) : null);
    b.setAttribute('aria-pressed', k === company); return b;
  }));
  if (view === 'book' && company !== 'airhomes') view = 'decide';
  const news = fresh();
  app.replaceChildren(top, ...[newStrip(news)].filter(Boolean));
  document.body.dataset.co = company;
  document.querySelector('meta[name=theme-color]').content = company === 'brand' ? '#F5EBDD' : '#F3EAD9';
  ({book:renderBook, decide:renderDecide, week:renderWeek, rest:renderRest, team:renderTeam, sales:renderSales})[view]();
  const nStuck = own().filter(p => stuck(p) || late(p)).length;
  const tab = (v, ic, name, n) => { const b = button([v === view ? 'on' : '', news.some(x => x.isNew && x.v === v && x.co === company) ? 'new' : ''].join(' ').trim(), () => go(v), icon(ic), el('span','', name, n ? el('i','',String(n)) : null)); b.setAttribute('aria-current', v === view); return b; };
  app.append(el('div','sub', `آخر تحديث ${loadedAt}`),
    button('link', () => { store.set(null); data = null; view = 'decide'; login(); }, 'تسجيل خروج'),
    el('nav','', tab('decide','check','قرارك', own().filter(mine).length), tab('week','cal','أسبوعك'), tab('rest','list','الباقي', nStuck), company === 'airhomes' ? tab('book','home','الحجوزات', bookWaiting().length) : null, tab('sales','chat','المبيعات', salesOf('ناطرة سامر').length), tab('team','team','الفريق')));
}
function login(msg){
  delete document.body.dataset.co;
  const email = el('input'); email.type = 'email'; email.placeholder = 'الإيميل'; email.autocomplete = 'username'; email.required = true;
  const pass = el('input'); pass.type = 'password'; pass.placeholder = 'كلمة السر'; pass.autocomplete = 'current-password'; pass.required = true;
  const go = el('button','primary','دخول');
  const f = el('form','col', email, pass, go);
  f.onsubmit = async e => {
    e.preventDefault(); go.disabled = true;
    try { await auth('password', {email:email.value, password:pass.value}); await load(); }
    catch (err) { login(err.status === 400 ? 'الإيميل أو كلمة السر غلط.' : 'ما قدرت اتصل. جرّب كمان شوي.'); }
  };
  app.replaceChildren(el('h1','','أسبوعك'), ...(msg ? [el('div','err',msg)] : []), f);
}
async function load(){
  if (!store.get()) return login();
  try {
    data = await fetchPieces();
    team = await fetchTeam();
    books = await fetchBooks();
    sales = await fetchSales();
    asks = await fetchAsks();
    tg = await rpc('owner_tg_check', {}).catch(() => undefined);
    for (const k of [...Object.keys(CO), 'bookings']) wake[k] = await rpc('owner_wake_status', {p_company:k}).catch(() => undefined);
    loadedAt = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit'}).format(new Date());
    render(); fromLink();
  } catch (err) {
    if (err.status === 400 || err.status === 401) { store.set(null); return login('خلصت الجلسة، ادخل من جديد.'); }
    app.replaceChildren(el('h1','','أسبوعك'), el('div','err','ما قدرت اقرأ البيانات، فما بعرف شو الوضع هلق.'), button('primary', load, 'جرّب مرة تانية'));
  }
}
const typing = () => [...document.querySelectorAll('textarea')].some(t => t.value);
addEventListener('hashchange', fromLink);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !open && !detail && !report && !linking && !typing() && store.get()) load(); });
setInterval(() => { if (!document.hidden && !open && !detail && !report && !linking && !typing() && data && store.get()) load(); }, 60000);
load();
