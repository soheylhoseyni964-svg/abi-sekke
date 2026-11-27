// صفحات ثابت و وبلاگ ابی سکه (بدون نیاز به نصب بسته)
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fa = n => { try { return Number(n).toLocaleString('fa-IR'); } catch { return String(n); } };
const jdate = iso => { try { return new Date(iso).toLocaleDateString('fa-IR-u-ca-persian', { year: 'numeric', month: 'long', day: 'numeric' }); } catch { return String(iso).slice(0, 10); } };

const CSS = `:root{color-scheme:dark;--bg:#120a07;--card:#1e110c;--line:#4a2a1c;--tx:#f6e9e0;--mut:#b49c8e;--or:#ff7b3d;--gr:#2ecc71;--rd:#ff5252}
*{box-sizing:border-box;margin:0}
html{scroll-behavior:smooth}
body{background:radial-gradient(circle at 90% 0,#5a2412 0,transparent 35%),radial-gradient(circle at 0 60%,#3a1c2e 0,transparent 30%),var(--bg);color:var(--tx);font-family:Vazirmatn,Tahoma,sans-serif;line-height:2;min-height:100vh;padding-bottom:40px}
.w{max-width:760px;margin:auto;padding:0 18px}
header{position:sticky;top:0;z-index:5;background:#120a07ee;border-bottom:1px solid var(--line);backdrop-filter:blur(8px)}
header .w{display:flex;align-items:center;gap:6px 14px;padding:10px 18px;flex-wrap:wrap}
.logo{display:flex;align-items:center;gap:8px;font-weight:800;color:var(--or);text-decoration:none;margin-inline-end:auto}
.logo i{width:38px;height:38px;border-radius:10px;background:var(--or);display:grid;place-items:center;font-style:normal;color:#fff}
header nav{display:flex;gap:4px 14px;flex-wrap:wrap}
header nav a{color:var(--mut);text-decoration:none;font-size:.92rem}
header nav a:hover,header nav a.on{color:var(--or)}
.b{display:inline-block;border:1px solid var(--or);background:var(--or);color:#1a0b05;padding:8px 18px;border-radius:12px;font:inherit;font-weight:600;cursor:pointer;text-decoration:none}
.b.g{background:#2a1912;border-color:var(--line);color:var(--tx)}
h1{font-size:1.8rem;line-height:1.6;margin:28px 0 8px}
h2{font-size:1.25rem;margin:26px 0 6px;color:var(--or)}
p{margin:10px 0}
.sub{color:var(--mut)}
a{color:var(--or)}
.card{display:block;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px;margin:12px 0;color:var(--tx);text-decoration:none}
.card:hover{border-color:var(--or)}
.card h3{font-size:1.1rem;margin:0 0 4px;color:var(--tx)}
.card small{color:var(--mut)}
ul,ol{padding-inline-start:22px;margin:10px 0}
.steps{counter-reset:s;list-style:none;padding:0}
.steps li{counter-increment:s;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 16px 12px 16px;margin:10px 0}
.steps li:before{content:counter(s,persian);display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--or);color:#1a0b05;font-weight:800;margin-inline-end:10px}
.art p{margin:14px 0}
.art ul{margin:14px 0}
.meta{color:var(--mut);font-size:.88rem}
.cta{margin:30px 0;text-align:center;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px}
footer{text-align:center;color:var(--mut);font-size:.85rem;margin-top:40px;padding:0 18px}
footer a{color:var(--mut)}
input,textarea{width:100%;background:#2a1912;border:1px solid var(--line);color:var(--tx);border-radius:12px;padding:10px 12px;font:inherit;margin:6px 0}
textarea{min-height:260px;line-height:1.9}
label{font-size:.9rem;color:var(--mut)}
.row{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin:10px 0}
`;

function shell(db, { title, desc, body, active, path, ogType }) {
  const st = (db && db.settings) || {};
  const chan = st.bale || st.rubika || '';
  const nav = [['/#prices', 'قیمت‌ها', ''], ['/blog', 'وبلاگ', 'blog'], ['/guide', 'راهنما', 'guide'], ['/#faq', 'سؤالات متداول', ''], ['/about', 'درباره ما', 'about']]
    .map(x => `<a href="${x[0]}"${x[2] && x[2] === active ? ' class="on"' : ''}>${x[1]}</a>`).join('');
  const links = [st.support && `<a href="${esc(st.support)}" rel="noopener" target="_blank">پشتیبانی</a>`, chan && `<a href="${esc(chan)}" rel="noopener" target="_blank">کانال رسمی</a>`].filter(Boolean).join(' · ');
  return `<!DOCTYPE html>
<html lang="fa" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc || '')}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc || '')}"><meta property="og:type" content="${ogType || 'website'}"><meta property="og:locale" content="fa_IR">
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;800&display=swap" rel="stylesheet">
<style>${CSS}@counter-style persian{system:numeric;symbols:"۰" "۱" "۲" "۳" "۴" "۵" "۶" "۷" "۸" "۹"}</style>
</head><body>
<header><div class="w"><a class="logo" href="/"><i>$</i>ابی سکه</a><nav>${nav}</nav><a class="b" href="/">ورود / ثبت‌نام</a></div></header>
<main class="w">${body}</main>
<footer>© ۱۴۰۵ ابی سکه — تمامی حقوق محفوظ است.<br><a href="/">خانه</a> · <a href="/blog">وبلاگ</a> · <a href="/guide">راهنما</a> · <a href="/about">درباره ما</a>${links ? '<br>' + links : ''}</footer>
</body></html>`;
}

