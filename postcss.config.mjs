// Tailwind CSS v4 runs as a PostCSS plugin. Next.js applies this config in both
// Turbopack (default for `next dev` / `next build`) and Webpack, so no custom
// Turbopack CSS loader rules are needed.
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
