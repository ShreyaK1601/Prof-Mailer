/* ═══════════════════════════════════════════════════════════
   ASU Faculty Mailer — Client App (Personalized)
   ═══════════════════════════════════════════════════════════ */

const API = "";
let faculty = [];
let selected = new Set();
let useCustomMode = false;

// ── DOM refs ──────────────────────────────────────────────
const $list = document.getElementById("faculty-list");
const $search = document.getElementById("search-input");
const $filterStatus = document.getElementById("filter-status");
const $filterRank = document.getElementById("filter-rank");
const $filterMatch = document.getElementById("filter-match");
const $subject = document.getElementById("email-subject");
const $body = document.getElementById("email-body");
const $previewCard = document.getElementById("preview-card");
const $previewMeta = document.getElementById("preview-meta");
const $previewTo = document.getElementById("preview-to");
const $previewSubject = document.getElementById("preview-subject");
const $previewBody = document.getElementById("preview-body");
const $previewBadge = document.getElementById("preview-badge-wrap");
const $customFields = document.getElementById("custom-fields");

// ── Init ──────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  loadFaculty();
  loadStats();

  $search.addEventListener("input", renderList);
  $filterStatus.addEventListener("change", renderList);
  $filterRank.addEventListener("change", renderList);
  $filterMatch.addEventListener("change", renderList);
  document.getElementById("btn-select-all").addEventListener("click", selectAllVisible);
  document.getElementById("btn-deselect-all").addEventListener("click", deselectAll);
  document.getElementById("btn-send-selected").addEventListener("click", sendSelected);
  document.getElementById("btn-send-all").addEventListener("click", sendAllUnsent);

  // Mode toggle
  document.getElementById("btn-mode-auto").addEventListener("click", () => {
    useCustomMode = false;
    document.getElementById("btn-mode-auto").classList.add("active");
    document.getElementById("btn-mode-custom").classList.remove("active");
    $customFields.style.display = "none";
  });
  document.getElementById("btn-mode-custom").addEventListener("click", () => {
    useCustomMode = true;
    document.getElementById("btn-mode-custom").classList.add("active");
    document.getElementById("btn-mode-auto").classList.remove("active");
    $customFields.style.display = "block";
  });
});

// ── Data loading ──────────────────────────────────────────
async function loadFaculty() {
  try {
    const res = await fetch(`${API}/api/faculty`);
    faculty = await res.json();
    // Sort by match score descending
    faculty.sort((a, b) => (b.matchScore || 0) - (a.matchScore || 0));
    renderList();
  } catch (e) {
    toast("Failed to load faculty data", "error");
  }
}

async function loadStats() {
  try {
    const res = await fetch(`${API}/api/stats`);
    const data = await res.json();
    document.querySelector("#pill-total .pill-num").textContent = data.total;
    document.querySelector("#pill-sent .pill-num").textContent = data.sent;
    document.querySelector("#pill-remaining .pill-num").textContent = data.remaining;
    document.querySelector("#pill-personalized .pill-num").textContent = data.personalized;
  } catch (e) { /* silent */ }
}

// ── Match score display ───────────────────────────────────
function matchStars(score) {
  const filled = "★".repeat(score);
  const empty = "☆".repeat(5 - score);
  return `<span class="match-stars score-${score}">${filled}${empty}</span>`;
}

function matchLabel(score) {
  if (score >= 5) return "Perfect Match";
  if (score >= 4) return "Strong Match";
  if (score >= 3) return "Good Match";
  if (score >= 2) return "Moderate";
  return "General";
}

