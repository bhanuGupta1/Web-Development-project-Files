const fs = require('fs');
const express = require('express');
const bodyParser = require('body-parser');
const session = require('express-session');
const bcrypt = require('bcrypt');
const multer = require('multer');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const ExcelJS = require('exceljs');

const app = express();
const dbPath = path.join(__dirname, 'academic_journal.db');
const db = new sqlite3.Database(dbPath);

// Middleware setup
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static('public'));
app.set('view engine', 'ejs');

app.use(session({
    secret: 'secretKey',
    resave: false,
    saveUninitialized: false
}));

// File upload setup with multer
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/');
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname);
    }
});
const upload = multer({ storage: storage });

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir);
}

// Route for the home page
app.get('/', (req, res) => {
    res.render('index', { user: req.session.user || null });
});

// Registration route
app.get('/register', (req, res) => {
    res.render('register', { user: req.session.user || null });
});

app.post('/register', async (req, res) => {
    const { username, password, role, email } = req.body;
    if (!username || !password || !role || !email) {
        return res.status(400).send('All fields are required');
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        db.run(
            'INSERT INTO Users (username, password, role, email) VALUES (?, ?, ?, ?)',
            [username, hashedPassword, role, email],
            function (err) {
                if (err) {
                    return res.status(500).send('Error registering user');
                }
                res.redirect('/login');
            }
        );
    } catch (error) {
        res.status(500).send('Internal Server Error');
    }
});

// Login route
app.get('/login', (req, res) => {
    res.render('login', { user: req.session.user || null });
});

app.post('/login', (req, res) => {
    const { username, password } = req.body;
    db.get('SELECT * FROM Users WHERE username = ?', [username], async (err, user) => {
        if (err || !user || !(await bcrypt.compare(password, user.password))) {
