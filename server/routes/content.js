const crypto = require("node:crypto");
const { sendJson, asyncHandler } = require("../middleware/errorHandler");
const { requireEditor } = require("../middleware/requireAuth");
const database = require("../db");

const IMAGE_TYPES = {
  "image/jpeg": { extension: ".jpg", matches: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/png": { extension: ".png", matches: (bytes) => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  "image/webp": { extension: ".webp", matches: (bytes) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" },
  "image/gif": { extension: ".gif", matches: (bytes) => bytes.toString("ascii", 0, 3) === "GIF" }
};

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

async function handleContentGet(request, response, readJson) {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const lang = url.searchParams.get("lang") || null;
  sendJson(response, 200, await database.assembleSiteContent(lang));
}

async function handleContentPut(request, response, readJson) {
  const user = await requireEditor(request, response);
  if (!user) return;
  const content = await readJson(request);
  if (!isValidContent(content)) {
    sendJson(response, 400, { error: "بنية محتوى الموقع غير صالحة." });
    return;
  }
  await database.saveSiteContent(content);
  sendJson(response, 200, { message: "تم نشر التغييرات.", savedAt: new Date().toISOString() });
}

async function handleMediaList(request, response) {
  const user = await requireEditor(request, response);
  if (!user) return;
  const files = await database.listMedia();
  sendJson(response, 200, { files });
}

async function handleMediaCreate(request, response, readJson) {
  const user = await requireEditor(request, response);
  if (!user) return;
  const payload = await readJson(request);
  const imageType = IMAGE_TYPES[payload && payload.type];
  if (!imageType || typeof payload.data !== "string" || !/^[A-Za-z0-9+/]*={0,2}$/.test(payload.data)) {
    sendJson(response, 400, { error: "نوع الصورة أو بياناتها غير صالحة." });
    return;
  }
  const bytes = Buffer.from(payload.data, "base64");
  const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES || !imageType.matches(bytes)) {
    sendJson(response, 400, { error: "الصورة فارغة أو تتجاوز 5 ميغابايت أو أن صيغة الملف غير مطابقة." });
    return;
  }
  const filename = `${crypto.randomBytes(12).toString("hex")}${imageType.extension}`;
  const media = await database.saveMedia(filename, payload.type, bytes);
  sendJson(response, 201, media);
}

module.exports = {
  handleContentGet,
  handleContentPut,
  handleMediaList,
  handleMediaCreate,
  isValidContent
};