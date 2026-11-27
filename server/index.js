const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const config = require("./config");
const database = require("./db");
const { handleErrorResponse, asyncHandler, sendJson, getClientLanguage } = require("./middleware/errorHandler");
const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const contentRoutes = require("./routes/content");
const errorPages = require("../dashboard/error-pages");

const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const { host: HOST, port: PORT, maxJsonBytes: MAX_JSON_BYTES, maxImageBytes: MAX_IMAGE_BYTES } = config.getServerConfig();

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

function isAllowedBrowserRequest(request) {
  const origin = request.headers.origin;
  const hostHeader = request.headers.host;
  return (hostHeader === `${HOST}:${PORT}` || hostHeader === `localhost:${PORT}`)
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

async function handleApi(request, response, pathname) {
  if (!isAllowedBrowserRequest(request)) {
    handleErrorResponse(request, response, 403, "الطلب غير مسموح.");
    return;
  }

  if (pathname === "/api/auth/session" && request.method === "GET") {
    await authRoutes.handleAuthSession(request, response);
    return;
  }

  if (pathname === "/api/auth/login" && request.method === "POST") {
    await authRoutes.handleAuthLogin(request, response, readJson);
    return;
  }

  if (pathname === "/api/auth/logout" && request.method === "POST") {
    await authRoutes.handleAuthLogout(request, response);
    return;
  }

  if (pathname === "/api/users" && request.method === "GET") {
    await userRoutes.handleUsersList(request, response);
    return;
  }

  if (pathname === "/api/users" && request.method === "POST") {
    await userRoutes.handleUsersCreate(request, response, readJson);
    return;
  }

  const userRoute = pathname.match(/^\/api\/users\/(\d+)$/);
  if (userRoute && request.method === "PUT") {
    const userId = Number(userRoute[1]);
    await userRoutes.handleUsersUpdate(request, response, readJson, userId);
    return;
  }

  if (userRoute && request.method === "DELETE") {
    const userId = Number(userRoute[1]);
    await userRoutes.handleUsersDelete(request, response, userId);
    return;
  }

  if (pathname === "/api/content" && request.method === "GET") {
    await contentRoutes.handleContentGet(request, response, readJson);
    return;
  }

  if (pathname === "/api/content" && request.method === "PUT") {
    await contentRoutes.handleContentPut(request, response, readJson);
    return;
  }

  if (pathname === "/api/media" && request.method === "GET") {
    await contentRoutes.handleMediaList(request, response);
    return;
  }

  if (pathname === "/api/media" && request.method === "POST") {
    await contentRoutes.handleMediaCreate(request, response, readJson);
    return;
  }

  handleErrorResponse(request, response, 404, "المسار المطلوب غير موجود.");
}

async function handleStatic(request, response, pathname) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    handleErrorResponse(request, response, 405, "طريقة الطلب غير مدعومة.");
    return;
  }

  let requestedPath;
  let relativePath;
  let baseDir;

  if (pathname === "/dashboard" || pathname === "/dashboard/") {
    requestedPath = "/dashboard/";
    relativePath = "dashboard/index.html";
    baseDir = ROOT;
  } else if (pathname.startsWith("/dashboard/")) {
    requestedPath = pathname;
    relativePath = requestedPath.replace(/^[/\\]+/, "");
    baseDir = ROOT;
  } else {
    requestedPath = pathname === "/" ? "/index.html" : pathname;
    relativePath = requestedPath.replace(/^[/\\]+/, "");
    baseDir = PUBLIC_DIR;
  }

  const filePath = path.resolve(baseDir, relativePath);
  if (filePath !== baseDir && !filePath.startsWith(`${baseDir}${path.sep}`)) {
    handleErrorResponse(request, response, 403, "المسار غير مسموح.");
    return;
  }

  const normalizedPath = relativePath.replace(/\\/g, "/");
  if (normalizedPath.startsWith("server/db/")
    || normalizedPath.split("/").some((segment) => segment === ".env" || segment.startsWith(".env."))) {
    handleErrorResponse(request, response, 404, "الملف غير موجود.");
    return;
  }
  if (normalizedPath.startsWith("assets/images/") || normalizedPath.startsWith("dashboard/images/")) {
    const mediaPath = `assets/images/${normalizedPath.replace(/^(assets\/images\/|dashboard\/images\/)/, "")}`;
    const media = await database.readMedia(mediaPath);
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
      handleErrorResponse(request, response, 404, "الملف غير موجود.");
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
      handleErrorResponse(request, response, 404, "الملف غير موجود.");
      return;
    }
    throw error;
  }
}

const server = http.createServer((request, response) => {
  let pathname;
  try {
    const baseUrl = `http://${request.headers.host || 'localhost'}`;
    pathname = decodeURIComponent(new URL(request.url, baseUrl).pathname);
  } catch (err) {
    console.error("URL parse error:", err.message, "url:", request.url, "host:", request.headers.host);
    handleErrorResponse(request, response, 400, "عنوان الطلب غير صالح.");
    return;
  }

  // Development-only error page previews
  const previewMatch = pathname.match(
    /^\/preview\/errors\/(400|401|403|404|405|429|500|503)\/?$/
  );

  if (
    process.env.NODE_ENV === "development" &&
    previewMatch &&
    request.method === "GET" &&
    isAllowedBrowserRequest(request)
  ) {
    const statusCode = Number(previewMatch[1]);

    handleErrorResponse(
      request,
      response,
      statusCode,
      "Error page preview"
    );

    return;
  }

  const operation = pathname.startsWith("/api/")
    ? handleApi(request, response, pathname)
    : handleStatic(request, response, pathname);
  operation.catch((error) => {
    console.error(error);
    if (!response.headersSent) {
      handleErrorResponse(request, response, error.status || 500, error.status ? error.message : "حدث خطأ أثناء تنفيذ الطلب.");
    } else {
      response.destroy(error);
    }
  });
});

async function startServer() {
  config.loadLocalEnvironment();
  await database.initializeDatabase();
  await database.ensureBootstrapAdmin();
  server.listen(PORT, HOST, () => {
    console.log(`Madar Tech CMS running at http://${HOST}:${PORT}`);
    console.log(`Dashboard: http://${HOST}:${PORT}/dashboard/`);
  });
}

startServer().catch((error) => {
  console.error("تعذر تهيئة قاعدة بيانات MySQL:", error);
  process.exitCode = 1;
});