// متن ساده → HTML امن:  «## عنوان» = تیتر،  خطوط «- » = فهرست،  خط خالی = پاراگراف جدید
function renderContent(text) {
  return String(text || '').replace(/\r/g, '').split(/\n{2,}/).map(b => b.trim()).filter(Boolean).map(b => {
    if (b.startsWith('## ')) return `<h2>${esc(b.slice(3))}</h2>`;
    const lines = b.split('\n');
    if (lines.every(l => l.trim().startsWith('- '))) return '<ul>' + lines.map(l => `<li>${esc(l.trim().slice(2))}</li>`).join('') + '</ul>';
    return `<p>${lines.map(esc).join('<br>')}</p>`;
  }).join('\n');
}

const readMin = t => Math.max(1, Math.round(String(t || '').split(/\s+/).length / 180));

function blogIndex(db) {
  const ps = (db.posts || []).filter(p => p.pub).sort((a, b) => (b.date > a.date ? 1 : -1));
  const list = ps.length ? ps.map(p => `<a class="card" href="/blog/${esc(p.slug)}"><h3>${esc(p.title)}</h3><p class="sub" style="margin:4px 0">${esc(p.summary || '')}</p><small>${jdate(p.date)} · ${fa(readMin(p.content))} دقیقه مطالعه</small></a>`).join('')
    : '<p class="sub">هنوز مطلبی منتشر نشده است.</p>';
  return shell(db, { title: 'وبلاگ ابی سکه | آموزش خرید و فروش سکه بله و روبیکا', desc: 'مقاله‌ها و راهنمای خرید و فروش امن سکه بله، روبیکا و ایتا.', active: 'blog', body: `<h1>وبلاگ</h1><p class="sub">آموزش‌ها و نکات مهم برای خرید و فروش امن سکه.</p>${list}` });
}

function blogPost(db, p) {
  const others = (db.posts || []).filter(x => x.pub && x.id !== p.id).sort((a, b) => (b.date > a.date ? 1 : -1)).slice(0, 3);
  const more = others.length ? '<h2>مطالب بیشتر</h2>' + others.map(o => `<a class="card" href="/blog/${esc(o.slug)}"><h3>${esc(o.title)}</h3><small>${jdate(o.date)}</small></a>`).join('') : '';
  return shell(db, { title: p.title + ' | ابی سکه', desc: p.summary || '', active: 'blog', ogType: 'article', body: `<article class="art"><p class="meta" style="margin-top:26px"><a href="/blog">← وبلاگ</a> · ${jdate(p.date)} · ${fa(readMin(p.content))} دقیقه مطالعه</p><h1 style="margin-top:6px">${esc(p.title)}</h1>${renderContent(p.content)}</article><div class="cta"><b>آماده‌اید؟</b><p class="sub">قیمت‌های لحظه‌ای را ببینید و سفارش بدهید.</p><a class="b" href="/#prices">مشاهده قیمت‌ها</a></div>${more}` });
}

function guide(db) {
  const body = `<h1>راهنمای خرید و فروش</h1><p class="sub">در چند قدم ساده؛ پرداخت کارت‌به‌کارت و بررسی توسط پشتیبانی.</p>
<h2>🟢 خرید سکه</h2>
<ol class="steps"><li>ثبت‌نام کنید یا وارد حساب شوید.</li><li>در بخش قیمت‌ها سکه و تعداد را انتخاب و سفارش را ثبت کنید.</li><li>شماره کارت نمایش داده می‌شود؛ مبلغ را از کارتی به نام <b>خودتان</b> واریز کنید.</li><li>رسید را برای پشتیبانی بفرستید.</li><li>پس از تأیید مدیر، سکه به حساب شما ارسال می‌شود.</li></ol>
<h2>🔴 فروش سکه</h2>
<ol class="steps"><li>وارد حساب شوید و سفارش «فروش» را ثبت کنید.</li><li>سکه‌ها را طبق راهنمای پشتیبانی ارسال کنید.</li><li>پس از بررسی و تأیید، مبلغ به حساب بانکی شما واریز می‌شود.</li></ol>
<h2>نکات مهم</h2>
<ul><li>قیمت نهایی، قیمت لحظه ثبت سفارش است.</li><li>پرداخت فقط از کارت به نام صاحب حساب پذیرفته می‌شود.</li><li>هر کاربر حداکثر ۳ سفارش «در انتظار» می‌تواند داشته باشد.</li><li>با هر معامله تأییدشده و دعوت دوستان کوپن بگیرید و در گردونه یا کد تخفیف مصرف کنید.</li><li>در صورت هر مشکل، ابتدا با پشتیبانی تماس بگیرید.</li></ul>
<div class="cta"><a class="b" href="/#prices">شروع معامله</a></div>`;
  return shell(db, { title: 'راهنمای خرید و فروش سکه | ابی سکه', desc: 'مراحل خرید و فروش سکه بله و روبیکا به‌صورت کارت‌به‌کارت، قدم‌به‌قدم.', active: 'guide', body });
}

