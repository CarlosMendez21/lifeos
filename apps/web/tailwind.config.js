/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--c-bg) / <alpha-value>)',
        sidebar: 'rgb(var(--c-sidebar) / <alpha-value>)',
        card: 'rgb(var(--c-card) / <alpha-value>)',
        elevated: 'rgb(var(--c-elevated) / <alpha-value>)',
        line: 'rgb(var(--c-border) / <alpha-value>)',
        fg: 'rgb(var(--c-fg) / <alpha-value>)',
        muted: 'rgb(var(--c-muted) / <alpha-value>)',
        primary: {
          DEFAULT: 'rgb(var(--c-primary) / <alpha-value>)',
          fg: 'rgb(var(--c-primary-fg) / <alpha-value>)',
        },
        secondary: 'rgb(var(--c-secondary) / <alpha-value>)',
        success: 'rgb(var(--c-success) / <alpha-value>)',
        warning: 'rgb(var(--c-warning) / <alpha-value>)',
        danger: 'rgb(var(--c-danger) / <alpha-value>)',
        info: 'rgb(var(--c-info) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', '"Segoe UI"', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        lg: '10px',
        xl: '12px',
        '2xl': '14px',
        '3xl': '18px',
      },
      boxShadow: {
        soft: '0 1px 2px rgb(0 0 0 / 0.3), 0 12px 32px -16px rgb(0 0 0 / 0.55)',
        lift: '0 2px 4px rgb(0 0 0 / 0.25), 0 22px 48px -20px rgb(0 0 0 / 0.7)',
        pop: '0 24px 60px -14px rgb(0 0 0 / 0.75), 0 0 0 1px rgb(var(--c-border) / 0.7)',
        glow: '0 0 0 1px rgb(var(--c-primary) / 0.35), 0 10px 30px -8px rgb(var(--c-primary) / 0.45)',
      },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(0.22, 1, 0.36, 1)',
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
      keyframes: {
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-out': {
          from: { opacity: '1' },
          to: { opacity: '0' },
        },
        'page-in': {
          from: { opacity: '0', transform: 'translateY(10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        rise: {
          from: { opacity: '0', transform: 'translateY(14px) scale(0.985)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'step-in': {
          from: { opacity: '0', transform: 'translateY(12px) scale(0.995)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'dialog-in': {
          from: { opacity: '0', transform: 'translate(-50%, -46%) scale(0.95)' },
          to: { opacity: '1', transform: 'translate(-50%, -50%) scale(1)' },
        },
        'dialog-out': {
          from: { opacity: '1', transform: 'translate(-50%, -50%) scale(1)' },
          to: { opacity: '0', transform: 'translate(-50%, -48%) scale(0.96)' },
        },
        'overlay-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'overlay-out': {
          from: { opacity: '1' },
          to: { opacity: '0' },
        },
        'pop-in': {
          from: { opacity: '0', transform: 'scale(0.95) translateY(-6px)' },
          to: { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
        'pop-out': {
          from: { opacity: '1', transform: 'scale(1) translateY(0)' },
          to: { opacity: '0', transform: 'scale(0.97) translateY(-3px)' },
        },
        'slide-in-left': {
          from: { transform: 'translateX(-100%)' },
          to: { transform: 'translateX(0)' },
        },
        'slide-in-right': {
          from: { opacity: '0', transform: 'translateX(16px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        'palette-in': {
          from: { opacity: '0', transform: 'translate(-50%, -8px) scale(0.98)' },
          to: { opacity: '1', transform: 'translate(-50%, 0) scale(1)' },
        },
        float: {
          '0%, 100%': { transform: 'translate3d(0, 0, 0) scale(1)' },
          '50%': { transform: 'translate3d(26px, -20px, 0) scale(1.08)' },
        },
        aurora: {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'check-pop': {
          '0%': { opacity: '0', transform: 'scale(0.6)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'badge-pop': {
          '0%': { transform: 'scale(0)' },
          '70%': { transform: 'scale(1.15)' },
          '100%': { transform: 'scale(1)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.28s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-out': 'fade-out 0.16s ease-in forwards',
        'page-in': 'page-in 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
        rise: 'rise 0.55s cubic-bezier(0.22, 1, 0.36, 1) both',
        'step-in': 'step-in 0.4s cubic-bezier(0.22, 1, 0.36, 1) both',
        'dialog-in': 'dialog-in 0.3s cubic-bezier(0.22, 1, 0.36, 1) both',
        'dialog-out': 'dialog-out 0.18s ease-in forwards',
        'overlay-in': 'overlay-in 0.22s ease-out both',
        'overlay-out': 'overlay-out 0.16s ease-in forwards',
        'pop-in': 'pop-in 0.18s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pop-out': 'pop-out 0.12s ease-in forwards',
        'slide-in-left': 'slide-in-left 0.32s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-in-right': 'slide-in-right 0.28s cubic-bezier(0.22, 1, 0.36, 1) both',
        'palette-in': 'palette-in 0.22s cubic-bezier(0.22, 1, 0.36, 1) both',
        float: 'float 22s ease-in-out infinite',
        aurora: 'aurora 9s ease-in-out infinite',
        shimmer: 'shimmer 1.6s infinite',
        'check-pop': 'check-pop 0.2s cubic-bezier(0.34, 1.56, 0.64, 1) both',
        'badge-pop': 'badge-pop 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) both',
      },
    },
  },
  plugins: [],
};
