const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const database = require("./db");

const ROOT = path.resolve(__dirname, "..");
const HOST = "127.0.0.1";
const PORT = Number(process.env.PORT) || 4173;
const MAX_JSON_BYTES = 7 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const SESSION_COOKIE = "madar_session";
const SESSION_DURATION_SECONDS = 8 * 60 * 60;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const loginAttempts = new Map();
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".otf": "font/otf",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp"
};
const IMAGE_TYPES = {
  "image/jpeg": { extension: ".jpg", matches: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/png": { extension: ".png", matches: (bytes) => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  "image/webp": { extension: ".webp", matches: (bytes) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" },
  "image/gif": { extension: ".gif", matches: (bytes) => bytes.toString("ascii", 0, 3) === "GIF" }
};

function sendJson(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(value));
}

function isAllowedBrowserRequest(request) {
  const origin = request.headers.origin;
  const host = request.headers.host;
  return (host === `${HOST}:${PORT}` || host === `localhost:${PORT}`)
    && (!origin || origin === `http://${HOST}:${PORT}` || origin === `http://localhost:${PORT}`);
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_JSON_BYTES) {
      throw Object.assign(new Error("حجم الطلب أكبر من الحد المسموح."), { status: 413 });
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw Object.assign(new Error("تعذر قراءة بيانات JSON."), { status: 400 });
  }
}

function isValidLocaleContent(content) {
  return content
    && typeof content === "object"
    && typeof content.siteTitle === "string"
    && Array.isArray(content.navigation)
    && Array.isArray(content.heroSlides)
    && Array.isArray(content.sections)
    && content.footer
    && typeof content.footer === "object";
}

function isValidContent(content) {
  return isValidLocaleContent(content)
    && content.appearance
    && typeof content.appearance === "object"
    && content.translations
    && typeof content.translations === "object"
    && Object.keys(content.translations).length > 0
    && Object.entries(content.translations).every(([language, locale]) =>
      /^[a-z]{2}(?:-[A-Z]{2})?$/.test(language) && isValidLocaleContent(locale));
}

function getSessionToken(request) {
  const cookies = String(request.headers.cookie || "").split(";");
  const sessionCookie = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
  return sessionCookie ? sessionCookie.slice(SESSION_COOKIE.length + 1) : "";
}

function sessionCookie(value, request, maxAge) {
  const secure = request.socket.encrypted ? "; Secure" : "";
  return `${SESSION_COOKIE}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}${secure}`;
}

function isLoginRateLimited(address) {
  const now = Date.now();
  const recentAttempts = (loginAttempts.get(address) || []).filter((attempt) => now - attempt < LOGIN_WINDOW_MS);
  loginAttempts.set(address, recentAttempts);
  return recentAttempts.length >= MAX_LOGIN_ATTEMPTS;
}

function recordLoginFailure(address) {
  const attempts = loginAttempts.get(address) || [];
  attempts.push(Date.now());
  loginAttempts.set(address, attempts);
}

function clearLoginFailures(address) {
  loginAttempts.delete(address);
}

async function requireUser(request, response, roles = []) {
  const token = getSessionToken(request);
  if (!token) {
    sendJson(response, 401, { error: "سجّل الدخول للمتابعة." });
    return null;
  }
  const user = await database.readSession(crypto.createHash("sha256").update(token).digest("hex"));
  if (!user) {
    sendJson(response, 401, { error: "انتهت صلاحية الجلسة. سجّل الدخول مجددًا." });
    return null;
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    sendJson(response, 403, { error: "ليست لديك صلاحية لتنفيذ هذا الإجراء." });
    return null;
  }
  return user;
}

function normalizedUserPayload(payload, isUpdate = false) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw Object.assign(new Error("بيانات المستخدم غير صالحة."), { status: 400 });
  }
  const displayName = typeof payload.displayName === "string" ? payload.displayName.trim() : "";
  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const role = payload.role;
  const isActive = payload.isActive;
  if (payload.password !== undefined && typeof payload.password !== "string") {
    throw Object.assign(new Error("كلمة المرور غير صالحة."), { status: 400 });
  }
  const password = payload.password || "";
  if (displayName.length < 2 || displayName.length > 120) {
    throw Object.assign(new Error("يجب أن يتراوح الاسم بين حرفين و120 حرفًا."), { status: 400 });
  }
  if (email.length > 254 || !/^[\x21-\x7e]+$/.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw Object.assign(new Error("أدخل عنوان بريد إلكتروني صالحًا."), { status: 400 });
  }
  if (!["admin", "editor"].includes(role)) {
    throw Object.assign(new Error("دور المستخدم غير صالح."), { status: 400 });
  }
  if (typeof isActive !== "boolean") {
    throw Object.assign(new Error("حالة المستخدم غير صالحة."), { status: 400 });
  }
  if (password && (password.length < 12 || password.length > 128)) {
    throw Object.assign(new Error("يجب أن تتراوح كلمة المرور بين 12 و128 حرفًا."), { status: 400 });
  }
  if (!isUpdate && isActive && !password) {
    throw Object.assign(new Error("أدخل كلمة مرور لإنشاء حساب نشط."), { status: 400 });
  }
  return { displayName, email, role, isActive, password };
}

