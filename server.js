// سرور ابی سکه — بدون نیاز به نصب هیچ بسته‌ای (سازگار با Node.js نسخه ۱۳ و بالاتر)
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const PORT = process.env.PORT || 3000;
const ADMIN_PHONE = process.env.ADMIN_PHONE || '';          // شماره موبایل مدیر (اختیاری)
const TRUST_PROXY = !!process.env.TRUST_PROXY;              // پشت Render/Railway/nginx باشید روشن کنید (برای دیدن IP واقعی کاربر)
const VERSION = 20;
const CARD = process.env.CARD_NUMBER || '';
const CARD_OWNER = process.env.CARD_OWNER || '';
// تشخیص بانک از پیش‌شماره کارت؛ پیش‌شماره‌های اختصاصی ۸ رقمی قبل از ۶ رقمی بررسی می‌شوند.
const CARD_BANK_PREFIXES = [
  ['62198614', 'blu_junior', 'بلو جونیور'],
  ['62198619', 'blu', 'بلو بانک'],
  ['603799', 'melli', 'بانک ملی'], ['589210', 'sepah', 'بانک سپه'],
  ['627648', 'tosee_saderat', 'توسعه صادرات'], ['627961', 'sanat_madan', 'صنعت و معدن'],
  ['603770', 'keshavarzi', 'کشاورزی'], ['639217', 'keshavarzi', 'کشاورزی'],
  ['628023', 'maskan', 'مسکن'], ['627760', 'post', 'پست بانک'],
  ['502908', 'tosee_taavon', 'توسعه تعاون'], ['627412', 'eghtesad_novin', 'اقتصاد نوین'],
  ['622106', 'parsian', 'پارسیان'], ['627884', 'parsian', 'پارسیان'], ['639194', 'parsian', 'پارسیان'],
  ['639347', 'pasargad', 'پاسارگاد'], ['502229', 'pasargad', 'پاسارگاد'],
  ['627488', 'karafarin', 'کارآفرین'], ['502910', 'karafarin', 'کارآفرین'],
  ['621986', 'saman', 'سامان'], ['639607', 'sarmayeh', 'سرمایه'],
  ['639346', 'sina', 'سینا'], ['502806', 'shahr', 'شهر'], ['504706', 'shahr', 'شهر'],
  ['603769', 'saderat', 'صادرات'], ['610433', 'mellat', 'ملت'], ['991975', 'mellat', 'ملت'],
  ['589463', 'refah', 'رفاه'], ['627353', 'tejarat', 'تجارت'], ['585983', 'tejarat', 'تجارت'],
  ['505416', 'gardeshgari', 'گردشگری'], ['636214', 'ayandeh', 'آینده'],
  ['505785', 'iranzamin', 'ایران زمین'], ['502938', 'dey', 'دی'],
  ['606256', 'melal', 'ملل'], ['606373', 'mehriran', 'قرض‌الحسنه مهر ایران'],
  ['639599', 'sepah', 'سپه'], ['627381', 'sepah', 'سپه'], ['636949', 'sepah', 'سپه'], ['639370', 'sepah', 'سپه'],
  ['504172', 'resalat', 'قرض‌الحسنه رسالت'], ['585947', 'middleeast', 'خاورمیانه'],
  ['505809', 'middleeast', 'خاورمیانه'], ['507677', 'noor', 'مؤسسه نور'],
  ['627353', 'tejarat', 'تجارت'], ['628157', 'tosee', 'مؤسسه اعتباری توسعه']
];
const SELL_BANK_OPTIONS = [...new Map(CARD_BANK_PREFIXES.map(x => [x[1], { id:x[1], name:x[2] }])).values()];
function detectCardBank(card) {
  const n = digits(card || '').replace(/[\s-]/g, '');
  const hit = CARD_BANK_PREFIXES.slice().sort((a,b) => b[0].length-a[0].length).find(x => n.startsWith(x[0]));
  return hit ? { id:hit[1], name:hit[2] } : null;
}
const FILE = path.join(process.env.DATA_DIR || __dirname, 'data.json');
const SUPABASE_URL = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const USE_SUPABASE = !!(SUPABASE_URL && SUPABASE_SECRET_KEY);
let stateVersion = null;
const supaHeaders = () => ({ apikey: SUPABASE_SECRET_KEY, Authorization: 'Bearer ' + SUPABASE_SECRET_KEY, 'Content-Type': 'application/json' });
const RECEIPT_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'application/pdf': '.pdf' };
async function uploadReceipt(userId, file) {
  const match = /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(file.data || ''));
  if (!match || match[1] !== file.type || !RECEIPT_TYPES[file.type]) throw new Error('فایل رسید معتبر نیست.');
  const bytes = Buffer.from(match[2], 'base64');
  if (!bytes.length || bytes.length > 2.8 * 1024 * 1024) throw new Error('حجم هر رسید حداکثر ۲٫۸ مگابایت است.');
  if (!USE_SUPABASE) return { name: String(file.name || 'receipt').slice(0, 100), type: file.type, data: file.data };
  const objectPath = userId + '/' + Date.now() + '-' + crypto.randomBytes(8).toString('hex') + RECEIPT_TYPES[file.type];
  const r = await fetch(SUPABASE_URL + '/storage/v1/object/receipts/' + objectPath.split('/').map(encodeURIComponent).join('/'), { method: 'POST', headers: { apikey: SUPABASE_SECRET_KEY, Authorization: 'Bearer ' + SUPABASE_SECRET_KEY, 'Content-Type': file.type, 'x-upsert': 'false' }, body: bytes });
  if (!r.ok) throw new Error('بارگذاری رسید در فضای ذخیره‌سازی ناموفق بود (' + r.status + ').');
  return { name: String(file.name || 'receipt').slice(0, 100), type: file.type, path: objectPath };
}
async function signedReceiptUrl(objectPath) {
  const r = await fetch(SUPABASE_URL + '/storage/v1/object/sign/receipts/' + objectPath.split('/').map(encodeURIComponent).join('/'), { method: 'POST', headers: supaHeaders(), body: JSON.stringify({ expiresIn: 3600 }) });
  if (!r.ok) throw new Error('ساخت لینک امن رسید ناموفق بود.');
  const j = await r.json();
  const value = j.signedURL || j.signedUrl || j.url;
  if (!value) throw new Error('لینک امن رسید دریافت نشد.');
  return /^https?:\/\//i.test(value) ? value : SUPABASE_URL + '/storage/v1' + (value.startsWith('/') ? value : '/' + value);
}

async function loadRemoteState() {
  if (!USE_SUPABASE) return;
  const r = await fetch(SUPABASE_URL + '/rest/v1/app_state?id=eq.main&select=data,version', { headers: supaHeaders() });
  if (!r.ok) throw new Error('Supabase load failed (' + r.status + '): ' + (await r.text()).slice(0, 300));
  const rows = await r.json();
  if (!Array.isArray(rows) || !rows.length) throw new Error('ردیف main در جدول app_state پیدا نشد. ابتدا انتقال اطلاعات را اجرا کنید.');
  db = rows[0].data;
  stateVersion = Number(rows[0].version);
  normalizeDb();
}

