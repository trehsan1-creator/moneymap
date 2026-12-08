# اتصال AppuBot به MoneyMap

وضعیت: Edge Function نسخه 7 فعال است و پروتکل استاندارد MCP مورد استفاده AppuBot را پشتیبانی می‌کند.

## مشخصات اتصال

- نام اتصال: `MoneyMap`
- نوع اتصال: Remote MCP
- آدرس:
  `https://vybnumkdodmxzyeugbuz.supabase.co/functions/v1/moneymap-mcp`
- Transport: Streamable HTTP
- Authentication: Bearer token
- Header name: `Authorization`
- Header value: `Bearer <MONEYMAP_APPUBOT_TOKEN>`

توکن را از مالک پروژه بگیرید و فقط در فرم امن AppuBot وارد کنید. آن را در prompt، فایل‌های پروژه، Git یا پیام‌های گروهی قرار ندهید.

## روش اول — رابط AppuBot

نیازمند نسخه `2026.1128.1` یا جدیدتر:

1. AppuBot را باز کنید.
2. به `Settings → Apps` بروید.
3. `Add custom connector → Remote` را انتخاب کنید.
4. Name را `MoneyMap` قرار دهید.
5. URL بالا را وارد کنید.
6. Transport را روی `Streamable HTTP` بگذارید.
7. در Headers یک ردیف بسازید:
   - Name: `Authorization`
   - Value: `Bearer <MONEYMAP_APPUBOT_TOKEN>`
8. Save کنید و منتظر بمانید وضعیت `Connected` شود.
9. باید 13 ابزار MoneyMap در فهرست ابزارها دیده شوند.
10. در بخش Bots فقط Bot اختصاصی MoneyMap را مجاز کنید؛ دسترسی سایر Botها را خاموش کنید.
11. ابزارهای موردنیاز را روشن کنید.

## روش دوم — وارد کردن تنظیمات JSON

در `Settings → Apps → Add custom connector → Paste config` این الگو را وارد کنید و placeholder توکن را با کلید واقعی جایگزین کنید:

```json
{
  "mcpServers": {
    "MoneyMap": {
      "type": "http",
      "url": "https://vybnumkdodmxzyeugbuz.supabase.co/functions/v1/moneymap-mcp",
      "headers": {
        "Authorization": "Bearer <MONEYMAP_APPUBOT_TOKEN>"
      }
    }
  }
}
```

پس از Import، اتصال را باز کنید و وضعیت، ابزارها و دسترسی Botها را بررسی کنید.

## پروتکل

AppuBot در نسخه فعلی کلاینت MCP از handshake استاندارد `2025-11-25` استفاده می‌کند. MoneyMap MCP v8 این پروتکل را برای AppuBot پشتیبانی می‌کند و قرارداد قدیمی‌تر اختصاصی `2026-07-28` را نیز برای کلاینت‌های قبلی نگه می‌دارد.

AppuBot درخواست‌های استاندارد زیر را ارسال می‌کند:
- `initialize`
- `notifications/initialized`
- `tools/list`
- `tools/call`

احراز هویت با Bearer header انجام می‌شود. در این اتصال نیازی به OAuth sign-in نیست.

## ابزارهای در دسترس

### جست‌وجو و خواندن
- `search_network`
- `get_entity_profile`
- `search_entity_facts`
- `search_interactions`
- `search_market_signals`
- `search_market_opportunities`
- `search_sources`
- `list_agent_tasks`

### عملیات Agent
- `create_research_task`
- `claim_next_agent_task`
- `complete_agent_task`
- `propose_entity_update`
- `execute_approved_action`

ابزارهای نوشتن به Scope و Access Mode عامل وابسته‌اند. پیشنهاد تغییر پروفایل تا تأیید مالک یا مدیر اجرا نمی‌شود؛ `execute_approved_action` فقط پیشنهاد تأییدشده را اجرا می‌کند.

## تست پذیرش

1. Connector status برابر `Connected` باشد.
2. Server name برابر `MoneyMap MCP` باشد.
3. ابزارهای مجاز در فهرست AppuBot نمایش داده شوند.
4. از Bot اختصاصی MoneyMap بخواهید شرکت‌های افغانستان را جست‌وجو کند.
5. در Supabase بررسی شود برای Agent با کلید `appubot.ai` مقدار `last_used_at` ثبت شده و لاگ ابزار ایجاد شده باشد.
6. یک تسک آزمایشی بسازید و وجود آن را در Agent Center پنل MoneyMap بررسی کنید.
7. یک پیشنهاد تغییر بسازید و مطمئن شوید تا تأیید انسانی اجرا نمی‌شود.

## نکات عملیاتی

- این Edge Function یک درگاه Server-to-Server است و درخواست‌های دارای Origin مرورگر را رد می‌کند؛ اتصال Desktop AppuBot بدون Origin مرورگر انجام می‌شود.
- از انتشار کلید در Telegram، prompt، کد یا Git خودداری کنید.
- برای تست اولیه از جست‌وجوی فقط‌خواندنی استفاده کنید.
- کلید AppuBot با Agent جداگانه `appubot.ai` در Workspace اصلی MoneyMap ثبت شده است.


## Compatibility fix (2026-12-08)

AppuBot's desktop package pins `@modelcontextprotocol/sdk` 1.32.1, whose default protocol revision is `2025-11-25`. The first compatibility build mistakenly targeted `2025-06-18`, which caused the server to treat AppuBot's `initialize` request as the legacy custom protocol and reject the missing `Mcp-Method` header. Edge Function v8 now recognizes the exact `2025-11-25` handshake and does not require the 2026-only `Mcp-Method` / `Mcp-Name` headers for this legacy initialization flow. The gateway retains the `2026-07-28` path for newer clients.
