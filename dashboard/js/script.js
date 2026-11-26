const PREVIEW_KEY = "madar-tech-cms-preview";
const PAGE_LABELS = {
  ar: {
    overview: "نظرة عامة",
    content: "محتوى الصفحة",
    hero: "عارض الصور",
    sections: "إدارة الأقسام",
    media: "الوسائط",
    appearance: "المظهر",
    settings: "الإعدادات",
    users: "المستخدمون"
  },
  en: {
    overview: "Overview",
    content: "Page content",
    hero: "Hero slides",
    sections: "Manage sections",
    media: "Media library",
    appearance: "Appearance",
    settings: "Settings",
    users: "User management"
  }
};
const LOGIN_TEXT = {
  ar: {
    dashboard: "إدارة الموقع", language: "لغة لوحة التحكم", title: "تسجيل الدخول",
    description: "سجّل الدخول لإدارة موقع مدار تك.", email: "البريد الإلكتروني",
    password: "كلمة المرور", submit: "دخول", invalid: "تعذر تسجيل الدخول. تحقق من البريد الإلكتروني وكلمة المرور.",
    tryAgain: "تعذر الاتصال بالخادم. حاول مرة أخرى.", themeLight: "التبديل إلى الوضع الفاتح",
    themeDark: "التبديل إلى الوضع الداكن"
  },
  en: {
    dashboard: "Website dashboard", language: "Dashboard language", title: "Sign in",
    description: "Sign in to manage the Madar Tech website.", email: "Email address",
    password: "Password", submit: "Sign in", invalid: "Sign-in failed. Check your email and password.",
    tryAgain: "Could not connect to the server. Please try again.", themeLight: "Switch to light theme",
    themeDark: "Switch to dark theme"
  }
};
const USER_TEXT = {
  ar: {
    title: "إدارة المستخدمين", description: "أنشئ حسابات لوحة التحكم وحدد صلاحياتها وحالة تفعيلها.",
    createTitle: "إضافة مستخدم", name: "الاسم", email: "البريد الإلكتروني", password: "كلمة المرور",
    passwordHint: "12 حرفًا على الأقل. لا يمكن استعادة كلمة المرور الحالية.",
    role: "الصلاحية", admin: "مدير", editor: "محرر", status: "الحالة",
    active: "نشط", pending: "معلّق", create: "إنشاء المستخدم", save: "حفظ التغييرات",
    resetPassword: "كلمة مرور جديدة (اختياري)", delete: "حذف", confirmDelete: "هل تريد حذف هذا المستخدم نهائيًا؟",
    empty: "لا يوجد مستخدمون.", loading: "جارٍ تحميل المستخدمين...",
    created: "تم إنشاء المستخدم.", updated: "تم تحديث المستخدم.", deleted: "تم حذف المستخدم.",
    error: "تعذّر تحميل المستخدمين.", passwordRequired: "أدخل كلمة مرور جديدة لتفعيل هذا الحساب.",
    lastAdmin: "لا يمكن تعطيل آخر مدير نشط.", roleAdminOnly: "هذه الصفحة متاحة للمدير فقط."
  },
  en: {
    title: "User management", description: "Create dashboard accounts and manage their roles and access.",
    createTitle: "Add a user", name: "Name", email: "Email address", password: "Password",
    passwordHint: "At least 12 characters. Existing passwords cannot be recovered.",
    role: "Role", admin: "Administrator", editor: "Editor", status: "Status",
    active: "Active", pending: "Pending", create: "Create user", save: "Save changes",
    resetPassword: "New password (optional)", delete: "Delete", confirmDelete: "Permanently delete this user?",
    empty: "No users found.", loading: "Loading users...",
    created: "User created.", updated: "User updated.", deleted: "User deleted.",
    error: "Could not load users.", passwordRequired: "Set a new password to activate this account.",
    lastAdmin: "The last active administrator cannot be disabled.", roleAdminOnly: "This page is available to administrators only."
  }
};
const SECTION_LABELS = {
  about: "من نحن",
  services: "الخدمات",
  programs: "البرامج التدريبية",
  why: "لماذا مدار تك",
  contact: "تواصل معنا",
  custom: "قسم نصي"
};

let content = null;
let siteContent = null;
let currentPage = "overview";
let activeLanguage = "ar";
let isDirty = false;
let mediaFiles = [];
let currentUser = null;
let toastTimer;

const view = document.querySelector("#cms-view");
const pageTitle = document.querySelector("#page-title");
const saveState = document.querySelector("#save-state");
const publishButton = document.querySelector("#publish-button");
const toast = document.querySelector("#toast");
const languageSelect = document.querySelector("#content-language");
const loginScreen = document.querySelector("#login-screen");
const dashboardLayout = document.querySelector("#dashboard-layout");
const loginForm = document.querySelector("#login-form");
const loginLanguage = document.querySelector("#login-language");
const loginError = document.querySelector("#login-error");
const themeStorageKey = "madar-tech-cms-theme";

