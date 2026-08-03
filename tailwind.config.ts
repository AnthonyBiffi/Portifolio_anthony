import type { Config } from 'tailwindcss';
const config: Config = { content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'], theme: { extend: { fontFamily: { sans: ['var(--font-inter)', 'Arial', 'sans-serif'] }, boxShadow: { glow: '0 0 80px rgba(37,99,235,.18)' } } }, plugins: [] };
export default config;
