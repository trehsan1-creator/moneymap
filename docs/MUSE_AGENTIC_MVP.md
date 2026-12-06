# معماری MVP اتصال MUSE به MoneyMap و Telegram

## هدف

MoneyMap از یک پنل دایرکتوری و شبکه تجاری به یک محصول دو لایه تبدیل شود:

- **SaaS:** مدیریت اشخاص، شرکت‌ها، منابع، ارتباطات، حوزه‌ها، فرصت‌ها و گزارش‌ها.
- **Agentic SaaS:** دریافت سؤال، تحقیق، تعریف مأموریت، پیشنهاد ثبت اطلاعات، بررسی انسانی و اجرای کنترل‌شده عملیات.

MUSE هماهنگ‌کننده و موتور اجرای مأموریت‌ها است. Telegram فقط کانال ورودی/خروجی است و نباید مستقیماً به PostgreSQL یا کلید service-role دسترسی داشته باشد.

## معماری پیشنهادی

```text
Telegram User
    |
    v
farzam-bot-v2 (Webhook + Identity Gate + Outbound Send)
    |
    v
MUSE Gateway (Supabase Edge Function)
    |            \
    |             \--> Task Queue --> MUSE Worker / Research Runtime
    |                                  |
    v                                  v
MoneyMap Tools / PostgreSQL       Evidence + Progress + Proposed Actions
    |                                  |
    v                                  v
Read-only Answers              Human Approval in MoneyMap UI
                                       |
                                       v
                               Validated Database Write
```

Edge Function نقش control-plane دارد: احراز هویت، کنترل scope، اعتبارسنجی ورودی، جست‌وجوی مجاز، ساخت Task، خواندن وضعیت و ثبت پیشنهاد. کار تحقیق طولانی داخل یک invocation اجرا نمی‌شود؛ Worker مأموریت را با lease، retry و idempotency اجرا می‌کند.

## قابلیت‌های MVP

| نوع درخواست | رفتار |
|---|---|
| `ASK` | پرسش فقط‌خواندنی روی داده‌های مجاز؛ پاسخ همراه با منبع |
| `RESEARCH` | ساخت مأموریت تحقیق درباره شرکت، فرد، حوزه یا موضوع |
| `ADD_DATA` | پیشنهاد ثبت شرکت، فرد، رابطه، گزاره یا فرصت؛ بدون نوشتن مستقیم |
| `TASK_STATUS` | نمایش وضعیت، پیشرفت، نتیجه و خطای مأموریت |
| `APPROVE` / `REJECT` | تأیید یا رد پیشنهاد توسط کاربر مجاز |
| `REPORT` | ساخت گزارش ساختاریافته از داده‌های مجاز |

## API پیشنهادی Edge Function

نام تابع: `muse-gateway`

- `POST /v1/chat`: اجرای پرسش خواندنی
- `POST /v1/tasks`: ثبت مأموریت بلندمدت
- `GET /v1/tasks/:id`: وضعیت و خروجی
- `GET /v1/tasks/:id/events`: تاریخچه پیشرفت
- `POST /v1/proposals`: ایجاد پیشنهاد تغییر داده
- `POST /v1/proposals/:id/approve`: تأیید
- `POST /v1/proposals/:id/reject`: رد
- `POST /v1/intake`: دریافت رویداد Telegram/MUSE با idempotency

## ابزارهای دامنه MoneyMap

MUSE فقط از ابزارهای محدود و تعریف‌شده استفاده می‌کند؛ نه SQL آزاد:

- `search_entities`
- `get_entity_profile`
- `search_sectors`
- `search_key_people`
- `get_network_relationships`
- `search_sources`
- `list_market_opportunities`
- `create_research_task`
- `propose_entity_upsert`
- `propose_fact`
- `propose_relationship`
- `propose_market_opportunity`

تمام نتایج باید workspace-scoped، permission-aware و همراه با source/citation باشند.

## مدل داده پیشنهادی

جداول فعلی `agent_registry`، `agent_runs`، `agent_actions` و `audit_logs` پایه مناسبی هستند اما خالی‌اند و چرخه کامل مأموریت را پوشش نمی‌دهند.

جداول پیشنهادی:

### `agent_identities`
- `workspace_id`
- `telegram_user_id` و `telegram_chat_id` عددی
- `display_name`
- `role`
- `scopes` و `allowed_products`
- `status`, `approved_by`, `last_seen_at`