function about(db) {
  const st = db.settings || {};
  const l = [st.support && ['💬 پشتیبانی', st.support], st.bale && ['📢 کانال بله', st.bale], st.rubika && ['📢 کانال روبیکا', st.rubika]].filter(Boolean)
    .map(x => `<a class="card" href="${esc(x[1])}" rel="noopener" target="_blank"><h3>${x[0]}</h3></a>`).join('');
  const body = `<h1>درباره ابی سکه</h1><p>ابی سکه بستری برای خرید و فروش سکه پیام‌رسان‌های داخلی (بله، روبیکا، ایتا و ...) است. هدف ما معامله سریع، شفاف و بدون واسطه است.</p>
<h2>تماس با ما</h2>${l || '<p class="sub">راه‌های ارتباطی به‌زودی اضافه می‌شود.</p>'}
<h2>قوانین</h2><ul>${String(st.rules || '').split('\n').filter(Boolean).map(r => `<li>${esc(r)}</li>`).join('')}</ul>`;
  return shell(db, { title: 'درباره ما و تماس | ابی سکه', desc: 'درباره ابی سکه و راه‌های ارتباط با پشتیبانی.', active: 'about', body });
}

function notFound(db) {
  return shell(db, { title: 'صفحه پیدا نشد | ابی سکه', desc: '', body: '<h1>صفحه پیدا نشد</h1><p class="sub">این آدرس وجود ندارد یا حذف شده است.</p><a class="b" href="/">بازگشت به خانه</a>' });
}

function sitemap(db, origin) {
  const u = ['/', '/blog', '/guide', '/about'].concat((db.posts || []).filter(p => p.pub).map(p => '/blog/' + p.slug));
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + u.map(x => `<url><loc>${esc(origin + x)}</loc></url>`).join('') + '</urlset>';
}

// ویرایشگر وبلاگ برای مدیر (فقط با ورود مدیر کار می‌کند؛ امنیت در API است)
function adminEditor(db) {
  const body = `<h1>مدیریت وبلاگ</h1><div id="msg" class="sub"></div>
<div id="app" style="display:none">
<div id="list"></div>
<div class="row"><button class="b g" onclick="nw()">+ مطلب جدید</button></div>
<hr style="border:0;border-top:1px solid var(--line);margin:18px 0">
<label>عنوان</label><input id="t" maxlength="120">
<label>آدرس (انگلیسی، اختیاری؛ مثل <code>what-is-coin</code>)</label><input id="s" maxlength="60" dir="ltr" placeholder="خودکار ساخته می‌شود">
<label>خلاصه (برای لیست و گوگل)</label><input id="u" maxlength="200">
<label>متن — خط خالی = پاراگراف جدید · «## عنوان» = تیتر · خط‌هایی که با «- » شروع شوند = فهرست</label><textarea id="c" maxlength="12000"></textarea>
<div class="row"><label><input type="checkbox" id="p" style="width:auto;margin:0 0 0 6px" checked> منتشر شود</label></div>
<div class="row"><button class="b" onclick="sv()">ذخیره</button><button class="b g" onclick="rm()" id="bd">حذف</button><a class="b g" id="vw" href="#" target="_blank" style="display:none">مشاهده</a></div>
</div>
<script>
let P=[],cur=null;const $=i=>document.getElementById(i);
const say=t=>$('msg').textContent=t||'';
async function api(m,u,b){const r=await fetch(u,{method:m,headers:{'Content-Type':'application/json'},body:b?JSON.stringify(b):undefined});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'خطا');return j}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function draw(){$('list').innerHTML=P.length?P.map(p=>'<a class="card" href="#" onclick="ed('+p.id+');return false"><h3>'+esc(p.title)+'</h3><small>'+(p.pub?'✅ منتشرشده':'📝 پیش‌نویس')+' · /blog/'+esc(p.slug)+'</small></a>').join(''):'<p class="sub">مطلبی نیست.</p>'}
function ed(id){const p=P.find(x=>x.id===id);cur=p?p.id:null;$('t').value=p?p.title:'';$('s').value=p?p.slug:'';$('u').value=p?p.summary:'';$('c').value=p?p.content:'';$('p').checked=p?p.pub:true;$('bd').style.display=p?'':'none';$('vw').style.display=p&&p.pub?'':'none';if(p)$('vw').href='/blog/'+p.slug}
function nw(){ed(null);$('t').focus()}
async function load(){P=(await api('GET','/api/admin/posts')).posts;draw()}
async function sv(){try{const r=await api('POST','/api/admin/posts',{id:cur,title:$('t').value,slug:$('s').value,summary:$('u').value,content:$('c').value,pub:$('p').checked});await load();ed(r.post.id);say('✅ ذخیره شد.')}catch(e){say('⚠️ '+e.message)}}
async function rm(){if(!cur||!confirm('این مطلب حذف شود؟'))return;try{await api('DELETE','/api/admin/posts/'+cur);await load();nw();say('🗑️ حذف شد.')}catch(e){say('⚠️ '+e.message)}}
(async()=>{try{const m=await api('GET','/api/me');if(!m.user||!m.user.admin){say('برای مدیریت وبلاگ ابتدا از صفحه اصلی با حساب مدیر وارد شوید.');return}$('app').style.display='';await load();nw()}catch(e){say('⚠️ '+e.message)}})();
</script>`;
  return shell(db, { title: 'مدیریت وبلاگ | ابی سکه', desc: '', body });
}