const ENGLISH_COPY = {
  "نظرة عامة": "Overview", "محتوى الصفحة": "Page content", "عارض الصور": "Hero slides",
  "إدارة الأقسام": "Manage sections", "الوسائط": "Media library", "المظهر": "Appearance",
  "الإعدادات": "Settings", "المستخدمون": "Users", "إدارة الموقع": "Website dashboard",
  "إدارة المحتوى": "Content management", "فتح الموقع": "Open website", "لغة المحتوى": "Content language",
  "معاينة": "Preview", "نشر التغييرات": "Publish changes", "تسجيل الخروج": "Sign out",
  "جارٍ تحميل المحتوى...": "Loading content...", "جارٍ تحميل محتوى الموقع...": "Loading website content...",
  "توجد تغييرات غير منشورة": "There are unpublished changes", "جارٍ نشر التغييرات...": "Publishing changes...",
  "تعذر النشر": "Publishing failed", "تم نشر التغييرات": "Changes published",
  "منشور": "Published", "أقسام الصفحة": "Page sections", "شرائح الواجهة": "Hero slides",
  "الخدمات": "Services", "البرامج التدريبية": "Training programs", "ترتيب أقسام الصفحة": "Page section order",
  "حالة المحتوى": "Content status", "الموقع متصل بلوحة التحكم": "Website connected to the dashboard",
  "تحرير محتوى الصفحة": "Edit page content", "إدارة الأقسام": "Manage sections",
  "العنوان": "Title", "الوصف": "Description", "حذف": "Delete", "إضافة": "Add",
  "إضافة شريحة": "Add slide", "لا توجد شرائح.": "No slides found.", "من نحن": "About us",
  "عنوان الموقع وروابط التنقل": "Site title and navigation links", "عنوان الصفحة": "Page title",
  "شعار الموقع": "Site logo", "محتوى من نحن": "About us content", "عنوان قسم من نحن": "About us heading",
  "نبذة عن مدار تك": "About Madar Tech", "عنوان الرؤية": "Vision heading", "نص الرؤية": "Vision statement",
  "عنوان الرسالة": "Mission heading", "نص الرسالة": "Mission statement",
  "أقسام الصفحة الرئيسية": "Homepage sections", "العناصر": "Items", "إضافة خدمة": "Add service",
  "إضافة برنامج": "Add program", "إضافة ميزة": "Add feature", "قسم نصي": "Text section",
  "إضافة قسم": "Add section", "رفع صورة": "Upload image", "مكتبة الوسائط": "Media library",
  "ألوان الموقع": "Website colors", "محتوى التذييل": "Footer content", "روابط التنقل": "Navigation links",
  "روابط التواصل الاجتماعي": "Social media links", "أضف قسم «من نحن» من إدارة الأقسام لتعديل محتواه.": "Add an About section in Manage sections to edit its content.",
  "يجب الإبقاء على شريحة واحدة على الأقل.": "At least one slide must remain.",
  "هل تريد حذف هذه الشريحة؟": "Delete this slide?", "هل تريد حذف هذا القسم من الصفحة الرئيسية؟": "Delete this homepage section?",
  "تم نسخ مسار الصورة.": "Image path copied.", "لا توجد صور متاحة.": "No images available.",
  "اللون الأساسي — كحلي": "Primary color — navy", "اللون المميز — ليموني": "Accent color — lime",
  "لون الخلفية": "Background color", "الرابط": "Link", "اسم الرابط": "Link name",
  "اسم الحساب": "Account name", "الأيقونة": "Icon", "العبارة التعريفية": "Tagline",
  "حقوق النشر": "Copyright", "اسم العلامة التجارية": "Brand name", "معاينة": "Preview",
  "مسار الصورة يدويًا": "Copy the image path manually", "أقسام الصفحة": "Page sections",
  "لماذا مدار تك": "Why Madar Tech?", "تواصل معنا": "Contact us",
  "إدارة محتوى الموقع الحالي ونشر التعديلات مباشرة على الصفحة الرئيسية.": "Manage the current website content and publish updates directly to the homepage.",
  "هذا الترتيب هو ترتيب العرض على الموقع.": "This is the order used to display sections on the website.",
  "تُحفظ التعديلات في قاعدة البيانات ويقرأ الموقع النسخة المنشورة.": "Changes are saved to the database and the website reads the published version.",
  "حرّر النصوص الأساسية التي تظهر في الصفحة الرئيسية وشريط التنقل.": "Edit the main homepage and navigation text.",
  "عدّل شرائح الواجهة الرئيسية وترتيبها. حافظ على رابط محلي مثل #contact أو استخدم رابطًا كاملًا.": "Edit and reorder the homepage slides. Use a local link such as #contact or a complete URL.",
  "صورة الخلفية": "Background image", "نص الزر الأول": "Primary button label",
  "رابط الزر الأول": "Primary button link", "نص الزر الثاني": "Secondary button label",
  "رابط الزر الثاني": "Secondary button link", "اسم الخدمة": "Service name",
  "صورة الخدمة": "Service image", "وصف الخدمة": "Service description", "اسم البرنامج": "Program name",
  "نص الزر": "Button label", "وصف البرنامج": "Program description", "النص": "Text",
  "أيقونة Font Awesome": "Font Awesome icon", "عنوان القسم": "Section title", "النبذة": "Overview",
  "العنوان الفرعي": "Subtitle", "صورة التواصل": "Contact image", "محتوى القسم": "Section content",
  "وصف تمهيدي": "Introduction", "لا توجد عناصر في هذا القسم.": "This section has no items.",
  "حذف القسم": "Delete section", "لا توجد أقسام. أضف قسمًا للبدء.": "No sections yet. Add one to get started.",
  "أضف أقسام الصفحة ورتّبها وعدّل النصوص والخدمات والبرامج. التغييرات تظهر عند نشر المحتوى.": "Add, reorder, and edit homepage sections, services, and programs. Changes appear when published.",
  "ارفع صور الموقع لتصبح متاحة في محررات المحتوى. الصيغ المدعومة: JPG وPNG وWEBP وGIF، بحد أقصى 5 ميغابايت للصورة.": "Upload images for use in content. Supported formats: JPG, PNG, WEBP, and GIF; maximum 5 MB per image.",
  "اختر صورة من جهازك": "Choose an image from your device",
  "سيتم حفظ الصورة داخل مكتبة صور الموقع.": "The image will be saved in the website media library.",
  "المسارات أدناه يمكن استخدامها في حقول الصور.": "Use the paths below in image fields.",
  "نسخ المسار": "Copy path", "غيّر ألوان هوية الموقع. القيم الافتراضية مطابقة لتصميم مدار تك الحالي.": "Change the website colors. Defaults match the current Madar Tech design.",
  "إدارة محتوى تذييل الموقع وروابطه.": "Manage the website footer and links.",
  "نقل الشريحة لأعلى": "Move slide up", "نقل الشريحة لأسفل": "Move slide down",
  "تحريك القسم لأعلى": "Move section up", "تحريك القسم لأسفل": "Move section down",
  "اكتب مسار صورة موجودة أو ارفع صورة من قسم الوسائط.": "Enter an existing image path or upload an image in Media.",
  "جارٍ تحميل مكتبة الوسائط.": "Loading the media library.",
  "تعذر تحميل مكتبة الوسائط.": "Could not load the media library.",
  "حجم الصورة يتجاوز 5 ميغابايت.": "Image exceeds the 5 MB limit.",
  "تعذرت قراءة الصورة من جهازك.": "Could not read the image from your device.",
  "تعذر رفع الصورة.": "Could not upload the image.",
  "تمت إضافة الصورة إلى مكتبة الوسائط.": "Image added to the media library.",
  "نُشرت النسخة السابقة؛ توجد تعديلات جديدة": "Previous version published; newer edits remain.",
  "تم نشر التغييرات.": "Changes published.",
  "تم نسخ مسار الصورة.": "Image path copied.",
  "تعذر نشر المحتوى.": "Could not publish the content.",
  "تعذر تحميل محتوى الموقع.": "Could not load website content.",
  "شغّل الخادم المحلي بالأمر: node dashboard/server.js": "Start the local server with: node dashboard/server.js",
  "تعذّر حفظ مسودة المعاينة:": "Could not save the preview draft:",
  "حجم الطلب أكبر من الحد المسموح.": "Request exceeds the allowed size.",
  "تعذر نسخ المسار:": "Could not copy the path:",
  "تعذر الاتصال": "Connection failed", "المحتوى متصل": "Content connected",
  "العنوان الأساسي": "Main heading", "إضافة حساب": "Add account", "إضافة رابط": "Add link"
};

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

function textFor(language, key) {
  return (language === "en" ? USER_TEXT.en : USER_TEXT.ar)[key];
}

function setDocumentLanguage(language) {
  document.documentElement.lang = language === "en" ? "en" : "ar";
  document.documentElement.dir = language === "en" ? "ltr" : "rtl";
  document.title = language === "en" ? "Website content management | Madar Tech" : "إدارة محتوى الموقع | مدار تك";
}

function applyTheme() {
  const savedTheme = localStorage.getItem(themeStorageKey);
  const theme = savedTheme === "dark" || (!savedTheme && window.matchMedia("(prefers-color-scheme: dark)").matches)
    ? "dark"
    : "light";
  document.documentElement.dataset.theme = theme;
  document.querySelectorAll(".theme-toggle").forEach((button) => {
    const labels = LOGIN_TEXT[activeLanguage] || LOGIN_TEXT.ar;
    button.textContent = theme === "dark" ? "☀" : "☾";
    button.setAttribute("aria-label", theme === "dark" ? labels.themeLight : labels.themeDark);
    button.setAttribute("aria-pressed", String(theme === "dark"));
  });
}

