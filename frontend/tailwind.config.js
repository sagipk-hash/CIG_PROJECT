module.exports = {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"]
      },
      colors: {
        ink: "#18212f",
        mint: "#2f9c7c",
        coral: "#db6b57",
        linen: "#f7f3ee"
      },
      boxShadow: {
        panel: "0 16px 42px rgba(24, 33, 47, 0.10)"
      }
    }
  },
  plugins: []
};
