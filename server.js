const express = require('express');
const session = require('express-session');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const isVercel = process.env.VERCEL === '1';

const DEFAULT_SETTINGS = {
    hero_heading: 'Experience the Divine: Premium Char Dham Yatra by Helicopter & Road',
    phone: '+91 8445214371',
    email: 'support@trilokigroup.in',
    location: 'Uchapul near Railway Bridge Arya Nagar Haridwar'
};

// Setup Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Serve only public assets and specific client files (never expose database.sqlite or server code)
app.use('/assets', express.static(path.join(__dirname, 'assets')));
if (isVercel) {
    const tmpUploadsDir = '/tmp/uploads';
    fs.mkdirSync(tmpUploadsDir, { recursive: true });
    app.use('/assets', express.static(tmpUploadsDir));
}
['/style.css', '/premium.css', '/mobile-patch.css', '/script.js'].forEach(fileRoute => {
    app.get(fileRoute, (req, res) => {
        res.sendFile(path.join(__dirname, fileRoute.slice(1)));
    });
});

app.use(session({
    secret: process.env.SESSION_SECRET || 'triloki_secret_key_2026',
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 1000 * 60 * 60 * 24, // 24 hours
        httpOnly: true,
        sameSite: 'lax'
    }
}));

// Configure Multer for Image Uploads
const uploadDir = isVercel ? '/tmp/uploads' : path.join(__dirname, 'assets');
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        fs.mkdirSync(uploadDir, { recursive: true });
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype && file.mimetype.startsWith('image/')) {
            return cb(null, true);
        }
        cb(new Error('Only image files are allowed'));
    }
});

// Shared DB & Asset Helpers
function getSettings(cb) {
    db.get('SELECT * FROM Settings WHERE id = 1', (err, row) => {
        if (err) console.error('Error loading settings:', err);
        cb(row || DEFAULT_SETTINGS);
    });
}

function getPackages(cb) {
    db.all('SELECT * FROM TourPackages', (err, rows) => {
        if (err) console.error('Error loading packages:', err);
        cb(rows || []);
    });
}

function getReviews() {
    const reviews = { videos: [], images: [] };
    try {
        const files = fs.readdirSync(path.join(__dirname, 'assets'));
        reviews.videos = files.filter(f => f.startsWith('review_vid_')).sort();
        reviews.images = files.filter(f => f.startsWith('review_img_')).sort();
    } catch (e) {
        console.error('Error reading assets for reviews:', e);
    }
    return reviews;
}

// Auth Middleware
function isAuthenticated(req, res, next) {
    if (req.session.adminId) {
        return next();
    }
    res.redirect('/admin/login');
}

// -----------------------------------------
// PUBLIC ROUTES
// -----------------------------------------

app.get('/', (req, res) => {
    getSettings(settings => {
        getPackages(packages => {
            const reviews = getReviews();
            res.render('index', { settings, packages, reviews });
        });
    });
});