const DEFAULT_RULES = ['هر کاربر فقط مجاز به داشتن یک حساب است.', 'پرداخت فقط از کارت به نام صاحب حساب پذیرفته می‌شود.', 'قیمت نهایی، قیمت لحظه ثبت سفارش است.', 'پس از ارسال سکه و تأیید، سفارش بررسی و مبلغ واریز می‌شود.', 'در صورت هرگونه مشکل، ابتدا با پشتیبانی تماس بگیرید.'].join('\n');
const DEF = [["🟡","بله",42,38,0],["🔵","روبیکا",47,44,2707],["🟣","گپ روبیکا",28,25,0],["🟢","گپ بله",78,60,1949],["🟠","ایتا",33,27,5985],["🟤","کافه ایتا",7,5,0],["⭕","روبیستا",1.35,1.2,99042],["🟩","کافه بله",14,11,1833],["💜","فالوور روبیکا",22,15,1976],["💧","ممبرزگرام (تلگرام)",25,20,9]];
let db = { users: [], sessions: {}, orders: [], seq: 1000, settings: { bale: '', rubika: '', support: '', minOrder: 200, sellFeePct: 0, minWithdraw: 1000 }, coins: DEF.map(d => ({ e: d[0], n: d[1], buy: d[2], sell: d[3], stock: d[4] })) };
try { db = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
function normalizeDb() {
  db = db || {};
  db.users = Array.isArray(db.users) ? db.users : [];
  db.sessions = db.sessions || {};
  db.orders = Array.isArray(db.orders) ? db.orders : [];
  // شماره نمایشی سفارش از ۱ شروع می‌شود و مستقل از شناسه داخلی دیتابیس است.
  const usedOrderNos = new Set(db.orders.map(o => Number(o.orderNo)).filter(n => Number.isInteger(n) && n > 0));
  db.orders.slice().sort((a,b) => new Date(a.date || 0) - new Date(b.date || 0) || Number(a.id)-Number(b.id)).forEach(o => {
    let n = Number(o.orderNo);
    if (!Number.isInteger(n) || n < 1) { n = 1; while (usedOrderNos.has(n)) n++; o.orderNo = n; usedOrderNos.add(n); }
  });
  db.seq = Number(db.seq) || 1000;
  db.settings = db.settings || { bale: '', rubika: '', support: '' };
  if (db.settings.minOrder === undefined) db.settings.minOrder = 200;
  if (db.settings.sellFeePct === undefined) db.settings.sellFeePct = 0;
  if (db.settings.minWithdraw === undefined) db.settings.minWithdraw = 1000;
  if (!Array.isArray(db.settings.sellAllowedBanks)) db.settings.sellAllowedBanks = [];
  db.settings.sellAllowedBanks = db.settings.sellAllowedBanks.filter(x => SELL_BANK_OPTIONS.some(b => b.id === x));
  if (db.settings.sellBankRestrictionEnabled === undefined) db.settings.sellBankRestrictionEnabled = true;
  if (db.settings.maintenanceEnabled === undefined) db.settings.maintenanceEnabled = false;
  if (!Array.isArray(db.settings.maintenanceAllowedPhones)) db.settings.maintenanceAllowedPhones = [];
  db.settings.maintenanceAllowedPhones = [...new Set(db.settings.maintenanceAllowedPhones.map(x => digits(x)).filter(x => /^09\d{9}$/.test(x)))];
  if (db.settings.maintenanceMessage === undefined) db.settings.maintenanceMessage = 'سایت در حال تعمیر یا بروزرسانی است. لطفاً بعداً مراجعه کنید.';
  db.walletRequests = Array.isArray(db.walletRequests) ? db.walletRequests : [];
  // شماره نمایشی درخواست‌های کیف پول از ۱ شروع می‌شود و از شناسه داخلی دیتابیس جداست.
  const usedWalletNos = new Set(db.walletRequests.map(w => Number(w.requestNo)).filter(n => Number.isInteger(n) && n > 0));
  db.walletRequests.slice().sort((a,b) => new Date(a.date || 0) - new Date(b.date || 0) || Number(a.id)-Number(b.id)).forEach(w => {
    let n = Number(w.requestNo);
    if (!Number.isInteger(n) || n < 1) { n = 1; while (usedWalletNos.has(n)) n++; w.requestNo = n; usedWalletNos.add(n); }
  });
  db.coins = Array.isArray(db.coins) ? db.coins : DEF.map(d => ({ e:d[0], n:d[1], buy:d[2], sell:d[3], stock:d[4], active:true, destination:'' }));
  db.coins.forEach(c => { if (c.active === undefined) c.active = true; if (c.destination === undefined) c.destination = ''; });
  db.users.forEach(u => { if (u.card === undefined) u.card = ''; if (typeof u.wallet !== 'number') u.wallet = 0; });
  if (db.settings.rules === undefined) db.settings.rules = DEFAULT_RULES;
}
normalizeDb();
async function save() {
  if (USE_SUPABASE) {
    if (stateVersion === null) throw new Error('نسخه دیتابیس هنوز بارگذاری نشده است.');
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/save_app_state', { method: 'POST', headers: supaHeaders(), body: JSON.stringify({ p_id: 'main', p_data: db, p_expected_version: stateVersion }) });
    if (!r.ok) throw new Error('Supabase save failed (' + r.status + '): ' + (await r.text()).slice(0, 300));
    stateVersion = Number(await r.json());
    return;
  }
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(db)); fs.renameSync(FILE + '.tmp', FILE);
}

// تنظیمات ربات بله جدا از ذخیره کل state ثبت می‌شود تا درخواست‌های هم‌زمان
// سایت نتوانند توکن و شناسه مقصدها را با نسخه قدیمی تنظیمات بازنویسی کنند.
async function saveBaleConfig(config) {
  db.settings = db.settings || {};
  db.settings.baleBot = config;
  if (USE_SUPABASE) {
    const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/save_bale_config', {
      method: 'POST',
      headers: supaHeaders(),
      body: JSON.stringify({ p_config: config })
    });
    if (!r.ok) throw new Error('ذخیره تنظیمات ربات بله در Supabase ناموفق بود (' + r.status + '): ' + (await r.text()).slice(0, 300));
    await loadRemoteState();
    return db.settings.baleBot || {};
  }
  await save();
  return db.settings.baleBot || {};
}

// ---- کوپن / رفرال / جایزه ----
const LOY_DEF = { perTrade: 1, perReferral: 1, refCap: 20, discCost: 5, discPct: 5, spinCost: 3,
  wheel: [{ l: 'پوچ', t: 'none', v: 0, w: 40 }, { l: '۱ کوپن', t: 'coupons', v: 1, w: 25 }, { l: '۲ کوپن', t: 'coupons', v: 2, w: 15 }, { l: 'تخفیف ۳٪', t: 'discount', v: 3, w: 12 }, { l: 'تخفیف ۱۰٪', t: 'discount', v: 10, w: 5 }, { l: '۵ کوپن', t: 'coupons', v: 5, w: 3 }] };
const loy = () => Object.assign({}, LOY_DEF, db.settings.loyalty || {});
const CODE_CH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const rnd = n => crypto.randomBytes(4).readUInt32BE(0) % n;
const rndCode = n => Array.from({ length: n }, () => CODE_CH[rnd(CODE_CH.length)]).join('');
const newCode = () => { let c; do { c = rndCode(6); } while (db.users.some(u => u.code === c)); return c; };
let migrated = false;
db.users.forEach(u => {
  if (!u.code) { u.code = newCode(); migrated = true; }
  if (typeof u.coupons !== 'number') { u.coupons = 0; migrated = true; }
  if (!Array.isArray(u.discounts)) { u.discounts = []; migrated = true; }
});
// Migration defaults are persisted on the next successful write.

function backup() {
  try {
    const d = path.join(path.dirname(FILE), 'backups'); fs.mkdirSync(d, { recursive: true });
    const n = path.join(d, 'data-' + new Date().toISOString().slice(0, 10) + '.json');
    if (fs.existsSync(FILE) && !fs.existsSync(n)) fs.copyFileSync(FILE, n);
    fs.readdirSync(d).sort().slice(0, -14).forEach(f => fs.unlinkSync(path.join(d, f)));
  } catch (e) { console.log('backup error', e.message); }
}
if (!process.env.VERCEL) { backup(); setInterval(backup, 6 * 3600 * 1000); }
const digits = s => String(s || '').replace(/[۰-۹]/g, c => c.charCodeAt(0) - 1776).replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632).trim();
const hash = (p, salt) => crypto.scryptSync(p, salt, 32).toString('hex');
const isAdmin = u => u && (ADMIN_PHONE ? u.phone === digits(ADMIN_PHONE) : u.id === (db.users[0]||{}).id);
const maintenanceEnabled = () => !!(db.settings && db.settings.maintenanceEnabled);
const maintenanceAllowed = u => !maintenanceEnabled() || !!(u && (isAdmin(u) || (db.settings.maintenanceAllowedPhones || []).includes(digits(u.phone))));
const maintenancePublic = u => ({ enabled: maintenanceEnabled(), allowed: maintenanceAllowed(u), message: String((db.settings && db.settings.maintenanceMessage) || 'سایت در حال تعمیر یا بروزرسانی است. لطفاً بعداً مراجعه کنید.') });
const hits = {};
setInterval(() => { const n = Date.now(); for (const k in hits) { hits[k] = hits[k].filter(t => n - t < 600000); if (!hits[k].length) delete hits[k]; } }, 600000);
const limited = ip => { const n = Date.now(), a = (hits[ip] || []).filter(t => n - t < 600000); a.push(n); hits[ip] = a; return a.length > 15; };

const send = (res, code, obj, headers = {}) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', ...headers }); res.end(JSON.stringify(obj)); };
const body = req => new Promise((resolve, reject) => { let s = ''; const max = process.env.VERCEL ? 4.2 * 1024 * 1024 : 18 * 1024 * 1024; req.on('data', c => { s += c; if (s.length > max) { reject(new Error('حجم درخواست بیش از حد مجاز است. برای هر رسید حداکثر ۲٫۸ مگابایت انتخاب کنید.')); req.destroy(); } }); req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { resolve({}); } }); req.on('error', reject); });
const userOf = req => { const m = /sid=([a-f0-9]+)/.exec(req.headers.cookie || ''); const id = m && db.sessions[m[1]]; return id ? db.users.find(u => u.id === id) : null; };
const pub = u => u && { name: u.name, phone: u.phone, admin: !!isAdmin(u), card: u.card || '', wallet: u.wallet || 0, date: u.date || '' };
const receiptPublic = x => ({ name: x.name, type: x.type, data: x.path ? ('/api/receipts/view?path=' + encodeURIComponent(x.path)) : x.data });
const nextOrderNo = () => { const used = new Set(db.orders.map(o => Number(o.orderNo)).filter(n => Number.isInteger(n) && n > 0)); let n = 1; while (used.has(n)) n++; return n; };
const nextWalletRequestNo = () => { const used = new Set(db.walletRequests.map(w => Number(w.requestNo)).filter(n => Number.isInteger(n) && n > 0)); let n = 1; while (used.has(n)) n++; return n; };
const ord = (o, withUser, uid) => ({ id: o.id, no: o.orderNo || o.id, b: o.mode === 'buy', c: o.coin, q: o.q, t: o.total, s: o.status, d: o.date, n: o.info || '', dc: o.discPct || 0, r: o.rating || 0, pay: o.pay || 'card', payout: o.payout || 'card', receipts: (o.receipts || []).map(receiptPublic), netQ: o.netQ || o.q, feePct: o.feePct || 0, ...(uid ? { m: o.userId === uid } : {}), ...(withUser ? { u: o.userName + ' - ' + o.phone } : {}) });

