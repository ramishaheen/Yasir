/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Extracted from bankaletihad.com computed styles
        brand: {
          ink: '#282D3C', // primary text / dark surfaces
          night: '#000F19', // deepest dark (hero / overlays)
          orange: '#FA6428', // primary accent (Yassir + BAE links)
          orangeCta: '#F98232', // CTA buttons
          teal: '#055563', // secondary accent
          cream: '#F9F9FB', // app background
        },
      },
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 2px 16px rgba(40,45,60,0.08)',
        pop: '0 10px 34px rgba(40,45,60,0.18)',
        glow: '0 8px 24px rgba(250,100,40,0.35)',
      },
      borderRadius: {
        '2xl': '1.25rem',
        '3xl': '1.75rem',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.9)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'pop-check': {
          '0%': { transform: 'scale(0)' },
          '60%': { transform: 'scale(1.15)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.35s ease-out both',
        'scale-in': 'scale-in 0.3s ease-out both',
        'pop-check': 'pop-check 0.45s cubic-bezier(0.18,0.89,0.32,1.28) both',
      },
    },
  },
  plugins: [],
};
