// WaterWatch frontend: talks to the Express API using fetch()
const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function api(url, options) {
  const res = await fetch(url, options);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

// ---------- Dashboard ----------
async function loadStats() {
  const s = await api("/api/stats");
  $("#stats").innerHTML =
    `<div class="stat"><b>${s.total}</b><span>Total reports</span></div>` +
    `<div class="stat"><b>${s.open}</b><span>Open</span></div>` +
    `<div class="stat"><b>${s.inProgress}</b><span>In progress</span></div>` +
    `<div class="stat"><b>${s.resolved}</b><span>Resolved</span></div>` +
    `<div class="stat alert"><b>${s.highOpen}</b><span>High severity, not yet resolved</span></div>`;

  const max = Math.max(1, ...Object.values(s.byIssue));
  $("#breakdown").innerHTML = Object.entries(s.byIssue)
    .map(([name, n]) => `<div class="bar"><span>${esc(name)}</span><div class="track"><div class="fill" style="width:${(n / max) * 100}%"></div></div><b>${n}</b></div>`)
    .join("");
}

// ---------- Reports list ----------
async function loadReports() {
  const params = new URLSearchParams();
  if ($("#fStatus").value) params.set("status", $("#fStatus").value);
  if ($("#fSeverity").value) params.set("severity", $("#fSeverity").value);
  const list = await api("/api/reports?" + params.toString());

  if (list.length === 0) {
    $("#reports").innerHTML = '<p class="empty">No reports match these filters.</p>';
    return;
  }
  $("#reports").innerHTML = list.map((r) => {
    const date = new Date(r.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    const options = ["Open", "In Progress", "Resolved"].map((st) => `<option${st === r.status ? " selected" : ""}>${st}</option>`).join("");
    return `<article class="report ${r.severity}" data-id="${r._id}">
      <div class="row"><h3>${esc(r.location)}</h3>
        <div><span class="badge ${r.severity}">${r.severity}</span><span class="badge">${esc(r.issueType)}</span></div></div>
      <p>${esc(r.description)}</p>
      <div class="row"><span class="meta">Reported by ${esc(r.reporterName)} on ${date}</span>
        <div class="actions"><select class="status" aria-label="Status">${options}</select><button class="del" type="button">Delete</button></div></div>
    </article>`;
  }).join("");
}

async function refresh() {
  await Promise.all([loadStats(), loadReports()]);
}

// ---------- Submit a report ----------
$("#reportForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("#formMsg");
  msg.className = "msg";
  msg.textContent = "";
  try {
    await api("/api/reports", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: $("#location").value,
        issueType: $("#issueType").value,
        severity: $("#severity").value,
        description: $("#description").value,
        reporterName: $("#reporterName").value,
      }),
    });
    $("#reportForm").reset();
    msg.className = "msg ok";
    msg.textContent = "Thank you. Your report has been submitted.";
    refresh();
  } catch (err) {
    msg.className = "msg err";
    msg.textContent = err.message;
  }
});

// ---------- Filters, status change, delete ----------
$("#fStatus").addEventListener("change", loadReports);
$("#fSeverity").addEventListener("change", loadReports);

$("#reports").addEventListener("change", async (e) => {
  if (!e.target.classList.contains("status")) return;
  const id = e.target.closest(".report").dataset.id;
  await api("/api/reports/" + id, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: e.target.value }) });
  refresh();
});

$("#reports").addEventListener("click", async (e) => {
  if (!e.target.classList.contains("del")) return;
  if (!confirm("Delete this report?")) return;
  const id = e.target.closest(".report").dataset.id;
  await api("/api/reports/" + id, { method: "DELETE" });
  refresh();
});

refresh();
