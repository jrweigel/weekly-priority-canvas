require("dotenv").config();

const express = require("express");
const { connectInteractive, getAccessToken, isConnected, disconnect } = require("./auth");
const { fetchWeeklySuggestions } = require("./sources/m365");

const app = express();
const port = Number(process.env.PORT || 8787);

app.use(express.json());
app.use((req, res, next) => {
  const origin = req.headers.origin;

  if (!origin) {
    return next();
  }

  try {
    const originUrl = new URL(origin);
    const host = originUrl.hostname;
    const isLoopback = host === "localhost" || host === "127.0.0.1" || host === "::1";

    if (!isLoopback) {
      return res.status(403).json({ error: "Only localhost origins are allowed." });
    }

    res.header("Access-Control-Allow-Origin", origin);
    res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type");

    if (req.method === "OPTIONS") {
      return res.status(200).end();
    }

    return next();
  } catch (error) {
    return res.status(400).json({ error: "Invalid origin header." });
  }
});

app.get("/api/health", async (_req, res) => {
  try {
    const connected = await isConnected();
    res.json({
      service: "weekly-priority-canvas-connector",
      connected,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: "Connector health check failed." });
  }
});

app.post("/api/auth/connect", async (_req, res) => {
  try {
    const result = await connectInteractive();
    res.json({
      ok: true,
      account: result.account ? result.account.username : null,
      expiresOn: result.expiresOn || null
    });
  } catch (error) {
    res.status(500).json({
      error: error.message || "Authentication failed."
    });
  }
});

app.post("/api/auth/disconnect", (_req, res) => {
  try {
    disconnect();
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ error: "Could not clear local token cache." });
  }
});

app.get("/api/suggestions/weekly", async (_req, res) => {
  try {
    const accessToken = await getAccessToken(false);
    if (!accessToken) {
      return res.status(401).json({
        error: "Not connected. Use /api/auth/connect first."
      });
    }

    const suggestions = await fetchWeeklySuggestions(accessToken);
    return res.json({
      suggestions,
      count: suggestions.length,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    return res.status(500).json({
      error: "Failed to build weekly suggestions.",
      detail: error.message
    });
  }
});

app.get("/api/suggestions/workiq", async (_req, res) => {
  try {
    const { fetchFromWorkIQ } = require("./sources/workiq");
    const suggestions = await fetchFromWorkIQ();
    return res.json({
      suggestions,
      count: suggestions.length,
      provider: "workiq",
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    return res.status(500).json({
      error: "Failed to fetch from WorkIQ.",
      detail: error.message
    });
  }
});

app.post("/api/suggestions/import", (req, res) => {
  const suggestions = Array.isArray(req.body.suggestions) ? req.body.suggestions : [];
  const normalized = suggestions
    .map((item) => ({
      title: String(item.title || "").trim(),
      sourceType: String(item.sourceType || "local")
    }))
    .filter((item) => item.title);

  res.json({
    imported: normalized.length,
    suggestions: normalized
  });
});

app.listen(port, "127.0.0.1", () => {
  console.log(`Weekly connector listening on http://127.0.0.1:${port}`);
});
