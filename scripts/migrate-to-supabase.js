/*
 * One-time, non-destructive import of the existing data.json into Supabase.
 * Run locally: node scripts/migrate-to-supabase.js
 * Required env: SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).
 */
const fs = require('fs');
const path = require('path');

function loadDotEnv() {
  const file = path.join(__dirname, '..', '.env');
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

(async () => {
  loadDotEnv();
  const base = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!base || !key) throw new Error('در فایل .env مقدارهای SUPABASE_URL و SUPABASE_SECRET_KEY را تنظیم کنید.');
  const dataPath = path.join(__dirname, '..', 'data.json');
  if (!fs.existsSync(dataPath)) throw new Error('فایل data.json کنار پروژه پیدا نشد؛ آن را حذف نکنید.');
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
  if (!data || !Array.isArray(data.users) || !Array.isArray(data.orders)) throw new Error('ساختار data.json معتبر نیست؛ انتقال متوقف شد.');
  const headers = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  const check = await fetch(base + '/rest/v1/app_state?id=eq.main&select=data,version', { headers });
  if (!check.ok) throw new Error('خواندن Supabase ناموفق بود: ' + check.status + ' ' + (await check.text()));
  const rows = await check.json();
  if (!rows.length) throw new Error('ردیف main پیدا نشد. ابتدا SQLهای ساخت جدول و ردیف اولیه را اجرا کنید.');
  const current = rows[0].data || {};
  const populated = ['users', 'orders', 'walletRequests'].some(k => Array.isArray(current[k]) && current[k].length > 0);
  if (populated) throw new Error('جدول Supabase از قبل اطلاعات دارد؛ برای جلوگیری از حذف یا جایگزینی اطلاعات، انتقال متوقف شد.');

  // Move receipt bytes to the existing PRIVATE Storage bucket before saving state.
  const allowed = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'application/pdf': '.pdf' };
  let moved = 0;
  async function migrateReceipts(records, kind) {
    for (const record of records || []) {
      const owner = String(record.userId || 'legacy').replace(/[^a-f0-9-]/gi, '').slice(0, 64) || 'legacy';
      const list = Array.isArray(record.receipts) ? record.receipts : [];
      for (let i = 0; i < list.length; i++) {
        const receipt = list[i];
        if (receipt.path) continue;
        const match = /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/.exec(String(receipt.data || ''));
        if (!match || match[1] !== receipt.type || !allowed[receipt.type]) {
          throw new Error('یکی از رسیدهای ' + kind + ' معتبر نیست؛ انتقال متوقف شد و فایل اصلی دست‌نخورده باقی ماند.');
        }
        const bytes = Buffer.from(match[2], 'base64');
        if (!bytes.length || bytes.length > 12 * 1024 * 1024) throw new Error('حجم یکی از رسیدهای قدیمی غیرمجاز است.');
        const objectPath = owner + '/legacy-' + kind + '-' + String(record.id || '0') + '-' + i + '-' + require('crypto').randomBytes(6).toString('hex') + allowed[receipt.type];
        const upload = await fetch(base + '/storage/v1/object/receipts/' + objectPath.split('/').map(encodeURIComponent).join('/'), {
          method: 'POST',
          headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': receipt.type, 'x-upsert': 'false' },
          body: bytes
        });
        if (!upload.ok) throw new Error('بارگذاری رسید در Bucket خصوصی ناموفق بود (' + upload.status + '): ' + (await upload.text()).slice(0, 250));
        receipt.path = objectPath;
        delete receipt.data;
        moved++;
      }
    }
  }
  await migrateReceipts(data.orders, 'order');
  await migrateReceipts(data.walletRequests, 'wallet');

  const version = Number(rows[0].version);
  const save = await fetch(base + '/rest/v1/rpc/save_app_state', {
    method: 'POST', headers,
    body: JSON.stringify({ p_id: 'main', p_data: data, p_expected_version: version })
  });
  if (!save.ok) throw new Error('ذخیره اطلاعات ناموفق بود: ' + save.status + ' ' + (await save.text()));
  const newVersion = await save.json();
  console.log('انتقال با موفقیت انجام شد.');
  console.log('کاربران:', data.users.length, '| سفارش‌ها:', data.orders.length, '| درخواست‌های کیف پول:', (data.walletRequests || []).length);
  console.log('رسیدهای منتقل‌شده به Storage خصوصی:', moved);
  console.log('نسخه جدید دیتابیس:', newVersion);
  console.log('فایل data.json دست‌نخورده باقی ماند؛ تا تأیید نهایی آن را حذف نکنید.');
})().catch(e => { console.error('خطا:', e.message); process.exit(1); });