function toggleTheme() {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem(themeStorageKey, nextTheme);
  applyTheme();
}

function applyLoginLanguage(language) {
  activeLanguage = language === "en" ? "en" : "ar";
  loginLanguage.value = activeLanguage;
  setDocumentLanguage(activeLanguage);
  const labels = LOGIN_TEXT[activeLanguage];
  document.querySelectorAll("[data-login-text]").forEach((element) => {
    const key = element.dataset.loginText;
    if (labels[key]) element.textContent = labels[key];
  });
  loginLanguage.setAttribute("aria-label", labels.language);
  applyTheme();
}

function applyShellLanguage() {
  const labels = activeLanguage === "en" ? {
    dashboard: "Website dashboard", contentManagement: "Content management",
    openSite: "Open website", contentLanguage: "Content language",
    preview: "Preview", publish: "Publish changes", logout: "Sign out",
    navigation: "Dashboard sections", brandLink: "Madar Tech website"
  } : {
    dashboard: "إدارة الموقع", contentManagement: "إدارة المحتوى",
    openSite: "فتح الموقع", contentLanguage: "لغة المحتوى",
    preview: "معاينة", publish: "نشر التغييرات", logout: "تسجيل الخروج",
    navigation: "أقسام لوحة التحكم", brandLink: "مدار تك - الموقع"
  };
  setDocumentLanguage(activeLanguage);
  document.querySelectorAll("[data-ui]").forEach((element) => {
    const key = element.dataset.ui;
    if (labels[key]) element.textContent = labels[key];
  });
  const nav = document.querySelector(".dashboard-nav");
  nav.setAttribute("aria-label", labels.navigation);
  document.querySelector(".dashboard-brand").setAttribute("aria-label", labels.brandLink);
  const pageLabels = PAGE_LABELS[activeLanguage === "en" ? "en" : "ar"];
  document.querySelectorAll(".nav-item[data-page]").forEach((button) => {
    const label = button.querySelector(".nav-label");
    if (label) label.textContent = pageLabels[button.dataset.page];
  });
  if (pageTitle) pageTitle.textContent = pageLabels[currentPage];
  if (currentUser) {
    const roleLabel = activeLanguage === "en"
      ? (currentUser.role === "admin" ? "Administrator" : "Editor")
      : (currentUser.role === "admin" ? "مدير" : "محرر");
    document.querySelector("#current-user").textContent = `${currentUser.displayName} · ${roleLabel}`;
  }
  languageSelect.setAttribute("aria-label", labels.contentLanguage);
  applyTheme();
}

function translateRenderedText(root) {
  if (activeLanguage !== "en" || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const original = node.nodeValue;
    const trimmed = original.trim();
    if (!trimmed) continue;
    const translation = englishTranslation(trimmed);
    if (!translation) continue;
    const start = original.indexOf(trimmed);
    node.nodeValue = `${original.slice(0, start)}${translation}${original.slice(start + trimmed.length)}`;
  }
  root.querySelectorAll("[aria-label], [placeholder], [title]").forEach((element) => {
    ["aria-label", "placeholder", "title"].forEach((attribute) => {
      const value = element.getAttribute(attribute);
      const translation = value && englishTranslation(value);
      if (translation) element.setAttribute(attribute, translation);
    });
  });
}

function englishTranslation(value) {
  if (ENGLISH_COPY[value]) return ENGLISH_COPY[value];
  const sectionType = value.match(/^النوع: (.+)$/);
  if (sectionType) return `Type: ${sectionType[1]}`;
  const numberedLabel = value.match(/^(الشريحة|رابط|اسم الرابط|حساب|عنصر) (\d+)$/);
  if (numberedLabel) {
    const nouns = { الشريحة: "Slide", رابط: "Link", "اسم الرابط": "Navigation link", حساب: "Account", عنصر: "Item" };
    return `${nouns[numberedLabel[1]]} ${numberedLabel[2]}`;
  }
  const hexLabel = value.match(/^(.*) بصيغة HEX$/);
  if (hexLabel) {
    const base = englishTranslation(hexLabel[1]);
    if (base) return `${base} (HEX)`;
  }
  return null;
}

function localizedError(message) {
  if (activeLanguage !== "en") return message;
  return ENGLISH_COPY[message] || ({
    "يجب أن يتراوح الاسم بين حرفين و120 حرفًا.": "Name must be between 2 and 120 characters.",
    "أدخل عنوان بريد إلكتروني صالحًا.": "Enter a valid email address.",
    "دور المستخدم غير صالح.": "Select a valid user role.",
    "حالة المستخدم غير صالحة.": "Select a valid account status.",
    "يجب أن تتراوح كلمة المرور بين 12 و128 حرفًا.": "Password must be between 12 and 128 characters.",
    "أدخل كلمة مرور لإنشاء حساب نشط.": "A password is required to create an active account.",
    "يوجد مستخدم بهذا البريد الإلكتروني.": "A user with this email already exists.",
    "لا يمكنك تعطيل حساب المدير الذي تستخدمه.": "You cannot disable or demote your own administrator account.",
    "لا يمكنك حذف حساب المدير الذي تستخدمه.": "You cannot delete your own administrator account.",
    "انتهت صلاحية الجلسة. سجّل الدخول مجددًا.": "Your session expired. Please sign in again.",
    "سجّل الدخول للمتابعة.": "Sign in to continue.",
    "ليست لديك صلاحية لتنفيذ هذا الإجراء.": "You do not have permission to perform this action.",
    "كلمة المرور غير صالحة.": "Password is invalid.",
    "The last active admin cannot be disabled or demoted.": USER_TEXT.en.lastAdmin,
    "The last active admin cannot be deleted.": USER_TEXT.en.lastAdmin,
    "An active account must have a password.": "An active account must have a password.",
    "بيانات الدخول غير صحيحة أو أن الحساب غير نشط.": LOGIN_TEXT.en.invalid
  })[message] || message;
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, { cache: "no-store", ...options });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error(activeLanguage === "en" ? "The server returned an invalid response." : "أعاد الخادم استجابة غير صالحة.");
  }
  if (response.status === 401 && currentUser) {
    currentUser = null;
    showLogin();
    throw new Error(activeLanguage === "en" ? "Your session expired. Please sign in again." : "انتهت صلاحية الجلسة. سجّل الدخول مجددًا.");
  }
  if (!response.ok) throw new Error(localizedError(result.error || (activeLanguage === "en" ? "The request failed." : "تعذر تنفيذ الطلب.")));
  return result;
}

function showLogin() {
  dashboardLayout.hidden = true;
  loginScreen.hidden = false;
  loginError.hidden = true;
  applyLoginLanguage(activeLanguage);
  loginForm.querySelector("#login-email").focus();
}

function showDashboard(user) {
  currentUser = user;
  loginScreen.hidden = true;
  dashboardLayout.hidden = false;
  document.querySelector("#current-user").textContent = `${user.displayName} · ${user.role === "admin" ? textFor(activeLanguage, "admin") : textFor(activeLanguage, "editor")}`;
  document.querySelector("#users-nav-item").hidden = user.role !== "admin";
  applyShellLanguage();
}

