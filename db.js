const path = require('path');
const bcrypt = require('bcrypt');
const fs = require('fs');

const databaseUrl = process.env.DATABASE_URL;
const isPostgres = Boolean(databaseUrl);

let db;

const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@triloki.in';
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const DEFAULT_CHARDHAM_GALLERY = 'new/yamontri.jpeg|new/gangotri.jpeg|new/kedarnath.jpeg|new/badrinath.jpeg';
const DEFAULT_AULI_GALLERY = 'auli-snow.jpg|charter-hero.jpg|about-team.jpg|dodham-heli.jpg';

if (isPostgres) {
    const { Pool } = require('pg');
    const pool = new Pool({
        connectionString: databaseUrl,
        ssl: databaseUrl.includes('localhost') ? false : { rejectUnauthorized: false }
    });

    function toPgSql(sql) {
        let index = 0;
        return sql.replace(/\?/g, () => `$${++index}`);
    }

    async function initPostgres() {
        await pool.query(`CREATE TABLE IF NOT EXISTS TourPackages (
            id SERIAL PRIMARY KEY,
            title TEXT NOT NULL,
            cover_image TEXT,
            transport_badge TEXT,
            duration TEXT,
            route TEXT,
            price TEXT,
            inclusions TEXT,
            itinerary_details TEXT,
            category TEXT,
            exclusions TEXT,
            important_notes TEXT,
            gallery_images TEXT
        )`);

        await pool.query(`ALTER TABLE TourPackages ADD COLUMN IF NOT EXISTS gallery_images TEXT`);

        await pool.query(`CREATE TABLE IF NOT EXISTS Settings (
            id SERIAL PRIMARY KEY,
            hero_heading TEXT,
            phone TEXT,
            email TEXT,
            location TEXT
        )`);

        await pool.query(`CREATE TABLE IF NOT EXISTS Admins (
            id SERIAL PRIMARY KEY,
            email TEXT UNIQUE,
            password_hash TEXT
        )`);

        await pool.query(`CREATE TABLE IF NOT EXISTS Inquiries (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            email TEXT,
            package_interest TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`);

        const adminRes = await pool.query('SELECT id FROM Admins WHERE email = $1', [DEFAULT_ADMIN_EMAIL]);
        if (adminRes.rows.length === 0) {
            const hash = bcrypt.hashSync(DEFAULT_ADMIN_PASSWORD, 10);
            await pool.query('INSERT INTO Admins (email, password_hash) VALUES ($1, $2)', [DEFAULT_ADMIN_EMAIL, hash]);
        }

        const settingsRes = await pool.query('SELECT id FROM Settings WHERE id = 1');
        if (settingsRes.rows.length === 0) {
            await pool.query(
                'INSERT INTO Settings (hero_heading, phone, email, location) VALUES ($1, $2, $3, $4)',
                [
                    'Experience the Divine: Premium Char Dham Yatra by Helicopter & Road',
                    '+91 8445214371',
                    'support@trilokigroup.in',
                    'Uchapul near Railway Bridge Arya Nagar Haridwar'
                ]
            );
        }

        const pkgCount = await pool.query('SELECT COUNT(*)::int AS cnt FROM TourPackages');
        if (pkgCount.rows[0].cnt === 0) {
            const seedPackages = [
                ['Do Dham by Helicopter', 'dodham-heli.jpg', 'Helicopter', '3 Nights / 4 Days', 'Dehradun to Dehradun', '1,35,000', 'VIP Darshan|5-Star Stays|All Meals|Shuttle Transfers', 'Day 1: Arrival at Dehradun\nDay 2: Kedarnath VIP Darshan\nDay 3: Badrinath VIP Darshan\nDay 4: Return to Dehradun', 'Premium Heli', 'GST (5%) is applicable extra.|Any personal expenses', 'MUST CARRY: Authentic Government ID Card.|Subject to weather conditions.', DEFAULT_CHARDHAM_GALLERY],
                ['Do Dham Same Day (Express)', 'dodham-heli-sameday.jpg', 'Helicopter', 'Same Day Return', 'Dehradun to Dehradun', '1,25,000', 'VIP Darshan|Same Day Return|Ground Handling', 'Day 1: Morning Departure from Dehradun, Kedarnath & Badrinath VIP Darshan, Evening Return', 'Premium Heli', 'GST (5%) is applicable extra.|Any personal expenses', 'MUST CARRY: Authentic Government ID Card.|Subject to weather conditions.', DEFAULT_CHARDHAM_GALLERY],
                ['Complete Char Dham Yatra', 'chardham-heli.jpg', 'Helicopter', '5 Nights / 6 Days', 'Dehradun to Dehradun', '2,35,000', 'All 4 Dhams VIP Darshan|Luxury Stays|All Meals|Palki/Pony at Yamunotri', 'Day 1: Dehradun Arrival\nDay 2: Yamunotri\nDay 3: Gangotri\nDay 4: Kedarnath\nDay 5: Badrinath\nDay 6: Return to Dehradun', 'Premium Heli', 'GST (5%) is applicable extra.|Any personal expenses', 'MUST CARRY: Authentic Government ID Card.|Subject to weather conditions.', DEFAULT_CHARDHAM_GALLERY],
                ['Char Dham Yatra (Deluxe)', 'chardham-deluxe.jpg', 'Road', '10 Nights / 11 Days', 'Haridwar to Haridwar', '35,500', 'Deluxe Hotels|Breakfast & Dinner|AC Transport|Sightseeing', 'Day 1: Haridwar to Barkot\nDay 2: Yamunotri Darshan\nDay 3: Uttarkashi\nDay 4: Gangotri\nDay 5-6: Kedarnath\nDay 7-8: Badrinath\nDay 9-11: Return to Haridwar', 'Mixed', 'GST (5%) is applicable extra.|Any personal expenses', 'MUST CARRY: Authentic Government ID Card.', DEFAULT_CHARDHAM_GALLERY],
                ['Char Dham Luxury', 'chardham-luxury.jpg', 'Road+Heli', '9 Nights / 10 Days', 'Haridwar to Haridwar', '75,000', 'Luxury Resorts|Kedarnath Helicopter Shuttle|All Meals|Private SUV', 'Day 1-10: Luxury Char Dham Yatra with Kedarnath Helicopter Shuttle', 'Mixed', 'GST (5%) is applicable extra.|Any personal expenses', 'MUST CARRY: Authentic Government ID Card.', DEFAULT_CHARDHAM_GALLERY],
                ['Auli Snow & Himalayan Retreat', 'auli-snow.jpg', 'Road', '3 Nights / 4 Days', 'Haridwar to Auli', '10,999', 'Deluxe Mountain Stay|Breakfast & Dinner|Haridwar/Rishikesh Pickup & Drop|Auli Sightseeing & Joshimath Transfers', 'Day 1: Haridwar / Rishikesh to Joshimath\nDay 2: Joshimath to Auli Sightseeing\nDay 3: Auli Leisure & Narsingh Temple Visit\nDay 4: Joshimath to Haridwar / Rishikesh Drop', 'Mixed', 'GST (5%) is applicable extra.|Auli Ropeway / Gondola & Ski equipment charges|Any personal expenses', 'MUST CARRY: Authentic Government ID Card.|Carry warm woollen clothing.', DEFAULT_AULI_GALLERY]
            ];
            for (const p of seedPackages) {
                await pool.query(
                    `INSERT INTO TourPackages (title, cover_image, transport_badge, duration, route, price, inclusions, itinerary_details, category, exclusions, important_notes, gallery_images)
                     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
                    p
                );
            }
        }
    }

    const ready = initPostgres().catch(err => console.error('Postgres init error:', err));

    db = {
        isPostgres: true,
        get(sql, params, cb) {
            if (typeof params === 'function') { cb = params; params = []; }
            ready.then(() => pool.query(toPgSql(sql), params))
                .then(res => cb && cb(null, res.rows[0]))
                .catch(err => cb && cb(err));
        },
        all(sql, params, cb) {
            if (typeof params === 'function') { cb = params; params = []; }
            ready.then(() => pool.query(toPgSql(sql), params))
                .then(res => cb && cb(null, res.rows))
                .catch(err => cb && cb(err));
        },
        run(sql, params, cb) {
            if (typeof params === 'function') { cb = params; params = []; }
            let pgSql = toPgSql(sql);
            const isInsert = /^\s*INSERT\s+/i.test(pgSql) && !/\bRETURNING\b/i.test(pgSql);
            if (isInsert) pgSql += ' RETURNING id';
            ready.then(() => pool.query(pgSql, params))
                .then(res => cb && cb.call({ lastID: res.rows?.[0]?.id, changes: res.rowCount }, null))
                .catch(err => cb && cb(err));
        }
    };
} else {
    const sqlite3 = require('sqlite3').verbose();
    const isVercel = process.env.VERCEL === '1';
    const dbPath = isVercel ? '/tmp/database.sqlite' : path.resolve(__dirname, 'database.sqlite');

    if (isVercel) {
        const srcDb = path.resolve(__dirname, 'database.sqlite');
        if (fs.existsSync(srcDb) && !fs.existsSync(dbPath)) {
            fs.copyFileSync(srcDb, dbPath);
        }
    }

    db = new sqlite3.Database(dbPath);
    db.isPostgres = false;

    db.serialize(() => {
        db.run(`CREATE TABLE IF NOT EXISTS TourPackages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            cover_image TEXT,
            transport_badge TEXT,
            duration TEXT,
            route TEXT,
            price TEXT,
            inclusions TEXT,
            itinerary_details TEXT,
            category TEXT,
            exclusions TEXT,
            important_notes TEXT,
            gallery_images TEXT
        )`);

        // Add gallery_images column for existing SQLite databases
        db.run(`ALTER TABLE TourPackages ADD COLUMN gallery_images TEXT`, () => {});

        db.run(`UPDATE TourPackages SET gallery_images = ? WHERE gallery_images IS NULL AND LOWER(title) LIKE '%auli%'`, [DEFAULT_AULI_GALLERY]);
        db.run(`UPDATE TourPackages SET gallery_images = ? WHERE gallery_images IS NULL`, [DEFAULT_CHARDHAM_GALLERY]);

        db.run(`CREATE TABLE IF NOT EXISTS Settings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            hero_heading TEXT,
            phone TEXT,
            email TEXT,
            location TEXT
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS Admins (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE,
            password_hash TEXT
        )`);

        db.run(`CREATE TABLE IF NOT EXISTS Inquiries (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT NOT NULL,
            email TEXT,
            package_interest TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`);

        db.get("SELECT * FROM Admins WHERE email = ?", [DEFAULT_ADMIN_EMAIL], (err, row) => {
            if (!err && !row) {
                const hash = bcrypt.hashSync(DEFAULT_ADMIN_PASSWORD, 10);
                db.run("INSERT INTO Admins (email, password_hash) VALUES (?, ?)", [DEFAULT_ADMIN_EMAIL, hash]);
            }
        });

        db.get("SELECT * FROM Settings WHERE id = 1", (err, row) => {
            if (!err && !row) {
                db.run(`INSERT INTO Settings (hero_heading, phone, email, location) 
                        VALUES (?, ?, ?, ?)`,
                    [
                        'Experience the Divine: Premium Char Dham Yatra by Helicopter & Road',
                        '+91 8445214371',
                        'support@trilokigroup.in',
                        'Uchapul near Railway Bridge Arya Nagar Haridwar'
                    ]
                );
            }
        });
    });
}

module.exports = db;
