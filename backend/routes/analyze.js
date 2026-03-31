const express = require("express");
const router = express.Router();
const multer = require("multer");
const axios = require("axios");
const cheerio = require("cheerio");
const pdf = require("pdf-parse");

const upload = multer({ storage: multer.memoryStorage() });

const DPDP_PROMPT = `You are a DPDP Act 2023 (India's Digital Personal Data Protection Act) compliance expert.

Analyze the following privacy policy and return ONLY a valid JSON object with this exact structure:

{
  "risk_score": "LOW" | "MEDIUM" | "HIGH" | "CRITICAL",
  "risk_summary": "one sentence explaining the overall risk",
  "what_they_can_do": [
    "plain English description of what this company is actually allowed to do with your data (3-5 points)"
  ],
  "violations": [
    {
      "clause": "exact DPDP Act section violated e.g. Section 7(b)",
      "issue": "what the policy says or doesn't say",
      "severity": "LOW" | "MEDIUM" | "HIGH",
      "fix": "exactly what needs to be changed"
    }
  ],
  "fine_exposure": "estimated fine range under DPDP Act in INR",
  "compliant_areas": ["things the policy does right (1-3 points)"]
}

Rules:
- Only cite real DPDP Act 2023 sections. Do not hallucinate sections.
- If a section does not clearly violate DPDP, do not list it as a violation.
- risk_score CRITICAL = multiple serious violations with high fine exposure
- risk_score HIGH = 1-2 serious violations
- risk_score MEDIUM = minor violations or vague language
- risk_score LOW = mostly compliant with minor gaps
- Return ONLY the JSON. No preamble, no explanation, no markdown backticks.`;

async function extractTextFromURL(url) {
  const { data } = await axios.get(url, {
    headers: { "User-Agent": "Mozilla/5.0" },
    timeout: 10000,
  });
  const $ = cheerio.load(data);
  $("script, style, nav, footer, header").remove();
  const text = $("body").text().replace(/\s+/g, " ").trim();
  if (text.length < 200) throw new Error("Could not extract enough text from URL");
  return text.slice(0, 12000);
}

async function extractTextFromPDF(buffer) {
  const data = await pdf(buffer);
  if (!data.text || data.text.length < 200)
    throw new Error("Could not extract text from PDF");
  return data.text.slice(0, 12000);
}

async function analyzeWithGroq(policyText) {
  const response = await axios.post(
    "https://api.groq.com/openai/v1/chat/completions",
    {
      model: "llama-3.1-8b-instant",
      max_tokens: 2000,
      messages: [
        {
          role: "user",
          content: `${DPDP_PROMPT}\n\nPRIVACY POLICY TEXT:\n${policyText}`,
        },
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
    throw new Error("Groq returned invalid JSON");
  }
}

router.post("/analyze-url", async (req, res) => {
  try {
    const { url } = req.body;
    if (!url) return res.status(400).json({ error: "URL is required" });
    const text = await extractTextFromURL(url);
    const result = await analyzeWithGroq(text);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/analyze-pdf", upload.single("file"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "PDF file is required" });
    const text = await extractTextFromPDF(req.file.buffer);
    const result = await analyzeWithGroq(text);
    res.json({ success: true, result });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
