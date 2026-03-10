/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./public/index.html",
    "./src/**/*.{ts,js}",
  ],
  theme: {
    extend: {
      colors: {
        "retro-purple": "#9333EA",
        "retro-dark": "#1F1135",
        "retro-light": "#F3E8FF",
      },
      fontFamily: {
        pixel: ['"Press Start 2P"', "monospace"],
        mono: ['"JetBrains Mono"', '"Courier New"', "monospace"],
      },
      animation: {
        fadeIn: "fadeIn 0.25s ease-out",
        slideUp: "slideUp 0.3s ease-out",
        glitch: "glitch 3s infinite",
        scanbar: "scanbar 6s linear infinite",
      },
      keyframes: {
        fadeIn: { from: { opacity: "0" }, to: { opacity: "1" } },
        slideUp: {
          from: { opacity: "0", transform: "translateY(16px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        glitch: {
          "0%, 90%, 100%": { textShadow: "0 0 8px rgba(147,51,234,0.6)" },
          "92%": {
            textShadow:
              "-3px 0 rgba(192,132,252,0.8), 3px 0 rgba(147,51,234,0.8)",
            transform: "skewX(-2deg)",
          },
          "94%": {
            textShadow:
              "3px 0 rgba(192,132,252,0.8), -3px 0 rgba(147,51,234,0.8)",
          },
          "96%": {
            textShadow:
              "-3px 0 rgba(192,132,252,0.8), 3px 0 rgba(147,51,234,0.8)",
            transform: "skewX(2deg)",
          },
        },
        scanbar: {
          "0%": { top: "-5%" },
          "100%": { top: "105%" },
        },
      },
    },
  },
  plugins: [],
};
