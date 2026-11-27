const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { promisify } = require("node:util");
const mysql = require("mysql2/promise");

const ENV_FILE = path.join(__dirname, "..", "..", ".env");
const scrypt = promisify(crypto.scrypt);
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const USER_COLUMNS = "users.id, users.display_name, users.email, users.role, users.is_active, users.password_hash IS NOT NULL AS has_password, users.created_at";
const DEMO_USERS = [
  { displayName: "Demo Editor One", email: "demo.editor1@madartech.local" },
  { displayName: "Demo Editor Two", email: "demo.editor2@madartech.local" }
];
const DEMO_USERS_HASH = crypto.createHash("sha256").update(JSON.stringify(DEMO_USERS)).digest("hex");
const DEMO_USERS_MIGRATION = "dashboard-demo-users-v1";
let pool;

async function loadLocalEnvironment() {
  let contents;
  try {
    contents = await fs.promises.readFile(ENV_FILE, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return;
    throw error;
  }

  contents.split(/\r?\n/).forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const separator = trimmed.indexOf("=");
    if (separator < 1) {
      throw new Error(`Invalid database setting in .env on line ${index + 1}.`);
    }

    const key = trimmed.slice(0, separator).trim();
    if (!/^(MYSQL_[A-Z_]+|DASHBOARD_ADMIN_(EMAIL|PASSWORD))$/.test(key)) {
      throw new Error(`Unsupported database setting "${key}" in .env.`);
    }
    if (process.env[key] !== undefined) return;

    let value = trimmed.slice(separator + 1).trim();
    const quote = value[0];
    if (quote === '"' || quote === "'") {
      if (value[value.length - 1] !== quote) {
        throw new Error(`Unclosed quoted database setting in .env on line ${index + 1}.`);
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

async function seedDemoUsers() {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [migration] = await connection.execute(
      "INSERT IGNORE INTO site_migrations (migration_key, source_sha256) VALUES (?, ?)",
      [DEMO_USERS_MIGRATION, DEMO_USERS_HASH]
    );
    if (migration.affectedRows === 1) {
      for (const user of DEMO_USERS) {
        await connection.execute(
          "INSERT IGNORE INTO users (display_name, email, role, is_active) VALUES (?, ?, 'editor', 0)",
          [user.displayName, user.email]
        );
      }
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function initializeDatabase() {
  await loadLocalEnvironment();
  const connectionOptions = getConnectionOptions();
  const database = getDatabaseName();
  const adminConnection = await mysql.createConnection(connectionOptions);
  try {
    await adminConnection.query(
      `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await adminConnection.end();
  }

  pool = mysql.createPool({
    ...connectionOptions,
    database,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  try {
    const schema = await fs.promises.readFile(path.join(__dirname, "schema.sql"), "utf8");
    for (const statement of schema.split(";").map((query) => query.trim()).filter(Boolean)) {
      await pool.query(statement);
    }
    await seedDemoUsers();
  } catch (error) {
    await pool.end();
    pool = undefined;
    throw error;
  }
}

async function readContentIfPresent() {
  const [rows] = await pool.query("SELECT content FROM site_content WHERE id = 1");
  return rows.length === 0 ? null : rows[0].content;
}

async function readContent() {
  const content = await readContentIfPresent();
  if (content === null) {
    throw new Error("MySQL has no site content. Run `npm --prefix dashboard run migrate` first.");
  }
  return content;
}

async function saveContent(content) {
  await pool.execute(
    "INSERT INTO site_content (id, content) VALUES (1, ?) ON DUPLICATE KEY UPDATE content = VALUES(content)",
    [JSON.stringify(content)]
  );
}

async function assembleSiteContent(languageCode = null) {
  const languages = await getLanguages();
  const defaultLang = languages.find(l => l.is_default)?.code || "ar";
  const targetLang = languageCode || defaultLang;
  
  const siteInfo = await getSiteInfo();
  const appearance = await getAppearance();
  const navigationItems = await getNavigationItems(targetLang);
  const heroSlides = await getHeroSlides(targetLang);
  const sections = await getSectionsWithItems(targetLang);
  const footer = await getFooter(targetLang);
  
  const translations = {};
  for (const lang of languages) {
    if (lang.code === defaultLang) continue;
    if (!lang.isActive) continue;
    translations[lang.code] = {
      siteTitle: siteInfo.site_title,
      brandLogo: siteInfo.brand_logo,
      navigation: (await getNavigationItems(lang.code)).map(n => n.label),
      heroSlides: await getHeroSlides(lang.code),
      sections: await getSectionsWithItems(lang.code),
      footer: await getFooter(lang.code)
    };
  }
  
  return {
    siteTitle: siteInfo.site_title,
    brandLogo: siteInfo.brand_logo,
    navigation: navigationItems.map(n => n.label),
    heroSlides,
    sections,
    footer,
    appearance: {
      primaryColor: appearance.primary_color,
      accentColor: appearance.accent_color,
      backgroundColor: appearance.background_color
    },
    translations
  };
}

async function getSiteInfo() {
  const [rows] = await pool.query("SELECT site_title, brand_logo FROM site_info WHERE id = 1");
  if (rows.length === 0) {
    return { site_title: "Madar Tech", brand_logo: "assets/images/Artboard 1.png" };
  }
  return rows[0];
}

async function getAppearance() {
  const [rows] = await pool.query("SELECT primary_color, accent_color, background_color FROM appearance WHERE id = 1");
  if (rows.length === 0) {
    return { primary_color: "#06243d", accent_color: "#d5e159", background_color: "#f4f7fa" };
  }
  return rows[0];
}

async function getLanguages() {
  const [rows] = await pool.query("SELECT code, name, is_default, display_order, is_active FROM languages ORDER BY display_order, code");
  return rows.map(r => ({
    code: r.code,
    name: r.name,
    isDefault: Boolean(r.is_default),
    displayOrder: r.display_order,
    isActive: Boolean(r.is_active)
  }));
}

async function getNavigationItems(languageCode) {
  const [rows] = await pool.query(
    "SELECT label, href, display_order FROM navigation_items WHERE language_code = ? AND is_active = 1 ORDER BY display_order",
    [languageCode]
  );
  return rows.map(r => ({ label: r.label, href: r.href, displayOrder: r.display_order }));
}

async function getHeroSlides(languageCode) {
  const [rows] = await pool.query(
    "SELECT title, description, image, primary_label, primary_href, secondary_label, secondary_href, display_order FROM hero_slides WHERE language_code = ? AND is_active = 1 ORDER BY display_order",
    [languageCode]
  );
  return rows.map(r => ({
    title: r.title,
    description: r.description,
    image: r.image,
    primaryLabel: r.primary_label,
    primaryHref: r.primary_href,
    secondaryLabel: r.secondary_label,
    secondaryHref: r.secondary_href,
    displayOrder: r.display_order
  }));
}

async function getSectionsWithItems(languageCode) {
  const [sectionRows] = await pool.query(
    `SELECT id, section_type, title, description, subtitle, vision_title, vision, mission_title, mission, image, display_order 
     FROM sections WHERE language_code = ? AND is_active = 1 ORDER BY display_order`,
    [languageCode]
  );
  
  const sections = [];
  for (const section of sectionRows) {
    const [itemRows] = await pool.query(
      `SELECT item_type, title, description, image, icon, button_label, display_order 
       FROM section_items WHERE section_id = ? AND is_active = 1 ORDER BY display_order`,
      [section.id]
    );
    
    const items = itemRows.map(item => {
      const base = { title: item.title };
      if (item.item_type === "service") {
        base.description = item.description;
        base.image = item.image;
      } else if (item.item_type === "program") {
        base.description = item.description;
        base.buttonLabel = item.button_label;
      } else if (item.item_type === "feature") {
        base.icon = item.icon;
      }
      return base;
    });
    
    const sec = {
      id: section.section_type === "services" ? "services" : 
          section.section_type === "programs" ? "programs" :
          section.section_type === "about" ? "about" :
          section.section_type === "why" ? "why" :
          section.section_type === "contact" ? "contact" : `custom-${section.id}`,
      type: section.section_type,
      title: section.title,
      items
    };
    
    if (section.description) sec.description = section.description;
    if (section.subtitle) sec.subtitle = section.subtitle;
    if (section.vision_title) sec.visionTitle = section.vision_title;
    if (section.vision) sec.vision = section.vision;
    if (section.mission_title) sec.missionTitle = section.mission_title;
    if (section.mission) sec.mission = section.mission;
    if (section.image) sec.image = section.image;
    
    sections.push(sec);
  }
  
  return sections;
}

async function getFooter(languageCode) {
  const [footerRows] = await pool.query(
    "SELECT id, tagline, copyright, brand FROM footer WHERE language_code = ?",
    [languageCode]
  );
  
  if (footerRows.length === 0) {
    return {
      tagline: "نتعلم اليوم لنصنع فرص الغد.",
      links: [],
      socialLinks: [],
      copyright: "جميع الحقوق محفوظة © 2026",
      brand: "مدار تك"
    };
  }
  
  const footer = footerRows[0];
  
  const [linkRows] = await pool.query(
    "SELECT label, href, icon, display_order FROM footer_links WHERE footer_id = ? AND is_active = 1 ORDER BY display_order",
    [footer.id]
  );
  
  const [socialRows] = await pool.query(
    "SELECT label, href, icon, display_order FROM social_links WHERE footer_id = ? AND is_active = 1 ORDER BY display_order",
    [footer.id]
  );
  
  return {
    tagline: footer.tagline,
    links: linkRows.map(r => ({ label: r.label, href: r.href, icon: r.icon, displayOrder: r.display_order })),
    socialLinks: socialRows.map(r => ({ label: r.label, href: r.href, icon: r.icon, displayOrder: r.display_order })),
    copyright: footer.copyright,
    brand: footer.brand
  };
}

async function saveSiteContent(content) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    
    await connection.execute(
      `INSERT INTO site_info (id, site_title, brand_logo) VALUES (1, ?, ?)
       ON DUPLICATE KEY UPDATE site_title = VALUES(site_title), brand_logo = VALUES(brand_logo)`,
      [content.siteTitle, content.brandLogo]
    );
    
    const appearance = content.appearance || {};
    await connection.execute(
      `INSERT INTO appearance (id, primary_color, accent_color, background_color) VALUES (1, ?, ?, ?)
       ON DUPLICATE KEY UPDATE primary_color = VALUES(primary_color), accent_color = VALUES(accent_color), background_color = VALUES(background_color)`,
      [appearance.primaryColor || "#06243d", appearance.accentColor || "#d5e159", appearance.backgroundColor || "#f4f7fa"]
    );
    
    const languages = ["ar", ...Object.keys(content.translations || {})];
    for (let i = 0; i < languages.length; i++) {
      const code = languages[i];
      const isDefault = code === "ar" ? 1 : 0;
      const name = code === "ar" ? "العربية" : (code === "en" ? "English" : code.toUpperCase());
      await connection.execute(
        `INSERT INTO languages (code, name, is_default, display_order, is_active) VALUES (?, ?, ?, ?, 1)
         ON DUPLICATE KEY UPDATE name = VALUES(name), is_default = VALUES(is_default), display_order = VALUES(display_order), is_active = VALUES(is_active)`,
        [code, name, isDefault, i]
      );
    }
    
    for (const languageCode of languages) {
      const localeContent = languageCode === "ar" ? content : content.translations[languageCode];
      
      await connection.execute("DELETE FROM navigation_items WHERE language_code = ?", [languageCode]);
      if (Array.isArray(localeContent.navigation)) {
        for (let i = 0; i < localeContent.navigation.length; i++) {
          await connection.execute(
            `INSERT INTO navigation_items (language_code, label, href, display_order, is_active) VALUES (?, ?, ?, ?, 1)`,
            [languageCode, localeContent.navigation[i], `#section-${i}`, i]
          );
        }
      }
      
      await connection.execute("DELETE FROM hero_slides WHERE language_code = ?", [languageCode]);
      if (Array.isArray(localeContent.heroSlides)) {
        for (let i = 0; i < localeContent.heroSlides.length; i++) {
          const slide = localeContent.heroSlides[i];
          await connection.execute(
            `INSERT INTO hero_slides (language_code, title, description, image, primary_label, primary_href, secondary_label, secondary_href, display_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
            [languageCode, slide.title || "", slide.description || "", slide.image || "", slide.primaryLabel || "", slide.primaryHref || "", slide.secondaryLabel || "", slide.secondaryHref || "", i]
          );
        }
      }
      
      await connection.execute("DELETE FROM sections WHERE language_code = ?", [languageCode]);
      await connection.execute("DELETE FROM section_items WHERE section_id IN (SELECT id FROM sections WHERE language_code = ?)", [languageCode]);
      if (Array.isArray(localeContent.sections)) {
        for (let i = 0; i < localeContent.sections.length; i++) {
          const section = localeContent.sections[i];
          const [result] = await connection.execute(
            `INSERT INTO sections (language_code, section_type, title, description, subtitle, vision_title, vision, mission_title, mission, image, display_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
            [languageCode, section.type, section.title || "", section.description || null, section.subtitle || null, section.visionTitle || null, section.vision || null, section.missionTitle || null, section.mission || null, section.image || null, i]
          );
          
          const sectionId = result.insertId;
          
          if (section.items && Array.isArray(section.items)) {
            let itemType;
            if (section.type === "services") itemType = "service";
            else if (section.type === "programs") itemType = "program";
            else if (section.type === "why") itemType = "feature";
            else continue;
            
            for (let j = 0; j < section.items.length; j++) {
              const item = section.items[j];
              await connection.execute(
                `INSERT INTO section_items (section_id, item_type, title, description, image, icon, button_label, display_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                [sectionId, itemType, item.title || "", item.description || null, item.image || null, item.icon || null, item.buttonLabel || null, j]
              );
            }
          }
        }
      }
      
      await connection.execute("DELETE FROM footer WHERE language_code = ?", [languageCode]);
      await connection.execute("DELETE FROM footer_links WHERE footer_id IN (SELECT id FROM footer WHERE language_code = ?)", [languageCode]);
      await connection.execute("DELETE FROM social_links WHERE footer_id IN (SELECT id FROM footer WHERE language_code = ?)", [languageCode]);
      
      if (localeContent.footer) {
        const footer = localeContent.footer;
        const [footerResult] = await connection.execute(
          `INSERT INTO footer (language_code, tagline, copyright, brand) VALUES (?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE tagline = VALUES(tagline), copyright = VALUES(copyright), brand = VALUES(brand)`,
          [languageCode, footer.tagline || "", footer.copyright || "جميع الحقوق محفوظة © 2026", footer.brand || "مدار تك"]
        );
        
        const footerId = footerResult.insertId || (await connection.execute("SELECT id FROM footer WHERE language_code = ?", [languageCode]))[0][0].id;
        
        if (Array.isArray(footer.links)) {
          for (let i = 0; i < footer.links.length; i++) {
            const link = footer.links[i];
            await connection.execute(
              `INSERT INTO footer_links (footer_id, label, href, icon, display_order, is_active) VALUES (?, ?, ?, ?, ?, 1)`,
              [footerId, link.label || "", link.href || "", link.icon || "fa-solid fa-link", i]
            );
          }
        }
        
        if (Array.isArray(footer.socialLinks)) {
          for (let i = 0; i < footer.socialLinks.length; i++) {
            const link = footer.socialLinks[i];
            await connection.execute(
              `INSERT INTO social_links (footer_id, label, href, icon, display_order, is_active) VALUES (?, ?, ?, ?, ?, 1)`,
              [footerId, link.label || "", link.href || "", link.icon || "fa-solid fa-link", i]
            );
          }
        }
      }
    }
    
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  
  await pool.execute(
    `INSERT INTO site_content_legacy (id, content) VALUES (1, ?)
     ON DUPLICATE KEY UPDATE content = VALUES(content), migrated_at = CURRENT_TIMESTAMP`,
    [JSON.stringify(content)]
  );
}

async function listMedia() {
  const [rows] = await pool.query("SELECT file_name, media_path FROM site_media ORDER BY file_name");
  return rows.map((row) => ({
    name: row.file_name,
    url: `assets/images/${encodeURIComponent(row.file_name)}`
  }));
}

async function saveMedia(fileName, mimeType, imageData) {
  const mediaPath = `assets/images/${fileName}`;
  await pool.execute(
    "INSERT INTO site_media (media_path, file_name, mime_type, image_data, file_size) VALUES (?, ?, ?, ?, ?)",
    [mediaPath, fileName, mimeType, imageData, imageData.length]
  );
  return { name: fileName, url: `assets/images/${encodeURIComponent(fileName)}` };
}

async function importMedia(fileName, mimeType, imageData) {
  const mediaPath = `assets/images/${fileName}`;
  await pool.execute(
    "INSERT IGNORE INTO site_media (media_path, file_name, mime_type, image_data, file_size) VALUES (?, ?, ?, ?, ?)",
    [mediaPath, fileName, mimeType, imageData, imageData.length]
  );
  return readMedia(mediaPath);
}

async function readMedia(mediaPath) {
  const [rows] = await pool.execute(
    "SELECT mime_type, image_data FROM site_media WHERE media_path = ?",
    [mediaPath]
  );
  return rows[0] || null;
}

async function getMigration(migrationKey) {
  const [rows] = await pool.execute(
    "SELECT source_sha256 FROM site_migrations WHERE migration_key = ?",
    [migrationKey]
  );
  return rows[0] || null;
}

async function recordMigration(migrationKey, sourceSha256) {
  await pool.execute(
    "INSERT INTO site_migrations (migration_key, source_sha256) VALUES (?, ?)",
    [migrationKey, sourceSha256]
  );
}

async function closeDatabase() {
  if (!pool) return;
  const activePool = pool;
  pool = undefined;
  await activePool.end();
}

async function getConnection() {
  if (!pool) throw new Error("Database not initialized");
  return pool.getConnection();
}

function formatPublicUser(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    displayName: row.display_name,
    email: row.email,
    role: row.role,
    isActive: Boolean(row.is_active),
    hasPassword: Boolean(row.has_password),
    createdAt: row.created_at
  };
}

async function hashPassword(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    throw Object.assign(new Error("Passwords must be between 12 and 128 characters."), { status: 400 });
  }
  const salt = crypto.randomBytes(16);
  const derivedKey = await scrypt(password, salt, 64, SCRYPT_OPTIONS);
  return `scrypt$16384$8$1$${salt.toString("base64")}$${derivedKey.toString("base64")}`;
}

async function verifyPassword(password, encodedHash) {
  let validHash = false;
  let salt = Buffer.alloc(16, 1);
  let expected = Buffer.alloc(64);
  if (typeof encodedHash === "string") {
    const [algorithm, cost, blockSize, parallelization, saltText, hashText] = encodedHash.split("$");
    if (algorithm === "scrypt" && cost === "16384" && blockSize === "8" && parallelization === "1") {
      try {
        const parsedSalt = Buffer.from(saltText, "base64");
        const parsedHash = Buffer.from(hashText, "base64");
        if (parsedSalt.length === 16 && parsedHash.length === 64) {
          salt = parsedSalt;
          expected = parsedHash;
          validHash = true;
        }
      } catch {
        validHash = false;
      }
    }
  }

  const derivedKey = await scrypt(password, salt, expected.length, SCRYPT_OPTIONS);
  return validHash && crypto.timingSafeEqual(derivedKey, expected);
}

async function ensureBootstrapAdmin() {
  const email = String(process.env.DASHBOARD_ADMIN_EMAIL || "admin@madartech.local").trim().toLowerCase();
  if (email.length > 254 || !/^[\x21-\x7e]+$/.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("DASHBOARD_ADMIN_EMAIL must be a valid ASCII email address.");
  }
  const [existingRows] = await pool.execute("SELECT id, role, is_active, password_hash FROM users WHERE email = ?", [email]);
  const existing = existingRows[0];
  if (existing) {
    if (existing.role !== "admin" || !existing.is_active || !existing.password_hash) {
      throw new Error("The configured bootstrap admin email is already assigned to an incomplete or non-admin user.");
    }
    return;
  }

  const [[{ activeAdmins }]] = await pool.query(
    "SELECT COUNT(*) AS activeAdmins FROM users WHERE role = 'admin' AND is_active = 1"
  );
  if (activeAdmins > 0) return;

  const password = process.env.DASHBOARD_ADMIN_PASSWORD;
  if (!password || password.length < 12 || password.length > 128) {
    throw new Error("Set DASHBOARD_ADMIN_PASSWORD (12-128 characters) in .env to create the first admin.");
  }

  const [result] = await pool.execute(
    "INSERT INTO users (display_name, email, password_hash, role, is_active) VALUES (?, ?, ?, 'admin', 1)",
    ["Madar Tech Admin", email, await hashPassword(password)]
  );
  await pool.execute("DELETE FROM dashboard_sessions WHERE user_id = ?", [result.insertId]);
}

async function authenticateUser(email, password) {
  const [rows] = await pool.execute(
    "SELECT id, display_name, email, role, is_active, password_hash FROM users WHERE email = ?",
    [email]
  );
  const user = rows[0];
  const passwordMatches = await verifyPassword(password, user && user.password_hash);
  if (!user || !user.is_active || !passwordMatches) return null;
  return formatPublicUser({ ...user, has_password: Boolean(user.password_hash) });
}

async function createSession(tokenHash, userId, expiresAt) {
  await pool.query("DELETE FROM dashboard_sessions WHERE expires_at <= UTC_TIMESTAMP()");
  await pool.execute(
    "INSERT INTO dashboard_sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
    [tokenHash, userId, expiresAt]
  );
}

async function readSession(tokenHash) {
  const [rows] = await pool.execute(
    `SELECT ${USER_COLUMNS}
     FROM dashboard_sessions AS sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = ? AND sessions.expires_at > UTC_TIMESTAMP() AND users.is_active = 1`,
    [tokenHash]
  );
  return formatPublicUser(rows[0]);
}

async function deleteSession(tokenHash) {
  await pool.execute("DELETE FROM dashboard_sessions WHERE token_hash = ?", [tokenHash]);
}

async function listUsers() {
  const [rows] = await pool.query(`SELECT ${USER_COLUMNS} FROM users ORDER BY created_at, id`);
  return rows.map(formatPublicUser);
}

async function getUserByEmail(email) {
  const [rows] = await pool.execute("SELECT id, role, is_active, password_hash FROM users WHERE email = ?", [email]);
  return rows[0] || null;
}

async function getPublicUser(id) {
  const [rows] = await pool.execute(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`, [id]);
  return formatPublicUser(rows[0]);
}

async function createUser(user) {
  if (user.isActive && !user.password) {
    throw Object.assign(new Error("An active account must have a password."), { status: 400 });
  }
  const passwordHash = user.password ? await hashPassword(user.password) : null;
  const [result] = await pool.execute(
    "INSERT INTO users (display_name, email, password_hash, role, is_active) VALUES (?, ?, ?, ?, ?)",
    [user.displayName, user.email, passwordHash, user.role, user.isActive ? 1 : 0]
  );
  return getPublicUser(result.insertId);
}

async function updateUser(id, user) {
  const replacementHash = user.password ? await hashPassword(user.password) : null;
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      "SELECT id, role, is_active, password_hash FROM users WHERE id = ? FOR UPDATE",
      [id]
    );
    const current = rows[0];
    if (!current) {
      await connection.commit();
      return null;
    }

    const passwordHash = replacementHash || current.password_hash;
    if (user.isActive && !passwordHash) {
      throw Object.assign(new Error("An active account must have a password."), { status: 400 });
    }

    if (current.role === "admin" && current.is_active && (user.role !== "admin" || !user.isActive)) {
      const [activeAdmins] = await connection.query(
        "SELECT id FROM users WHERE role = 'admin' AND is_active = 1 FOR UPDATE"
      );
      if (activeAdmins.length <= 1) {
        throw Object.assign(new Error("The last active admin cannot be disabled or demoted."), { status: 409 });
      }
    }

    await connection.execute(
      "UPDATE users SET display_name = ?, email = ?, password_hash = ?, role = ?, is_active = ? WHERE id = ?",
      [user.displayName, user.email, passwordHash, user.role, user.isActive ? 1 : 0, id]
    );
    if (passwordHash !== current.password_hash || user.role !== current.role || Boolean(user.isActive) !== Boolean(current.is_active)) {
      await connection.execute("DELETE FROM dashboard_sessions WHERE user_id = ?", [id]);
    }
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return getPublicUser(id);
}

async function deleteUser(id) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      "SELECT role, is_active FROM users WHERE id = ? FOR UPDATE",
      [id]
    );
    const user = rows[0];
    if (!user) {
      await connection.commit();
      return false;
    }
    if (user.role === "admin" && user.is_active) {
      const [activeAdmins] = await connection.query(
        "SELECT id FROM users WHERE role = 'admin' AND is_active = 1 FOR UPDATE"
      );
      if (activeAdmins.length <= 1) {
        throw Object.assign(new Error("The last active admin cannot be deleted."), { status: 409 });
      }
    }
    await connection.execute("DELETE FROM users WHERE id = ?", [id]);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
  return true;
}

module.exports = {
  assembleSiteContent,
  authenticateUser,
  closeDatabase,
  createSession,
  createUser,
  deleteSession,
  deleteUser,
  ensureBootstrapAdmin,
  getAppearance,
  getConnection,
  getFooter,
  getHeroSlides,
  getLanguages,
  getMigration,
  getNavigationItems,
  getPublicUser,
  getSectionsWithItems,
  getSiteInfo,
  importMedia,
  initializeDatabase,
  listMedia,
  listUsers,
  readContent,
  readContentIfPresent,
  readMedia,
  readSession,
  recordMigration,
  saveContent,
  saveMedia,
  saveSiteContent,
  updateUser
};