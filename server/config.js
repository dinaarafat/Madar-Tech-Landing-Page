const fs = require("node:fs");
const path = require("node:path");

const ENV_FILE = path.join(__dirname, "..", ".env");

function loadLocalEnvironment() {
  let contents;
  try {
    contents = fs.readFileSync(ENV_FILE, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }

  contents.split(/\r?\n/).forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const separator = trimmed.indexOf("=");
    if (separator < 1) {
      throw new Error(`Invalid setting in .env on line ${index + 1}.`);
    }

    const key = trimmed.slice(0, separator).trim();
    if (!/^(MYSQL_[A-Z_]+|DASHBOARD_ADMIN_(EMAIL|PASSWORD)|PORT)$/.test(key)) {
      throw new Error(`Unsupported setting "${key}" in .env.`);
    }
    if (process.env[key] !== undefined) return;

    let value = trimmed.slice(separator + 1).trim();
    const quote = value[0];
    if (quote === '"' || quote === "'") {
      if (value[value.length - 1] !== quote) {
        throw new Error(`Unclosed quoted setting in .env on line ${index + 1}.`);
      }
      value = value.slice(1, -1);
    } else {
      value = value.replace(/\s+#.*$/, "").trim();
    }
    process.env[key] = value;
  });
}

function getDatabaseName() {
  const database = process.env.MYSQL_DATABASE || "madar_tech";
  if (!/^[A-Za-z0-9_]+$/.test(database)) {
    throw new Error("MYSQL_DATABASE must contain only letters, numbers, and underscores.");
  }
  return database;
}

function getConnectionOptions() {
  const port = Number(process.env.MYSQL_PORT || 3306);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("MYSQL_PORT must be a valid TCP port.");
  }
  if (!process.env.MYSQL_USER || process.env.MYSQL_PASSWORD === undefined) {
    throw new Error("Set MYSQL_USER and MYSQL_PASSWORD in .env before starting the server.");
  }
  return {
    host: process.env.MYSQL_HOST || "127.0.0.1",
    port,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    charset: "utf8mb4"
  };
}

function getServerConfig() {
  return {
    host: process.env.HOST || "127.0.0.1",
    port: Number(process.env.PORT) || 4173,
    maxJsonBytes: 7 * 1024 * 1024,
    maxImageBytes: 5 * 1024 * 1024
  };
}

module.exports = {
  loadLocalEnvironment,
  getDatabaseName,
  getConnectionOptions,
  getServerConfig
};