const errorPages = require("../../dashboard/error-pages");

function sendJson(response, status, value) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(value));
}

function getClientLanguage(request) {
  const cookie = String(request.headers.cookie || "");
  const match = cookie.match(/madar-tech-cms-language=([^;]+)/);
  if (match) return match[1];
  const acceptLang = request.headers["accept-language"] || "";
  if (acceptLang.startsWith("en")) return "en";
  return "ar";
}

function handleErrorResponse(request, response, statusCode, message) {
  const isApi = request.url && request.url.startsWith("/api/");
  const lang = getClientLanguage(request);

  if (isApi) {
    sendJson(response, statusCode, { error: message });
  } else {
    const html = errorPages.renderErrorPage(statusCode, lang);
    if (html) {
      response.writeHead(statusCode, { "Content-Type": "text/html; charset=utf-8" });
      response.end(html);
    } else {
      sendJson(response, statusCode, { error: message });
    }
  }
}

function asyncHandler(handler) {
  return (request, response, ...args) => {
    Promise.resolve(handler(request, response, ...args)).catch((error) => {
      console.error(error);
      if (!response.headersSent) {
        handleErrorResponse(request, response, error.status || 500, error.status ? error.message : "حدث خطأ أثناء تنفيذ الطلب.");
      } else {
        response.destroy(error);
      }
    });
  };
}

module.exports = {
  sendJson,
  handleErrorResponse,
  asyncHandler,
  getClientLanguage
};