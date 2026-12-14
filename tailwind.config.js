/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        burgundy: '#7F011F',
        'warm-cream': '#F5EBD0',
        primary: {
          50: '#FCF9F2',
          100: '#F9F3E4',
          200: '#F5EBD0',
          300: '#ECE2C7',
          400: '#DED3BC',
          500: '#7F011F',
          600: '#7F011F',
          700: '#40000B',
          800: '#40000B',
          900: '#251818',
        },
        success: '#1B6E47',
        danger: '#BA1A1A',
        warning: '#f59e0b',
        dark: {
          bg: '#1C1414',
          card: '#241B1B',
          border: '#4C3E3D',
        },
      },
      fontFamily: {
        sans: ['System'],
        heading: ['System'],
      },
      animation: {
        'spin-slow': 'spin 3s linear infinite',
        'bounce-slow': 'bounce 2s infinite',
        'pulse-fast': 'pulse 1s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        wiggle: 'wiggle 1s ease-in-out infinite',
        float: 'float 3s ease-in-out infinite',
        glow: 'glow 2s ease-in-out infinite',
      },
      keyframes: {
        wiggle: {
          '0%, 100%': { transform: 'rotate(-3deg)' },
          '50%': { transform: 'rotate(3deg)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        glow: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.5' },
        },
      },
    },
  },
  plugins: [],
};
