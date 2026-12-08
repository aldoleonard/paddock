"use client";

import { useEffect } from "react";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

/**
 * Fallback fatal root-level error (menggantikan root layout saat terjadi crash kritis).
 * Menggunakan warna inline eksplisit agar tetap 0px & dark PadDock walau stylesheet gagal dimuat.
 */
export default function GlobalError({ error, reset }: GlobalErrorProps) {
  useEffect(() => {
    console.error("PadDock fatal global error:", error);
  }, [error]);

  return (
    <html lang="id" className="dark">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          backgroundColor: "#090A0D",
          color: "#F3F4F6",
          fontFamily: "Inter, system-ui, -apple-system, sans-serif",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px 16px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: "480px",
            backgroundColor: "#12141A",
            border: "1px solid #262A36",
            borderTop: "2px solid #F43F5E",
            borderRadius: 0,
          }}
        >
          <div
            style={{
              padding: "16px 24px",
              borderBottom: "1px solid #1F232E",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span
              style={{
                fontWeight: 700,
                letterSpacing: "0.08em",
                fontSize: "14px",
              }}
            >
              PAD<span style={{ color: "#F5B800" }}>DOCK</span>
            </span>
            <span
              style={{
                fontFamily: "ui-monospace, monospace",
                fontSize: "11px",
                fontWeight: 600,
                padding: "4px 8px",
                backgroundColor: "rgba(244, 63, 94, 0.12)",
                border: "1px solid rgba(244, 63, 94, 0.35)",
                color: "#F43F5E",
              }}
            >
              CRITICAL 500
            </span>
          </div>

          <div style={{ padding: "28px 24px" }}>
            <div
              style={{
                fontFamily: "ui-monospace, monospace",
                fontSize: "48px",
                fontWeight: 700,
                lineHeight: 1,
                color: "#F43F5E",
                marginBottom: "16px",
              }}
            >
              500
            </div>
            <h1
              style={{
                margin: "0 0 8px 0",
                fontSize: "20px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.03em",
              }}
            >
              Layanan Mengalami Kendala
            </h1>
            <p
              style={{
                margin: 0,
                fontSize: "14px",
                lineHeight: 1.6,
                color: "#9CA3AF",
              }}
            >
              Aplikasi mengalami kesalahan tak terduga. Klik tombol di bawah untuk memuat ulang halaman.
            </p>
            {error.digest && (
              <div
                style={{
                  marginTop: "16px",
                  padding: "8px 12px",
                  backgroundColor: "#0E1015",
                  border: "1px solid #1F232E",
                  fontSize: "12px",
                  display: "flex",
                  justifyContent: "space-between",
                }}
              >
                <span style={{ color: "#6B7280" }}>KODE REFERENSI</span>
                <code style={{ fontFamily: "ui-monospace, monospace", color: "#D1D5DB" }}>
                  {error.digest}
                </code>
              </div>
            )}
          </div>

          <div
            style={{
              padding: "16px 24px",
              borderTop: "1px solid #1F232E",
              backgroundColor: "#0E1015",
              display: "flex",
              gap: "10px",
              flexWrap: "wrap",
            }}
          >
            <button
              type="button"
              onClick={reset}
              style={{
                height: "40px",
                padding: "0 16px",
                backgroundColor: "#F5B800",
                color: "#090A0D",
                border: "none",
                borderRadius: 0,
                fontSize: "12px",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                cursor: "pointer",
              }}
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
