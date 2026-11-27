const ERROR_TEMPLATE = `<!DOCTYPE html>
<html lang="{{lang}}" dir="{{dir}}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<meta name="robots" content="noindex, nofollow">
<title>{{code}} - {{title}} | مدار تك</title>
<style>
@font-face { font-family: Dahab; src: url('/assets/fonts/Dahab-Regular.otf.otf') format('opentype'); font-weight: 400; font-display: swap; }
@font-face { font-family: Dahab; src: url('/assets/fonts/Dahab-Bold.otf.otf') format('opentype'); font-weight: 700; font-display: swap; }
:root { color-scheme: light; --navy: #03213D; --lime: #D5E159; }
* { box-sizing: border-box; }
body { margin: 0; min-height: 100vh; min-height: 100dvh; display: grid; place-items: center; padding: 24px; font-family: Dahab, 'Segoe UI', Tahoma, sans-serif; color: var(--navy); background: radial-gradient(ellipse at top left, #24464d, transparent 65%), var(--navy); }
.error-card { width: min(100%, 460px); background: #fff; border-radius: 22px; padding: 32px 30px; text-align: center; box-shadow: 0 24px 70px #0003; }
.logo { display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 18px; font-weight: 700; margin-bottom: 18px; }
.logo img { width: 64px; height: 64px; object-fit: contain; border-radius: 12px; }
.error-code { display: inline-block; position: relative; isolation: isolate; font-family: 'Segoe UI', sans-serif; font-weight: 800; font-size: clamp(72px, 15vw, 100px); line-height: 1.05; letter-spacing: -4px; margin-bottom: 20px; }
.error-code::after { content: ''; position: absolute; inset-inline: -6px; bottom: 0; height: 22%; background: var(--lime); z-index: -1; border-radius: 3px; }
h1 { font-size: 26px; line-height: 1.4; margin: 0 0 12px; }
.error-message { font-size: 16px; line-height: 1.8; color: #48586a; margin: 0 0 24px; overflow-wrap: anywhere; }
.error-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }
.btn-error { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 10px 16px; border: 1px solid #dce2e8; border-radius: 10px; text-decoration: none; font-size: 15px; font-weight: 700; color: var(--navy); background: white; transition: background .15s; }
.btn-primary-error { background: var(--navy); color: white; border-color: var(--navy); }
.btn-primary-error:hover { background: #174366; }
.btn-secondary-error:hover { background: #f0f3f6; }
.btn-error:focus-visible { outline: 3px solid #87951e; outline-offset: 3px; }
@media (max-width: 380px) { body { padding: 16px; } .error-card { padding: 24px 18px; } .error-actions { flex-direction: column; } }
@media (prefers-reduced-motion: reduce) { .btn-error { transition: none; } }
</style>
</head>
<body>
<main class="error-card" aria-labelledby="error-title">
    <div class="logo"><img src="/assets/images/Artboard%201.png" alt=""><span>مدار تك</span></div>
    <div class="error-code" dir="ltr">{{code}}</div>
    <h1 id="error-title">{{title}}</h1>
    <p class="error-message">{{message}}</p>
    <nav class="error-actions">
        <a href="{{homeUrl}}" class="btn-error btn-primary-error">{{homeText}}</a>
        <a href="{{dashboardUrl}}" class="btn-error btn-secondary-error">{{dashboardText}}</a>
    </nav>
</main>
</body>
</html>`;