function field(path, label, value, options = {}) {
  const id = `field-${path.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  const direction = activeLanguage === "ar" ? "rtl" : "ltr";
  const control = options.textarea
    ? `<textarea id="${id}" data-path="${escapeHtml(path)}" dir="${direction}"${options.rows ? ` rows="${options.rows}"` : ""}>${escapeHtml(value)}</textarea>`
    : `<input id="${id}" data-path="${escapeHtml(path)}" type="${options.type || "text"}" value="${escapeHtml(value)}" dir="${direction}"${options.placeholder ? ` placeholder="${escapeHtml(options.placeholder)}"` : ""}>`;
  return `<div class="field${options.full ? " field-full" : ""}"><label for="${id}">${escapeHtml(label)}</label>${control}${options.hint ? `<small class="field-hint">${escapeHtml(options.hint)}</small>` : ""}</div>`;
}

function colorField(path, label, value) {
  const color = /^#[0-9a-f]{6}$/i.test(value) ? value : "#03213D";
  return `<div class="field"><label>${escapeHtml(label)}</label><div class="inline-field"><input aria-label="${escapeHtml(label)}" data-path="${escapeHtml(path)}" type="color" value="${color}"><input aria-label="${escapeHtml(label)} بصيغة HEX" data-path="${escapeHtml(path)}" type="text" value="${escapeHtml(value)}" maxlength="7" pattern="#[0-9a-fA-F]{6}"></div></div>`;
}

function imageField(path, label, value) {
  const source = value ? `../${escapeHtml(value)}` : "";
  const id = `field-${path.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
  return `<div class="field field-full"><label for="${id}">${escapeHtml(label)}</label><div class="image-control"><input id="${id}" data-path="${escapeHtml(path)}" type="text" value="${escapeHtml(value)}" placeholder="assets/images/example.jpg" dir="ltr"><img class="image-preview" src="${source}" alt=""${value ? "" : " hidden"}></div><small class="field-hint">اكتب مسار صورة موجودة أو ارفع صورة من قسم الوسائط.</small></div>`;
}

function panel(title, body, description = "") {
  return `<section class="panel"><div class="panel-heading"><div><h2>${escapeHtml(title)}</h2>${description ? `<p>${escapeHtml(description)}</p>` : ""}</div></div>${body}</section>`;
}

function setDirty() {
  isDirty = true;
  saveState.textContent = activeLanguage === "en" ? "There are unpublished changes" : "توجد تغييرات غير منشورة";
  publishButton.disabled = false;
}

function showToast(message, isError = false) {
  window.clearTimeout(toastTimer);
  let translated = activeLanguage === "en" ? englishTranslation(message) : null;
  if (activeLanguage === "en" && !translated) {
    const prefixes = [
      ["تعذر نسخ المسار:", "Could not copy the path:"],
      ["تعذّر حفظ مسودة المعاينة:", "Could not save the preview draft:"],
      ["انسخ المسار يدويًا:", "Copy the path manually:"]
    ];
    const match = prefixes.find(([prefix]) => message.startsWith(prefix));
    if (match) translated = `${match[1]}${message.slice(match[0].length)}`;
  }
  toast.textContent = activeLanguage === "en" ? (translated || message) : message;
  toast.classList.toggle("is-error", isError);
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3200);
}

function getPathValue(path) {
  return path.split(".").reduce((value, key) => value == null ? undefined : value[key], content);
}

function setPathValue(path, value) {
  const keys = path.split(".");
  const lastKey = keys.pop();
  const root = path.startsWith("appearance.") ? siteContent : content;
  const parent = keys.reduce((target, key) => target[key], root);
  parent[lastKey] = value;
}

function languageLabel(language) {
  return ({ ar: "العربية", en: "English" })[language] || language;
}

function setContentLanguage(language) {
  activeLanguage = language;
  content = language === "ar" ? siteContent : siteContent.translations[language];
  languageSelect.value = language;
  localStorage.setItem("madar-tech-cms-language", language);
  applyShellLanguage();
  renderPage();
}

function renderLanguageOptions() {
  const languages = ["ar", ...Object.keys(siteContent.translations)];
  languageSelect.replaceChildren(...languages.map((language) => {
    const option = document.createElement("option");
    option.value = language;
    option.textContent = languageLabel(language);
    return option;
  }));
}