const day = n => new Date(Date.now() - n * 86400000).toISOString();
function seed() {
  return [
    { id: 1, slug: 'what-is-messenger-coin', title: 'سکه بله و روبیکا چیست و به چه دردی می‌خورد؟', summary: 'آشنایی کوتاه با سکه پیام‌رسان‌های داخلی و کاربردهای آن.', pub: true, date: day(6),
      content: 'سکه در پیام‌رسان‌های داخلی مثل بله، روبیکا و ایتا یک واحد اعتبار درون‌برنامه‌ای است که برای خرید خدمات، ارسال هدیه و استفاده از امکانات ویژه به کار می‌رود.\n\n## کاربردها\n\n- پرداخت هزینه خدمات و بسته‌های درون‌برنامه\n- حمایت از سازندگان محتوا و کانال‌ها\n- استفاده در بازی‌ها و امکانات ویژه برنامه\n\n## چرا قیمت‌ها فرق دارد؟\n\nقیمت هر سکه به عرضه و تقاضا بستگی دارد و بین پیام‌رسان‌ها و در طول روز تغییر می‌کند؛ پس همیشه قیمت لحظه ثبت سفارش را بررسی کنید.' },
    { id: 2, slug: 'safe-trade-tips', title: '۵ نکته برای معامله امن سکه', summary: 'چند قاعده ساده که از بروز مشکل در خرید و فروش جلوگیری می‌کند.', pub: true, date: day(3),
      content: 'معامله امن بیشتر به دقت شما بستگی دارد. این نکته‌ها را همیشه رعایت کنید:\n\n- فقط از کارت به نام خودتان پرداخت کنید.\n- قبل از واریز، شماره کارت را از خود سایت و پس از ثبت سفارش بگیرید، نه از پیام‌های ناشناس.\n- رمز عبور و کد‌های ورود را با هیچ‌کس به اشتراک نگذارید.\n- رسید پرداخت را نگه دارید و فقط برای پشتیبانی رسمی بفرستید.\n- در صورت هر تردید، پیش از واریز با پشتیبانی تماس بگیرید.' },
    { id: 3, slug: 'coupons-and-referral', title: 'چطور کوپن بگیریم و از آن استفاده کنیم؟', summary: 'کسب کوپن از معامله و دعوت دوستان، و مصرف آن در گردونه و کد تخفیف.', pub: true, date: day(1),
      content: 'در ابی سکه هر معامله تأییدشده و هر دعوت موفق کوپن می‌آورد.\n\n## کسب کوپن\n\n- هر معامله تأییدشده کوپن می‌دهد.\n- هر دوستی که با کد یا لینک شما ثبت‌نام کند برایتان کوپن دارد.\n\n## مصرف کوپن\n\n- خرید کد تخفیف یک‌بارمصرف برای سفارش خرید\n- چرخاندن گردونه شانس و بردن جایزه\n\nمقدار دقیق هزینه‌ها و جایزه‌ها را در بخش کوپن صفحه اصلی ببینید.' }
  ];
}

module.exports = { shell, renderContent, blogIndex, blogPost, guide, about, notFound, sitemap, adminEditor, seed };
