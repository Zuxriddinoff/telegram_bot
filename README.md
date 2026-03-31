# Telegram Lead Bot API

Landing page foydalanuvchisi ism va telefon raqamini yuboradi, backend esa shu leadni faqat siz tasdiqlagan Telegram guruhlarga jo'natadi. Local ishlash uchun bot default holatda `polling` bilan Telegram update'larini olib, guruh `chat_id` larini avtomatik `JSON` faylga saqlaydi va yangi guruhlar uchun sizdan ruxsat so'raydi.

## Imkoniyatlar

- `POST /submit` landing page endpointi
- `POST /leads` qo'shimcha alias endpoint
- `polling` orqali localda Telegram update qabul qilish
- `POST /telegram/webhook` orqali webhook mode ham ishlatish
- `my_chat_member` va group `message` update'laridan guruh `chat_id` ni ushlash
- Guruhlarni `data/telegram-groups.json` faylga saqlash
- Yangi guruh uchun owner approval oqimi
- Admin-only komandalar: `/start`, `/groups`, `/approve_group <chat_id>`, `/deny_group <chat_id>`
- Leadni faqat tasdiqlangan guruhlarga yuborish
- Xatoga uchragan guruhlarni loglash va zarur holatda ro'yxatdan o'chirish
- Swagger hujjati: `GET /docs`

## Arxitektura

- [src/leads/group-registry.service.ts](/home/zuxriddinov/Desktop/bot/src/leads/group-registry.service.ts): guruhlarni JSON faylga saqlaydi
- [src/leads/telegram.service.ts](/home/zuxriddinov/Desktop/bot/src/leads/telegram.service.ts): Telegram update va xabar yuborish logikasi
- [src/leads/telegram.controller.ts](/home/zuxriddinov/Desktop/bot/src/leads/telegram.controller.ts): webhook va groups API
- [src/leads/leads.controller.ts](/home/zuxriddinov/Desktop/bot/src/leads/leads.controller.ts): landing page endpointlari

## .env

`.env` fayl yarating:

```env
PORT=3000
TELEGRAM_BOT_TOKEN=your_bot_token
TELEGRAM_MODE=polling
TELEGRAM_ADMIN_USER_ID=your_telegram_user_id
TELEGRAM_OWNER_CHAT_ID=your_private_chat_id
TELEGRAM_CHAT_ID=optional_owner_chat_id_legacy
TELEGRAM_WEBHOOK_SECRET=optional_secret
```

## Telegram user ID ni olish

Eng oson yo'l:

1. Telegram'da `@userinfobot` yoki `@RawDataBot` ga yozing.
2. Bot sizga user ID ni ko'rsatadi.
3. Shu qiymatni `TELEGRAM_ADMIN_USER_ID` ga yozing.
4. Bot bilan private chat ochib, o'zingizning chat ID'ingizni `TELEGRAM_OWNER_CHAT_ID` ga yozing.

Masalan:

```env
TELEGRAM_ADMIN_USER_ID=123456789
```

## Ishga tushirish

```bash
npm install
npm run start:dev
```

Server ishga tushgach:

- API: `http://localhost:3000`
- Swagger: `http://localhost:3000/docs`

## Localda ishlatish

Local uchun `TELEGRAM_MODE=polling` qoldiring. Keyin:

1. `npm run start:dev`
2. Botni guruhga qo'shing
3. Botni admin qiling
4. Guruh ichida `/start` yozing

Shunda bot:

- guruh `chat_id` sini `pending` holatda saqlaydi
- guruhga `Salom` va `Chat ID: ...` deb javob beradi
- sizga private chatga approval so'rovi yuboradi
- siz tasdiqlagandan keyingina leadlar shu guruhga yuboriladi

## Webhook setup

Production uchun webhook tavsiya qilinadi. Backend internetdan ochiq bo'lishi kerak.

Masalan domeningiz `https://api.example.com` bo'lsa:

```bash
curl -X POST "https://api.telegram.org/bot<BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://api.example.com/telegram/webhook",
    "secret_token": "your_secret"
  }'
```

Webhook holatini tekshirish:

```bash
curl "https://api.telegram.org/bot<BOT_TOKEN>/getWebhookInfo"
```

`TELEGRAM_WEBHOOK_SECRET` ishlatsangiz, `secret_token` ham aynan o'sha qiymat bo'lishi kerak.

## Polling haqida

Hozirgi loyiha local uchun default ravishda polling ishlatadi. Agar webhook ishlatmoqchi bo'lsangiz, `.env` da:

```env
TELEGRAM_MODE=webhook
```

## Guruh chat_id qanday ushlanadi

1. Bot guruhga qo'shiladi yoki guruh ichida `/start` yoziladi.
2. Telegram `my_chat_member` yoki `message` update yuboradi.
3. Backend `chat.id`, `chat.title`, `chat.type` ni oladi.
4. Agar bu guruh oldin saqlanmagan bo'lsa, `pending` holatda `data/telegram-groups.json` ga yoziladi.
5. Agar guruhda `/start` yozilgan bo'lsa, bot shu guruhga `Salom` va `Chat ID` ni yuboradi.
6. Bot sizning private chat'ingizga approval so'rovini yuboradi.
7. Siz `/approve_group <chat_id>` desangizgina leadlar o'sha guruhga yuboriladi.

## Admin komandalar

Bu komandalar faqat `TELEGRAM_ADMIN_USER_ID` ga teng Telegram user private chatidan ishlaydi:

```text
/start
/groups
/approve_group -1001234567890
/deny_group -1001234567890
/remove_group -1001234567890
```

Komandalar vazifasi:

- `/start`: bot haqida ma'lumot va komandalar ro'yxati
- `/groups`: saqlangan barcha guruhlarni ko'rsatadi
- `/approve_group <chat_id>`: guruhga lead yuborishga ruxsat beradi
- `/deny_group <chat_id>`: guruhni rad etadi
- `/remove_group <chat_id>`: guruhni o'chiradi

## API

Landing page uchun:

```bash
curl -X POST http://localhost:3000/submit \
  -H "Content-Type: application/json" \
  -d '{
    "name": "User Name",
    "phone": "+998901234567"
  }'
```

Muvaffaqiyatli javob:

```json
{
  "success": true,
  "message": "Lead Telegram guruhlarga yuborildi",
  "deliveredChats": ["-1001234567890"],
  "failedChats": []
}
```

Frontend misoli:

```ts
await fetch('http://localhost:3000/submit', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    name: 'User Name',
    phone: '+998901234567',
  }),
});
```

Saqlangan guruhlarni ko'rish:

```bash
curl http://localhost:3000/telegram/groups
```

## JSON storage

Guruhlar mana shu faylga saqlanadi:

`/home/zuxriddinov/Desktop/bot/data/telegram-groups.json`

Format:

```json
{
  "groups": [
    {
      "chatId": "-1001234567890",
      "title": "Admin Group",
      "type": "supergroup",
      "addedAt": "2026-03-31T10:00:00.000Z",
      "approvalStatus": "approved",
      "approvedAt": "2026-03-31T10:05:00.000Z"
    }
  ]
}
```
# telegram_bot
