const { sendJson, asyncHandler } = require("../middleware/errorHandler");
const { requireAdmin } = require("../middleware/requireAuth");
const database = require("../db");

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
  handleUsersList,
  handleUsersCreate,
  handleUsersUpdate,
  handleUsersDelete
};