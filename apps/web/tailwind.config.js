/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: { extend: { colors: { waste: { 50: "#f3f8f4", 600: "#087f5b", 950: "#17352b" } } } },
  plugins: [],
};