function baleCfg() {
  const old = db.settings.baleBot || {};
  if (!old.webhookSecret) old.webhookSecret = crypto.randomBytes(24).toString('hex');
  if (!old.cronSecret) old.cronSecret = crypto.randomBytes(24).toString('hex');
  db.settings.baleBot = Object.assign({ token:'', channelId:'', groupId:'', intervalHours:6, autoPrices:false, publishOrders:true, publishReviews:true, lastPriceAt:0, orderMessages:{}, rubikaBot:{token:'',channelId:'',groupId:'',botLink:''}, botLink:'' }, old);
  db.settings.baleBot.rubikaBot = Object.assign({token:'',channelId:'',groupId:'',botLink:''}, db.settings.baleBot.rubikaBot || {});
  return db.settings.baleBot;
}
async function baleCall(method, payload, tokenOverride) {
  const cfg = baleCfg(), token = tokenOverride || cfg.token;
  if (!token) throw new Error('توکن ربات بله ثبت نشده است.');
  const r = await fetch('https://tapi.bale.ai/bot' + token + '/' + method, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload || {}) });
  let j={}; try { j=await r.json(); } catch {}
  if (!r.ok || j.ok === false) throw new Error(j.description || j.error || ('خطای ارتباط با بله ('+r.status+')'));
  return j.result || j;
}
function configuredPlatforms() {
  const b = baleCfg();
  const list = [];
  if (b.token && (b.channelId || b.groupId)) list.push({ platform:'bale', token:b.token, targets:[b.channelId,b.groupId].filter((x,i,a)=>x&&a.indexOf(x)===i), botLink:String(b.botLink||'').trim(), channelLink:String((db.settings||{}).bale||'').trim() });
  const r = b.rubikaBot || {};
  if (r.token && (r.channelId || r.groupId)) list.push({ platform:'rubika', token:r.token, targets:[r.channelId,r.groupId].filter((x,i,a)=>x&&a.indexOf(x)===i), botLink:String(r.botLink||'').trim(), channelLink:String((db.settings||{}).rubika||'').trim() });
  return list;
}
function priceReportText() {
  const rows = db.coins.filter(c=>c.active!==false).map(c => `${c.e||'🪙'} ${c.n}\n🟢 خرید: ${Number(c.buy||0).toLocaleString('fa-IR')} تومان\n🔴 فروش: ${Number(c.sell||0).toLocaleString('fa-IR')} تومان\n📦 موجودی: ${Number(c.stock||0).toLocaleString('fa-IR')} عدد`).join('\n\n');
  const platforms = configuredPlatforms();
  const footer = ['━━━━━━━━━━━━━━━━','🛒 برای خرید و فروش سکه (خرید بدون کارمزد)، سفارش خود را از راه‌های زیر ثبت کنید:'];
  const website=String((db.settings||{}).website||'').trim();
  if(website) footer.push('', `🌐 سایت: ${website}`);
  for (const p of platforms) {
    const links=[];
    if (p.botLink) links.push(`🤖 ربات ${p.platform==='bale'?'بله':'روبیکا'}: ${p.botLink}`);
    if (p.channelLink) links.push(`📢 کانال ${p.platform==='bale'?'بله':'روبیکا'}: ${p.channelLink}`);
    if (links.length) footer.push('', p.platform==='bale'?'💙 راه‌های ارتباطی بله:':'🟣 راه‌های ارتباطی روبیکا:', ...links);
  }
  footer.push('', '⚡ موجودی محدود است؛ قیمت‌ها لحظه‌ای تغییر می‌کنند.');
  return `📢 گزارش قیمت و موجودی ابی سکه\n🕒 ${new Date().toLocaleString('fa-IR',{timeZone:'Asia/Tehran'})}\n━━━━━━━━━━━━━━\n${rows}\n\n${footer.join('\n')}`.slice(0,3900);
}
async function rubikaCall(method, payload, tokenOverride) {
  const rCfg=baleCfg().rubikaBot||{}, token=tokenOverride||rCfg.token;
  if(!token) throw new Error('توکن ربات روبیکا ثبت نشده است.');
  const r=await fetch('https://botapi.rubika.ir/v3/'+token+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload||{})});
  let j={}; try{j=await r.json()}catch{}
  if(!r.ok || (j.status && j.status!=='OK') || (j.status_det && j.status_det!=='OK')) throw new Error(j.status_det||j.message||('خطای ارتباط با روبیکا ('+r.status+')'));
  return j.data||j;
}

function orderPostText(o) {
  const buy=o.mode==='buy';
  return `🆕 سفارش جدید ابی سکه\n━━━━━━━━━━━━━━\n🆔 شماره سفارش: #${o.orderNo||o.id}\n${buy?'🟢 خرید':'🔴 فروش'}\n🪙 نوع سکه: ${o.coin}\n📦 تعداد: ${Number(o.q).toLocaleString('fa-IR')} عدد\n💰 مبلغ: ${Number(o.total).toLocaleString('fa-IR')} تومان\n👤 مشتری: ${o.userName||'مشتری'}\n⏳ وضعیت: در انتظار بررسی\n━━━━━━━━━━━━━━`;
}
function orderStatusText(o) {
  const buy=o.mode==='buy';
  const status=o.status==='done'?'✅ سفارش تأیید شد':'❌ سفارش رد شد';
  return `${status}\n━━━━━━━━━━━━━━\n🆔 شماره سفارش: #${o.orderNo||o.id}\n${buy?'🟢 خرید':'🔴 فروش'}\n🪙 نوع سکه: ${o.coin}\n📦 تعداد: ${Number(o.q).toLocaleString('fa-IR')} عدد\n💰 مبلغ: ${Number(o.total).toLocaleString('fa-IR')} تومان\n👤 مشتری: ${o.userName||'مشتری'}\n━━━━━━━━━━━━━━`;
}
async function publishToTargets(text, editRefs) {
  const refs={};
  for (const p of configuredPlatforms()) for (const chatId of p.targets) {
    const key=p.platform+':'+chatId, old=editRefs&&editRefs[key];
    try {
      let result;
      if(p.platform==='bale') {
        const method=old&&old.messageId?'editMessageText':'sendMessage';
        result=await baleCall(method,old&&old.messageId?{chat_id:chatId,message_id:old.messageId,text}:{chat_id:chatId,text},p.token);
      } else {
        const method=old&&old.messageId?'editMessageText':'sendMessage';
        result=await rubikaCall(method,old&&old.messageId?{chat_id:chatId,message_id:old.messageId,text}:{chat_id:chatId,text},p.token);
      }
      const mid=result.message_id||result.messageId||(result.message&&result.message.message_id);
      if(mid) refs[key]={messageId:mid}; else if(old) refs[key]=old;
    } catch(e) { console.error(p.platform+' publish failed:',chatId,e.message); }
  }
  return refs;
}
async function publishNewOrder(o) {
  const cfg=baleCfg(); if(!cfg.publishOrders || !configuredPlatforms().length) return;
  const refs=await publishToTargets(orderPostText(o));
  cfg.orderMessages=cfg.orderMessages||{}; cfg.orderMessages[String(o.id)]=refs;
  await save();
}
async function publishOrderStatus(o) {
  const cfg=baleCfg(); if(!cfg.publishOrders) return;
  cfg.orderMessages=cfg.orderMessages||{};
  const refs=cfg.orderMessages[String(o.id)]||{};
  if(!Object.keys(refs).length) return;
  const updated=await publishToTargets(orderStatusText(o),refs);
  cfg.orderMessages[String(o.id)]=Object.assign({},refs,updated); await save();
}
async function publishReview(o) {
  const cfg=baleCfg(); if(!cfg.publishReviews || !configuredPlatforms().length) return;
  const stars='⭐'.repeat(o.rating||0)+'☆'.repeat(5-(o.rating||0));
  const text=`💎 رضایت مشتریان ابی سکه\n━━━━━━━━━━━━━━\n${stars} (${o.rating} از ۵)\n👤 مشتری: ${o.userName||'مشتری'}\n🛒 معامله: ${o.mode==='buy'?'خرید':'فروش'} ${o.coin}\n📦 تعداد: ${Number(o.q).toLocaleString('fa-IR')} عدد\n${o.review?`💬 نظر مشتری: «${o.review}»\n`:''}🆔 سفارش: #${o.orderNo||o.id}\n━━━━━━━━━━━━━━\n🙏 از اعتماد شما سپاسگزاریم.`;
  await publishToTargets(text);
}

async function publishPrices(manual=false) {
  const platforms=configuredPlatforms();
  if(!platforms.length) throw new Error('ابتدا حداقل یکی از ربات‌های بله یا روبیکا را همراه با شناسه مقصد تنظیم کنید.');
  const refs=await publishToTargets(priceReportText());
  if(!Object.keys(refs).length) throw new Error('ارسال به هیچ‌یک از مقصدها موفق نبود؛ توکن، شناسه مقصد و دسترسی ربات‌ها را بررسی کنید.');
  const cfg=baleCfg(); cfg.lastPriceAt=Date.now(); await save(); return {sent:Object.keys(refs).length,manual};
}

