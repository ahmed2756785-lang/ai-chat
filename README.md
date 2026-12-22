# مساعدي الذكي (AI Chat)

واجهة دردشة عصرية بالعربية والإنجليزية (RTL/LTR تلقائياً)، مبنية بـ Next.js و Vercel AI SDK، وتعمل بنماذج مجانية عبر OpenRouter.

## التشغيل محلياً

1. ثبّت Node.js 20 أو أحدث.
2. ثبّت الحزم:
   ```bash
   npm install
   ```
3. أنشئ ملف `.env.local` بالمحتوى التالي (مع مفتاحك الحقيقي):
   ```
   OPENROUTER_API_KEY=sk-or-...
   OPENROUTER_MODEL=meta-llama/llama-3.3-70b-instruct:free
   ```
   احصل على المفتاح من https://openrouter.ai/keys
4. شغّل المشروع:
   ```bash
   npm run dev
   ```
   ثم افتح http://localhost:3000

## النشر على Vercel

1. ارفع المشروع إلى GitHub.
2. من https://vercel.com/new اختر المستودع واضغط Deploy.
3. في Settings → Environment Variables أضف `OPENROUTER_API_KEY` (و`OPENROUTER_MODEL` اختيارياً).
4. أعد النشر (Redeploy).

## الأمان

- مفتاح الـ API يُستخدم على الخادم فقط داخل `app/api/chat/route.ts` ولا يصل إلى المتصفح.
- لا ترفع ملف `.env.local` إلى GitHub (موجود في `.gitignore`).

## تغيير النموذج

غيّر قيمة `OPENROUTER_MODEL` إلى أي نموذج من قائمة النماذج المجانية على openrouter.ai/models (ابحث عن الكلمة `free`). أسماء النماذج المجانية تتغير مع الوقت، فإن توقف نموذج عن العمل فجرّب اسماً آخر من القائمة.

## الهيكل

```
app/
  api/chat/route.ts   نقطة الاتصال بالنموذج (بث الردود)
  layout.tsx          الإطار العام واتجاه الصفحة
  page.tsx            الصفحة الرئيسية
  globals.css         الأنماط
components/
  Chat.tsx            واجهة الدردشة
```