// ── Render faculty list ───────────────────────────────────
function renderList() {
  const query = $search.value.toLowerCase();
  const statusFilter = $filterStatus.value;
  const rankFilter = $filterRank.value;
  const matchFilter = parseInt($filterMatch.value) || 0;

  const filtered = faculty.filter((f) => {
    const matchesSearch = !query ||
      f.name.toLowerCase().includes(query) ||
      f.email.toLowerCase().includes(query) ||
      f.research.toLowerCase().includes(query) ||
      (f.category || "").toLowerCase().includes(query);

    const matchesStatus = statusFilter === "all" ||
      (statusFilter === "sent" && f.sent) ||
      (statusFilter === "unsent" && !f.sent);

    let matchesRank = true;
    if (rankFilter !== "all") {
      if (rankFilter === "Teaching") {
        matchesRank = f.title.toLowerCase().includes("teaching") || f.title.toLowerCase().includes("instructor");
      } else {
        matchesRank = f.title.includes(rankFilter) && !f.title.toLowerCase().includes("teaching");
      }
    }

    const matchesMatchScore = (f.matchScore || 0) >= matchFilter;

    return matchesSearch && matchesStatus && matchesRank && matchesMatchScore;
  });

  $list.innerHTML = filtered.map((f) => `
    <div class="faculty-card ${selected.has(f.email) ? "selected" : ""} ${f.sent ? "sent-card" : ""}" data-email="${f.email}">
      <input type="checkbox" class="fc-checkbox" ${selected.has(f.email) ? "checked" : ""} data-email="${f.email}" />
      <div class="fc-info">
        <div class="fc-name">
          ${f.name}
          ${f.hasPersonalizedEmail ? '<span class="badge badge-custom">✨ Custom Email</span>' : ''}
        </div>
        <div class="fc-meta">${f.title} · ${f.email}</div>
        <div class="fc-research">${f.research.substring(0, 120)}${f.research.length > 120 ? '…' : ''}</div>
        <div class="fc-match">${matchStars(f.matchScore || 0)} <span class="match-label">${matchLabel(f.matchScore || 0)}</span></div>
      </div>
      <div class="fc-actions">
        <button class="fc-btn" onclick="previewOne('${f.email}')">Preview</button>
        <button class="fc-btn fc-btn-send" onclick="sendOne('${f.email}')">Send</button>
      </div>
    </div>
  `).join("");

  // Attach handlers
  $list.querySelectorAll(".fc-checkbox").forEach((cb) => {
    cb.addEventListener("change", (e) => {
      e.stopPropagation();
      toggleSelect(cb.dataset.email);
    });
  });
  $list.querySelectorAll(".faculty-card").forEach((card) => {
    card.addEventListener("click", (e) => {
      if (e.target.classList.contains("fc-checkbox") || e.target.classList.contains("fc-btn") || e.target.classList.contains("fc-btn-send")) return;
      toggleSelect(card.dataset.email);
    });
  });
}

// ── Selection ─────────────────────────────────────────────
function toggleSelect(email) {
  selected.has(email) ? selected.delete(email) : selected.add(email);
  renderList();
}

function selectAllVisible() {
  $list.querySelectorAll(".faculty-card").forEach((c) => selected.add(c.dataset.email));
  renderList();
  toast(`Selected ${selected.size} professors`, "info");
}

function deselectAll() {
  selected.clear();
  renderList();
}