const handler = async (req, res) => {
  const url = req.url.split('?')[0];
  const ip = (TRUST_PROXY && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress;
  const secure = TRUST_PROXY && req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  if (req.method === 'GET' && (url === '/' || url === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'public', 'index.html')));
  }
  if (!url.startsWith('/api/')) return send(res, 404, { error: 'پیدا نشد' });
  if (process.env.VERCEL && !USE_SUPABASE) return send(res, 503, { error: 'اتصال امن دیتابیس تنظیم نشده است؛ متغیرهای Supabase را در تنظیمات پروژه وارد کنید.' });
  if (USE_SUPABASE) await loadRemoteState();
  const u = userOf(req), b = req.method === 'POST' || req.method === 'PATCH' ? await body(req) : {};

  if (url === '/api/bale/webhook' && req.method === 'POST') {
    const key=new URL(req.url,'http://localhost').searchParams.get('key');
    if(!key || key!==baleCfg().webhookSecret) return send(res,403,{ok:false});
    // This integration only needs webhook reachability; channel publishing is outbound.
    return send(res,200,{ok:true});
  }
  if (url === '/api/bale/cron' && req.method === 'GET') {
    const key=new URL(req.url,'http://localhost').searchParams.get('key'), cfg=baleCfg();
    if(!key || key!==cfg.cronSecret) return send(res,403,{error:'دسترسی غیرمجاز'});
    const interval=Math.max(1,Math.min(24,Number(cfg.intervalHours)||6))*3600000;
    if(!cfg.autoPrices) return send(res,200,{ok:true,skipped:'disabled'});
    if(Date.now()-(Number(cfg.lastPriceAt)||0)<interval) return send(res,200,{ok:true,skipped:'not-due'});
    const result=await publishPrices(false); return send(res,200,{ok:true,...result});
  }

  // در حالت تعمیر، فقط مدیر و شماره‌های مجاز به APIهای سایت دسترسی دارند.
  // ورود و خروج باز می‌ماند تا کاربران مجاز بتوانند وارد حساب شوند.
  if (url === '/api/me') return send(res, 200, { user: pub(u), maintenance: maintenancePublic(u) });
  if (url === '/api/register' && maintenanceEnabled()) return send(res, 503, { error: maintenancePublic(u).message, maintenance: true });
  if (url !== '/api/login' && url !== '/api/logout' && !maintenanceAllowed(u)) return send(res, 503, { error: maintenancePublic(u).message, maintenance: true });

  if (url === '/api/receipts/upload' && req.method === 'POST') {
    if (!u) return send(res, 401, { error: 'ابتدا وارد حساب شوید.' });
    if (!b || !RECEIPT_TYPES[b.type] || typeof b.data !== 'string') return send(res, 400, { error: 'فایل رسید معتبر نیست.' });
    try { const receipt = await uploadReceipt(u.id, b); return send(res, 200, { receipt }); }
    catch (e) { return send(res, 400, { error: e.message || 'بارگذاری رسید ناموفق بود.' }); }
  }
  if (url === '/api/receipts/view' && req.method === 'GET') {
    if (!u) return send(res, 401, { error: 'ابتدا وارد حساب شوید.' });
    const objectPath = String(new URL(req.url, 'http://localhost').searchParams.get('path') || '');
    const allowed = objectPath && (db.orders.some(o => (isAdmin(u) || o.userId === u.id) && (o.receipts || []).some(x => x.path === objectPath)) || db.walletRequests.some(w => (isAdmin(u) || w.userId === u.id) && (w.receipts || []).some(x => x.path === objectPath)));
    if (!allowed) return send(res, 403, { error: 'به این رسید دسترسی ندارید.' });
    try { const signed = await signedReceiptUrl(objectPath); res.writeHead(302, { Location: signed, 'Cache-Control': 'private, no-store' }); return res.end(); }
    catch (e) { return send(res, 500, { error: 'دریافت رسید ناموفق بود.' }); }
  }

  if (url === '/api/coins' && req.method === 'GET') {
    // Public API: return only fields required by the customer-facing website.
    // Never serialize the complete database settings or raw coin objects here.
    const publicCoins = db.coins
      .filter(c => c.active !== false)
      .map(c => ({
        e: c.e, n: c.n, buy: c.buy, sell: c.sell,
        stock: c.stock, active: c.active !== false,
        destination: c.destination || ''
      }));
    const L = loy();
    const publicLoyalty = {
      perTrade: L.perTrade, perReferral: L.perReferral, refCap: L.refCap,
      discCost: L.discCost, discPct: L.discPct, spinCost: L.spinCost,
      wheel: Array.isArray(L.wheel) ? L.wheel.map(x => ({
        l: x.l, t: x.t, v: x.v, w: x.w
      })) : []
    };
    const st = db.settings || {};
    const publicSettings = {
      bale: st.bale || '', rubika: st.rubika || '', support: st.support || '', website: st.website || '',
      card: st.card || CARD, walletCard: st.walletCard || '',
      cardOwner: st.cardOwner || CARD_OWNER, rules: st.rules || DEFAULT_RULES,
      minOrder: st.minOrder || 200, sellFeePct: st.sellFeePct || 0,
      minWithdraw: st.minWithdraw || 1000,
      sellBankRestrictionEnabled: st.sellBankRestrictionEnabled !== false,
      sellCardAllowed: (() => { const card = digits(u && u.card || '').replace(/[\s-]/g, ''); const bank = detectCardBank(card); return st.sellBankRestrictionEnabled === false || card.startsWith('621986') || !!(bank && (st.sellAllowedBanks || []).includes(bank.id)); })(),
      detectedCardBank: detectCardBank(u && u.card || ''),
      ...(isAdmin(u) ? { sellAllowedBanks: st.sellAllowedBanks || [], sellBankOptions: SELL_BANK_OPTIONS } : {}),
      loyalty: publicLoyalty
    };
    return send(res, 200, {
      coins: publicCoins,
      allCoins: isAdmin(u) ? db.coins : undefined,
      card: publicSettings.card,
      cardOwner: publicSettings.cardOwner,
      settings: publicSettings,
      v: VERSION
    });
  }
  if (url === '/api/stats') {
    const cnt = {}; let t = 0;
    db.orders.forEach(o => { if (o.status === 'done') { t++; cnt[o.userId] = (cnt[o.userId] || 0) + 1; } });
    const top = Object.keys(cnt).sort((x, y) => cnt[y] - cnt[x]).slice(0, 5).map(id => { const u = db.users.find(z => z.id === id); return { n: u ? u.name.split(' ')[0] : '-', c: cnt[id] }; });
    const rs = db.orders.filter(o => o.rating);
    const rating = { count: rs.length, avg: rs.length ? Math.round(rs.reduce((a, o) => a + o.rating, 0) / rs.length * 10) / 10 : 0 };
    return send(res, 200, { users: db.users.length, trades: t, top, rating });
  }
  if (url === '/api/register' || url === '/api/login') {
    if (limited(ip)) return send(res, 429, { error: 'تلاش‌های زیاد؛ چند دقیقه بعد دوباره امتحان کنید.' });
    let phone, pass, user;
    if (url === '/api/register') {
      // اعتبارسنجی ثبت‌نام به ترتیب فیلدهای فرم: نام، کارت، موبایل، رمز عبور
      const name = String(b.name || '').trim().slice(0, 40);
      if (name.length < 3) return send(res, 400, { error: 'نام و نام خانوادگی را وارد کنید.' });
      const card = digits(b.card || '').replace(/[\s-]/g, '');
      if (!/^\d{16}$/.test(card)) return send(res, 400, { error: 'شماره کارت ۱۶ رقمی خود را وارد کنید.' });
      phone = digits(b.phone);
      if (!/^09\d{9}$/.test(phone)) return send(res, 400, { error: 'شماره موبایل معتبر نیست.' });
      pass = String(b.password || '');
      if (pass.length < 6) return send(res, 400, { error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
      user = db.users.find(x => x.phone === phone);
      if (user) return send(res, 400, { error: 'این شماره قبلاً ثبت‌نام کرده است.' });
      const refc = String(b.ref || '').trim().toUpperCase().slice(0, 20);
      const inviter = refc ? db.users.find(x => x.code === refc) : null;
      if (refc && !inviter) return send(res, 400, { error: 'کد معرف معتبر نیست؛ آن را اصلاح کنید یا خالی بگذارید.' });
      const salt = crypto.randomBytes(16).toString('hex');
      user = { id: crypto.randomBytes(16).toString('hex'), name, phone, card, wallet: 0, salt, hash: hash(pass, salt), ref: refc, refBy: inviter ? inviter.id : '', code: newCode(), coupons: 0, discounts: [], date: new Date().toISOString() };
      db.users.push(user);
      const LY = loy();
      if (inviter && (inviter.refCount || 0) < LY.refCap) { inviter.coupons = (inviter.coupons || 0) + LY.perReferral; inviter.refCount = (inviter.refCount || 0) + 1; }
    } else {
      phone = digits(b.phone);
      pass = String(b.password || '');
      if (!/^09\d{9}$/.test(phone)) return send(res, 400, { error: 'شماره موبایل معتبر نیست.' });
      if (pass.length < 6) return send(res, 400, { error: 'رمز عبور باید حداقل ۶ کاراکتر باشد.' });
      user = db.users.find(x => x.phone === phone);
      if (!user || !crypto.timingSafeEqual(Buffer.from(hash(pass, user.salt)), Buffer.from(user.hash))) {
        return send(res, 401, { error: 'شماره یا رمز عبور اشتباه است.' });
      }
    }
    const sid = crypto.randomBytes(24).toString('hex'); db.sessions[sid] = user.id;
    Object.keys(db.sessions).filter(k => db.sessions[k] === user.id).slice(0, -5).forEach(k => delete db.sessions[k]);
    await save();
    return send(res, 200, { user: pub(user) }, { 'Set-Cookie': `sid=${sid}; HttpOnly; SameSite=Lax; Path=/; Max-Age=2592000${secure}` });
  }
  if (url === '/api/logout') {
    const m = /sid=([a-f0-9]+)/.exec(req.headers.cookie || ''); if (m) { delete db.sessions[m[1]]; await save(); }
    return send(res, 200, {}, { 'Set-Cookie': 'sid=; Path=/; Max-Age=0' });
  }
  if (!u) return send(res, 401, { error: 'ابتدا وارد حساب شوید.' });

  if (url === '/api/profile' && req.method === 'PATCH') {
    const current = String(b.currentPassword || '');
    if (!current || !crypto.timingSafeEqual(Buffer.from(hash(current, u.salt)), Buffer.from(u.hash))) return send(res, 401, { error: 'رمز عبور فعلی صحیح نیست.' });
    const name = String(b.name || '').trim().slice(0, 40);
    const card = digits(b.card || '').replace(/[\s-]/g, '');
    if (name.length < 3) return send(res, 400, { error: 'نام و نام خانوادگی را کامل وارد کنید.' });
    if (!/^\d{16}$/.test(card)) return send(res, 400, { error: 'شماره کارت باید دقیقاً ۱۶ رقم باشد.' });
    u.name = name; u.card = card;
    await save();
    return send(res, 200, { ok: true, user: pub(u) });
  }
  if (url === '/api/profile/password' && req.method === 'PATCH') {
    const current = String(b.currentPassword || ''), next = String(b.newPassword || ''), confirm = String(b.confirmPassword || '');
    if (!current || !crypto.timingSafeEqual(Buffer.from(hash(current, u.salt)), Buffer.from(u.hash))) return send(res, 401, { error: 'رمز عبور فعلی صحیح نیست.' });
    if (next.length < 6 || next.length > 100) return send(res, 400, { error: 'رمز جدید باید بین ۶ تا ۱۰۰ کاراکتر باشد.' });
    if (next !== confirm) return send(res, 400, { error: 'تکرار رمز جدید مطابقت ندارد.' });
    u.salt = crypto.randomBytes(16).toString('hex'); u.hash = hash(next, u.salt);
    await save();
    return send(res, 200, { ok: true, message: 'رمز عبور با موفقیت تغییر کرد.' });
  }

  if (url === '/api/orders' && req.method === 'GET')
    return send(res, 200, { orders: db.orders.filter(o => isAdmin(u) || o.userId === u.id).slice(-200).reverse().map(o => ord(o, isAdmin(u), u.id)) });
  if (url === '/api/orders' && req.method === 'POST') {
    const c = db.coins.filter(x => x.active !== false)[+b.i], q = Math.floor(+b.q), buy = b.mode === 'buy';
    const pay = b.pay === 'wallet' ? 'wallet' : 'card';
    const payout = b.payout === 'wallet' ? 'wallet' : 'card';
    const minOrder = Math.max(1, Math.floor(+db.settings.minOrder || 200));
    if (!c || !(q >= minOrder && q <= 1e7)) return send(res, 400, { error: 'حداقل تعداد سفارش ' + minOrder + ' عدد است.' });
    if (!isAdmin(u) && db.orders.filter(x => x.userId === u.id && x.status === 'pending').length >= 3)
      return send(res, 400, { error: 'شما ۳ سفارش در انتظار دارید؛ لطفاً منتظر تأیید یا رد آن‌ها توسط مدیریت بمانید.' });
    if (buy && q > c.stock) return send(res, 400, { error: 'موجودی کافی نیست.' });
    const feePct = buy ? 0 : Math.max(0, Math.min(90, +db.settings.sellFeePct || 0));
    const netQ = buy ? q : Math.max(0, Math.floor(q * (1 - feePct / 100) + 1e-9)); // گرد کردن تعداد خالص به پایین
    if (!buy && netQ < 1) return send(res, 400, { error: 'تعداد پس از کسر کارمزد قابل قبول نیست.' });
    if (buy && pay === 'wallet' && (u.wallet || 0) < Math.round(q * c.buy * 100) / 100) return send(res, 400, { error: 'موجودی کیف پول کافی نیست.' });
    const info = digits(String(b.info || '')).slice(0, 60);
    const receipts = Array.isArray(b.receipts) ? b.receipts : [];
    if (!(buy && pay === 'wallet') && !receipts.length) return send(res, 400, { error: 'حداقل یک رسید پرداخت یا ارسال سکه بارگذاری کنید.' });
    if (receipts.length > 5 || receipts.some(x => !x || !RECEIPT_TYPES[x.type] || (USE_SUPABASE ? !(typeof x.path === 'string' && x.path.startsWith(u.id + '/')) : !(typeof x.data === 'string' && x.data.startsWith('data:'))))) return send(res, 400, { error: 'حداکثر ۵ فایل معتبر تصویر یا PDF لازم است؛ رسیدها را دوباره بارگذاری کنید.' });
    if (buy && !/^09\d{9}$/.test(info)) return send(res, 400, { error: 'شماره موبایل ۱۱ رقمی (مثل 09123456789) را برای دریافت سکه وارد کنید.' });
    if (!buy && payout === 'card') {
      const registeredCard = digits(u.card || '').replace(/[\s-]/g, '');
      const requestedCard = digits(info).replace(/[\s-]/g, '');
      const detectedBank = detectCardBank(registeredCard);
      const allowedBanks = Array.isArray(db.settings.sellAllowedBanks) ? db.settings.sellAllowedBanks : [];
      const bankRestrictionEnabled = db.settings.sellBankRestrictionEnabled !== false;
      if (!registeredCard || (bankRestrictionEnabled && !registeredCard.startsWith('621986') && (!detectedBank || !allowedBanks.includes(detectedBank.id)))) return send(res, 403, { error: 'بانک کارت ثبت‌شده شما برای دریافت وجه فروش فعال نیست؛ لطفاً روش دریافت به کیف پول را انتخاب کنید.' });
      if (!/^\d{16}$/.test(requestedCard) || requestedCard !== registeredCard) return send(res, 400, { error: 'برای دریافت وجه، فقط کارت ثبت‌شده و تأییدشده حساب شما قابل استفاده است.' });
    }
    let pct = 0, dcode = null;
    if (b.disc) {
      if (!buy) return send(res, 400, { error: 'کد تخفیف فقط برای خرید قابل استفاده است.' });
      dcode = (u.discounts || []).find(x => x.code === String(b.disc) && !x.used);
      if (!dcode) return send(res, 400, { error: 'کد تخفیف معتبر نیست یا قبلاً استفاده شده است.' });
      pct = dcode.pct;
    }
    if (buy) c.stock -= q;
    const o = { id: ++db.seq, orderNo: nextOrderNo(), userId: u.id, userName: u.name, phone: u.phone, info, mode: buy ? 'buy' : 'sell', payoutBank: (!buy && payout === 'card' ? (detectCardBank(u.card || '') || {}).name || '' : ''), coin: c.n, q, netQ, feePct, total: Math.round((buy ? q * c.buy * (1 - pct / 100) : netQ * c.sell) * 100) / 100, discCode: dcode ? dcode.code : '', discPct: pct, pay, payout, receipts: receipts.map(x => USE_SUPABASE ? ({ name:String(x.name || 'receipt').slice(0,100), type:x.type, path:x.path }) : ({ name:String(x.name || 'receipt').slice(0,100), type:x.type, data:x.data })), status: 'pending', date: new Date().toISOString() };
    if (dcode) dcode.used = true;
    if (buy && pay === 'wallet') { u.wallet -= o.total; o.walletDebited = true; (u.walletLog=u.walletLog||[]).push({type:'debit',amount:o.total,reason:'پرداخت سفارش خرید #'+o.id,date:new Date().toISOString()}); }
    db.orders.push(o); await save();
    try { await publishNewOrder(o); } catch(e) { console.error('Bale order publish error:',e.message); }
    return send(res, 200, { order: ord(o) });
  }
  const lsum = () => ({ coupons: u.coupons || 0, code: u.code, invited: db.users.filter(x => x.refBy === u.id).length, discounts: (u.discounts || []).filter(d => !d.used).map(d => ({ code: d.code, pct: d.pct })), cfg: loy() });
  if (url === '/api/loyalty' && req.method === 'GET') return send(res, 200, lsum());
  if (url === '/api/redeem' && req.method === 'POST') {
    const L = loy();
    if (!(L.discCost > 0)) return send(res, 400, { error: 'این بخش فعال نیست.' });
    if ((u.coupons || 0) < L.discCost) return send(res, 400, { error: 'کوپن کافی ندارید.' });
    u.coupons -= L.discCost;
    (u.discounts = u.discounts || []).push({ code: 'T' + rndCode(7), pct: L.discPct, used: false, date: new Date().toISOString() });
    await save(); return send(res, 200, lsum());
  }
  if (url === '/api/spin' && req.method === 'POST') {
    const L = loy(), tw = L.wheel.reduce((a, p) => a + p.w, 0);
    if (!(L.spinCost > 0) || L.wheel.length < 2 || !(tw > 0)) return send(res, 400, { error: 'گردونه فعال نیست.' });
    if ((u.coupons || 0) < L.spinCost) return send(res, 400, { error: 'کوپن کافی ندارید.' });
    u.coupons -= L.spinCost;
    let r = rnd(tw), i = 0; while (r >= L.wheel[i].w) { r -= L.wheel[i].w; i++; }
    const pz = L.wheel[i];
    if (pz.t === 'coupons') u.coupons += pz.v;
    else if (pz.t === 'discount') (u.discounts = u.discounts || []).push({ code: 'T' + rndCode(7), pct: pz.v, used: false, date: new Date().toISOString() });
    db.spins = (db.spins || []).concat({ u: u.id, phone: u.phone, p: pz.l, date: new Date().toISOString() }).slice(-300);
    await save(); return send(res, 200, Object.assign({ i, prize: pz }, lsum()));
  }
  const mr = /^\/api\/orders\/(\d+)\/rate$/.exec(url);
  if (mr && req.method === 'POST') {
    const o = db.orders.find(x => x.id === +mr[1] && x.userId === u.id), st = Math.floor(+b.stars);
    if (!o || o.status !== 'done' || o.rating || !(st >= 1 && st <= 5)) return send(res, 400, { error: 'امکان ثبت امتیاز برای این سفارش نیست.' });
    o.rating = st; o.review = String(b.review||'').trim().slice(0,500); await save();
    try { await publishReview(o); } catch(e) { console.error('Bale review publish error:',e.message); }
    return send(res, 200, { order: ord(o, false, u.id) });
  }
  if (url === '/api/wallet' && req.method === 'GET') return send(res,200,{balance:u.wallet||0,log:(u.walletLog||[]).slice(-100).reverse(),card:u.card||'',requests:db.walletRequests.filter(r=>r.userId===u.id).slice(-30).reverse().map(r=>({id:r.id,no:r.requestNo||r.id,kind:r.kind,amount:r.amount,status:r.status,date:r.date}))});
  if (url === '/api/wallet/topup' && req.method === 'POST') {
    const amount=Math.floor(+b.amount), files=Array.isArray(b.receipts)?b.receipts:[];
    if(!(amount>=1000&&amount<=100000000)) return send(res,400,{error:'مبلغ افزایش کیف پول باید بین ۱٬۰۰۰ تا ۱۰۰٬۰۰۰٬۰۰۰ تومان باشد.'});
    if(!files.length||files.length>5||files.some(x=>!x||!RECEIPT_TYPES[x.type]||(USE_SUPABASE ? !(typeof x.path==='string'&&x.path.startsWith(u.id+'/')) : !(typeof x.data==='string'&&x.data.startsWith('data:'))))) return send(res,400,{error:'حداقل یک رسید معتبر تصویر یا PDF (حداکثر ۵ فایل) لازم است.'});
    const r={id:++db.seq,requestNo:nextWalletRequestNo(),userId:u.id,userName:u.name,phone:u.phone,kind:'topup',amount,card:'',receipts:files.map(x=>USE_SUPABASE?({name:String(x.name||'receipt').slice(0,100),type:x.type,path:x.path}):({name:String(x.name||'receipt').slice(0,100),type:x.type,data:x.data})),status:'pending',date:new Date().toISOString()}; db.walletRequests.push(r);await save();return send(res,200,{request:{id:r.id,no:r.requestNo,status:r.status}});
  }
  if (url === '/api/wallet/withdraw' && req.method === 'POST') {
    const amount=Math.floor(+b.amount), card=digits(b.card||'').replace(/[\s-]/g,'');
    const minWithdraw = Math.max(1, Math.floor(+db.settings.minWithdraw || 1000));
    if(!(amount>=minWithdraw&&amount<=100000000)) return send(res,400,{error:'حداقل مبلغ برداشت '+minWithdraw.toLocaleString('fa-IR')+' تومان است و مبلغ باید حداکثر ۱۰۰٬۰۰۰٬۰۰۰ تومان باشد.'});
    if(!/^\d{16}$/.test(card)) return send(res,400,{error:'شماره کارت مقصد باید ۱۶ رقم باشد.'});
    if((u.wallet||0)<amount) return send(res,400,{error:'موجودی کیف پول کافی نیست.'});
    if(db.walletRequests.some(x=>x.userId===u.id&&x.kind==='withdraw'&&x.status==='pending')) return send(res,400,{error:'یک درخواست برداشت در انتظار بررسی دارید.'});
    u.wallet-=amount;(u.walletLog=u.walletLog||[]).push({type:'debit',amount,reason:'رزرو مبلغ برای درخواست برداشت',date:new Date().toISOString()});
    const r={id:++db.seq,requestNo:nextWalletRequestNo(),userId:u.id,userName:u.name,phone:u.phone,kind:'withdraw',amount,card,receipts:[],status:'pending',date:new Date().toISOString()};db.walletRequests.push(r);await save();return send(res,200,{request:{id:r.id,no:r.requestNo,status:r.status}});
  }
  if (!isAdmin(u)) return send(res, 403, { error: 'دسترسی ندارید.' });
  if (url === '/api/admin/maintenance' && req.method === 'GET') return send(res, 200, { config: { enabled: maintenanceEnabled(), allowedPhones: db.settings.maintenanceAllowedPhones || [], message: db.settings.maintenanceMessage || 'سایت در حال تعمیر یا بروزرسانی است. لطفاً بعداً مراجعه کنید.' } });
  if (url === '/api/admin/maintenance' && req.method === 'POST') {
    const raw = Array.isArray(b.allowedPhones) ? b.allowedPhones : String(b.allowedPhones || '').split(/[\n,،;；]+/);
    const phones = [...new Set(raw.map(x => digits(x).replace(/[\s-]/g, '')).filter(Boolean))];
    if (phones.some(x => !/^09\d{9}$/.test(x))) return send(res, 400, { error: 'شماره‌های مجاز باید به شکل 09xxxxxxxxx و هر شماره در یک خط باشند.' });
    db.settings.maintenanceEnabled = !!b.enabled;
    db.settings.maintenanceAllowedPhones = phones;
    db.settings.maintenanceMessage = String(b.message || 'سایت در حال تعمیر یا بروزرسانی است. لطفاً بعداً مراجعه کنید.').trim().slice(0, 300) || 'سایت در حال تعمیر یا بروزرسانی است. لطفاً بعداً مراجعه کنید.';
    await save();
    return send(res, 200, { ok: true, config: { enabled: db.settings.maintenanceEnabled, allowedPhones: phones, message: db.settings.maintenanceMessage } });
  }
  if (url === '/api/admin/customers' && req.method === 'GET') return send(res,200,{customers:db.users.map(x=>({id:x.id,name:x.name,phone:x.phone,card:x.card||'',wallet:x.wallet||0,coupons:x.coupons||0,date:x.date}))});
  const cw = /^\/api\/admin\/customers\/([^/]+)\/wallet$/.exec(url);
  if (cw && req.method === 'PATCH') {
    const target = db.users.find(x => x.id === cw[1]);
    if (!target) return send(res,404,{error:'مشتری پیدا نشد.'});
    const rawAmount = digits(b.balance).replace(/[\s,،]/g,'');
    const newBalance = Number(rawAmount);
    const reason = String(b.reason || '').trim().slice(0,160);
    if (!rawAmount || !Number.isSafeInteger(newBalance) || newBalance < 0 || newBalance > 1000000000000) return send(res,400,{error:'موجودی باید عدد صحیح و بین صفر تا یک‌تریلیون تومان باشد.'});
    if (!reason) return send(res,400,{error:'دلیل تغییر موجودی را وارد کنید.'});
    const oldBalance = Number(target.wallet) || 0;
    const diff = newBalance - oldBalance;
    target.wallet = newBalance;
    target.walletLog = Array.isArray(target.walletLog) ? target.walletLog : [];
    if (diff !== 0) target.walletLog.push({type:diff>0?'credit':'debit',amount:Math.abs(diff),reason:'اصلاح موجودی توسط مدیریت: '+reason,date:new Date().toISOString(),adminAdjustment:true,oldBalance,newBalance});
    await save();
    return send(res,200,{ok:true,wallet:target.wallet,oldBalance,change:diff});
  }
  const cu = /^\/api\/admin\/customers\/([^/]+)$/.exec(url);
  if (cu && req.method === 'DELETE') { const target=db.users.find(x=>x.id===cu[1]); if(!target) return send(res,404,{error:'مشتری پیدا نشد.'}); if(target.id===u.id) return send(res,400,{error:'حساب مدیر فعلی قابل حذف نیست.'}); /* آزادسازی موجودی رزروشده سفارش‌های خرید در انتظار */ db.orders.filter(x=>x.userId===target.id&&x.status==='pending'&&x.mode==='buy').forEach(o=>{const c=db.coins.find(z=>z.n===o.coin);if(c)c.stock+=o.q;}); db.users=db.users.filter(x=>x.id!==target.id); db.orders=db.orders.filter(x=>x.userId!==target.id); db.walletRequests=db.walletRequests.filter(x=>x.userId!==target.id); db.spins=(db.spins||[]).filter(x=>x.u!==target.id); Object.keys(db.sessions).forEach(k=>{if(db.sessions[k]===target.id) delete db.sessions[k]}); db.users.forEach(x=>{if(x.refBy===target.id)x.refBy=''}); await save(); return send(res,200,{ok:true}); }
  if (cu && req.method === 'PATCH') { const target=db.users.find(x=>x.id===cu[1]); const pass=String(b.password||''); if(!target) return send(res,404,{error:'مشتری پیدا نشد.'}); if(pass.length<6||pass.length>100) return send(res,400,{error:'رمز جدید باید حداقل ۶ کاراکتر باشد.'}); target.salt=crypto.randomBytes(16).toString('hex'); target.hash=hash(pass,target.salt); Object.keys(db.sessions).forEach(k=>{if(db.sessions[k]===target.id) delete db.sessions[k]}); await save(); return send(res,200,{ok:true,message:'رمز جدید ثبت شد.'}); }
  if (url === '/api/admin/wallet-requests' && req.method === 'GET') return send(res,200,{requests:db.walletRequests.slice().reverse().map(r=>({id:r.id,no:r.requestNo||r.id,kind:r.kind,amount:r.amount,card:r.card,phone:r.phone,name:r.userName,status:r.status,date:r.date,receipts:(r.receipts||[]).map(receiptPublic)}))});
  const wr=/^\/api\/admin\/wallet-requests\/(\d+)$/.exec(url);
  if(wr&&req.method==='PATCH'){const r=db.walletRequests.find(x=>x.id===+wr[1]);if(!r||r.status!=='pending'||!['done','rejected'].includes(b.status))return send(res,400,{error:'درخواست قابل تغییر نیست.'});const owner=db.users.find(x=>x.id===r.userId);r.status=b.status;if(owner){if(r.kind==='topup'&&b.status==='done'){owner.wallet=(owner.wallet||0)+r.amount;(owner.walletLog=owner.walletLog||[]).push({type:'credit',amount:r.amount,reason:'افزایش کیف پول با درخواست #'+(r.requestNo||r.id),date:new Date().toISOString()});}if(r.kind==='withdraw'&&b.status==='rejected'){owner.wallet=(owner.wallet||0)+r.amount;(owner.walletLog=owner.walletLog||[]).push({type:'credit',amount:r.amount,reason:'برگشت درخواست برداشت ردشده #'+(r.requestNo||r.id),date:new Date().toISOString()});}}await save();return send(res,200,{ok:true});}
  if (url === '/api/admin/coins' && req.method === 'POST') {
    if (Array.isArray(b.coins)) {
      if (b.coins.length > 80) return send(res,400,{error:'حداکثر ۸۰ نوع سکه مجاز است.'});
      const next=[]; for (const r of b.coins) { const n=x=>Math.max(0,+x||0), name=String(r.n||'').trim().slice(0,40), dest=digits(r.destination||'').replace(/[\s-]/g,''); if(!name) return send(res,400,{error:'نام سکه نمی‌تواند خالی باشد.'}); if(dest && !/^09\d{9}$/.test(dest)) return send(res,400,{error:'شماره مقصد ارسال سکه باید شماره موبایل ۱۱ رقمی باشد.'}); next.push({e:String(r.e||'🪙').slice(0,8),n:name,buy:n(r.buy),sell:n(r.sell),stock:Math.floor(n(r.stock)),active:r.active!==false,destination:dest}); }
      db.coins=next; await save(); return send(res,200,{coins:db.coins});
    }
    if (!Array.isArray(b.rows) || b.rows.length !== db.coins.length) return send(res, 400, { error: 'داده نامعتبر.' });
    b.rows.forEach((r, i) => { const n = x => Math.max(0, +x || 0); Object.assign(db.coins[i], { buy: n(r[0]), sell: n(r[1]), stock: Math.floor(n(r[2])) }); });
    await save(); return send(res, 200, { coins: db.coins });
  }
  if (url === '/api/admin/settings' && req.method === 'POST') {
    const st = {};
    for (const k of ['bale', 'rubika', 'support', 'website']) {
      const v = String(b[k] === undefined && k === 'website' ? (db.settings.website || '') : (b[k] || '')).trim().slice(0, 200);
      if (v && !/^https?:\/\/\S+$/i.test(v)) return send(res, 400, { error: 'لینک باید کامل باشد و با https:// شروع شود.' });
      st[k] = v;
    }
    const card = String(b.card || '').trim().slice(0, 30);
    if (card && !/^[0-9۰-۹\s-]+$/.test(card)) return send(res, 400, { error: 'شماره کارت فقط باید عدد باشد.' });
    st.card = card; st.walletCard = digits(b.walletCard || '').replace(/[\s-]/g, '').slice(0,16); st.minOrder = Math.floor(+digits(b.minOrder === undefined ? db.settings.minOrder : b.minOrder)); st.sellFeePct = +digits(b.sellFeePct === undefined ? db.settings.sellFeePct : b.sellFeePct); st.minWithdraw = Math.floor(+digits(b.minWithdraw === undefined ? db.settings.minWithdraw : b.minWithdraw)); if (!(st.minOrder >= 1 && st.minOrder <= 1000000)) return send(res,400,{error:'حداقل سفارش باید بین ۱ تا ۱٬۰۰۰٬۰۰۰ باشد.'}); if (!(st.sellFeePct >= 0 && st.sellFeePct <= 90)) return send(res,400,{error:'کارمزد فروش باید بین صفر تا ۹۰ درصد باشد.'}); if (!(st.minWithdraw >= 1 && st.minWithdraw <= 100000000)) return send(res,400,{error:'حداقل برداشت باید بین ۱ تا ۱۰۰٬۰۰۰٬۰۰۰ تومان باشد.'}); if (st.walletCard && !/^\d{16}$/.test(st.walletCard)) return send(res,400,{error:'شماره کارت افزایش کیف پول باید ۱۶ رقم باشد.'}); st.cardOwner = String(b.cardOwner || '').trim().slice(0, 60);
    const rawAllowedBanks = b.sellAllowedBanks === undefined ? (db.settings.sellAllowedBanks || []) : b.sellAllowedBanks;
    const allowedBanks = Array.isArray(rawAllowedBanks) ? rawAllowedBanks : String(rawAllowedBanks || '').split(/[\n,،;；]+/);
    st.sellAllowedBanks = [...new Set(allowedBanks.map(x => String(x).trim()).filter(x => SELL_BANK_OPTIONS.some(bank => bank.id === x)))];
    st.sellBankRestrictionEnabled = b.sellBankRestrictionEnabled === undefined ? db.settings.sellBankRestrictionEnabled !== false : !!b.sellBankRestrictionEnabled;
    st.maintenanceEnabled = !!db.settings.maintenanceEnabled;
    st.maintenanceAllowedPhones = Array.isArray(db.settings.maintenanceAllowedPhones) ? db.settings.maintenanceAllowedPhones : [];
    st.maintenanceMessage = db.settings.maintenanceMessage || 'سایت در حال تعمیر یا بروزرسانی است. لطفاً بعداً مراجعه کنید.';
    st.rules = b.rules !== undefined ? String(b.rules).slice(0, 5000) : (db.settings.rules || '');
    if (db.settings.loyalty) st.loyalty = db.settings.loyalty;
    if (db.settings.baleBot) st.baleBot = db.settings.baleBot;
    db.settings = st; await save(); const safeSettings=Object.assign({},st); delete safeSettings.baleBot; return send(res, 200, { settings: safeSettings });
  }

  if (url === '/api/admin/bale' && req.method === 'GET') {
    const hadBale=db.settings.baleBot||{}; const c=baleCfg();
    if(!hadBale.webhookSecret||!hadBale.cronSecret) await save();
    const rb=c.rubikaBot||{}; return send(res,200,{config:{tokenSet:!!c.token,channelId:c.channelId||'',groupId:c.groupId||'',botLink:c.botLink||'',rubikaTokenSet:!!rb.token,rubikaChannelId:rb.channelId||'',rubikaGroupId:rb.groupId||'',rubikaBotLink:rb.botLink||'',intervalHours:c.intervalHours||6,autoPrices:!!c.autoPrices,publishOrders:c.publishOrders!==false,publishReviews:c.publishReviews!==false,lastPriceAt:c.lastPriceAt||0,cronUrl:`https://${req.headers.host}/api/bale/cron?key=${c.cronSecret}`,webhookReady:!!c.webhookReady}});
  }
  if (url === '/api/admin/bale' && req.method === 'POST') {
    let c=baleCfg();
    const token=String(b.token||'').trim(), channelId=String(b.channelId||'').trim().slice(0,100), groupId=String(b.groupId||'').trim().slice(0,100);
    const rb=c.rubikaBot||{token:'',channelId:'',botLink:''};
    const rubikaToken=String(b.rubikaToken||'').trim(), rubikaChannelId=String(b.rubikaChannelId||'').trim().slice(0,100), rubikaGroupId=String(b.rubikaGroupId||'').trim().slice(0,100);
    const interval=Math.floor(+digits(b.intervalHours));
    if(!(interval>=1&&interval<=24)) return send(res,400,{error:'فاصله ارسال باید بین ۱ تا ۲۴ ساعت باشد.'});
    if(token){if(token.length<20||token.length>300)return send(res,400,{error:'توکن ربات بله معتبر به نظر نمی‌رسد.'});try{await baleCall('getMe',{},token)}catch(e){return send(res,400,{error:'توکن ربات بله تأیید نشد: '+e.message})}c.token=token;}
    if(rubikaToken){if(rubikaToken.length<20||rubikaToken.length>300)return send(res,400,{error:'توکن ربات روبیکا معتبر به نظر نمی‌رسد.'});try{await rubikaCall('getMe',{},rubikaToken)}catch(e){return send(res,400,{error:'توکن ربات روبیکا تأیید نشد: '+e.message})}rb.token=rubikaToken;}
    if((channelId||groupId)&&!c.token)return send(res,400,{error:'برای ذخیره مقصدهای بله ابتدا توکن ربات بله را ثبت کنید.'});
    if((rubikaChannelId||rubikaGroupId)&&!rb.token)return send(res,400,{error:'برای ذخیره مقصدهای روبیکا ابتدا توکن ربات روبیکا را ثبت کنید.'});
    c.channelId=channelId; c.groupId=groupId; c.intervalHours=interval;
    c.botLink=String(b.botLink||'').trim().slice(0,200); rb.channelId=rubikaChannelId; rb.groupId=rubikaGroupId; rb.botLink=String(b.rubikaBotLink||'').trim().slice(0,200); c.rubikaBot=rb;
    c.autoPrices=!!b.autoPrices; c.publishOrders=b.publishOrders!==false; c.publishReviews=b.publishReviews!==false;
    try { await saveBaleConfig(c); c=baleCfg(); }
    catch(e){console.error('Bot config persistence:',e.message);return send(res,500,{error:'ذخیره تنظیمات ربات‌ها در دیتابیس انجام نشد: '+e.message});}
    if(c.channelId!==channelId||c.groupId!==groupId||((c.rubikaBot||{}).channelId||'')!==rubikaChannelId||((c.rubikaBot||{}).groupId||'')!==rubikaGroupId)return send(res,500,{error:'تنظیمات پس از ذخیره قابل خواندن نیست؛ اتصال دیتابیس را بررسی کنید.'});
    if(c.token){const origin=(req.headers['x-forwarded-proto']||'https')+'://'+req.headers.host;try{await baleCall('setWebhook',{url:origin+'/api/bale/webhook?key='+c.webhookSecret});c.webhookReady=true}catch(e){c.webhookReady=false;console.error('Bale webhook setup:',e.message)}}
    try{await saveBaleConfig(c);c=baleCfg()}catch(e){console.error('Bot config status persistence:',e.message)}
    return send(res,200,{ok:true,message:'تنظیمات ربات‌های بله و روبیکا ذخیره شد.',baleTokenSet:!!c.token,rubikaTokenSet:!!(c.rubikaBot||{}).token});
  }
  if (url === '/api/admin/rubika/test' && req.method === 'POST') {
    const rb=(baleCfg().rubikaBot||{}); if(!rb.token)return send(res,400,{error:'توکن ربات روبیکا ثبت نشده است.'}); const targets=[rb.channelId,rb.groupId].filter((x,i,a)=>x&&a.indexOf(x)===i); if(!targets.length)return send(res,400,{error:'شناسه کانال یا گروه روبیکا ثبت نشده است.'}); const results=[]; for(const chatId of targets){try{await rubikaCall('sendMessage',{chat_id:chatId,text:'✅ اتصال ربات روبیکا ابی سکه با موفقیت آزمایش شد.'});results.push({chatId,ok:true})}catch(e){results.push({chatId,ok:false,error:e.message})}} const failed=results.filter(x=>!x.ok); if(failed.length)return send(res,400,{ok:false,sent:results.length-failed.length,error:failed.map(x=>String(x.chatId)+': '+x.error).join(' | ')}); return send(res,200,{ok:true,sent:results.length});
  }
  if (url === '/api/admin/bale/test' && req.method === 'POST') {
    const c=baleCfg();
    if(!c.token) return send(res,400,{error:'توکن ربات ثبت نشده است. ابتدا توکن را در بخش تنظیمات ذخیره کنید.'});
    const targets=[c.channelId,c.groupId].filter((x,i,a)=>x&&a.indexOf(x)===i);
    if(!targets.length) return send(res,400,{error:'شناسه مقصد ثبت نشده است.'});
    const results=[];
    for (const chatId of targets) {
      try {
        await baleCall('sendMessage',{chat_id:chatId,text:'✅ اتصال ربات بله ابی سکه با موفقیت آزمایش شد.'});
        results.push({chatId,ok:true});
      } catch(e) {
        results.push({chatId,ok:false,error:e.message});
      }
    }
    const failed=results.filter(x=>!x.ok);
    if(failed.length) return send(res,400,{ok:false,sent:results.length-failed.length,details:results,error:failed.map(x=>String(x.chatId)+': '+x.error).join(' | ')});
    return send(res,200,{ok:true,sent:results.length});
  }
  if (url === '/api/admin/bale/prices' && req.method === 'POST') {
    try { const r=await publishPrices(true); return send(res,200,{ok:true,...r,message:'گزارش قیمت‌ها ارسال شد.'}); }
    catch(e) { return send(res,400,{error:e.message}); }
  }
  if (url === '/api/admin/loyalty' && req.method === 'POST') {
    const iv = (x, lo, hi) => { const n = Math.floor(+digits(x)); return n >= lo && n <= hi ? n : null; };
    const L = { perTrade: iv(b.perTrade, 0, 1000), perReferral: iv(b.perReferral, 0, 1000), refCap: iv(b.refCap, 0, 10000), discCost: iv(b.discCost, 0, 100000), discPct: iv(b.discPct, 1, 90), spinCost: iv(b.spinCost, 0, 100000) };
    if (Object.values(L).some(v => v === null)) return send(res, 400, { error: 'مقدارها باید عدد صحیح در محدوده مجاز باشند (درصد تخفیف بین ۱ تا ۹۰).' });
    const wheel = [], bad = 'خط‌های گردونه باید به شکل «برچسب|نوع|مقدار|شانس» باشند. نوع فقط none یا coupons یا discount؛ شانس عدد ۱ تا ۱۰۰۰.';
    for (const line of String(b.wheel || '').split('\n').map(x => x.trim()).filter(Boolean)) {
      const p = line.split('|').map(x => x.trim()), l = p[0], t = (p[1] || '').toLowerCase(), v = Math.floor(+digits(p[2] || '0')), w = Math.floor(+digits(p[3]));
      if (!l || l.length > 24 || !['none', 'coupons', 'discount'].includes(t) || !(w >= 1 && w <= 1000)) return send(res, 400, { error: bad });
      if (t !== 'none' && !(v >= 1 && v <= (t === 'discount' ? 90 : 1000))) return send(res, 400, { error: bad });
      wheel.push({ l, t, v: t === 'none' ? 0 : v, w });
    }
    if (wheel.length > 12) return send(res, 400, { error: 'حداکثر ۱۲ جایزه برای گردونه.' });
    if (L.spinCost > 0 && wheel.length < 2) return send(res, 400, { error: 'برای فعال بودن گردونه حداقل ۲ جایزه لازم است.' });
    L.wheel = wheel.length ? wheel : LOY_DEF.wheel;
    db.settings.loyalty = L; await save(); return send(res, 200, { loyalty: L });
  }
  if (url === '/api/admin/coupons' && req.method === 'POST') {
    const t = db.users.find(x => x.phone === digits(b.phone));
    if (!t) return send(res, 400, { error: 'کاربری با این شماره پیدا نشد.' });
    if (b.lookup) return send(res,200,{name:t.name,phone:t.phone,coupons:t.coupons||0});
    const count=Math.floor(+digits(b.count)); if(!(count>=0&&count<=1000000)) return send(res,400,{error:'تعداد معتبر نیست.'});
    t.coupons=count; await save(); return send(res, 200, { name: t.name, coupons: t.coupons });
  }
  const m = /^\/api\/admin\/orders\/(\d+)$/.exec(url);
  if (m && req.method === 'DELETE') { const idx=db.orders.findIndex(x=>x.id===+m[1]); if(idx<0)return send(res,404,{error:'سفارش پیدا نشد.'}); const gone=db.orders[idx]; if(gone.status==='pending'&&gone.mode==='buy'){const c=db.coins.find(x=>x.n===gone.coin);if(c)c.stock+=gone.q;if(gone.walletDebited){const owner=db.users.find(x=>x.id===gone.userId);if(owner){owner.wallet=(owner.wallet||0)+gone.total;(owner.walletLog=owner.walletLog||[]).push({type:'credit',amount:gone.total,reason:'بازگشت وجه با حذف سفارش #'+(gone.orderNo || gone.id),date:new Date().toISOString()})}}} db.orders.splice(idx,1); if(db.settings.baleBot&&db.settings.baleBot.orderMessages) delete db.settings.baleBot.orderMessages[String(gone.id)]; await save(); return send(res,200,{ok:true}); }
  if (m && req.method === 'PATCH') {
    const o = db.orders.find(x => x.id === +m[1]);
    if (!o || o.status !== 'pending' || !['done', 'rejected'].includes(b.status)) return send(res, 400, { error: 'امکان تغییر وضعیت نیست.' });
    o.status = b.status;
    if (b.status === 'done' && o.mode === 'sell') { const c = db.coins.find(x => x.n === o.coin); if (c) c.stock += (o.netQ || o.q); const owner=db.users.find(x=>x.id===o.userId); if(owner && o.payout==='wallet'){owner.wallet=(owner.wallet||0)+o.total; (owner.walletLog=owner.walletLog||[]).push({type:'credit',amount:o.total,reason:'درآمد فروش سفارش #'+(o.orderNo || o.id),date:new Date().toISOString()});} }
    if (b.status === 'rejected' && o.mode === 'buy') { const c = db.coins.find(x => x.n === o.coin); if (c) c.stock += o.q; if(o.walletDebited){const owner=db.users.find(x=>x.id===o.userId);if(owner){owner.wallet=(owner.wallet||0)+o.total;(owner.walletLog=owner.walletLog||[]).push({type:'credit',amount:o.total,reason:'بازگشت وجه سفارش ردشده #'+(o.orderNo || o.id),date:new Date().toISOString()});}} }
    const ow = db.users.find(x => x.id === o.userId);
    if (ow && b.status === 'done') ow.coupons = (ow.coupons || 0) + loy().perTrade;
    if (ow && b.status === 'rejected' && o.discCode) { const d = (ow.discounts || []).find(x => x.code === o.discCode); if (d) d.used = false; }
    await save();
    try { await publishOrderStatus(o); } catch(e) { console.error('Bale status edit error:',e.message); }
    return send(res, 200, { order: ord(o, true) });
  }
  send(res, 404, { error: 'پیدا نشد' });
};
async function runApp(req, res) {
  try { await handler(req, res); }
  catch (e) {
    console.error('error', e && e.message);
    const conflict = /Version conflict/.test(String(e && e.message));
    if (!res.headersSent) send(res, conflict ? 409 : 500, { error: conflict ? 'هم‌زمان اطلاعات دیگری ثبت شده است؛ صفحه را تازه کنید و دوباره تلاش کنید.' : 'خطای سرور؛ دوباره تلاش کنید.' });
    else res.end();
  }
}
// The app uses one in-memory state object. Serialize requests inside each warm
// serverless instance so concurrent requests cannot mutate that object mid-flight.
let requestQueue = Promise.resolve();
function app(req, res) {
  const current = requestQueue.then(() => runApp(req, res));
  requestQueue = current.catch(() => {});
  return current;
}
module.exports = app;
if (require.main === module) {
  const server = http.createServer(app);
  server.listen(PORT, '0.0.0.0', () => console.log('سرور روی پورت ' + PORT + ' فعال شد (نسخه ' + VERSION + ')'));
}