const ERROR_DEFINITIONS = {
  400: { 
    code: 400, 
    title: { ar: "طلب غير صالح", en: "Bad Request" }, 
    message: { ar: "الطلب الذي أرسلته يحتوي على بيانات غير صحيحة أو ناقصة. يرجى التحقق من المدخلات والمحاولة مرة أخرى.", en: "The request contains invalid or incomplete data. Please check your input and try again." }, 
    icon: "fa-exclamation-triangle" 
  },
  401: { 
    code: 401, 
    title: { ar: "غير مصرح", en: "Unauthorized" }, 
    message: { ar: "يجب تسجيل الدخول للوصول إلى هذه الصفحة. يرجى تسجيل الدخول والمحاولة مرة أخرى.", en: "You must sign in to access this page. Please sign in and try again." }, 
    icon: "fa-lock" 
  },
  403: { 
    code: 403, 
    title: { ar: "ممنوع", en: "Forbidden" }, 
    message: { ar: "ليس لديك صلاحية للوصول إلى هذه الصفحة. يرجى التواصل مع المسؤول إذا كنت تعتقد أن هذا خطأ.", en: "You don't have permission to access this page. Please contact the administrator if you believe this is an error." }, 
    icon: "fa-user-slash" 
  },
  404: { 
    code: 404, 
    title: { ar: "الصفحة غير موجودة", en: "Not Found" }, 
    message: { ar: "عذراً، الصفحة التي تبحث عنها غير موجودة أو تم نقلها. يرجى التحقق من الرابط والمحاولة مرة أخرى.", en: "Sorry, the page you're looking for doesn't exist or has been moved. Please check the URL and try again." }, 
    icon: "fa-magnifying-glass" 
  },
  405: { 
    code: 405, 
    title: { ar: "طريقة طلب غير مسموحة", en: "Method Not Allowed" }, 
    message: { ar: "الطريقة المستخدمة (GET، POST، إلخ) غير مدعومة لهذا المسار. يرجى التحقق من وثائق API.", en: "The HTTP method used (GET, POST, etc.) is not supported for this endpoint. Please check the API documentation." }, 
    icon: "fa-ban" 
  },
  429: { 
    code: 429, 
    title: { ar: "طلبات كثيرة جداً", en: "Too Many Requests" }, 
    message: { ar: "لقد تجاوزت الحد المسموح من الطلبات. يرجى الانتظار 15 دقيقة قبل المحاولة مرة أخرى.", en: "You have exceeded the allowed request limit. Please wait 15 minutes before trying again." }, 
    icon: "fa-clock" 
  },
  500: { 
    code: 500, 
    title: { ar: "خطأ في الخادم", en: "Internal Server Error" }, 
    message: { ar: "حدث خطأ غير متوقع في الخادم. فريقنا التقني تلقى إشعاراً وسيعمل على إصلاح المشكلة في أقرب وقت.", en: "An unexpected server error occurred. Our technical team has been notified and will work to resolve the issue shortly." }, 
    icon: "fa-server" 
  },
  503: { 
    code: 503, 
    title: { ar: "الخدمة غير متاحة مؤقتاً", en: "Service Unavailable" }, 
    message: { ar: "نحن نقوم بأعمال صيانة مجدولة. يرجى المحاولة مرة أخرى بعد قليل.", en: "We're performing scheduled maintenance. Please try again later." }, 
    icon: "fa-tools" 
  }
};

const ERROR_MESSAGES = {
  ar: {
    homeText: "الرئيسية",
    dashboardText: "لوحة التحكم",
    backText: "العودة",
    homeUrl: "/",
    dashboardUrl: "/dashboard/",
    backUrl: "javascript:history.back()",
    lang: "ar",
    dir: "rtl"
  },
  en: {
    homeText: "Home",
    dashboardText: "Dashboard",
    backText: "Go Back",
    homeUrl: "/?lang=en",
    dashboardUrl: "/dashboard/",
    backUrl: "javascript:history.back()",
    lang: "en",
    dir: "ltr"
  }
};

function renderErrorPage(statusCode, language = "ar") {
  const def = ERROR_DEFINITIONS[statusCode];
  if (!def) return null;
  
  const msgs = ERROR_MESSAGES[language] || ERROR_MESSAGES.ar;
  const title = typeof def.title === 'object' ? (def.title[language] || def.title.ar) : def.title;
  const message = typeof def.message === 'object' ? (def.message[language] || def.message.ar) : def.message;
  const year = new Date().getFullYear();
  
  return ERROR_TEMPLATE
    .replace(/{{code}}/g, def.code)
    .replace(/{{title}}/g, title)
    .replace(/{{message}}/g, message)
    .replace(/{{homeUrl}}/g, msgs.homeUrl)
    .replace(/{{dashboardUrl}}/g, msgs.dashboardUrl)
    .replace(/{{backUrl}}/g, msgs.backUrl)
    .replace(/{{homeText}}/g, msgs.homeText)
    .replace(/{{dashboardText}}/g, msgs.dashboardText)
    .replace(/{{backText}}/g, msgs.backText)
    .replace(/{{lang}}/g, msgs.lang)
    .replace(/{{dir}}/g, msgs.dir)
    .replace(/{{year}}/g, year);
}

function getErrorDefinition(statusCode) {
  return ERROR_DEFINITIONS[statusCode] || ERROR_DEFINITIONS[500];
}

module.exports = {
  renderErrorPage,
  getErrorDefinition,
  ERROR_DEFINITIONS,
  ERROR_MESSAGES
};