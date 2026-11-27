const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const database = require("./index");

const MIGRATION_KEY = "normalized-schema-v1";
const PROJECT_ROOT = path.resolve(__dirname, "..", "..");
const BACKUP_FILE = path.join(__dirname, "site-content-migration-backup.json");
const MEDIA_DIRECTORY = path.resolve(PROJECT_ROOT, "public", "images");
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

async function getSourceContent() {
  await database.initializeDatabase();
  
  const mysqlContent = await database.readContentIfPresent();
  if (mysqlContent) {
    console.log("Using existing MySQL site_content as migration source.");
    return { content: mysqlContent, source: "mysql", hash: crypto.createHash("sha256").update(JSON.stringify(mysqlContent)).digest("hex") };
  }
  
  if (await fileExists(BACKUP_FILE)) {
    const buffer = await fs.promises.readFile(BACKUP_FILE);
    const content = JSON.parse(buffer.toString("utf8"));
    console.log("Using backup JSON as migration source.");
    return { content, source: "backup", hash: crypto.createHash("sha256").update(buffer).digest("hex") };
  }
  
  throw new Error("No migration source found: MySQL site_content is empty and no backup file exists.");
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

function getLanguageCodes(content) {
  const codes = ["ar"];
  if (content.translations) {
    for (const code of Object.keys(content.translations)) {
      if (!codes.includes(code)) codes.push(code);
    }
  }
  return codes;
}

async function migrateSiteInfo(connection, content) {
  await connection.execute(
    `INSERT INTO site_info (id, site_title, brand_logo) VALUES (1, ?, ?)
     ON DUPLICATE KEY UPDATE site_title = VALUES(site_title), brand_logo = VALUES(brand_logo)`,
    [content.siteTitle, content.brandLogo]
  );
}

async function migrateAppearance(connection, content) {
  const appearance = content.appearance || {};
  await connection.execute(
    `INSERT INTO appearance (id, primary_color, accent_color, background_color) VALUES (1, ?, ?, ?)
     ON DUPLICATE KEY UPDATE primary_color = VALUES(primary_color), accent_color = VALUES(accent_color), background_color = VALUES(background_color)`,
    [appearance.primaryColor || "#06243d", appearance.accentColor || "#d5e159", appearance.backgroundColor || "#f4f7fa"]
  );
}

async function migrateLanguages(connection, content) {
  const languageCodes = getLanguageCodes(content);
  for (let i = 0; i < languageCodes.length; i++) {
    const code = languageCodes[i];
    const isDefault = code === "ar" ? 1 : 0;
    const name = code === "ar" ? "العربية" : (code === "en" ? "English" : code.toUpperCase());
    await connection.execute(
      `INSERT INTO languages (code, name, is_default, display_order, is_active) VALUES (?, ?, ?, ?, 1)
       ON DUPLICATE KEY UPDATE name = VALUES(name), is_default = VALUES(is_default), display_order = VALUES(display_order), is_active = VALUES(is_active)`,
      [code, name, isDefault, i]
    );
  }
}

async function migrateNavigationItems(connection, content) {
  const languageCodes = getLanguageCodes(content);
  for (const languageCode of languageCodes) {
    const localeContent = languageCode === "ar" ? content : content.translations[languageCode];
    if (!localeContent || !Array.isArray(localeContent.navigation)) continue;

    await connection.execute("DELETE FROM navigation_items WHERE language_code = ?", [languageCode]);

    for (let i = 0; i < localeContent.navigation.length; i++) {
      const label = localeContent.navigation[i];
      await connection.execute(
        `INSERT INTO navigation_items (language_code, label, href, display_order, is_active) VALUES (?, ?, ?, ?, 1)`,
        [languageCode, label, `#section-${i}`, i]
      );
    }
  }
}

async function migrateHeroSlides(connection, content) {
  const languageCodes = getLanguageCodes(content);
  for (const languageCode of languageCodes) {
    const localeContent = languageCode === "ar" ? content : content.translations[languageCode];
    if (!localeContent || !Array.isArray(localeContent.heroSlides)) continue;

    await connection.execute("DELETE FROM hero_slides WHERE language_code = ?", [languageCode]);

    for (let i = 0; i < localeContent.heroSlides.length; i++) {
      const slide = localeContent.heroSlides[i];
      await connection.execute(
        `INSERT INTO hero_slides (language_code, title, description, image, primary_label, primary_href, secondary_label, secondary_href, display_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          languageCode,
          slide.title || "",
          slide.description || "",
          slide.image || "",
          slide.primaryLabel || "",
          slide.primaryHref || "",
          slide.secondaryLabel || "",
          slide.secondaryHref || "",
          i
        ]
      );
    }
  }
}

async function migrateSections(connection, content) {
  const languageCodes = getLanguageCodes(content);
  
  for (const languageCode of languageCodes) {
    const localeContent = languageCode === "ar" ? content : content.translations[languageCode];
    if (!localeContent || !Array.isArray(localeContent.sections)) continue;

    await connection.execute("DELETE FROM sections WHERE language_code = ?", [languageCode]);
    await connection.execute("DELETE FROM section_items WHERE section_id IN (SELECT id FROM sections WHERE language_code = ?)", [languageCode]);

    for (let i = 0; i < localeContent.sections.length; i++) {
      const section = localeContent.sections[i];
      
      const [result] = await connection.execute(
        `INSERT INTO sections (language_code, section_type, title, description, subtitle, vision_title, vision, mission_title, mission, image, display_order, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [
          languageCode,
          section.type,
          section.title || "",
          section.description || null,
          section.subtitle || null,
          section.visionTitle || null,
          section.vision || null,
          section.missionTitle || null,
          section.mission || null,
          section.image || null,
          i
        ]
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
            [
              sectionId,
              itemType,
              item.title || "",
              item.description || null,
              item.image || null,
              item.icon || null,
              item.buttonLabel || null,
              j
            ]
          );
        }
      }
    }
  }
}

