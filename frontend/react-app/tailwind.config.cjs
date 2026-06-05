/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: '#0f766e',
          light: '#14b8a6',
          dark: '#0d5c56',
        },
        navy: {
          DEFAULT: '#0b1f3b',
          light: '#12254a',
          dark: '#060d1f',
        },
        accent: {
          DEFAULT: '#b91c1c',
          light: '#fca5a5',
          dark: '#7f1d1d',
        },
        surface: {
          DEFAULT: '#f1f5f9',
          alt: '#ffffff',
        },
        muted: '#64748b',
        success: '#16a34a',
        warning: '#f59e0b',
        danger: '#dc2626',
      },
      borderRadius: {
        xl: '0.75rem',
        '2xl': '1rem',
      },
      boxShadow: {
        soft: '0 18px 40px rgba(15, 23, 42, 0.08)',
        card: '0 1px 3px rgba(15, 23, 42, 0.06), 0 8px 24px rgba(15, 23, 42, 0.06)',
      },
    },
  },
  plugins: [],
};