function setActivePage(page) {
  if (page === "users" && currentUser?.role !== "admin") return;
  currentPage = page;
  pageTitle.textContent = PAGE_LABELS[activeLanguage === "en" ? "en" : "ar"][page];
  document.querySelectorAll(".nav-item").forEach((button) => {
    const active = button.dataset.page === page;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  renderPage();
}

function renderOverview() {
  const services = content.sections.filter((section) => section.type === "services").reduce((total, section) => total + section.items.length, 0);
  const programs = content.sections.filter((section) => section.type === "programs").reduce((total, section) => total + section.items.length, 0);
  const stats = `<div class="stat-grid">
    <article class="stat-card"><span>أقسام الصفحة</span><strong>${content.sections.length}</strong></article>
    <article class="stat-card"><span>شرائح الواجهة</span><strong>${content.heroSlides.length}</strong></article>
    <article class="stat-card"><span>الخدمات</span><strong>${services}</strong></article>
    <article class="stat-card"><span>البرامج التدريبية</span><strong>${programs}</strong></article>
  </div>`;
  const order = `<div class="section-order">${content.sections.map((section, index) => `<div class="section-order-row"><span class="order-number">${index + 1}</span><div><strong>${escapeHtml(section.title || SECTION_LABELS[section.type])}</strong><small>${escapeHtml(SECTION_LABELS[section.type] || section.type)}</small></div><span class="status-pill">منشور</span></div>`).join("")}</div>`;
  view.innerHTML = `<p class="page-intro">إدارة محتوى الموقع الحالي ونشر التعديلات مباشرة على الصفحة الرئيسية.</p>${stats}<div class="overview-grid">${panel("ترتيب أقسام الصفحة", order, "هذا الترتيب هو ترتيب العرض على الموقع.")}${panel("حالة المحتوى", `<div class="empty-state"><strong>الموقع متصل بلوحة التحكم</strong><br><span>تُحفظ التعديلات في قاعدة البيانات ويقرأ الموقع النسخة المنشورة.</span></div><div class="button-row"><button class="button button-primary" type="button" data-go="content">تحرير محتوى الصفحة</button><button class="button" type="button" data-go="sections">إدارة الأقسام</button></div>`)}</div>`;
}

function renderContentPage() {
  const about = content.sections.find((section) => section.type === "about");
  const aboutIndex = content.sections.indexOf(about);
  const navigation = content.navigation.map((label, index) => field(`navigation.${index}`, `اسم الرابط ${index + 1}`, label)).join("");
  const aboutFields = about ? [
    field(`sections.${aboutIndex}.title`, "عنوان قسم من نحن", about.title, { full: true }),
    field(`sections.${aboutIndex}.description`, "نبذة عن مدار تك", about.description, { textarea: true, full: true }),
    field(`sections.${aboutIndex}.visionTitle`, "عنوان الرؤية", about.visionTitle),
    field(`sections.${aboutIndex}.vision`, "نص الرؤية", about.vision, { textarea: true }),
    field(`sections.${aboutIndex}.missionTitle`, "عنوان الرسالة", about.missionTitle),
    field(`sections.${aboutIndex}.mission`, "نص الرسالة", about.mission, { textarea: true })
  ].join("") : `<p class="empty-state">أضف قسم «من نحن» من إدارة الأقسام لتعديل محتواه.</p>`;
  view.innerHTML = `<p class="page-intro">حرّر النصوص الأساسية التي تظهر في الصفحة الرئيسية وشريط التنقل.</p>${panel("عنوان الموقع وروابط التنقل", `<div class="field-grid">${field("siteTitle", "عنوان الصفحة", content.siteTitle, { full: true })}${imageField("brandLogo", "شعار الموقع", content.brandLogo)}${navigation}</div>`)}${panel("محتوى من نحن", `<div class="field-grid">${aboutFields}</div>`)}`;
}

function renderHeroPage() {
  const slides = content.heroSlides.map((slide, index) => `<article class="editor-card">
    <div class="editor-card-heading"><strong>الشريحة ${index + 1}</strong><div class="editor-card-actions">
      <button class="button button-small" type="button" data-action="slide-up" data-index="${index}" aria-label="نقل الشريحة لأعلى" ${index === 0 ? "disabled" : ""}>↑</button>
      <button class="button button-small" type="button" data-action="slide-down" data-index="${index}" aria-label="نقل الشريحة لأسفل" ${index === content.heroSlides.length - 1 ? "disabled" : ""}>↓</button>
      <button class="button button-small button-danger" type="button" data-action="slide-delete" data-index="${index}">حذف</button>
    </div></div>
    <div class="field-grid">
      ${field(`heroSlides.${index}.title`, "العنوان", slide.title, { textarea: true, full: true })}
      ${field(`heroSlides.${index}.description`, "الوصف", slide.description, { textarea: true, full: true })}
      ${imageField(`heroSlides.${index}.image`, "صورة الخلفية", slide.image)}
      ${field(`heroSlides.${index}.primaryLabel`, "نص الزر الأول", slide.primaryLabel)}
      ${field(`heroSlides.${index}.primaryHref`, "رابط الزر الأول", slide.primaryHref)}
      ${field(`heroSlides.${index}.secondaryLabel`, "نص الزر الثاني", slide.secondaryLabel)}
      ${field(`heroSlides.${index}.secondaryHref`, "رابط الزر الثاني", slide.secondaryHref)}
    </div></article>`).join("");
  view.innerHTML = `<p class="page-intro">عدّل شرائح الواجهة الرئيسية وترتيبها. حافظ على رابط محلي مثل #contact أو استخدم رابطًا كاملًا.</p>${panel("شرائح الواجهة", `<div class="card-list">${slides || `<div class="empty-state">لا توجد شرائح.</div>`}</div><div class="button-row"><button class="button" type="button" data-action="slide-add">إضافة شريحة</button></div>`)}`;
}

function renderItemFields(sectionIndex, itemIndex, item, kind) {
  const prefix = `sections.${sectionIndex}.items.${itemIndex}`;
  if (kind === "services") {
    return `<div class="field-grid">${field(`${prefix}.title`, "اسم الخدمة", item.title)}${imageField(`${prefix}.image`, "صورة الخدمة", item.image)}${field(`${prefix}.description`, "وصف الخدمة", item.description, { textarea: true, full: true })}</div>`;
  }
  if (kind === "programs") {
    return `<div class="field-grid">${field(`${prefix}.title`, "اسم البرنامج", item.title)}${field(`${prefix}.buttonLabel`, "نص الزر", item.buttonLabel)}${field(`${prefix}.description`, "وصف البرنامج", item.description, { textarea: true, full: true })}</div>`;
  }
  return `<div class="field-grid">${field(`${prefix}.title`, "النص", item.title)}${field(`${prefix}.icon`, "أيقونة Font Awesome", item.icon)}</div>`;
}

function renderSectionEditor(section, index) {
  const baseFields = [
    field(`sections.${index}.title`, "عنوان القسم", section.title, { full: true })
  ];
  if (section.type === "about") {
    baseFields.push(field(`sections.${index}.description`, "النبذة", section.description, { textarea: true, full: true }));
    baseFields.push(field(`sections.${index}.visionTitle`, "عنوان الرؤية", section.visionTitle), field(`sections.${index}.vision`, "نص الرؤية", section.vision, { textarea: true }));
    baseFields.push(field(`sections.${index}.missionTitle`, "عنوان الرسالة", section.missionTitle), field(`sections.${index}.mission`, "نص الرسالة", section.mission, { textarea: true }));
  } else if (section.type === "contact") {
    baseFields.push(field(`sections.${index}.subtitle`, "العنوان الفرعي", section.subtitle));
    baseFields.push(field(`sections.${index}.description`, "الوصف", section.description, { textarea: true, full: true }));
    baseFields.push(imageField(`sections.${index}.image`, "صورة التواصل", section.image));
  } else if (section.type === "custom") {
    baseFields.push(field(`sections.${index}.description`, "محتوى القسم", section.description, { textarea: true, full: true }));
  } else if (section.type === "programs") {
    baseFields.push(field(`sections.${index}.subtitle`, "وصف تمهيدي", section.subtitle, { textarea: true, full: true }));
  }
  const body = `<div class="field-grid">${baseFields.join("")}</div>`;
  if (!["services", "programs", "why"].includes(section.type)) return body;
  const items = section.items.map((item, itemIndex) => `<div class="editor-card"><div class="editor-card-heading"><strong>${escapeHtml(item.title || `عنصر ${itemIndex + 1}`)}</strong><button class="button button-small button-danger" type="button" data-action="item-delete" data-section="${index}" data-index="${itemIndex}">حذف</button></div>${renderItemFields(index, itemIndex, item, section.type)}</div>`).join("");
  const addLabel = section.type === "services" ? "إضافة خدمة" : section.type === "programs" ? "إضافة برنامج" : "إضافة ميزة";
  return `${body}<div class="panel-heading" style="margin:18px 0 10px"><div><h3>العناصر</h3></div></div><div class="card-list">${items || `<div class="empty-state">لا توجد عناصر في هذا القسم.</div>`}</div><div class="item-toolbar"><button class="button button-small" type="button" data-action="item-add" data-section="${index}">${addLabel}</button></div>`;
}

function renderSectionsPage() {
  const cards = content.sections.map((section, index) => `<article class="editor-card">
    <div class="editor-card-heading"><div><strong>${escapeHtml(SECTION_LABELS[section.type] || "قسم")}</strong><div class="field-hint">النوع: ${escapeHtml(section.type)}</div></div>
      <div class="editor-card-actions">
        <button class="button button-small" type="button" data-action="section-up" data-index="${index}" aria-label="تحريك القسم لأعلى" ${index === 0 ? "disabled" : ""}>↑</button>
        <button class="button button-small" type="button" data-action="section-down" data-index="${index}" aria-label="تحريك القسم لأسفل" ${index === content.sections.length - 1 ? "disabled" : ""}>↓</button>
        <button class="button button-small button-danger" type="button" data-action="section-delete" data-index="${index}">حذف القسم</button>
      </div>
    </div>${renderSectionEditor(section, index)}</article>`).join("");
  view.innerHTML = `<p class="page-intro">أضف أقسام الصفحة ورتّبها وعدّل النصوص والخدمات والبرامج. التغييرات تظهر عند نشر المحتوى.</p>${panel("أقسام الصفحة الرئيسية", `<div class="card-list">${cards || `<div class="empty-state">لا توجد أقسام. أضف قسمًا للبدء.</div>`}</div><div class="item-toolbar"><label class="field"><span class="field-label">إضافة قسم</span><select id="new-section-type"><option value="custom">قسم نصي</option><option value="services">الخدمات</option><option value="programs">البرامج التدريبية</option></select></label><button class="button button-primary" type="button" data-action="section-add">إضافة</button></div>`)}`;
}

async function loadMedia() {
  const result = await apiRequest("../api/media");
  mediaFiles = result.files;
}

async function renderMediaPage() {
  view.innerHTML = `<p class="page-intro">ارفع صور الموقع لتصبح متاحة في محررات المحتوى. الصيغ المدعومة: JPG وPNG وWEBP وGIF، بحد أقصى 5 ميغابايت للصورة.</p>${panel("رفع صورة", `<div class="field"><label for="media-upload">اختر صورة من جهازك</label><input id="media-upload" class="upload-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif"><small class="field-hint">سيتم حفظ الصورة داخل مكتبة صور الموقع.</small></div>`)}<section class="panel"><div class="panel-heading"><div><h2>مكتبة الوسائط</h2><p>المسارات أدناه يمكن استخدامها في حقول الصور.</p></div></div><div class="media-grid">${mediaFiles.map((file) => `<article class="media-card"><img src="../${escapeHtml(file.url)}" alt="" loading="lazy"><p>${escapeHtml(file.name)}<br><span dir="ltr">${escapeHtml(file.url)}</span></p><button class="button button-small" type="button" data-action="media-copy" data-url="${escapeHtml(file.url)}">نسخ المسار</button></article>`).join("") || `<div class="empty-state">لا توجد صور متاحة.</div>`}</div></section>`;
  const input = document.querySelector("#media-upload");
  input.addEventListener("change", uploadMedia);
}

function renderAppearancePage() {
  const appearance = siteContent.appearance;
  view.innerHTML = `<p class="page-intro">غيّر ألوان هوية الموقع. القيم الافتراضية مطابقة لتصميم مدار تك الحالي.</p>${panel("ألوان الموقع", `<div class="field-grid">${colorField("appearance.primaryColor", "اللون الأساسي — كحلي", appearance.primaryColor)}${colorField("appearance.accentColor", "اللون المميز — ليموني", appearance.accentColor)}${colorField("appearance.backgroundColor", "لون الخلفية", appearance.backgroundColor)}</div>`)}`;
}

function renderSettingsPage() {
  const footer = content.footer;
  const links = footer.links.map((item, index) => `<article class="editor-card"><div class="editor-card-heading"><strong>رابط ${index + 1}</strong><button class="button button-small button-danger" type="button" data-action="footer-link-delete" data-index="${index}">حذف</button></div><div class="field-grid">${field(`footer.links.${index}.label`, "اسم الرابط", item.label)}${field(`footer.links.${index}.href`, "الرابط", item.href)}${field(`footer.links.${index}.icon`, "الأيقونة", item.icon, { full: true })}</div></article>`).join("");
  const socialLinks = footer.socialLinks.map((item, index) => `<article class="editor-card"><div class="editor-card-heading"><strong>حساب ${index + 1}</strong><button class="button button-small button-danger" type="button" data-action="social-link-delete" data-index="${index}">حذف</button></div><div class="field-grid">${field(`footer.socialLinks.${index}.label`, "اسم الحساب", item.label)}${field(`footer.socialLinks.${index}.href`, "الرابط", item.href)}${field(`footer.socialLinks.${index}.icon`, "الأيقونة", item.icon, { full: true })}</div></article>`).join("");
  view.innerHTML = `<p class="page-intro">إدارة محتوى تذييل الموقع وروابطه.</p>${panel("محتوى التذييل", `<div class="field-grid">${field("footer.tagline", "العبارة التعريفية", footer.tagline, { textarea: true, full: true })}${field("footer.copyright", "حقوق النشر", footer.copyright)}${field("footer.brand", "اسم العلامة التجارية", footer.brand)}</div>`)}${panel("روابط التنقل", `<div class="card-list">${links}</div><div class="button-row"><button class="button" type="button" data-action="footer-link-add">إضافة رابط</button></div>`)}${panel("روابط التواصل الاجتماعي", `<div class="card-list">${socialLinks}</div><div class="button-row"><button class="button" type="button" data-action="social-link-add">إضافة حساب</button></div>`)}`;
}

function renderUsersPage(users) {
  const text = USER_TEXT[activeLanguage === "en" ? "en" : "ar"];
  const userCards = users.map((user) => {
    const active = user.isActive && user.hasPassword;
    return `<form class="user-card user-edit-form" data-user-id="${user.id}">
      <div class="user-card-heading">
        <strong dir="ltr">${escapeHtml(user.email)}</strong>
        <span class="user-status${active ? "" : " is-pending"}">${active ? text.active : text.pending}</span>
      </div>
      <div class="user-fields">
        <label class="field"><span>${text.name}</span><input name="displayName" value="${escapeHtml(user.displayName)}" minlength="2" maxlength="120" required></label>
        <label class="field"><span>${text.email}</span><input name="email" type="email" value="${escapeHtml(user.email)}" dir="ltr" maxlength="254" required></label>
        <label class="field"><span>${text.role}</span><select name="role"><option value="editor"${user.role === "editor" ? " selected" : ""}>${text.editor}</option><option value="admin"${user.role === "admin" ? " selected" : ""}>${text.admin}</option></select></label>
        <label class="field"><span>${text.status}</span><select name="isActive"><option value="true"${user.isActive ? " selected" : ""}>${text.active}</option><option value="false"${!user.isActive ? " selected" : ""}>${text.pending}</option></select></label>
        <label class="field field-full"><span>${text.resetPassword}</span><input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128"><small class="user-hint">${text.passwordHint}</small></label>
      </div>
      <div class="user-actions">
        <button class="button button-primary button-small" type="submit">${text.save}</button>
        <button class="button button-small button-danger" type="button" data-user-delete="${user.id}"${user.id === currentUser.id ? " disabled" : ""}>${text.delete}</button>
      </div>
    </form>`;
  }).join("");

  view.innerHTML = `<p class="page-intro">${text.description}</p>
    <section class="panel">
      <div class="panel-heading"><div><h2>${text.createTitle}</h2></div></div>
      <form class="user-fields user-create-form" id="user-create-form">
        <label class="field"><span>${text.name}</span><input name="displayName" minlength="2" maxlength="120" required></label>
        <label class="field"><span>${text.email}</span><input name="email" type="email" dir="ltr" maxlength="254" required></label>
        <label class="field"><span>${text.password}</span><input name="password" type="password" autocomplete="new-password" minlength="12" maxlength="128" required><small class="user-hint">${text.passwordHint}</small></label>
        <label class="field"><span>${text.role}</span><select name="role"><option value="editor">${text.editor}</option><option value="admin">${text.admin}</option></select></label>
        <div class="field field-full"><button class="button button-primary" type="submit">${text.create}</button></div>
      </form>
    </section>
    <section class="panel">
      <div class="panel-heading"><div><h2>${text.title}</h2></div></div>
      <div class="user-list">${userCards || `<p class="empty-state">${text.empty}</p>`}</div>
    </section>`;
}

async function loadUsersPage() {
  const text = USER_TEXT[activeLanguage === "en" ? "en" : "ar"];
  view.innerHTML = `<p class="loading-state" role="status">${text.loading}</p>`;
  const result = await apiRequest("../api/users");
  renderUsersPage(result.users);
}

async function handleUserForm(form) {
  const isCreate = form.id === "user-create-form";
  const values = Object.fromEntries(new FormData(form).entries());
  values.isActive = isCreate ? true : values.isActive === "true";
  const userId = form.dataset.userId;
  const url = isCreate ? "../api/users" : `../api/users/${encodeURIComponent(userId)}`;
  const method = isCreate ? "POST" : "PUT";
  const result = await apiRequest(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(values)
  });
  if (isCreate) form.reset();
  if (!isCreate && result.user.id === currentUser.id && values.password) {
    currentUser = null;
    dashboardLayout.hidden = true;
    loginScreen.hidden = false;
    applyLoginLanguage(activeLanguage);
    loginError.textContent = activeLanguage === "en"
      ? "Password changed. Sign in again with your new password."
      : "تم تغيير كلمة المرور. سجّل الدخول مجددًا باستخدام كلمة المرور الجديدة.";
    loginError.hidden = false;
    loginForm.querySelector("#login-email").focus();
    return;
  }
  await loadUsersPage();
  showToast(textFor(activeLanguage, isCreate ? "created" : "updated"));
  if (result.user && result.user.id === currentUser.id) showDashboard(result.user);
}

async function deleteUser(userId) {
  const text = USER_TEXT[activeLanguage === "en" ? "en" : "ar"];
  if (!window.confirm(text.confirmDelete)) return;
  await apiRequest(`../api/users/${encodeURIComponent(userId)}`, { method: "DELETE" });
  await loadUsersPage();
  showToast(text.deleted);
}

function renderPage() {
  if (!content) return;
  if (currentPage === "overview") renderOverview();
  else if (currentPage === "content") renderContentPage();
  else if (currentPage === "hero") renderHeroPage();
  else if (currentPage === "sections") renderSectionsPage();
  else if (currentPage === "appearance") renderAppearancePage();
  else if (currentPage === "settings") renderSettingsPage();
  else if (currentPage === "users") loadUsersPage().catch((error) => {
    view.innerHTML = `<div class="error-state">${escapeHtml(error.message)}</div>`;
    showToast(error.message, true);
  });
  else if (currentPage === "media") renderMediaPage().catch((error) => {
    view.innerHTML = `<div class="error-state">${escapeHtml(error.message)}</div>`;
    showToast(error.message, true);
  });
  translateRenderedText(view);
}

function moveItem(items, index, offset) {
  const target = index + offset;
  if (target < 0 || target >= items.length) return;
  [items[index], items[target]] = [items[target], items[index]];
}

function blankSection(type) {
  const id = `${type}-${Date.now().toString(36)}`;
  if (type === "services") return { id, type, title: activeLanguage === "ar" ? "خدماتنا" : "Our services", items: [] };
  if (type === "programs") return { id, type, title: activeLanguage === "ar" ? "البرامج التدريبية" : "Training programs", subtitle: "", items: [] };
  return { id, type: "custom", title: activeLanguage === "ar" ? "قسم جديد" : "New section", description: "" };
}

function blankItem(type) {
  if (type === "services") return { title: activeLanguage === "ar" ? "خدمة جديدة" : "New service", description: "", image: "" };
  if (type === "programs") return { title: activeLanguage === "ar" ? "برنامج جديد" : "New program", description: "", buttonLabel: activeLanguage === "ar" ? "اعرف المزيد" : "Learn more" };
  return { title: activeLanguage === "ar" ? "ميزة جديدة" : "New feature", icon: "fa-solid fa-star" };
}

function handleAction(button) {
  const action = button.dataset.action;
  const index = Number(button.dataset.index);
  const sectionIndex = Number(button.dataset.section);

  if (action === "media-copy") {
    if (!navigator.clipboard) return showToast(`انسخ المسار يدويًا: ${button.dataset.url}`);
    navigator.clipboard.writeText(button.dataset.url)
      .then(() => showToast("تم نسخ مسار الصورة."))
      .catch((error) => showToast(`تعذر نسخ المسار: ${error.message}`, true));
    return;
  } else if (action === "slide-add") {
    content.heroSlides.push({
      title: activeLanguage === "ar" ? "عنوان شريحة جديدة" : "New slide title",
      description: "",
      image: "",
      primaryLabel: activeLanguage === "ar" ? "اكتشف المزيد" : "Discover more",
      primaryHref: "#contact",
      secondaryLabel: activeLanguage === "ar" ? "تواصل معنا" : "Contact us",
      secondaryHref: "#contact"
    });
    currentPage = "hero";
  } else if (action === "slide-delete") {
    if (content.heroSlides.length <= 1) return showToast("يجب الإبقاء على شريحة واحدة على الأقل.", true);
    if (!window.confirm(activeLanguage === "en" ? "Delete this slide?" : "هل تريد حذف هذه الشريحة؟")) return;
    content.heroSlides.splice(index, 1);
  } else if (action === "slide-up" || action === "slide-down") {
    moveItem(content.heroSlides, index, action === "slide-up" ? -1 : 1);
  } else if (action === "section-add") {
    const type = document.querySelector("#new-section-type").value;
    content.sections.push(blankSection(type));
  } else if (action === "section-delete") {
    if (!window.confirm(activeLanguage === "en" ? "Delete this homepage section?" : "هل تريد حذف هذا القسم من الصفحة الرئيسية؟")) return;
    content.sections.splice(index, 1);
  } else if (action === "section-up" || action === "section-down") {
    moveItem(content.sections, index, action === "section-up" ? -1 : 1);
  } else if (action === "item-add") {
    const section = content.sections[sectionIndex];
    section.items.push(blankItem(section.type));
  } else if (action === "item-delete") {
    const section = content.sections[sectionIndex];
    section.items.splice(index, 1);
  } else if (action === "footer-link-add") {
    content.footer.links.push({ label: activeLanguage === "ar" ? "رابط جديد" : "New link", href: "#", icon: "fa-solid fa-link" });
  } else if (action === "footer-link-delete") {
    content.footer.links.splice(index, 1);
  } else if (action === "social-link-add") {
    content.footer.socialLinks.push({ label: activeLanguage === "ar" ? "حساب جديد" : "New account", href: "#", icon: "fa-solid fa-link" });
  } else if (action === "social-link-delete") {
    content.footer.socialLinks.splice(index, 1);
  } else {
    return;
  }

  setDirty();
  renderPage();
}

function handleInput(event) {
  const control = event.target.closest("[data-path]");
  if (!control || !content) return;
  const path = control.dataset.path;
  if (control.type === "color") {
    document.querySelectorAll(`[data-path="${CSS.escape(path)}"]`).forEach((fieldControl) => {
      if (fieldControl !== control) fieldControl.value = control.value;
    });
  } else if (control.type === "text" && path.startsWith("appearance.")) {
    if (!/^#[0-9a-f]{6}$/i.test(control.value)) {
      setDirty();
      return;
    }
    document.querySelectorAll(`[data-path="${CSS.escape(path)}"]`).forEach((fieldControl) => {
      if (fieldControl.type === "color") fieldControl.value = control.value;
    });
  }
  setPathValue(path, control.value);
  const preview = control.closest(".image-control")?.querySelector(".image-preview");
  if (preview) {
    preview.src = control.value ? `../${control.value}` : "";
    preview.hidden = !control.value;
  }
  setDirty();
}

async function uploadMedia(event) {
  const file = event.target.files[0];
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    showToast("حجم الصورة يتجاوز 5 ميغابايت.", true);
    event.target.value = "";
    return;
  }
  try {
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.addEventListener("load", () => resolve(String(reader.result).split(",")[1]));
      reader.addEventListener("error", () => reject(new Error("تعذرت قراءة الصورة من جهازك.")));
      reader.readAsDataURL(file);
    });
    const result = await apiRequest("../api/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: file.type, data })
    });
    await loadMedia();
    renderPage();
    showToast("تمت إضافة الصورة إلى مكتبة الوسائط.");
  } catch (error) {
    showToast(error.message, true);
  }
}

