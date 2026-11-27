-- Normalized relational schema for Madar Tech website content
-- This replaces the single JSON blob with dedicated tables

-- ============================================
-- Site Information (global settings)
-- ============================================
CREATE TABLE IF NOT EXISTS site_info (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  site_title VARCHAR(255) NOT NULL DEFAULT 'Madar Tech',
  brand_logo VARCHAR(512) NOT NULL DEFAULT 'assets/images/Artboard 1.png',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Appearance / Theme Settings
-- ============================================
CREATE TABLE IF NOT EXISTS appearance (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  primary_color CHAR(7) NOT NULL DEFAULT '#06243d',
  accent_color CHAR(7) NOT NULL DEFAULT '#d5e159',
  background_color CHAR(7) NOT NULL DEFAULT '#f4f7fa',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Languages
-- ============================================
CREATE TABLE IF NOT EXISTS languages (
  code CHAR(5) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  name VARCHAR(50) NOT NULL,
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  display_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Navigation Items
-- ============================================
CREATE TABLE IF NOT EXISTS navigation_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  language_code CHAR(5) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  label VARCHAR(120) NOT NULL,
  href VARCHAR(255) NOT NULL,
  display_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_navigation_language_order (language_code, display_order),
  CONSTRAINT fk_navigation_language
    FOREIGN KEY (language_code) REFERENCES languages (code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Hero Slides
-- ============================================
CREATE TABLE IF NOT EXISTS hero_slides (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  language_code CHAR(5) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  image VARCHAR(512) NOT NULL,
  primary_label VARCHAR(120) NOT NULL,
  primary_href VARCHAR(255) NOT NULL,
  secondary_label VARCHAR(120) NOT NULL,
  secondary_href VARCHAR(255) NOT NULL,
  display_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_hero_language_order (language_code, display_order),
  CONSTRAINT fk_hero_language
    FOREIGN KEY (language_code) REFERENCES languages (code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Sections (main page sections)
-- ============================================
CREATE TABLE IF NOT EXISTS sections (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  language_code CHAR(5) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  section_type ENUM('about', 'services', 'programs', 'why', 'contact', 'custom') NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  subtitle TEXT NULL,
  vision_title VARCHAR(255) NULL,
  vision TEXT NULL,
  mission_title VARCHAR(255) NULL,
  mission TEXT NULL,
  image VARCHAR(512) NULL,
  display_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_sections_language_order (language_code, display_order),
  CONSTRAINT fk_sections_language
    FOREIGN KEY (language_code) REFERENCES languages (code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Section Items (services, programs, why features)
-- ============================================
CREATE TABLE IF NOT EXISTS section_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  section_id BIGINT UNSIGNED NOT NULL,
  item_type ENUM('service', 'program', 'feature') NOT NULL,
  title VARCHAR(255) NOT NULL,
  description TEXT NULL,
  image VARCHAR(512) NULL,
  icon VARCHAR(120) NULL,
  button_label VARCHAR(120) NULL,
  display_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_section_items_section_order (section_id, display_order),
  CONSTRAINT fk_section_items_section
    FOREIGN KEY (section_id) REFERENCES sections (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Footer
-- ============================================
CREATE TABLE IF NOT EXISTS footer (
  id TINYINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  language_code CHAR(5) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  tagline TEXT NOT NULL,
  copyright VARCHAR(255) NOT NULL DEFAULT 'جميع الحقوق محفوظة © 2026',
  brand VARCHAR(120) NOT NULL DEFAULT 'مدار تك',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_footer_language (language_code),
  CONSTRAINT fk_footer_language
    FOREIGN KEY (language_code) REFERENCES languages (code) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Footer Links
-- ============================================
CREATE TABLE IF NOT EXISTS footer_links (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  footer_id TINYINT UNSIGNED NOT NULL,
  label VARCHAR(120) NOT NULL,
  href VARCHAR(255) NOT NULL,
  icon VARCHAR(120) NOT NULL DEFAULT 'fa-solid fa-link',
  display_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_footer_links_footer_order (footer_id, display_order),
  CONSTRAINT fk_footer_links_footer
    FOREIGN KEY (footer_id) REFERENCES footer (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Social Links
-- ============================================
CREATE TABLE IF NOT EXISTS social_links (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  footer_id TINYINT UNSIGNED NOT NULL,
  label VARCHAR(120) NOT NULL,
  href VARCHAR(255) NOT NULL,
  icon VARCHAR(120) NOT NULL DEFAULT 'fa-solid fa-link',
  display_order TINYINT UNSIGNED NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_social_links_footer_order (footer_id, display_order),
  CONSTRAINT fk_social_links_footer
    FOREIGN KEY (footer_id) REFERENCES footer (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Media (existing, with minor updates)
-- ============================================
CREATE TABLE IF NOT EXISTS site_media (
  media_path VARCHAR(512) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL PRIMARY KEY,
  file_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  image_data LONGBLOB NOT NULL,
  file_size INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Site Migrations (existing)
-- ============================================
CREATE TABLE IF NOT EXISTS site_migrations (
  migration_key VARCHAR(100) NOT NULL PRIMARY KEY,
  source_sha256 CHAR(64) CHARACTER SET ascii NOT NULL,
  completed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Users (existing)
-- ============================================
CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  display_name VARCHAR(120) NOT NULL,
  email VARCHAR(254) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL,
  password_hash VARCHAR(255) NULL,
  role ENUM('admin', 'editor') NOT NULL DEFAULT 'editor',
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Dashboard Sessions (existing, renamed from sessions)
-- ============================================
CREATE TABLE IF NOT EXISTS dashboard_sessions (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_dashboard_sessions_user_id (user_id),
  KEY idx_dashboard_sessions_expiry (expires_at),
  CONSTRAINT fk_dashboard_sessions_user
    FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================
-- Legacy site_content table (kept for migration verification)
-- ============================================
CREATE TABLE IF NOT EXISTS site_content_legacy (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  content JSON NOT NULL,
  migrated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;