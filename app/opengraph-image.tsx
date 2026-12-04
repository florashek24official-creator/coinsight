import { ImageResponse } from "next/og";

export const alt =
  "Coinsight — Personal Finance Management, Expense Tracking, and Cash Flow Analytics";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "radial-gradient(circle at 85% 15%, rgba(109, 92, 232, 0.28), transparent 45%), radial-gradient(circle at 15% 85%, rgba(16, 185, 129, 0.16), transparent 45%), #080b12",
          color: "#f8fafc",
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
        }}
      >
        {/* Top brand bar */}
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "52px",
              height: "52px",
              borderRadius: "14px",
              background: "linear-gradient(135deg, #6d5ce8, #4f46e5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 700,
              color: "#ffffff",
            }}
          >
            ₹
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "28px", fontWeight: 700, letterSpacing: "-0.02em" }}>
              Coinsight
            </span>
            <span style={{ fontSize: "15px", color: "#94a3b8" }}>
              Personal Finance OS Built for India
            </span>
          </div>
        </div>

        {/* Center headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px", maxWidth: "960px" }}>
          <div
            style={{
              fontSize: "54px",
              fontWeight: 700,
              lineHeight: 1.12,
              letterSpacing: "-0.03em",
              color: "#f8fafc",
            }}
          >
            Personal Finance and Expense Management
          </div>
          <div
            style={{
              fontSize: "25px",
              lineHeight: 1.4,
              color: "#cbd5e1",
            }}
          >
            Track income and expenses, plan monthly budgets, monitor savings goals, and analyze cash flow in one private workspace.
          </div>
        </div>

        {/* Bottom capability pills */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", gap: "14px" }}>
            {["Expense Tracker", "Budget Planner", "Cash Flow Analytics", "AI Assistant"].map(
              (label) => (
                <div
                  key={label}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "9999px",
                    border: "1px solid rgba(148, 163, 184, 0.25)",
                    background: "rgba(15, 23, 42, 0.7)",
                    fontSize: "17px",
                    color: "#e2e8f0",
                  }}
                >
                  {label}
                </div>
              )
            )}
          </div>
          <span style={{ fontSize: "18px", color: "#94a3b8" }}>
            coinsight.itsshekinah.in
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
