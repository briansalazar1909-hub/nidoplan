import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: "var(--color-page)",
        surface: "var(--color-card)",
        line: "var(--color-line)",
        fg: "var(--color-fg)",
        mute: "var(--color-mute)",
        faint: "var(--color-faint)",
        "on-light": "var(--color-on-light)",
        coral: "var(--color-coral)",
        violet: "var(--color-violet)",
        teal: "var(--color-teal)",
        rose: "var(--color-rose)",
        primary: "var(--color-primary)",
        star: "var(--color-star)",
        success: "var(--color-success)",
        priority: {
          normal: "var(--priority-normal)",
          important: "var(--priority-important)",
          urgent: "var(--priority-urgent)",
        },
      },
      fontFamily: { sans: ["var(--font-sora)", "system-ui", "sans-serif"] },
      fontSize: {
        screen: ["22px", { lineHeight: "1.2", fontWeight: "700" }],
        block: ["16px", { lineHeight: "1.3", fontWeight: "600" }],
        card: ["14px", { lineHeight: "1.3", fontWeight: "600" }],
        body: ["13px", { lineHeight: "1.45", fontWeight: "400" }],
        meta: ["12px", { lineHeight: "1.35", fontWeight: "400" }],
      },
      minHeight: { tap: "var(--tap-min)" },
      minWidth: { tap: "var(--tap-min)" },
    },
  },
};

export default config;
