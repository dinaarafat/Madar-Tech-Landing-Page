# Madar Tech Landing Page and CMS

Arabic and English Madar Tech landing page with a local content-management dashboard.

## Run the site and dashboard

Install Node.js 18 or newer and MySQL 8 or newer. From the project directory, install the dashboard dependency:

```powershell
npm.cmd --prefix dashboard install
```

Create a local MySQL configuration file from the example, then edit `dashboard/db/.env` with a MySQL account that can create databases and tables. Set `DASHBOARD_ADMIN_PASSWORD` to a unique password between 12 and 128 characters; keep both database and admin credentials local because `.env` is ignored by Git.

```powershell
Copy-Item .\dashboard\db\.env.example .\dashboard\db\.env
```

Import and verify the existing JSON content and images before starting the site:

```powershell
npm.cmd --prefix dashboard run migrate
```

The migration compares stored content and image bytes with the original files. Only after every comparison succeeds does it archive `site-content.json` inside `dashboard/db/`; if migration fails, the original JSON stays in place. The archive is not used by the running site or dashboard.

Start the site and dashboard:

```powershell
node dashboard/server.js
```

Open the landing page at `http://127.0.0.1:4173/` and the dashboard at `http://127.0.0.1:4173/dashboard/`. The server binds to loopback only. Dashboard editing requires an account and uses an HttpOnly session cookie.

The server creates the configured database and tables in `dashboard/db/schema.sql`. On first startup it creates the active administrator using `DASHBOARD_ADMIN_EMAIL` (default: `admin@madartech.local`) and `DASHBOARD_ADMIN_PASSWORD`. Two demo editor accounts are seeded as pending, without passwords; an administrator can activate them by setting a password and changing their status in Users. Only administrators can manage users, and the final active administrator cannot be disabled or deleted.

The migration command imports the complete content before the server starts; subsequent content edits, settings, image uploads, and user accounts are saved in MySQL.

## Content and media

- The complete Arabic content, English translations, page sections, services, training programs, appearance settings, and image references are stored together in the MySQL `site_content` JSON document.
- Image binaries are stored in the MySQL `site_media` table and are served from the database. The files in `assets/images/` remain available as static fallbacks.
- The root content is Arabic; other languages live under `translations` (English is included). Use the globe icon to choose a language and the sun/moon icon to switch themes. The theme follows the device preference until changed and is then saved in the browser.
- The dashboard language selector switches the editor and interface between Arabic and English.
- The light/dark theme and language selection are saved in the browser.
- Colors are shared across languages. To add a language, add another locale entry under `translations` with the same content structure.
- The dashboard previews drafts in the browser and publishes them to MySQL.
- Uploaded images are stored in MySQL; their `assets/images/...` paths remain compatible with existing page content.
- The landing page reads the published content from MySQL through the local server. Its original HTML and styles remain the fallback when opened directly without the server.