// ── Preview ───────────────────────────────────────────────
async function previewOne(email) {
  try {
    const payload = { email };
    if (useCustomMode) {
      payload.useCustom = true;
      payload.customSubject = $subject.value;
      payload.customBody = $body.value;
    }

    const res = await fetch(`${API}/api/preview`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    $previewMeta.style.display = "flex";
    $previewTo.textContent = `${data.professor.name} <${email}>`;
    $previewSubject.textContent = data.subject;
    $previewBody.innerHTML = data.body;

    const header = $previewCard.querySelector(".preview-header h3");
    header.textContent = "📨 Email Preview";

    $previewBadge.innerHTML = data.personalized
      ? '<span class="badge badge-custom" style="font-size:0.72rem">✨ Ultra-Personalized</span>'
      : '<span class="badge badge-cat" style="font-size:0.72rem">📦 Category Template</span>';

    // Scroll preview into view
    $previewCard.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) {
    toast("Preview failed", "error");
  }
}

// ── Send single ───────────────────────────────────────────
async function sendOne(email) {
  const prof = faculty.find(f => f.email === email);
  if (!confirm(`Send personalized email to ${prof?.name || email}?`)) return;

  try {
    const payload = { email };
    if (useCustomMode) {
      payload.useCustom = true;
      payload.customSubject = $subject.value;
      payload.customBody = $body.value;
    }

    const res = await fetch(`${API}/api/send`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (data.success) {
      toast(`✓ Sent to ${prof?.name || email}`, "success");
      await loadFaculty();
      await loadStats();
    } else {
      toast(data.error || "Failed to send", "error");
    }
  } catch (e) {
    toast("Send failed: " + e.message, "error");
  }
}

// ── Send selected ─────────────────────────────────────────
async function sendSelected() {
  const emails = [...selected];
  if (!emails.length) return toast("No professors selected", "error");
  if (!confirm(`Send personalized emails to ${emails.length} selected professors?`)) return;
  await sendBulk(emails);
}

// ── Send all unsent ───────────────────────────────────────
async function sendAllUnsent() {
  const unsent = faculty.filter((f) => !f.sent).map((f) => f.email);
  if (!unsent.length) return toast("All emails already sent!", "info");
  if (!confirm(`Send personalized emails to ALL ${unsent.length} unsent professors?\nEstimated time: ~${Math.ceil((unsent.length * 5) / 60)} minutes`)) return;
  await sendBulk(unsent);
}

// ── Bulk send with progress ───────────────────────────────
async function sendBulk(emails) {
  const modal = document.getElementById("progress-modal");
  const bar = document.getElementById("progress-bar");
  const text = document.getElementById("progress-text");
  const log = document.getElementById("progress-log");

  modal.style.display = "flex";
  bar.style.width = "0%";
  text.textContent = `Sending 0 / ${emails.length}…`;
  log.innerHTML = "";

  let completed = 0;

  for (const email of emails) {
    const prof = faculty.find((f) => f.email === email);
    text.textContent = `Sending ${completed + 1} / ${emails.length} — ${prof?.name || email}…`;

    try {
      const payload = { email };
      if (useCustomMode) {
        payload.useCustom = true;
        payload.customSubject = $subject.value;
        payload.customBody = $body.value;
      }

      const res = await fetch(`${API}/api/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (data.success) {
        log.innerHTML += `<div class="log-entry success">✓ ${prof?.name || email} ${prof?.hasPersonalizedEmail ? '(✨ custom)' : '(category)'}</div>`;
      } else {
        log.innerHTML += `<div class="log-entry error">✗ ${prof?.name || email}: ${data.error}</div>`;
      }
    } catch (e) {
      log.innerHTML += `<div class="log-entry error">✗ ${prof?.name || email}: ${e.message}</div>`;
    }

    completed++;
    bar.style.width = `${(completed / emails.length) * 100}%`;
    log.scrollTop = log.scrollHeight;

    if (completed < emails.length) {
      await new Promise((r) => setTimeout(r, 5000));
    }
  }

  text.textContent = `Done! Sent ${completed} / ${emails.length} emails.`;
  await loadFaculty();
  await loadStats();
  selected.clear();

  setTimeout(() => { modal.style.display = "none"; }, 3000);
}

// ── Toast notifications ───────────────────────────────────
function toast(message, type = "info") {
  const container = document.getElementById("toast-container");
  const t = document.createElement("div");
  t.className = `toast toast-${type}`;
  t.textContent = message;
  container.appendChild(t);
  setTimeout(() => {
    t.style.opacity = "0";
    t.style.transform = "translateX(40px)";
    t.style.transition = "all 0.3s ease";
    setTimeout(() => t.remove(), 300);
  }, 3500);
}
