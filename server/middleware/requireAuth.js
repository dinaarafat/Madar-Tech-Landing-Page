const crypto = require("node:crypto");
const database = require("../db");
const { sendJson } = require("./errorHandler");

const SESSION_COOKIE = "madar_session";

function getSessionToken(request) {
  const cookies = String(request.headers.cookie || "").split(";");
  const sessionCookie = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));
  return sessionCookie ? sessionCookie.slice(SESSION_COOKIE.length + 1) : "";
}

async function requireAuth(request, response, roles = []) {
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

async function requireAdmin(request, response) {
  return requireAuth(request, response, ["admin"]);
}

async function requireEditor(request, response) {
  return requireAuth(request, response, ["admin", "editor"]);
}

module.exports = {
  requireAuth,
  requireAdmin,
  requireEditor,
  SESSION_COOKIE
};