async function upgradeFooterSchema(connection) {
  const [tables] = await connection.execute("SHOW TABLES LIKE 'footer'");
  if (tables.length === 0) return;

  const [columns] = await connection.execute("SHOW COLUMNS FROM footer LIKE 'id'");
  if (columns.length === 0) return;

  const idColumn = columns[0];
  const isAutoIncrement = idColumn.Extra.includes("auto_increment");
  const isPrimaryKey = idColumn.Key === "PRI";

  const [indexes] = await connection.execute("SHOW INDEX FROM footer WHERE Key_name IN ('idx_footer_language', 'uq_footer_language')");
  const hasOldIndex = indexes.some(i => i.Key_name === 'idx_footer_language');
  const hasUniqueKey = indexes.some(i => i.Key_name === 'uq_footer_language');

  const [fkRows] = await connection.execute(`
    SELECT CONSTRAINT_NAME, TABLE_NAME FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('footer_links', 'social_links')
    AND REFERENCED_TABLE_NAME = 'footer'
  `);
  const hasFooterLinksFK = fkRows.some(fk => fk.TABLE_NAME === 'footer_links');
  const hasSocialLinksFK = fkRows.some(fk => fk.TABLE_NAME === 'social_links');

  if (isAutoIncrement && isPrimaryKey && hasUniqueKey && !hasOldIndex && hasFooterLinksFK && hasSocialLinksFK) {
    console.log("footer table already has new schema");
    return;
  }

  console.log("Upgrading footer table schema...");

  if (!isAutoIncrement || !isPrimaryKey) {
    for (const fk of fkRows) {
      await connection.execute(`ALTER TABLE \`${fk.TABLE_NAME}\` DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
    }
    await connection.execute("ALTER TABLE `footer` DROP PRIMARY KEY");
    await connection.execute("ALTER TABLE `footer` MODIFY COLUMN `id` TINYINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY");
  }

  if (!hasUniqueKey) {
    await connection.execute("ALTER TABLE `footer` ADD UNIQUE KEY `uq_footer_language` (`language_code`)");
  }

  if (hasOldIndex) {
    await connection.execute("ALTER TABLE `footer` DROP INDEX `idx_footer_language`");
  }

  for (const fk of fkRows) {
    await connection.execute(`ALTER TABLE \`${fk.TABLE_NAME}\` DROP FOREIGN KEY \`${fk.CONSTRAINT_NAME}\``);
  }

  const [flFks] = await connection.execute(`
    SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'footer_links'
    AND REFERENCED_TABLE_NAME = 'footer'
  `);
  if (flFks.length === 0) {
    await connection.execute(`
      ALTER TABLE \`footer_links\` 
      ADD CONSTRAINT \`fk_footer_links_footer\` 
      FOREIGN KEY (footer_id) REFERENCES footer(id) ON DELETE CASCADE
    `);
  }

  const [slFks] = await connection.execute(`
    SELECT CONSTRAINT_NAME FROM information_schema.KEY_COLUMN_USAGE
    WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'social_links'
    AND REFERENCED_TABLE_NAME = 'footer'
  `);
  if (slFks.length === 0) {
    await connection.execute(`
      ALTER TABLE \`social_links\` 
      ADD CONSTRAINT \`fk_social_links_footer\` 
      FOREIGN KEY (footer_id) REFERENCES footer(id) ON DELETE CASCADE
    `);
  }

  console.log("footer table schema upgraded successfully");
}

async function migrateFooter(connection, content) {
  const languageCodes = getLanguageCodes(content);
  
  for (const languageCode of languageCodes) {
    const localeContent = languageCode === "ar" ? content : content.translations[languageCode];
    if (!localeContent || !localeContent.footer) continue;
    
    const footer = localeContent.footer;
    
    await connection.execute("DELETE FROM footer WHERE language_code = ?", [languageCode]);
    await connection.execute("DELETE FROM footer_links WHERE footer_id IN (SELECT id FROM footer WHERE language_code = ?)", [languageCode]);
    await connection.execute("DELETE FROM social_links WHERE footer_id IN (SELECT id FROM footer WHERE language_code = ?)", [languageCode]);
    
    const [footerResult] = await connection.execute(
      `INSERT INTO footer (language_code, tagline, copyright, brand) VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE tagline = VALUES(tagline), copyright = VALUES(copyright), brand = VALUES(brand)`,
      [languageCode, footer.tagline || "", footer.copyright || "جميع الحقوق محفوظة © 2026", footer.brand || "مدار تك"]
    );
    
    const footerId = footerResult.insertId || (await connection.execute("SELECT id FROM footer WHERE language_code = ?", [languageCode]))[0][0].id;
    
    if (footer.links && Array.isArray(footer.links)) {
      for (let i = 0; i < footer.links.length; i++) {
        const link = footer.links[i];
        await connection.execute(
          `INSERT INTO footer_links (footer_id, label, href, icon, display_order, is_active) VALUES (?, ?, ?, ?, ?, 1)`,
          [footerId, link.label || "", link.href || "", link.icon || "fa-solid fa-link", i]
        );
      }
    }
    
    if (footer.socialLinks && Array.isArray(footer.socialLinks)) {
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

async function verifyMigration(connection, sourceContent) {
  console.log("Verifying migration...");
  
  const languageCodes = getLanguageCodes(sourceContent);
  
  for (const languageCode of languageCodes) {
    const localeContent = languageCode === "ar" ? sourceContent : sourceContent.translations[languageCode];
    
    const [siteInfo] = await connection.execute("SELECT site_title, brand_logo FROM site_info WHERE id = 1");
    assert(siteInfo.length === 1, "site_info missing");
    assert.equal(siteInfo[0].site_title, sourceContent.siteTitle, "site_title mismatch");
    assert.equal(siteInfo[0].brand_logo, sourceContent.brandLogo, "brand_logo mismatch");
    
    const [appearance] = await connection.execute("SELECT primary_color, accent_color, background_color FROM appearance WHERE id = 1");
    assert(appearance.length === 1, "appearance missing");
    assert.equal(appearance[0].primary_color, localeContent.appearance?.primaryColor || "#06243d", "primary_color mismatch");
    assert.equal(appearance[0].accent_color, localeContent.appearance?.accentColor || "#d5e159", "accent_color mismatch");
    assert.equal(appearance[0].background_color, localeContent.appearance?.backgroundColor || "#f4f7fa", "background_color mismatch");
    
    const [navItems] = await connection.execute("SELECT label FROM navigation_items WHERE language_code = ? ORDER BY display_order", [languageCode]);
    assert.equal(navItems.length, localeContent.navigation?.length || 0, `navigation count mismatch for ${languageCode}`);
    for (let i = 0; i < (localeContent.navigation?.length || 0); i++) {
      assert.equal(navItems[i].label, localeContent.navigation[i], `navigation[${i}] mismatch for ${languageCode}`);
    }
    
    const [heroSlides] = await connection.execute("SELECT title, description, image, primary_label, primary_href, secondary_label, secondary_href FROM hero_slides WHERE language_code = ? ORDER BY display_order", [languageCode]);
    assert.equal(heroSlides.length, localeContent.heroSlides?.length || 0, `heroSlides count mismatch for ${languageCode}`);
    for (let i = 0; i < (localeContent.heroSlides?.length || 0); i++) {
      const expected = localeContent.heroSlides[i];
      const actual = heroSlides[i];
      assert.equal(actual.title, expected.title || "", `heroSlides[${i}].title mismatch`);
      assert.equal(actual.description, expected.description || "", `heroSlides[${i}].description mismatch`);
      assert.equal(actual.image, expected.image || "", `heroSlides[${i}].image mismatch`);
      assert.equal(actual.primary_label, expected.primaryLabel || "", `heroSlides[${i}].primaryLabel mismatch`);
      assert.equal(actual.primary_href, expected.primaryHref || "", `heroSlides[${i}].primaryHref mismatch`);
      assert.equal(actual.secondary_label, expected.secondaryLabel || "", `heroSlides[${i}].secondaryLabel mismatch`);
      assert.equal(actual.secondary_href, expected.secondaryHref || "", `heroSlides[${i}].secondaryHref mismatch`);
    }
    
    const [sections] = await connection.execute("SELECT id, section_type, title, description, subtitle, vision_title, vision, mission_title, mission, image FROM sections WHERE language_code = ? ORDER BY display_order", [languageCode]);
    assert.equal(sections.length, localeContent.sections?.length || 0, `sections count mismatch for ${languageCode}`);
    for (let i = 0; i < (localeContent.sections?.length || 0); i++) {
      const expected = localeContent.sections[i];
      const actual = sections[i];
      assert.equal(actual.section_type, expected.type, `sections[${i}].type mismatch`);
      assert.equal(actual.title, expected.title || "", `sections[${i}].title mismatch`);
      assert.equal(actual.description, expected.description || null, `sections[${i}].description mismatch`);
      assert.equal(actual.subtitle, expected.subtitle || null, `sections[${i}].subtitle mismatch`);
      assert.equal(actual.vision_title, expected.visionTitle || null, `sections[${i}].visionTitle mismatch`);
      assert.equal(actual.vision, expected.vision || null, `sections[${i}].vision mismatch`);
      assert.equal(actual.mission_title, expected.missionTitle || null, `sections[${i}].missionTitle mismatch`);
      assert.equal(actual.mission, expected.mission || null, `sections[${i}].mission mismatch`);
      assert.equal(actual.image, expected.image || null, `sections[${i}].image mismatch`);
      
      const [items] = await connection.execute("SELECT item_type, title, description, image, icon, button_label FROM section_items WHERE section_id = ? ORDER BY display_order", [actual.id]);
      const expectedItems = expected.items || [];
      assert.equal(items.length, expectedItems.length, `sections[${i}].items count mismatch`);
      for (let j = 0; j < expectedItems.length; j++) {
        const exp = expectedItems[j];
        const act = items[j];
        const expectedType = expected.type === "services" ? "service" : expected.type === "programs" ? "program" : "feature";
        assert.equal(act.item_type, expectedType, `sections[${i}].items[${j}].type mismatch`);
        assert.equal(act.title, exp.title || "", `sections[${i}].items[${j}].title mismatch`);
        assert.equal(act.description, exp.description || null, `sections[${i}].items[${j}].description mismatch`);
        assert.equal(act.image, exp.image || null, `sections[${i}].items[${j}].image mismatch`);
        assert.equal(act.icon, exp.icon || null, `sections[${i}].items[${j}].icon mismatch`);
        assert.equal(act.button_label, exp.buttonLabel || null, `sections[${i}].items[${j}].buttonLabel mismatch`);
      }
    }
    
    const [footer] = await connection.execute("SELECT id, tagline, copyright, brand FROM footer WHERE language_code = ?", [languageCode]);
    assert.equal(footer.length, 1, `footer missing for ${languageCode}`);
    const footerId = footer[0].id;
    assert.equal(footer[0].tagline, localeContent.footer?.tagline || "", `footer.tagline mismatch`);
    assert.equal(footer[0].copyright, localeContent.footer?.copyright || "جميع الحقوق محفوظة © 2026", `footer.copyright mismatch`);
    assert.equal(footer[0].brand, localeContent.footer?.brand || "مدار تك", `footer.brand mismatch`);
    
    const [footerLinks] = await connection.execute("SELECT label, href, icon FROM footer_links WHERE footer_id = ? ORDER BY display_order", [footerId]);
    assert.equal(footerLinks.length, localeContent.footer?.links?.length || 0, `footer_links count mismatch`);
    for (let i = 0; i < (localeContent.footer?.links?.length || 0); i++) {
      const exp = localeContent.footer.links[i];
      const act = footerLinks[i];
      assert.equal(act.label, exp.label || "", `footer_links[${i}].label mismatch`);
      assert.equal(act.href, exp.href || "", `footer_links[${i}].href mismatch`);
      assert.equal(act.icon, exp.icon || "fa-solid fa-link", `footer_links[${i}].icon mismatch`);
    }
    
    const [socialLinks] = await connection.execute("SELECT label, href, icon FROM social_links WHERE footer_id = ? ORDER BY display_order", [footerId]);
    assert.equal(socialLinks.length, localeContent.footer?.socialLinks?.length || 0, `social_links count mismatch`);
    for (let i = 0; i < (localeContent.footer?.socialLinks?.length || 0); i++) {
      const exp = localeContent.footer.socialLinks[i];
      const act = socialLinks[i];
      assert.equal(act.label, exp.label || "", `social_links[${i}].label mismatch`);
      assert.equal(act.href, exp.href || "", `social_links[${i}].href mismatch`);
      assert.equal(act.icon, exp.icon || "fa-solid fa-link", `social_links[${i}].icon mismatch`);
    }
  }
  
  console.log("Migration verification passed.");
}

async function migrate() {
  const { content: sourceContent, source, hash: sourceHash } = await getSourceContent();
  
  const completedMigration = await database.getMigration(MIGRATION_KEY);
  
  const upgradeConn = await database.getConnection();
  try {
    await upgradeFooterSchema(upgradeConn);
  } finally {
    upgradeConn.release();
  }
  
  if (completedMigration) {
    console.log("Migration already completed. Verifying current state...");
    const connection = await database.getConnection();
    try {
      await verifyMigration(connection, sourceContent);
      const verifiedImages = await verifyMedia();
      console.log(`Migration verified; ${verifiedImages} images checked.`);
      return;
    } finally {
      connection.release();
    }
  }
  
  const connection = await database.getConnection();
  try {
    await connection.beginTransaction();
    
    console.log("Migrating site_info...");
    await migrateSiteInfo(connection, sourceContent);
    
    console.log("Migrating appearance...");
    await migrateAppearance(connection, sourceContent);
    
    console.log("Migrating languages...");
    await migrateLanguages(connection, sourceContent);
    
    console.log("Migrating navigation_items...");
    await migrateNavigationItems(connection, sourceContent);
    
    console.log("Migrating hero_slides...");
    await migrateHeroSlides(connection, sourceContent);
    
    console.log("Migrating sections and section_items...");
    await migrateSections(connection, sourceContent);
    
    console.log("Migrating footer, footer_links, social_links...");
    await migrateFooter(connection, sourceContent);
    
    await connection.execute(
      `INSERT INTO site_content_legacy (id, content) VALUES (1, ?)
       ON DUPLICATE KEY UPDATE content = VALUES(content), migrated_at = CURRENT_TIMESTAMP`,
      [JSON.stringify(sourceContent)]
    );
    
    await verifyMigration(connection, sourceContent);
    
    await database.recordMigration(MIGRATION_KEY, sourceHash);
    
    await connection.commit();
    
    const verifiedImages = await verifyMedia();
    console.log(`Migration completed successfully. ${verifiedImages} images verified.`);
    console.log(`Source: ${source}, Content hash: ${sourceHash}`);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

migrate().catch((error) => {
  console.error("Site content migration failed:", error);
  process.exitCode = 1;
}).finally(async () => {
  try {
    await database.closeDatabase();
  } catch (error) {
    console.error("Failed to close the MySQL connection pool.", error);
    process.exitCode = 1;
  }
});