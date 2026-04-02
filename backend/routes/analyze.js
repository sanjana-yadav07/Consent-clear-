const express = require("express");
const router = express.Router();
const multer = require("multer");
const axios = require("axios");
const cheerio = require("cheerio");
const pdf = require("pdf-parse");

const upload = multer({ storage: multer.memoryStorage() });

function getPrompt(jurisdiction) {
  const laws = {
    DPDP: "DPDP Act 2023 (India). Cite real sections like Section 7(b). Fine in INR.",
    GDPR: "GDPR (Europe). Cite real articles like Article 13(1)(c). Fine in EUR.",
    CCPA: "CCPA (California). Cite real sections like Section 1798.100. Fine in USD."
  };
  return `You are a privacy law compliance expert analyzing under ${laws[jurisdiction] || laws.DPDP}

Analyze this privacy policy. Return ONLY a JSON object, nothing else, no markdown, no backticks:

{"risk_score":"HIGH","risk_summary":"brief summary","jurisdiction":"${jurisdiction}","what_they_can_do":["item1","item2","item3"],"violations":[{"clause":"Section X","issue":"description","severity":"HIGH","fix":"what to do","rewritten_clause":"rewritten text"}],"fine_exposure":"amount","compliant_areas":["item1"],"checklist":[{"item":"requirement","status":"pass","note":"explanation"}]}

Use risk_score: LOW, MEDIUM, HIGH, or CRITICAL only.
Use severity: LOW, MEDIUM, or HIGH only.
Use status: pass, fail, or partial only.
Include 3-5 checklist items.
RETURN ONLY THE JSON OBJECT.`;
}

async function extractTextFromURL(url) {
  const { data } = await axios.get(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    timeout: 10000,
  });
  const $ = cheerio.load(data);
  $("script, style, nav, footer, header").remove();
  const text = $("body").text().replace(/\s+/g, " ").trim();
  if (text.length < 200) throw new Error("Could not extract enough text from URL");
  return text.slice(0, 8000);
}

async function extractTextFromPDF(buffer) {
  const data = await pdf(buffer);
  if (!data.text || data.text.length < 200)
    throw new Error("Could not extract text from PDF");
  return data.text.slice(0, 8000);
}

async function analyzeWithGroq(policyText, jurisdiction = "DPDP") {
  const response = await axios.post(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      model: "llama-3.1-8b-instant",
      max_tokens: 2000,
      temperature: 0.1,
      messages: [
        { role: "system", content: "You are a JSON-only response bot. You never output anything except valid JSON objects." },
        { role: "user", content: `${getPrompt(jurisdiction)}\n\nPOLICY TEXT:\n${policyText}` }
      ],
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
        "Content-Type": "application/json",
      },
    }
  );

  const raw = response.data.choices[0].message.content.trim();
  try {
    return JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error("Invalid JSON: " + raw.slice(0, 200));
  }
}

router.post("/analyze-url", async (req, res) => {
  try {
    const { url, jurisdiction } = req.body;
    if (!url) return res.status(400).json({ error: "URL is required" });
    const text = await extractTextFromURL(url);
    const result = await analyzeWithGroq(text, jurisdiction);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/analyze-pdf", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "PDF file is required" });
    const jurisdiction = req.body.jurisdiction || "DPDP";
    const text = await extractTextFromPDF(req.file.buffer);
    const result = await analyzeWithGroq(text, jurisdiction);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