async function handleApi(request, response, pathname) {
  if (!isAllowedBrowserRequest(request)) {
    sendJson(response, 403, { error: "الطلب غير مسموح." });
    return;
  }

  if (pathname === "/api/auth/session" && request.method === "GET") {
    const token = getSessionToken(request);
    const user = token
      ? await database.readSession(crypto.createHash("sha256").update(token).digest("hex"))
      : null;
    sendJson(response, 200, { authenticated: Boolean(user), user });
    return;
  }

  if (pathname === "/api/auth/login" && request.method === "POST") {
    const payload = await readJson(request);
    const email = payload && typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
    const password = payload && typeof payload.password === "string" ? payload.password : "";
    if (!email || email.length > 254 || !/^[\x21-\x7e]+$/.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      || !password || password.length > 128) {
      sendJson(response, 400, { error: "أدخل البريد الإلكتروني وكلمة المرور." });
      return;
    }
    const address = request.socket.remoteAddress || "unknown";
    if (isLoginRateLimited(address)) {
      sendJson(response, 429, { error: "محاولات دخول كثيرة. حاول بعد 15 دقيقة." });
      return;
    }
    const user = await database.authenticateUser(email, password);
    if (!user) {
      recordLoginFailure(address);
      sendJson(response, 401, { error: "بيانات الدخول غير صحيحة أو أن الحساب غير نشط." });
      return;
    }

    clearLoginFailures(address);
    const token = crypto.randomBytes(32).toString("base64url");
    const tokenHash = crypto.createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + SESSION_DURATION_SECONDS * 1000)
      .toISOString()
      .slice(0, 19)
      .replace("T", " ");
    await database.createSession(tokenHash, user.id, expiresAt);
    response.setHeader("Set-Cookie", sessionCookie(token, request, SESSION_DURATION_SECONDS));
    sendJson(response, 200, { user });
    return;
  }

  if (pathname === "/api/auth/logout" && request.method === "POST") {
    const token = getSessionToken(request);
    if (token) {
      await database.deleteSession(crypto.createHash("sha256").update(token).digest("hex"));
    }
    response.setHeader("Set-Cookie", sessionCookie("", request, 0));
    sendJson(response, 200, { message: "تم تسجيل الخروج." });
    return;
  }

  if (pathname === "/api/users" && request.method === "GET") {
    const user = await requireUser(request, response, ["admin"]);
    if (!user) return;
    sendJson(response, 200, { users: await database.listUsers() });
    return;
  }

  if (pathname === "/api/users" && request.method === "POST") {
    const user = await requireUser(request, response, ["admin"]);
    if (!user) return;
    const payload = normalizedUserPayload(await readJson(request));
    try {
      sendJson(response, 201, { user: await database.createUser(payload) });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        sendJson(response, 409, { error: "يوجد مستخدم بهذا البريد الإلكتروني." });
        return;
      }
      throw error;
    }
    return;
  }

  const userRoute = pathname.match(/^\/api\/users\/(\d+)$/);
  if (userRoute && request.method === "PUT") {
    const actor = await requireUser(request, response, ["admin"]);
    if (!actor) return;
    const userId = Number(userRoute[1]);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      sendJson(response, 400, { error: "معرّف المستخدم غير صالح." });
      return;
    }
    const payload = normalizedUserPayload(await readJson(request), true);
    if (userId === actor.id && (payload.role !== "admin" || !payload.isActive)) {
      sendJson(response, 409, { error: "لا يمكنك تعطيل حساب المدير الذي تستخدمه." });
      return;
    }
    try {
      const user = await database.updateUser(userId, payload);
      if (!user) {
        sendJson(response, 404, { error: "المستخدم غير موجود." });
        return;
      }
      sendJson(response, 200, { user });
    } catch (error) {
      if (error.code === "ER_DUP_ENTRY") {
        sendJson(response, 409, { error: "يوجد مستخدم بهذا البريد الإلكتروني." });
        return;
      }
      throw error;
    }
    return;
  }

  if (userRoute && request.method === "DELETE") {
    const actor = await requireUser(request, response, ["admin"]);
    if (!actor) return;
    const userId = Number(userRoute[1]);
    if (!Number.isSafeInteger(userId) || userId < 1) {
      sendJson(response, 400, { error: "معرّف المستخدم غير صالح." });
      return;
    }
    if (userId === actor.id) {
      sendJson(response, 409, { error: "لا يمكنك حذف حساب المدير الذي تستخدمه." });
      return;
    }
    if (!await database.deleteUser(userId)) {
      sendJson(response, 404, { error: "المستخدم غير موجود." });
      return;
    }
    sendJson(response, 200, { message: "تم حذف المستخدم." });
    return;
  }

  if (pathname === "/api/content" && request.method === "GET") {
    sendJson(response, 200, await database.readContent());
    return;
  }

  if (pathname === "/api/content" && request.method === "PUT") {
    const user = await requireUser(request, response, ["admin", "editor"]);
    if (!user) return;
    const content = await readJson(request);
    if (!isValidContent(content)) {
      sendJson(response, 400, { error: "بنية محتوى الموقع غير صالحة." });
      return;
    }
    await database.saveContent(content);
    sendJson(response, 200, { message: "تم نشر التغييرات.", savedAt: new Date().toISOString() });
    return;
  }

  if (pathname === "/api/media" && request.method === "GET") {
    const user = await requireUser(request, response, ["admin", "editor"]);
    if (!user) return;
    const files = await database.listMedia();
    sendJson(response, 200, { files });
    return;
  }

  if (pathname === "/api/media" && request.method === "POST") {
    const user = await requireUser(request, response, ["admin", "editor"]);
    if (!user) return;
    const payload = await readJson(request);
    const imageType = IMAGE_TYPES[payload && payload.type];
    if (!imageType || typeof payload.data !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(payload.data)) {
      sendJson(response, 400, { error: "نوع الصورة أو بياناتها غير صالحة." });
      return;
    }
    const bytes = Buffer.from(payload.data, "base64");
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES || !imageType.matches(bytes)) {
      sendJson(response, 400, { error: "الصورة فارغة أو تتجاوز 5 ميغابايت أو أن صيغة الملف غير مطابقة." });
      return;
    }
    const filename = `${crypto.randomBytes(12).toString("hex")}${imageType.extension}`;
    const media = await database.saveMedia(filename, payload.type, bytes);
    sendJson(response, 201, media);
    return;
  }

  sendJson(response, 404, { error: "المسار المطلوب غير موجود." });
}

