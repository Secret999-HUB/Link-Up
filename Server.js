// Secret X💢 Server Hub — backend
// npm init -y && npm i express cors
// node server.js
const express = require("express");
const cors = require("cors");
const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3000;
const STALE_MS = 3 * 60 * 1000; // drop entries older than 3 min

// key = placeId, value = Map<jobId, entry>
const servers = new Map();

function cleanup(placeId) {
  const map = servers.get(placeId);
  if (!map) return;
  const now = Date.now();
  for (const [jobId, entry] of map) {
    if (now - entry.timestamp > STALE_MS) map.delete(jobId);
  }
}

// player's script calls this on run / on spawn found
app.post("/submit", (req, res) => {
  const { placeId, jobId, playerCount, region, submittedBy, extra } = req.body || {};
  if (!placeId || !jobId) return res.status(400).json({ error: "placeId and jobId required" });

  if (!servers.has(placeId)) servers.set(placeId, new Map());
  servers.get(placeId).set(jobId, {
    jobId,
    playerCount: playerCount ?? 0,
    region: region ?? "unknown",
    submittedBy: submittedBy ?? "anon",
    extra: extra ?? {},
    timestamp: Date.now(),
  });

  cleanup(placeId);
  res.json({ ok: true });
});

// script polls this for the live list
app.get("/servers", (req, res) => {
  const { placeId } = req.query;
  if (!placeId) return res.status(400).json({ error: "placeId required" });

  cleanup(placeId);
  const map = servers.get(placeId);
  const list = map ? Array.from(map.values()) : [];
  list.sort((a, b) => b.timestamp - a.timestamp);
  res.json({ servers: list });
});

// optional: let a client remove its own entry (e.g. server died)
app.post("/remove", (req, res) => {
  const { placeId, jobId } = req.body || {};
  if (servers.has(placeId)) servers.get(placeId).delete(jobId);
  res.json({ ok: true });
});

app.listen(PORT, () => console.log(`server hub running on :${PORT}`));
