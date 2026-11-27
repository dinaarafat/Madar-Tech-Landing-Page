const crypto = require("node:crypto");
const database = require("../db");
const { sendJson, asyncHandler } = require("../middleware/errorHandler");
const { requireAdmin, SESSION_COOKIE } = require("../middleware/requireAuth");

const SESSION_DURATION_SECONDS = 8 * 60 * 60;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 5;
const loginAttempts = new Map();

function getSessionToken(request) {
  const cookies = String(request.headers.cookie || "").split(";");
  const sessionCookie = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
  return sessionCookie ? sessionCookie.slice(SESSION_COOKIE.length + 1) : "";
}

function sessionCookieValue(value, request, maxAge) {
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

function validateLoginPayload(payload) {
  const email = payload && typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const password = payload && typeof payload.password === "string" ? payload.password : "";
  if (!email || email.length > 254 || !/^[\x21-\x7e]+$/.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || !password || password.length > 128) {
    return { valid: false, error: "أدخل البريد الإلكتروني وكلمة المرور." };
  }
  return { valid: true, email, password };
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

async function handleAuthSession(request, response) {
  const token = getSessionToken(request);
  const user = token
    ? await database.readSession(crypto.createHash("sha256").update(token).digest("hex"))
    : null;
  sendJson(response, 200, { authenticated: Boolean(user), user });
}

async function handleAuthLogin(request, response, readJson) {
  const payload = await readJson(request);
  const validation = validateLoginPayload(payload);
  if (!validation.valid) {
    sendJson(response, 400, { error: validation.error });
    return;
  }
  const { email, password } = validation;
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
  response.setHeader("Set-Cookie", sessionCookieValue(token, request, SESSION_DURATION_SECONDS));
  sendJson(response, 200, { user });
}

async function handleAuthLogout(request, response) {
  const token = getSessionToken(request);
  if (token) {
    await database.deleteSession(crypto.createHash("sha256").update(token).digest("hex"));
  }
  response.setHeader("Set-Cookie", sessionCookieValue("", request, 0));
  sendJson(response, 200, { message: "تم تسجيل الخروج." });
}

async function handleUsersList(request, response) {
  const user = await requireAdmin(request, response);
  if (!user) return;
  sendJson(response, 200, { users: await database.listUsers() });
}

async function handleUsersCreate(request, response, readJson) {
  const user = await requireAdmin(request, response);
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
}

async function handleUsersUpdate(request, response, readJson, userId) {
  const actor = await requireAdmin(request, response);
  if (!actor) return;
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
}

async function handleUsersDelete(request, response, userId) {
  const actor = await requireAdmin(request, response);
  if (!actor) return;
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
}

module.exports = {
  handleAuthSession,
  handleAuthLogin,
  handleAuthLogout,
  handleUsersList,
  handleUsersCreate,
  handleUsersUpdate,
  handleUsersDelete,
  requireAdmin,
  SESSION_COOKIE,
  SESSION_DURATION_SECONDS
};