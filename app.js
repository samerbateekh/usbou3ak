'use strict';
const URL_ = 'https://tddkzbbksudpqksmdjbj.supabase.co';
const KEY = 'sb_publishable_6gGQ-P_3vZwZcyS0BVdpxw_DjYYb7GZ'; // مفتاح عام، الحماية بقاعدة البيانات
const DAYS = ['الأحد','الإثنين','الثلاثا','الأربعا','الخميس','الجمعة','السبت'];
const MONTHS = ['كانون الثاني','شباط','آذار','نيسان','أيار','حزيران','تموز','آب','أيلول','تشرين الأول','تشرين الثاني','كانون الأول'];
const CO = {airhomes:'Air Homes', brand:'البراند'};
const app = document.getElementById('app');
let data = null, view = 'week', loadedAt = null;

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
function card(p){
  const [cls, state] = look(p);
  const txt = el('span','txt', el('b','',p.title || p.code), el('span','st',state), el('small','',`${CO[p.company] || p.company} · ${p.code}`));
  const c = el('div', 'card ' + cls, el('span','thumb', p.kind || '؟'), txt);
  if (/^https:\/\//.test(p.file_url || '')) { const a = el('a','',c); a.href = p.file_url; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.cssText = 'color:inherit;text-decoration:none'; return a; }
  return c;
}
function button(cls, onclick, ...kids){ const b = el('button', cls, ...kids); b.onclick = onclick; return b; }

function renderWeek(){
  const start = today(), days = [...Array(7)].map((_,i) => addDays(start,i));
  const inWeek = data.filter(p => days.includes(p.publish_date));
  const ready = inWeek.filter(p => ['موافق عليه','منشور'].includes(p.stage) && !stuck(p)).length;
  const fmt = d => `${+d.slice(8)} ${MONTHS[+d.slice(5,7)-1]}`;
  const nMine = data.filter(mine).length, nStuck = data.filter(stuck).length;
  const a = el('span','', `ناطرك ${nMine}`); a.style.color = '#FFCF5C';
  const b = el('span','', `واقف ${nStuck}`); b.style.color = '#FF9B93';
  const left = el('span','', a, ' · ', b);
  const nLate = data.filter(late).length;
  if (nLate) { const c = el('span','', `فات موعدها ${nLate}`); c.style.color = '#FF9B93'; left.append(' · ', c); }
  app.replaceChildren(
    el('h1','','أسبوعك'),
    el('div','sub', `${fmt(days[0])} – ${fmt(days[6])} · ${ready} من ${inWeek.length} جاهزين`),
    button('bar', () => { view = 'list'; render(); }, left, el('span','m','شوفهن ←'))
  );
  for (const d of days) {
    const col = el('div','col');
    const items = inWeek.filter(p => p.publish_date === d);
    if (items.length) col.append(...items.map(card));
    else col.append(el('div','card empty', el('span','thumb','؟'), el('span','txt', el('b','','يوم فاضي'), el('small','','ما في قطعة لسا'))));
    const date = el('div','date', DAYS[new Date(d+'T00:00:00Z').getUTCDay()], el('b','', String(+d.slice(8))));
    app.append(el('div','day', date, col));
  }
}
function renderList(){
  app.replaceChildren(button('bar', () => { view = 'week'; render(); }, '→ رجوع للأسبوع'));
  // كل قطعة مو منشورة لازم تبين بقسم واحد على الأقل
  const end = addDays(today(), 6), rest = data.filter(p => !mine(p) && !stuck(p) && !late(p) && p.stage !== 'منشور');
  for (const [title, items] of [['ناطرك', data.filter(mine)], ['واقف', data.filter(stuck)], ['فات موعدها وما انتشرت', data.filter(late)],
    ['بعد هالأسبوع', rest.filter(p => p.publish_date > end)], ['بلا يوم نشر', rest.filter(p => !p.publish_date)]]) {
    app.append(el('h2','', `${title} (${items.length})`), ...items.map(card));
  }
}
function render(){
  view === 'week' ? renderWeek() : renderList();
  app.append(el('div','sub', `آخر تحديث ${loadedAt}`),
    button('link', () => { store.set(null); data = null; view = 'week'; login(); }, 'تسجيل خروج'));
}
function login(msg){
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
    loadedAt = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Istanbul',hour:'2-digit',minute:'2-digit'}).format(new Date());
    render();
  } catch (err) {
    if (err.status === 400 || err.status === 401) { store.set(null); return login('خلصت الجلسة، ادخل من جديد.'); }
    app.replaceChildren(el('h1','','أسبوعك'), el('div','err','ما قدرت اقرأ البيانات، فما بعرف شو الوضع هلق.'), button('primary', load, 'جرّب مرة تانية'));
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && store.get()) load(); });
setInterval(() => { if (!document.hidden && data && store.get()) load(); }, 60000);
load();
