/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{ts,tsx,js,jsx}'],
  theme: {
    extend: {
      colors: {
        // Primary – teal / greenish blue
        brand: {
          DEFAULT: '#0f766e', // teal-700
          light: '#14b8a6', // teal-500
          dark: '#0f766e',
        },
        // Secondary – dark navy blue
        navy: {
          DEFAULT: '#0b1f3b',
          light: '#12254a',
          dark: '#060d1f',
        },
        // Accent – red / crimson
        accent: {
          DEFAULT: '#b91c1c',
          light: '#fca5a5',
          dark: '#7f1d1d',
        },
        // Surfaces for light theme
        surface: {
          DEFAULT: '#f3f4f6', // light gray app background
          alt: '#ffffff', // card background
        },
        muted: '#6b7280',
        success: '#16a34a',
        warning: '#f59e0b',
        danger: '#dc2626',
      },
      borderRadius: {
        xl: '0.75rem',
        '2xl': '1rem',
      },
      boxShadow: {
        soft: '0 18px 40px rgba(15, 23, 42, 0.12)',
      },
    },
  },
  plugins: [],
};

