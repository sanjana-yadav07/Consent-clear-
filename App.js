import React, { useState } from "react";
import InputSection from "./components/InputSection";
import VerdictCard from "./components/VerdictCard";
import Loader from "./components/Loader";

export default function App() {
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  return (
    <div style={{ minHeight: "100vh", background: "#0a0a0a" }}>
      {/* Header */}
      <div style={{ borderBottom: "1px solid #1a1a1a", padding: "20px 24px", display: "flex", alignItems: "center", gap: "10px" }}>
        <div style={{ width: 8, height: 8, borderRadius: "50%", background: result ? (result.risk_score === "CRITICAL" ? "#ef4444" : result.risk_score === "HIGH" ? "#f97316" : result.risk_score === "MEDIUM" ? "#eab308" : "#22c55e") : "#3b82f6" }} />
        <span style={{ fontWeight: 600, fontSize: 16, letterSpacing: "-0.3px" }}>ConsentClear</span>
        <span style={{ color: "#555", fontSize: 13, marginLeft: 4 }}>DPDP Act 2023 Compliance Scanner</span>
      </div>

      <div style={{ maxWidth: 760, margin: "0 auto", padding: "48px 24px" }}>
        {/* Hero */}
        {!result && !loading && (
          <div style={{ textAlign: "center", marginBottom: 48 }}>
            <h1 style={{ fontSize: 36, fontWeight: 700, letterSpacing: "-1px", lineHeight: 1.2, marginBottom: 12 }}>
              Know what you're<br />
              <span style={{ color: "#3b82f6" }}>actually agreeing to.</span>
            </h1>
            <p style={{ color: "#666", fontSize: 15, maxWidth: 440, margin: "0 auto" }}>
              Paste a privacy policy URL or upload a PDF. Get a DPDP Act compliance verdict in 30 seconds.
            </p>
          </div>
        )}

        {/* Input */}
        {!result && !loading && (
          <InputSection
            onResult={setResult}
            onLoading={setLoading}
            onError={setError}
          />
        )}

        {/* Error */}
        {error && !loading && (
          <div style={{ background: "#1a0a0a", border: "1px solid #3a1a1a", borderRadius: 12, padding: "14px 18px", color: "#ef4444", fontSize: 14, marginTop: 16 }}>
            {error}
            <button onClick={() => { setError(null); setResult(null); }} style={{ marginLeft: 12, color: "#888", background: "none", border: "none", cursor: "pointer", fontSize: 13 }}>try again</button>
          </div>
        )}

        {/* Loader */}
        {loading && <Loader />}

        {/* Result */}
        {result && !loading && (
          <>
            <VerdictCard result={result} />
            <button
              onClick={() => { setResult(null); setError(null); }}
              style={{ marginTop: 24, background: "none", border: "1px solid #222", borderRadius: 8, color: "#666", padding: "10px 20px", cursor: "pointer", fontSize: 14, width: "100%" }}
            >
              scan another policy
            </button>
          </>
        )}
      </div>
    </div>
  );
}