app.post('/api/inquiry', (req, res) => {
    const body = req.body || {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const pkgInterest = typeof body.package === 'string' ? body.package.trim() : '';

    if (!name || !phone) {
        return res.status(400).json({ success: false, error: 'Name and phone number are required.' });
    }

    db.run('INSERT INTO Inquiries (name, phone, email, package_interest) VALUES (?, ?, ?, ?)',
        [name, phone, email, pkgInterest],
        async function(err) {
            if (err) {
                console.error('Inquiry insert error:', err);
                return res.status(500).json({ success: false, error: 'Database error' });
            }

            // Send email notification using Formsubmit API with ALREADY ACTIVATED domain
            try {
                await fetch("https://formsubmit.co/ajax/hospitality.triloki@gmail.com", {
                    method: "POST",
                    headers: { 
                        'Content-Type': 'application/json',
                        'Accept': 'application/json',
                        'Origin': 'https://trilokidivinejourney.com',
                        'Referer': 'https://trilokidivinejourney.com/'
                    },
                    body: JSON.stringify({
                        _subject: "New Website Inquiry: " + name,
                        Name: name,
                        Phone: phone,
                        Email: email || 'Not Provided',
                        Package: pkgInterest || 'Not Selected'
                    })
                });
            } catch (e) {
                console.error("Email notification failed", e);
            }

            res.json({ success: true, message: 'Inquiry saved successfully!' });
        }
    );
});

app.get('/charter-services', (req, res) => {
    getSettings(settings => {
        res.render('charter', { settings });
    });
});

app.get('/chardham', (req, res) => {
    getSettings(settings => {
        getPackages(packages => {
            res.render('chardham', { settings, packages });
        });
    });
});

app.get('/testimonials', (req, res) => {
    getSettings(settings => {
        const reviews = getReviews();
        getPackages(packages => {
            res.render('testimonials', { settings, reviews, packages });
        });
    });
});

app.get('/about', (req, res) => {
    getSettings(settings => {
        getPackages(packages => {
            res.render('about', { settings, packages });
        });
    });
});

app.get('/package/:id', (req, res) => {
    const pkgId = req.params.id;
    getSettings(settings => {
        db.get('SELECT * FROM TourPackages WHERE id = ?', [pkgId], (err, pkg) => {
            if (err) {
                console.error('Error loading package:', err);
                return res.status(500).send('Database error');
            }
            if (!pkg) return res.status(404).send('Package not found');
            getPackages(packages => {
                res.render('package-detail', { settings, pkg, packages });
            });
        });
    });
});

app.get('/robots.txt', (req, res) => {
    res.type('text/plain');
    res.send(`User-agent: *\nAllow: /\nSitemap: https://trilokigroup.in/sitemap.xml`);
});

app.get('/sitemap.xml', (req, res) => {
    db.all('SELECT id FROM TourPackages', (err, packages) => {
        if (err) console.error('Sitemap DB error:', err);
        const staticPages = [
            { path: '/', changefreq: 'daily', priority: '1.0' },
            { path: '/charter-services', changefreq: 'weekly', priority: '0.8' },
            { path: '/chardham', changefreq: 'weekly', priority: '0.8' },
            { path: '/testimonials', changefreq: 'weekly', priority: '0.7' },
            { path: '/about', changefreq: 'monthly', priority: '0.7' }
        ];
        let urls = staticPages
            .map(p => `<url><loc>https://trilokigroup.in${p.path}</loc><changefreq>${p.changefreq}</changefreq><priority>${p.priority}</priority></url>`)
            .join('');
        if (packages) {
            packages.forEach(pkg => {
                urls += `<url><loc>https://trilokigroup.in/package/${pkg.id}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`;
            });
        }
        const sitemap = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`;
        res.header('Content-Type', 'application/xml');
        res.send(sitemap);
    });
});

// -----------------------------------------
// ADMIN AUTH ROUTES
// -----------------------------------------

app.get('/admin/login', (req, res) => {
    if (req.session.adminId) return res.redirect('/admin');
    res.render('admin-login', { error: null });
});

app.post('/admin/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
        return res.render('admin-login', { error: 'Email and password are required' });
    }
    db.get('SELECT * FROM Admins WHERE email = ?', [email], (err, admin) => {
        if (err) {
            console.error('Admin login error:', err);
            return res.render('admin-login', { error: 'Database error. Please try again.' });
        }
        if (!admin) return res.render('admin-login', { error: 'Invalid email or password' });
        
        if (bcrypt.compareSync(password, admin.password_hash)) {
            req.session.adminId = admin.id;
            res.redirect('/admin');
        } else {
            res.render('admin-login', { error: 'Invalid email or password' });
        }
    });
});

app.get('/admin/logout', (req, res) => {
    req.session.destroy();
    res.redirect('/admin/login');
});

// -----------------------------------------
// ADMIN DASHBOARD ROUTES
// -----------------------------------------

app.get('/admin', isAuthenticated, (req, res) => {
    getPackages(packages => {
        db.all('SELECT * FROM Inquiries ORDER BY created_at DESC', (err, inquiries) => {
            if (err) console.error('Error loading inquiries:', err);
            res.render('admin-dashboard', { packages, inquiries: inquiries || [] });
        });
    });
});

// ADD PACKAGE
app.get('/admin/package/new', isAuthenticated, (req, res) => {
    res.render('admin-form', { pkg: null });
});

app.post('/admin/package/new', isAuthenticated, upload.single('cover_image'), (req, res) => {
    const { title, transport_badge, duration, route, price, inclusions, itinerary_details, category, exclusions, important_notes } = req.body;
    const cover_image = req.file ? req.file.filename : 'chardham-heli.jpg';

    db.run(`INSERT INTO TourPackages (title, cover_image, transport_badge, duration, route, price, inclusions, itinerary_details, category, exclusions, important_notes) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [title, cover_image, transport_badge, duration, route, price, inclusions, itinerary_details, category, exclusions, important_notes],
        function(err) {
            if (err) {
                console.error('Error creating package:', err);
                return res.status(500).send('Failed to create package');
            }
            res.redirect('/admin');
        });
});

// EDIT PACKAGE
app.get('/admin/package/edit/:id', isAuthenticated, (req, res) => {
    db.get('SELECT * FROM TourPackages WHERE id = ?', [req.params.id], (err, pkg) => {
        if (err || !pkg) return res.redirect('/admin');
        res.render('admin-form', { pkg });
    });
});

app.post('/admin/package/edit/:id', isAuthenticated, upload.single('cover_image'), (req, res) => {
    const { title, transport_badge, duration, route, price, inclusions, itinerary_details, category, exclusions, important_notes } = req.body;
    let query, params;

    if (req.file) {
        query = `UPDATE TourPackages SET title=?, cover_image=?, transport_badge=?, duration=?, route=?, price=?, inclusions=?, itinerary_details=?, category=?, exclusions=?, important_notes=? WHERE id=?`;
        params = [title, req.file.filename, transport_badge, duration, route, price, inclusions, itinerary_details, category, exclusions, important_notes, req.params.id];
    } else {
        query = `UPDATE TourPackages SET title=?, transport_badge=?, duration=?, route=?, price=?, inclusions=?, itinerary_details=?, category=?, exclusions=?, important_notes=? WHERE id=?`;
        params = [title, transport_badge, duration, route, price, inclusions, itinerary_details, category, exclusions, important_notes, req.params.id];
    }

    db.run(query, params, function(err) {
        if (err) {
            console.error('Error updating package:', err);
            return res.status(500).send('Failed to update package');
        }
        res.redirect('/admin');
    });
});

// DELETE PACKAGE (POST to prevent accidental/CSRF deletion via GET)
app.post('/admin/package/delete/:id', isAuthenticated, (req, res) => {
    db.run('DELETE FROM TourPackages WHERE id = ?', [req.params.id], function(err) {
        if (err) console.error('Error deleting package:', err);
        res.redirect('/admin');
    });
});

// SETTINGS
app.get('/admin/settings', isAuthenticated, (req, res) => {
    getSettings(settings => {
        res.render('admin-settings', { settings });
    });
});

app.post('/admin/settings', isAuthenticated, (req, res) => {
    const { hero_heading, phone, email, location } = req.body;
    db.run('UPDATE Settings SET hero_heading=?, phone=?, email=?, location=? WHERE id=1',
        [hero_heading, phone, email, location],
        function(err) {
            if (err) {
                console.error('Error updating settings:', err);
                return res.status(500).send('Failed to update settings');
            }
            res.redirect('/admin/settings');
        });
});

// Start Server (local dev only)
if (process.env.NODE_ENV !== 'production') {
    app.listen(PORT, () => {
        console.log(`CMS Server is running on http://localhost:${PORT}`);
    });
}

// Export for Vercel
module.exports = app;

