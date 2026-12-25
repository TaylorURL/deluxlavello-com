import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));

const { version } = JSON.parse(readFileSync(here('./package.json'), 'utf8'));

// A meta theme colour cannot read a custom property, so the value is lifted from the token
// block at build time to keep it named in one place.
const themeColor = readFileSync(here('./src/styles/index.css'), 'utf8').match(
  /--delux-navy-950:\s*(#[0-9a-f]{3,8})/i,
)?.[1];

const shellValues = () => ({
  name: 'shell-values',
  transformIndexHtml: (html) => html.replace('<!--themecolor-->', themeColor ?? ''),
});

// Sent inside the page, not in the bundle: it reports and retries files that fail before the
// bundle has loaded. Indented to the depth it sits at in the page.
const errorReportScript = readFileSync(
  here('./src/components/layout/ErrorReportScript.html'),
  'utf8',
)
  .trimEnd()
  .replace(/^(?=.)/gm, '    ');

const inlineErrorReport = () => ({
  name: 'inline-error-report',
  transformIndexHtml: {
    // Before Vite reads the page, so it sees the script as part of index.html.
    order: 'pre',
    handler: (html) => html.replace('    <!--error-report-script-->', () => errorReportScript),
  },
});

// The server build only needs the module graph; copying public/ into it would
// duplicate every asset outside dist.
export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), inlineErrorReport(), shellValues()],
  build: {
    copyPublicDir: !isSsrBuild,
    target: 'es2022',
    modulePreload: { polyfill: false },
  },
  define: { __BUILD_VERSION__: JSON.stringify(version) },
  resolve: {
    alias: {
      '@app': here('./src'),
      '@components': here('./src/components'),
      '@sections': here('./src/components/sections'),
      '@views': here('./src/views'),
      '@constants': here('./src/constants'),
      '@context': here('./src/context'),
      '@hooks': here('./src/hooks'),
      '@i18n': here('./src/constants/translations'),
    },
  },
}));
