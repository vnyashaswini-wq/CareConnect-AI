/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        lavender: {
          DEFAULT: '#C4B5FD',
          soft: '#EDE9FE',
          deep: '#A78BFA',
        },
        pastelBlue: {
          DEFAULT: '#BAE6FD',
          soft: '#E0F2FE',
        },
        pastelMint: {
          DEFAULT: '#A7F3D0',
          soft: '#D1FAE5',
        },
        pastelPink: {
          DEFAULT: '#FBCFE8',
          soft: '#FCE7F3',
        },
        pastelPeach: {
          DEFAULT: '#FED7AA',
          soft: '#FFEDD5',
        },
        surface: '#F8FAFC',
        ink: '#1E293B',
      },
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 10px 35px -10px rgba(124, 58, 237, 0.14), 0 4px 14px -6px rgba(15, 23, 42, 0.06)',
        glass: '0 8px 32px rgba(139, 92, 246, 0.10)',
      },
    },
  },
  plugins: [],
};
