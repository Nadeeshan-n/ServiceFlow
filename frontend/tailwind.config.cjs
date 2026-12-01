/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: ['selector', '[data-theme="dark"]'],
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        graphite: {
          DEFAULT: 'var(--sf-primary)',
          2: 'var(--sf-primary-2)',
          800: 'var(--sf-primary-800)',
        },
        ink: '#17191C',
        foreground: 'var(--sf-ink)',
        surface: {
          DEFAULT: 'var(--sf-surface)',
          subtle: 'var(--sf-surface-subtle)',
          popover: 'var(--sf-surface-popover)',
        },
        signal: {
          DEFAULT: 'var(--sf-signal)',
          hover: 'var(--sf-signal-hover)',
          text: 'var(--sf-signal-text)',
          bg: 'var(--sf-signal-bg)',
        },
        paper: 'var(--sf-bg)',
        wash: 'var(--sf-wash)',
        line: 'var(--sf-line)',
        border: {
          DEFAULT: 'var(--sf-border)',
          strong: 'var(--sf-border-strong)',
        },
        'text-secondary': 'var(--sf-text-2)',
      },
      fontFamily: {
        body: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        display: ['Sora', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      borderRadius: {
        docket: '6px',
      },
    },
  },
  plugins: [],
}
