# Hanouti Update Server

خادم إدارة التحديثات لتطبيق Hanouti Flutter

## المتطلبات

- Node.js v14+
- npm أو yarn

## التثبيت

```bash
cd server
npm install
```

## التشغيل

### في بيئة التطوير:
```bash
npm run dev
```

### في بيئة الإنتاج:
```bash
npm start
```

الخادم سيعمل على `http://localhost:3000`

## API Endpoints

### 1. التحقق من التحديثات
```
GET /api/check-update?platform=android&currentVersion=1.0.0&currentBuild=1
```

**Parameters:**
- `platform`: android, ios, windows
- `currentVersion`: النسخة الحالية (مثل: 1.0.0)
- `currentBuild`: رقم البناء (مثل: 1)

**Response:**
```json
{
  "updateAvailable": true,
  "currentVersion": "1.0.0",
  "latestVersion": "1.0.5",
  "buildNumber": 5,
  "url": "https://...",
  "filename": "hanouti-1.0.5.apk",
  "fileSize": 45000000,
  "fileSizeMB": "42.92",
  "mandatory": false,
  "changelog": "- تحسينات الأداء...",
  "releaseDate": "2025-01-15",
  "minVersion": "1.0.0",
  "canSkip": true
}
```

### 2. الحصول على جميع الإصدارات
```
GET /api/all-releases
```

### 3. تقرير الأخطاء
```
POST /api/report-error
Content-Type: application/json

{
  "platform": "android",
  "version": "1.0.0",
  "errorMessage": "Error description"
}
```

### 4. فحص صحة الخادم
```
GET /health
```

## التخصيص

### تحديث الإصدارات

عدّل ملف `server.js` وحدّث كائن `releases`:

```javascript
const releases = {
  "android": {
    "version": "1.0.5",
    "buildNumber": 5,
    "url": "https://your-domain.com/downloads/hanouti-1.0.5.apk",
    "filename": "hanouti-1.0.5.apk",
    "fileSize": 45000000,
    "mandatory": false,
    "changelog": "- تحسينات الأداء\n- إصلاح الأخطاء",
    "releaseDate": "2025-01-15",
    "minVersion": "1.0.0"
  },
  // ...
};
```

## النشر على الإنترنت

### خيارات شهيرة:
1. **Heroku** (مجاني)
2. **Railway.app** (سهل)
3. **Replit** (مجاني مع حدود)
4. **AWS/Google Cloud/Azure** (مدفوع)

### مثال على Heroku:
```bash
heroku create hanouti-update-server
git push heroku main
```

## الملاحظات الأمنية

- لا تضع بيانات حساسة في `.env` المنشور
- استخدم HTTPS في الإنتاج
- أضف التحقق من صحة الطلبات
- استخدم rate limiting

## التطوير المستقبلي

- [ ] قاعدة بيانات لتخزين الإصدارات
- [ ] لوحة تحكم لإدارة الإصدارات
- [ ] إحصائيات التحديثات
- [ ] نظام التأكيد (Signature verification)
