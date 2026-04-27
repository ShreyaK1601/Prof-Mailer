require("dotenv").config();
const express = require("express");
const nodemailer = require("nodemailer");
const path = require("path");
const fs = require("fs");
const { TEMPLATES } = require("./data/email_templates");

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// ── Faculty data ──────────────────────────────────────────────
const facultyPath = path.join(__dirname, "data", "faculty.json");
let faculty = JSON.parse(fs.readFileSync(facultyPath, "utf-8"));

// Track sent status
const sentLogPath = path.join(__dirname, "data", "sent_log.json");
let sentLog = {};
if (fs.existsSync(sentLogPath)) {
  sentLog = JSON.parse(fs.readFileSync(sentLogPath, "utf-8"));
}

function saveSentLog() {
  fs.writeFileSync(sentLogPath, JSON.stringify(sentLog, null, 2));
}

// ── Nodemailer transporter ────────────────────────────────────
function createTransporter() {
  return nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

// ── Get the template for a professor ──────────────────────────
function getTemplateForProfessor(prof) {
  if (TEMPLATES[prof.email]) {
    return TEMPLATES[prof.email];
  }
  // Fallback for any professor not in the template list
  return {
    subject: `Summer Research Interest - ${prof.research.split(".")[0]}`,
    body: `<p>Dear Professor ${prof.name.split(" ").pop()},</p><p>I'm Shreya Kale, an MS CS student at ASU (Fall 2025 - Spring 2027). Your research on ${prof.research} interests me and I'd love to discuss summer research opportunities. My resume is attached.</p><p>Thank you!</p><p>Best,<br/>Shreya Sunil Kale<br/>MS Computer Science, Arizona State University<br/>sskale12@asu.edu</p>`
  };
}

// ── Template rendering ────────────────────────────────────────
function renderTemplate(template, prof) {
  const lastName = prof.name.split(" ").pop();
  const researchShort = prof.research.split(".")[0]; // First sentence only for subject
  return template
    .replace(/{{name}}/g, prof.name)
    .replace(/{{lastName}}/g, lastName)
    .replace(/{{email}}/g, prof.email)
    .replace(/{{title}}/g, prof.title)
    .replace(/{{research}}/g, prof.research)
    .replace(/{{research_short}}/g, researchShort)
    .replace(/{{senderName}}/g, process.env.SENDER_NAME || "Shreya Kale");
}

// ── API Routes ────────────────────────────────────────────────

// Get all faculty (enriched with template info)
app.get("/api/faculty", (req, res) => {
  const enriched = faculty.map((f) => {
    const tmpl = getTemplateForProfessor(f);
    return {
      ...f,
      sent: !!sentLog[f.email],
      sentAt: sentLog[f.email]?.sentAt || null,
      hasPersonalizedEmail: !!TEMPLATES[f.email],
      templateSubject: renderTemplate(tmpl.subject, f),
    };
  });
  res.json(enriched);
});

// Get email stats
app.get("/api/stats", (req, res) => {
  const total = faculty.length;
  const sent = Object.keys(sentLog).length;
  const personalized = faculty.filter(f => TEMPLATES[f.email]).length;
  res.json({ total, sent, remaining: total - sent, personalized });
});

// Preview email for a professor
app.post("/api/preview", (req, res) => {
  const { email, useCustom, customSubject, customBody } = req.body;
  const prof = faculty.find((f) => f.email === email);
  if (!prof) return res.status(404).json({ error: "Professor not found" });

  let subject, body;
  if (useCustom && customSubject && customBody) {
    subject = renderTemplate(customSubject, prof);
    body = renderTemplate(customBody, prof);
  } else {
    const tmpl = getTemplateForProfessor(prof);
    subject = renderTemplate(tmpl.subject, prof);
    body = renderTemplate(tmpl.body, prof);
  }

  res.json({ subject, body, professor: prof, personalized: !!TEMPLATES[prof.email] });
});

// Send a single email
app.post("/api/send", async (req, res) => {
  const { email, useCustom, customSubject, customBody } = req.body;
  const prof = faculty.find((f) => f.email === email);
  if (!prof) return res.status(404).json({ error: "Professor not found" });

  try {
    const transporter = createTransporter();

    let subject, body;
    if (useCustom && customSubject && customBody) {
      subject = renderTemplate(customSubject, prof);
      body = renderTemplate(customBody, prof);
    } else {
      const tmpl = getTemplateForProfessor(prof);
      subject = renderTemplate(tmpl.subject, prof);
      body = renderTemplate(tmpl.body, prof);
    }

    await transporter.sendMail({
      from: `"${process.env.SENDER_NAME}" <${process.env.EMAIL_USER}>`,
      to: prof.email,
      subject: subject,
      html: body,
      attachments: [
        {
          filename: 'Shreya Kale Resume.pdf',
          path: path.join(__dirname, 'Shreya Kale Resume.pdf')
        }
      ]
    });

    sentLog[prof.email] = { sentAt: new Date().toISOString(), subject };
    saveSentLog();

    res.json({ success: true, message: `Email sent to ${prof.name}` });
  } catch (err) {
    console.error("Send error:", err);
    res.status(500).json({ error: err.message });
  }
});

// Reset sent status
app.post("/api/reset", (req, res) => {
  const { email } = req.body;
  if (email === "__all__") {
    sentLog = {};
  } else {
    delete sentLog[email];
  }
  saveSentLog();
  res.json({ success: true });
});

// Get list of template keys (for debugging)
app.get("/api/templates", (req, res) => {
  const individual = Object.keys(TEMPLATES);
  res.json({ individual, total: individual.length });
});

// ── Start server ──────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  const personalizedCount = faculty.filter(f => TEMPLATES[f.email]).length;
  const templateCount = Object.keys(TEMPLATES).length;
  console.log(`\n🚀 ASU Faculty Mailer running at http://localhost:${PORT}`);
  console.log(`📧 Sender: ${process.env.EMAIL_USER}`);
  console.log(`👥 Faculty loaded: ${faculty.length} professors`);
  console.log(`✉️  Custom emails: ${personalizedCount} / ${faculty.length} professors`);
  console.log(`📦 Template keys loaded: ${templateCount}\n`);
});