async function publishContent() {
  publishButton.disabled = true;
  saveState.textContent = activeLanguage === "en" ? "Publishing changes..." : "جارٍ نشر التغييرات...";
  const publishedSnapshot = JSON.stringify(siteContent);
  try {
    const result = await apiRequest("../api/content", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: publishedSnapshot
    });
    isDirty = JSON.stringify(siteContent) !== publishedSnapshot;
    if (!isDirty) localStorage.removeItem(PREVIEW_KEY);
    publishButton.disabled = !isDirty;
    saveState.textContent = activeLanguage === "en"
      ? (isDirty ? "Previous version published; newer edits remain." : "Changes published")
      : (isDirty ? "نُشرت النسخة السابقة؛ توجد تعديلات جديدة" : "تم نشر التغييرات");
    showToast(result.message || "تم نشر التغييرات.");
  } catch (error) {
    saveState.textContent = activeLanguage === "en" ? "Publishing failed" : "تعذر النشر";
    publishButton.disabled = false;
    showToast(error.message, true);
  }
}

function previewContent() {
  try {
    localStorage.setItem(PREVIEW_KEY, JSON.stringify(siteContent));
    window.open(`../index.html?preview=1&lang=${encodeURIComponent(activeLanguage)}`, "_blank", "noopener");
  } catch (error) {
    showToast(`تعذّر حفظ مسودة المعاينة: ${error.message}`, true);
  }
}

