const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { isDeepStrictEqual } = require("node:util");
const database = require("./index");

const MIGRATION_KEY = "legacy-site-content-json";
const DASHBOARD_DIRECTORY = path.resolve(__dirname, "..");
const CONTENT_FILE = path.join(DASHBOARD_DIRECTORY, "data", "site-content.json");
const BACKUP_FILE = path.join(__dirname, "site-content-migration-backup.json");
const MEDIA_DIRECTORY = path.resolve(DASHBOARD_DIRECTORY, "..", "assets", "images");
const IMAGE_TYPES = {
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp"
};

async function fileExists(filePath) {
  try {
    await fs.promises.access(filePath);
    return true;
  } catch (error) {
    if (error.code === "ENOENT") return false;
    throw error;
  }
}

async function findContentSource() {
  if (await fileExists(CONTENT_FILE)) return CONTENT_FILE;
  if (await fileExists(BACKUP_FILE)) return BACKUP_FILE;
  throw new Error("The legacy site-content.json migration source was not found.");
}

async function archiveContentSource(sourcePath) {
  if (sourcePath !== CONTENT_FILE) return sourcePath;
  let backupPath = BACKUP_FILE;
  if (await fileExists(backupPath)) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
    backupPath = path.join(__dirname, `site-content-migration-backup-${timestamp}.json`);
  }
  await fs.promises.rename(sourcePath, backupPath);
  return backupPath;
}

async function verifyMedia() {
  const files = await fs.promises.readdir(MEDIA_DIRECTORY, { withFileTypes: true });
  let verifiedImages = 0;
  for (const file of files) {
    if (!file.isFile()) continue;
    const mimeType = IMAGE_TYPES[path.extname(file.name).toLowerCase()];
    if (!mimeType) continue;

    const originalImage = await fs.promises.readFile(path.join(MEDIA_DIRECTORY, file.name));
    const storedImage = await database.importMedia(file.name, mimeType, originalImage);
    assert.ok(storedImage, `Image is missing from MySQL: ${file.name}`);
    assert.equal(storedImage.mime_type, mimeType, `Image type mismatch: ${file.name}`);
    assert.deepStrictEqual(storedImage.image_data, originalImage, `Image data mismatch: ${file.name}`);
    verifiedImages += 1;
  }
  return verifiedImages;
}

async function migrate() {
  const sourcePath = await findContentSource();
  const sourceBuffer = await fs.promises.readFile(sourcePath);
  const sourceContent = JSON.parse(sourceBuffer.toString("utf8"));
  const sourceHash = crypto.createHash("sha256").update(sourceBuffer).digest("hex");

  await database.initializeDatabase();

  const completedMigration = await database.getMigration(MIGRATION_KEY);
  if (completedMigration && completedMigration.source_sha256 !== sourceHash) {
    throw new Error("The migration source differs from the content previously migrated to MySQL.");
  }

  if (completedMigration) {
    if (await database.readContentIfPresent() === null) {
      await database.saveContent(sourceContent);
    }
    await database.readContent();
    const verifiedImages = await verifyMedia();
    if (sourcePath === CONTENT_FILE) {
      await archiveContentSource(sourcePath);
    }
    console.log(`Migration already verified; ${verifiedImages} images were checked without overwriting current site content.`);
    return;
  }

  const existingContent = await database.readContentIfPresent();
  if (existingContent && !isDeepStrictEqual(existingContent, sourceContent)) {
    throw new Error("MySQL already contains different site content; refusing to overwrite it.");
  }

  if (!existingContent) {
    await database.saveContent(sourceContent);
  }

  const migratedContent = await database.readContent();
  assert.deepStrictEqual(migratedContent, sourceContent, "MySQL content does not match the migration source.");
  const verifiedImages = await verifyMedia();

  const archivedPath = await archiveContentSource(sourcePath);
  await database.recordMigration(MIGRATION_KEY, sourceHash);
  console.log(`Migrated site content and ${verifiedImages} images; verified JSON archived at ${path.relative(DASHBOARD_DIRECTORY, archivedPath)}.`);
}

migrate().catch((error) => {
  console.error("Site content migration failed. The JSON source has been retained unless verification had already succeeded.", error);
  process.exitCode = 1;
}).finally(async () => {
  try {
    await database.closeDatabase();
  } catch (error) {
    console.error("Failed to close the MySQL connection pool.", error);
    process.exitCode = 1;
  }
});
