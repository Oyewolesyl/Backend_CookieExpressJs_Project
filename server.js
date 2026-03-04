const express      = require('express');
const cookieParser = require('cookie-parser');
const winston      = require('winston');

const app  = express();
const PORT = 3000;


// ── Winston logger ────────────────────────────────────────────────────────────
// logs every request to a file called requests.log
// each line gets a timestamp, the http method, and the url

const logger = winston.createLogger({
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(({ timestamp, message }) => {
      return `[${timestamp}] ${message}`;
    })
  ),
  transports: [
    new winston.transports.File({ filename: 'requests.log' })
  ]
});


// ── Middleware ────────────────────────────────────────────────────────────────

// parse incoming JSON bodies so req.body works
app.use(express.json());

// parse url-encoded form bodies (for HTML forms)
app.use(express.urlencoded({ extended: true }));

// parse cookies so req.cookies works
app.use(cookieParser());

// serve the public folder (the HTML form)
app.use(express.static('public'));

// logging middleware — runs on every request before it hits any route
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.url}`);
  next();
});


// ── Helpers ───────────────────────────────────────────────────────────────────

// read messages array out of cookie
function getMessages(req) {
  if (!req.cookies.messages) return [];
  try {
    return JSON.parse(req.cookies.messages);
  } catch {
    return [];
  }
}

// write messages array back into cookie
function saveMessages(res, messages) {
  res.cookie('messages', JSON.stringify(messages), {
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
    httpOnly: true
  });
}


// ── Validation middleware ─────────────────────────────────────────────────────
// used on POST routes — checks all 3 fields exist, email has @, message 10+ chars

function validateMessage(req, res, next) {
  const { fullname, email, message } = req.body;

  if (!fullname || !email || !message) {
    return res.status(400).json({ error: 'fullname, email and message are all required.' });
  }

  if (!email.includes('@')) {
    return res.status(400).json({ error: 'Email must contain @.' });
  }

  if (message.length < 10) {
    return res.status(400).json({ error: 'Message must be at least 10 characters long.' });
  }

  next();
}


// ── GET /health ───────────────────────────────────────────────────────────────
// simple check to confirm the server is alive

app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});


// ── POST /save-to-cookie ──────────────────────────────────────────────────────
// original endpoint — receives fullname, email, message and saves to cookie
// kept from first assignment

app.post('/save-to-cookie', validateMessage, (req, res) => {
  const { fullname, email, message } = req.body;

  const newEntry = {
    fullname,
    email,
    message,
    savedAt: new Date().toISOString()
  };

  const messages = getMessages(req);
  messages.push(newEntry);
  saveMessages(res, messages);

  return res.json({
    success: true,
    message: 'Data saved to cookie!',
    totalEntries: messages.length,
    saved: newEntry
  });
});


// ── GET /read-cookie ──────────────────────────────────────────────────────────
// original endpoint — returns everything stored in the cookie
// kept from first assignment

app.get('/read-cookie', (req, res) => {
  const messages = getMessages(req);
  return res.json({ totalEntries: messages.length, entries: messages });
});


// ── GET /clear-cookie ─────────────────────────────────────────────────────────
// original endpoint — wipes the cookie clean
// kept from first assignment

app.get('/clear-cookie', (req, res) => {
  res.clearCookie('messages');
  return res.json({ success: true, message: 'Cookie cleared.' });
});


// ── POST /api/messages ────────────────────────────────────────────────────────
// new endpoint — same behaviour as /save-to-cookie but follows REST naming
// added for second assignment

app.post('/api/messages', validateMessage, (req, res) => {
  const { fullname, email, message } = req.body;

  const newMessage = {
    fullname,
    email,
    message,
    sentAt: new Date().toISOString()
  };

  const messages = getMessages(req);
  messages.push(newMessage);
  saveMessages(res, messages);

  res.json({ status: 'ok', totalMessages: messages.length });
});


// ── GET /api/messages ─────────────────────────────────────────────────────────
// returns every message stored in the cookie as an array

app.get('/api/messages', (req, res) => {
  const messages = getMessages(req);
  res.json(messages);
});


// ── GET /api/messages/count ───────────────────────────────────────────────────
// returns only the number of messages stored

app.get('/api/messages/count', (req, res) => {
  const messages = getMessages(req);
  res.json({ count: messages.length });
});


// ── GET /api/messages/last ────────────────────────────────────────────────────
// returns only the most recently submitted message

app.get('/api/messages/last', (req, res) => {
  const messages = getMessages(req);

  if (messages.length === 0) {
    return res.status(404).json({ error: 'No messages yet.' });
  }

  res.json(messages[messages.length - 1]);
});


// ── Start server ──────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  console.log(`✅  Server running at http://localhost:${PORT}`);
});