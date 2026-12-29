/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f0fdf4',
          100: '#dcfce7',
          500: '#10b981',
          600: '#059669',
          700: '#047857',
        },
        // Semantic aliases — map to existing slate/emerald so no visuals change.
        // Use these in new code; migrate old slate-* usage over time.
        surface: {
          DEFAULT: '#f8fafc',   // slate-50   — page bg (light)
          raised:  '#ffffff',   // card bg (light)
          sunken:  '#f1f5f9',   // slate-100
          inverse: '#0f172a',   // slate-900  — page bg (dark)
        },
        border: {
          subtle:  '#e2e8f0',   // slate-200
          DEFAULT: '#cbd5e1',   // slate-300
          strong:  '#94a3b8',   // slate-400
        },
        content: {
          DEFAULT: '#1e293b',   // slate-800
          muted:   '#64748b',   // slate-500
          subtle:  '#94a3b8',   // slate-400
          inverse: '#f8fafc',
        },
        accent: {
          DEFAULT: '#10b981',   // emerald-500
          hover:   '#059669',   // emerald-600
          soft:    '#ecfdf5',   // emerald-50
        },
        // Neutral dark-mode surfaces (use with dark: variants)
        night: {
          DEFAULT: '#0b0c0e',  // page
          raised:  '#141518',  // cards, bars
          control: '#1a1b1f',  // inputs, hover
          active:  '#2a2c31',  // selected, input borders
          line:    '#23252b',  // dividers
        },
        // Hero card: deep green with mint and amber marks
        forest: { DEFAULT: '#063f2f', deep: '#04291f', mint: '#4ade9f', amber: '#ffc94d' },
        // Month card on the phone app's home
        navy: '#14213d',
        // Chart palette — replaces one-off hexes in Reports/Dashboard.
        chart: {
          1: '#10b981', // emerald
          2: '#3b82f6', // blue
          3: '#8b5cf6', // violet
          4: '#ec4899', // pink
          5: '#f59e0b', // amber
          6: '#14b8a6', // teal
          7: '#6366f1', // indigo
          8: '#ef4444', // red
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'sans-serif'],
      },
      borderRadius: {
        // Adds named steps alongside Tailwind defaults; existing rounded-* classes keep working.
        card: '1rem',    // 16px — standard card
        modal: '1.25rem' // 20px — modal shell
      },
      boxShadow: {
        card:       '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 16px -8px rgba(15, 23, 42, 0.08)',
        'card-hover':'0 1px 2px rgba(15, 23, 42, 0.05), 0 12px 28px -12px rgba(15, 23, 42, 0.14)',
        glass:      '0 10px 40px -12px rgba(15, 23, 42, 0.25)',
      },
    },
  },
  plugins: [],
}
