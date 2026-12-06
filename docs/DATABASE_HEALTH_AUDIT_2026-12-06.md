# گزارش سلامت دیتابیس و پنل MoneyMap

**تاریخ بررسی:** 2026-12-06  
**دامنه:** دیتابیس Supabase، کد پنل، Vercel deployment و Telegram bridge  
**وضعیت:** بررسی فقط‌خواندنی؛ هیچ داده production تغییر نکرده است.

## خلاصه

- Supabase: `ACTIVE_HEALTHY`
- Health advisor: بدون finding
- RLS: روی هر ۲۵ جدول عمومی فعال
- MoneyMap typecheck/build: موفق
- Bot smoke test: موفق، ۱۳ از ۱۳
- Authenticated UI CRUD: هنوز end-to-end تأیید نشده است.

## موجودی داده

| جدول/موجودیت | تعداد |
|---|---:|
| entities | ۱۸ |
| organizations | ۱۶ |
| people | ۲ |
| partner_profile facts | ۱۵ |
| entity_facts | ۱۹ |
| sources | ۳۰ |
| audit_logs | ۱۹۴ |
| entity_relationships | ۰ |
| entity_locations | ۰ |
| entity_source_links | ۰ |
| entity_sector_links | ۰ |
| market_signals | ۰ |
| market_opportunities | ۰ |
| agent_registry | ۰ |
| agent_runs | ۰ |
| agent_actions | ۰ |
| interactions | ۰ |
| data_import_batches | ۰ |

## کیفیت پروفایل‌های پژوهشی

از ۱۵ پروفایل پژوهشی:

- ۱۵ مورد وضعیت `partially_verified` دارند.
- ۱۵ مورد confidence خالی دارند؛ هیچ امتیاز اطمینانی نباید حدس زده شود.
- ۵ مورد وب‌سایت ندارند.
- یک مقدار وب‌سایت شامل متن توضیحی اضافه پس از URL است و باید با حفظ مقدار خام نرمال شود.
- همه ۱۵ مورد key_people، role_in_ecosystem و citation_numbers دارند.
- مجموع ارجاعات ثبت‌شده ۲۴ مورد است.
- هر ۱۵ پروفایل به یک source_id واحد اشاره می‌کنند؛ citation numberها ارجاع به بخش‌های همان منبع هستند.
- جدول entity_source_links هنوز خالی است؛ ارجاعات در حال حاضر به‌صورت آرایه عددی در JSONB قرار دارند.

هیچ نام نرمال‌شده تکراری یا entity بدون subprofile متناظر پیدا نشد. هر ۱۹ fact دارای source_id و confidence خارج از بازه ۰..۱ نبودند؛ مقدار NULL برای confidence به‌عنوان finding جداگانه ثبت شده است.

## Advisor findings

### امنیت
- هشدار: Leaked Password Protection در Supabase Auth غیرفعال است.

### کارایی
- دو FK بدون ایندکس پوششی در market_opportunities:
  - created_by
  - source_fk
- ۳۴ ایندکس unused گزارش شده‌اند. تا قبل از فعال‌شدن queryهای ماژول‌های بازار و Agent حذف نشوند.

### سلامت
- هیچ finding گزارش نشده است.

## Migration drift — ریسک مهم

- Migration ledger دیتابیس هفت migration اعمال‌شده نشان می‌دهد.
- پوشه `supabase/migrations/` در GitHub فقط یک migration دارد.
- همان فایل موجود در GitHub در ledger هفت‌تایی مشاهده نشد، هرچند policyهای مشابه در دیتابیس وجود دارند.
- در نتیجه بازسازی دیتابیس از Repository قابل اتکا نیست.
- قبل از staging، reset، branch یا merge باید SQL migrationهای واقعی بازیابی یا baseline قابل‌راستی‌آزمایی تولید شود.

## پنل و UX

- صفحه پروفایل از `components/entity-detail.tsx` داده `partner_profile` را با displayValue عمومی به یک متن ترکیبی تبدیل می‌کند.
- فیلدهای key_people، role_in_ecosystem و citation_numbers فرم اختصاصی ندارند.
- فرم پایه سازمان فقط website/description/location/sector را می‌گیرد.
- login page در مرورگر تازه نمایش داده شد و از نظر چیدمان دسکتاپ مرتب بود.
- مسیر protected بدون نشست معتبر به login برمی‌گردد؛ تست CRUD داخلی بدون حساب QA انجام نشد.

## Build و Smoke Tests

- `npm run typecheck`: PASS
- `npm run build`: PASS
- Bot `npm test`: PASS 13/13
- Production URL پاسخ HTTP 200 داد.
- هیچ fake profile در دیتابیس اصلی ساخته نشد.

## Telegram bridge findings

- callback_query پیش از شاخه callback با شرط chat/user رد می‌شود و مسیر callback عملاً unreachable است.
- نبودن TELEGRAM_WEBHOOK_SECRET باعث fail-open شدن webhook می‌شود.
- access codeهای اولیه پس از مصرف ثبت/باطل نمی‌شوند.
- event قبل از بررسی authorization ذخیره می‌شود.
- نقش employee ذخیره می‌شود اما scope محصول/عملیات enforce نمی‌شود.
- کد Bot transport است؛ MUSE worker در repository آن وجود ندارد.

## اقدام‌های لازم

1. migration drift را حل کن؛ production را reset نکن.
2. staging database تأییدشده بساز؛ branch Supabase نیازمند cost approval است.
3. Leaked Password Protection را فعال کن.
4. دو FK index را در migration اصلاح کن.
5. UI پروفایل پژوهشی را ساختاریافته و قابل‌ویرایش کن.
6. Agent task queue و MUSE gateway را در staging بساز.
7. Telegram authorization را قبل از enqueue اعمال کن.
8. تست end-to-end را با حساب QA و داده مصنوعی انجام بده.