async function initialize() {
  try {
    const response = await fetch("../api/content", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "تعذر تحميل محتوى الموقع.");
    siteContent = result;
    renderLanguageOptions();
    const savedLanguage = localStorage.getItem("madar-tech-cms-language");
    const availableLanguage = savedLanguage === "ar" || Object.hasOwn(siteContent.translations, savedLanguage)
      ? savedLanguage
      : "ar";
    setContentLanguage(availableLanguage);
    saveState.textContent = activeLanguage === "en" ? "Content connected" : "المحتوى متصل";
    publishButton.disabled = true;
    renderPage();
  } catch (error) {
    saveState.textContent = activeLanguage === "en" ? "Connection failed" : "تعذر الاتصال";
    view.innerHTML = `<div class="error-state">${escapeHtml(localizedError(error.message))}<br><span>${activeLanguage === "en" ? "Start the local server with: node dashboard/server.js" : "شغّل الخادم المحلي بالأمر: node dashboard/server.js"}</span></div>`;
    showToast(error.message, true);
  }
}

async function submitLogin(event) {
  event.preventDefault();
  const submitButton = document.querySelector("#login-submit");
  submitButton.disabled = true;
  loginError.hidden = true;
  const formData = new FormData(loginForm);
  try {
    const response = await fetch("../api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: formData.get("email"), password: formData.get("password") })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(localizedError(result.error || LOGIN_TEXT[activeLanguage].invalid));
    loginForm.reset();
    showDashboard(result.user);
    await initialize();
  } catch (error) {
    loginError.textContent = error.name === "TypeError"
      ? LOGIN_TEXT[activeLanguage].tryAgain
      : (error.message || LOGIN_TEXT[activeLanguage].tryAgain);
    loginError.hidden = false;
  } finally {
    submitButton.disabled = false;
  }
}

async function logout() {
  if (isDirty && !window.confirm(activeLanguage === "en" ? "You have unpublished changes. Sign out anyway?" : "لديك تغييرات غير منشورة. هل تريد تسجيل الخروج؟")) return;
  try {
    await apiRequest("../api/auth/logout", { method: "POST" });
    currentUser = null;
    isDirty = false;
    publishButton.disabled = true;
    showLogin();
  } catch (error) {
    showToast(error.message, true);
  }
}

async function bootstrap() {
  const savedLanguage = localStorage.getItem("madar-tech-cms-language");
  applyLoginLanguage(savedLanguage === "en" ? "en" : "ar");
  try {
    const response = await fetch("../api/auth/session", { cache: "no-store" });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || LOGIN_TEXT[activeLanguage].tryAgain);
    if (!result.authenticated) {
      showLogin();
      return;
    }
    showDashboard(result.user);
    await initialize();
  } catch (error) {
    showLogin();
    loginError.textContent = error.name === "TypeError"
      ? LOGIN_TEXT[activeLanguage].tryAgain
      : error.message;
    loginError.hidden = false;
  }
}

