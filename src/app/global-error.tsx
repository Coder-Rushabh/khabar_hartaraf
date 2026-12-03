"use client";

/** Last-resort 500 page (replaces the root layout, so styles are inline). */
export default function GlobalError({ unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <html lang="hi">
      <body style={{ margin: 0, fontFamily: "'Noto Sans Devanagari', 'Nirmala UI', system-ui, sans-serif", background: "#f4f4f5", color: "#18181b" }}>
        <title>कुछ गड़बड़ हो गई | खबर हरतरफ</title>
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div>
            <p style={{ fontSize: 64, fontWeight: 800, color: "#D7141A", margin: 0 }}>500</p>
            <h1 style={{ fontSize: 24, margin: "12px 0 8px" }}>कुछ गड़बड़ हो गई</h1>
            <p style={{ color: "#5f6368", margin: 0 }}>थोड़ी देर बाद फिर कोशिश करें।</p>
            <div style={{ marginTop: 24, display: "flex", gap: 12, justifyContent: "center" }}>
              <button
                onClick={() => unstable_retry()}
                style={{ minHeight: 44, padding: "0 24px", borderRadius: 999, border: 0, background: "#D7141A", color: "#fff", fontWeight: 700, cursor: "pointer" }}
              >
                फिर से कोशिश करें
              </button>
              <a href="/" style={{ minHeight: 44, padding: "0 24px", borderRadius: 999, border: "1px solid #e4e4e7", display: "inline-flex", alignItems: "center", color: "inherit", fontWeight: 700, textDecoration: "none" }}>
                होम पेज
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  );
}