### `agent_tasks`
- `workspace_id`, `task_type`, `input_json`
- `requested_by`, `channel`, `priority`
- `status`: queued/running/needs_review/succeeded/failed/cancelled
- `idempotency_key`, `attempt_count`, `max_attempts`
- `lease_owner`, `lease_expires_at`
- `progress_json`, `result_json`, `error_text`
- `created_at`, `started_at`, `completed_at`

### `agent_task_events`
تاریخچه append-only برای شروع، پیشرفت، خطا، تکمیل و درخواست بررسی.

### `agent_actions`
از جدول فعلی برای پیشنهادهای نوشتن استفاده شود؛ payload باید شامل عملیات، target، diff، منبع، وضعیت تأیید و نتیجه اجرا باشد.

### داده‌های پژوهشی
برای پروفایل‌های سازمانی، فیلدهای کشور، وب‌سایت، نقش در اکوسیستم، افراد کلیدی و citation باید قابل‌ویرایش و ساختاریافته باشند. در مرحله بعد می‌توان آن‌ها را به جداول نرمال‌شده تبدیل کرد. در MVP فعلی، `entity_facts.value_json` امکان نگهداری این کلیدها را دارد؛ `key_people` باید آرایه‌ای از اشیاء باشد، نه یک رشته ترکیبی. برای ارجاعات از `entity_source_links` استفاده شود.

## کنترل دسترسی

- اتصال Bot به Gateway با کلید مستقل یا HMAC امضاشده، timestamp و nonce.
- شناسه عددی Telegram مبنای تطبیق باشد؛ username قابل تغییر است.
- `MUSE_BOT_API_KEY`، Telegram Bot Token، Supabase publishable key و service-role key کاملاً مستقل باشند.
- service-role فقط در Edge Function secret نگهداری شود.
- هر درخواست به workspace، نقش، scope و سطح visibility محدود شود.
- کاربر ERP به‌صورت خودکار دسترسی MoneyMap نمی‌گیرد.
- داده محرمانه و restricted فقط با نقش مجاز قابل خواندن است.
- پیام Telegram، محتوای فایل، نتیجه جست‌وجو و خروجی مدل، ورودی غیرقابل‌اعتماد محسوب شود.
- SQL آزاد، اجرای کد دلخواه و نوشتن مستقیم از طریق مدل ممنوع باشد.

## چرخه ورود اطلاعات

1. MUSE داده را از منبع معتبر جمع‌آوری می‌کند.
2. نتیجه را با citation، تاریخ، confidence و verification status آماده می‌کند.
3. یک `agent_action` با وضعیت `pending` می‌سازد.
4. پنل، diff و شواهد را به بازبین نشان می‌دهد.
5. کاربر مجاز approve/reject می‌کند.
6. عملیات اعتبارسنجی‌شده اجرا و audit ثبت می‌شود.

هیچ نتیجه تحقیق نباید خودکار به‌عنوان داده تأییدشده منتشر شود.

## UX تلگرام

منوی پیشنهادی:

- جست‌وجوی شرکت و شخص
- شرکت‌های یک حوزه
- افراد کلیدی و شبکه ارتباطات
- درخواست تحقیق جدید
- ثبت اطلاعات پیشنهادی
- مأموریت‌های من و وضعیت آن‌ها
- تأیید / رد پیشنهاد
- گزارش‌ها و منابع

بات فعلی حفظ شود و MoneyMap به‌عنوان context/product جدید اضافه شود؛ قابلیت‌های ERP نباید شکسته شوند.

## ترتیب پیاده‌سازی

1. رفع migration drift و ایجاد staging تأییدشده.
2. تکمیل ساختار پروفایل پژوهشی و منبع/ارجاع.
3. ساخت identity/scope و task queue.
4. پیاده‌سازی Edge Function gateway.
5. اتصال MUSE Worker و اجرای مأموریت‌های تحقیق.
6. تکمیل Telegram UX و notification.
7. پنل Agent Registry، Tasks و Approvals.
8. تست end-to-end با داده مصنوعی؛ سپس اتصال داده واقعی.

## وضعیت در 2026-12-06

- دیتابیس و UI پایه فعال‌اند.
- جدول‌های Agent موجود اما خالی‌اند.
- Edge Function در پروژه مستقر نشده است.
- Bot فعلی API دوطرفه دریافت event و ارسال پاسخ دارد؛ MUSE worker در مخزن Bot وجود ندارد.
- اجرای تحقیق طولانی باید به Worker سپرده شود، نه Edge Function.
- هیچ migration یا Edge Function جدیدی در production اجرا نشده است.