document.querySelector(".dashboard-nav").addEventListener("click", (event) => {
  const button = event.target.closest("[data-page]");
  if (button) setActivePage(button.dataset.page);
});

languageSelect.addEventListener("change", () => setContentLanguage(languageSelect.value));
loginLanguage.addEventListener("change", () => {
  activeLanguage = loginLanguage.value;
  localStorage.setItem("madar-tech-cms-language", activeLanguage);
  applyLoginLanguage(activeLanguage);
});
loginForm.addEventListener("submit", submitLogin);
document.querySelector("#login-theme-toggle").addEventListener("click", toggleTheme);
document.querySelector("#dashboard-theme-toggle").addEventListener("click", toggleTheme);
document.querySelector("#logout-button").addEventListener("click", logout);
view.addEventListener("input", handleInput);
view.addEventListener("change", handleInput);
view.addEventListener("submit", (event) => {
  const form = event.target.closest(".user-create-form, .user-edit-form");
  if (!form) return;
  event.preventDefault();
  handleUserForm(form).catch((error) => showToast(error.message, true));
});
view.addEventListener("click", (event) => {
  const actionButton = event.target.closest("[data-action]");
  const pageButton = event.target.closest("[data-go]");
  const deleteButton = event.target.closest("[data-user-delete]");
  if (deleteButton) deleteUser(deleteButton.dataset.userDelete).catch((error) => showToast(error.message, true));
  else if (actionButton) handleAction(actionButton);
  else if (pageButton) setActivePage(pageButton.dataset.go);
});

publishButton.addEventListener("click", publishContent);
document.querySelector("#preview-button").addEventListener("click", previewContent);

window.addEventListener("beforeunload", (event) => {
  if (isDirty) {
    event.preventDefault();
    event.returnValue = "";
  }
});

bootstrap();
