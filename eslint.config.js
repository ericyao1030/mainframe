import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';

// Each place names only what it uses, so a slip such as `document` in a Node file is caught.
const readOnly = (...names) => Object.fromEntries(names.map((name) => [name, 'readonly']));
const nodeGlobals = readOnly('console', 'process', 'URL', 'setTimeout', 'clearTimeout', 'AbortController');

export default defineConfig([
  globalIgnores(['out/', 'coverage/']),
  js.configs.recommended,
  {
    files: ['**/*.js', '**/*.cjs'],
    ignores: ['src/window/**'],
    languageOptions: { globals: nodeGlobals },
  },
  // Electron's sandbox needs the preload script to use `require`.
  { files: ['src/preload.cjs'], languageOptions: { sourceType: 'commonjs' } },
  {
    files: ['src/window/**'],
    languageOptions: { globals: readOnly('window', 'document', 'AudioContext') },
  },
]);