async function handleStatic(request, response, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    sendJson(response, 405, { error: "طريقة الطلب غير مدعومة." });
    return;
  }

  const requestedPath = pathname === "/" ? "/index.html" : pathname === "/dashboard" ? "/dashboard/" : pathname;
  const relativePath = requestedPath === "/dashboard/" ? "dashboard/index.html" : requestedPath.replace(/^[/\\]+/, "");
  const filePath = path.resolve(ROOT, relativePath);
  if (filePath !== ROOT && !filePath.startsWith(`${ROOT}${path.sep}`)) {
    sendJson(response, 403, { error: "المسار غير مسموح." });
    return;
  }

  const normalizedPath = relativePath.replace(/\\/g, "/");
  if (normalizedPath.startsWith("dashboard/db/")
    || normalizedPath.split("/").some((segment) => segment === ".env" || segment.startsWith(".env."))) {
    sendJson(response, 404, { error: "الملف غير موجود." });
    return;
  }
  if (normalizedPath.startsWith("assets/images/")) {
    const media = await database.readMedia(normalizedPath);
    if (media) {
      response.writeHead(200, {
        "Content-Type": media.mime_type,
        "Content-Length": media.image_data.length,
        "Cache-Control": "public, max-age=3600"
      });
      if (request.method === "HEAD") {
        response.end();
      } else {
        response.end(media.image_data);
      }
      return;
    }
  }

  try {
    const details = await fs.promises.stat(filePath);
    if (!details.isFile()) {
      sendJson(response, 404, { error: "الملف غير موجود." });
      return;
    }
    response.writeHead(200, {
      "Content-Type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Content-Length": details.size
    });
    if (request.method === "HEAD") {
      response.end();
      return;
    }
    fs.createReadStream(filePath).pipe(response);
  } catch (error) {
    if (error.code === "ENOENT" || error.code === "ENOTDIR") {
      sendJson(response, 404, { error: "الملف غير موجود." });
      return;
    }
    throw error;
  }
}

const server = http.createServer((request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
  } catch {
    sendJson(response, 400, { error: "عنوان الطلب غير صالح." });
    return;
  }

  const operation = pathname.startsWith("/api/")
    ? handleApi(request, response, pathname)
    : handleStatic(request, response, pathname);
  operation.catch((error) => {
    console.error(error);
    if (!response.headersSent) {
      sendJson(response, error.status || 500, { error: error.status ? error.message : "حدث خطأ أثناء تنفيذ الطلب." });
    } else {
      response.destroy(error);
    }
  });
});

async function startServer() {
  await database.initializeDatabase();
  await database.ensureBootstrapAdmin();
  await database.readContent();
  server.listen(PORT, HOST, () => {
    console.log(`Madar Tech CMS running at http://${HOST}:${PORT}`);
    console.log(`Dashboard: http://${HOST}:${PORT}/dashboard/`);
  });
}

startServer().catch((error) => {
  console.error("تعذر تهيئة قاعدة بيانات MySQL:", error);
  process.exitCode = 1;
});
