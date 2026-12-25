/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{html,js,jsx}'],
  // The stylesheet has its own element base; Preflight would reset list markers and heading sizes.
  // `container` is a component name here, not Tailwind's breakpoint box.
  corePlugins: { preflight: false, container: false },
  theme: {
    extend: {
      // Every colour is a semantic token that the three themes redefine, so a
      // utility follows the theme the reader picked.
      colors: {
        ground: 'var(--bg)',
        raised: 'var(--bg-raised)',
        surface: 'var(--surface)',
        ink: 'var(--text)',
        soft: 'var(--text-soft)',
        line: 'var(--line)',
        accent: { DEFAULT: 'var(--accent)', strong: 'var(--accent-strong)' },
        'accent-ink': { DEFAULT: 'var(--accent-ink)', strong: 'var(--accent-ink-strong)' },
      },
      fontFamily: {
        display: ['var(--font-display)'],
        body: ['var(--font-body)'],
      },
      // Sizes only: the line height comes from the element, as it always has.
      fontSize: {
        xs: 'var(--text-xs)',
        sm: 'var(--text-sm)',
        base: 'var(--text-base)',
        md: 'var(--text-md)',
        lg: 'var(--text-lg)',
        xl: 'var(--text-xl)',
        hero: 'var(--text-hero)',
      },
      letterSpacing: {
        display: 'var(--tracking-display)',
        label: 'var(--tracking-label)',
        micro: 'var(--tracking-micro)',
      },
      maxWidth: {
        shell: 'var(--container)',
        narrow: 'var(--container-narrow)',
      },
    },
  },
  plugins: [],
};
