import { createHighlighterCore, type HighlighterCore } from 'shiki/core';
import { createOnigurumaEngine } from 'shiki/engine/oniguruma';

/**
 * Shiki runs in the browser only, so the engine, themes, and every language
 * are loaded lazily. The app stays usable offline: a failed import falls back
 * to a plain code block in the component.
 */

type Loader = () => Promise<unknown>;

const LANGUAGE_ALIASES: Record<string, string> = {
  bash: 'bash',
  c: 'c',
  'c++': 'cpp',
  clike: 'c',
  console: 'shellscript',
  cpp: 'cpp',
  csharp: 'csharp',
  cs: 'csharp',
  css: 'css',
  docker: 'docker',
  dockerfile: 'docker',
  go: 'go',
  golang: 'go',
  html: 'html',
  ini: 'ini',
  java: 'java',
  javascript: 'javascript',
  js: 'javascript',
  json: 'json',
  jsonc: 'jsonc',
  jsx: 'jsx',
  kotlin: 'kotlin',
  markdown: 'markdown',
  md: 'markdown',
  php: 'php',
  plaintext: 'text',
  py: 'python',
  python: 'python',
  rb: 'ruby',
  ruby: 'ruby',
  rust: 'rust',
  sh: 'shellscript',
  shell: 'shellscript',
  shellscript: 'shellscript',
  sql: 'sql',
  swift: 'swift',
  text: 'text',
  toml: 'toml',
  ts: 'typescript',
  tsx: 'tsx',
  typescript: 'typescript',
  xml: 'xml',
  yaml: 'yaml',
  yml: 'yaml',
};

const LANGUAGE_LOADERS: Record<string, Loader> = {
  bash: () => import('shiki/langs/bash.mjs'),
  c: () => import('shiki/langs/c.mjs'),
  cpp: () => import('shiki/langs/cpp.mjs'),
  csharp: () => import('shiki/langs/csharp.mjs'),
  css: () => import('shiki/langs/css.mjs'),
  docker: () => import('shiki/langs/docker.mjs'),
  go: () => import('shiki/langs/go.mjs'),
  html: () => import('shiki/langs/html.mjs'),
  ini: () => import('shiki/langs/ini.mjs'),
  java: () => import('shiki/langs/java.mjs'),
  javascript: () => import('shiki/langs/javascript.mjs'),
  json: () => import('shiki/langs/json.mjs'),
  jsonc: () => import('shiki/langs/jsonc.mjs'),
  jsx: () => import('shiki/langs/jsx.mjs'),
  kotlin: () => import('shiki/langs/kotlin.mjs'),
  markdown: () => import('shiki/langs/markdown.mjs'),
  php: () => import('shiki/langs/php.mjs'),
  python: () => import('shiki/langs/python.mjs'),
  ruby: () => import('shiki/langs/ruby.mjs'),
  rust: () => import('shiki/langs/rust.mjs'),
  shellscript: () => import('shiki/langs/shellscript.mjs'),
  sql: () => import('shiki/langs/sql.mjs'),
  swift: () => import('shiki/langs/swift.mjs'),
  toml: () => import('shiki/langs/toml.mjs'),
  tsx: () => import('shiki/langs/tsx.mjs'),
  typescript: () => import('shiki/langs/typescript.mjs'),
  xml: () => import('shiki/langs/xml.mjs'),
  yaml: () => import('shiki/langs/yaml.mjs'),
};

const LIGHT_THEME = 'github-light';
const DARK_THEME = 'github-dark';

let highlighterPromise: Promise<HighlighterCore> | null = null;
const loadedLanguages = new Set<string>();
const cache = new Map<string, string>();

function resolveLanguage(language: string | undefined) {
  const key = (language ?? 'text').trim().toLowerCase();
  return LANGUAGE_ALIASES[key] ?? 'text';
}

function getHighlighter() {
  highlighterPromise ??= createHighlighterCore({
    engine: createOnigurumaEngine(import('shiki/wasm')),
    langs: [],
    themes: [import('shiki/themes/github-light.mjs'), import('shiki/themes/github-dark.mjs')],
  });

  return highlighterPromise;
}

/** Returns highlighted HTML scoped to the `.code-block` wrapper, or null for plain text. */
export async function highlightCode(code: string, language?: string) {
  const lang = resolveLanguage(language);
  if (lang === 'text') return null;

  const key = `${lang}\u0000${code}`;
  const cached = cache.get(key);
  if (cached) return cached;

  const highlighter = await getHighlighter();
  const loader = LANGUAGE_LOADERS[lang];

  if (loader && !loadedLanguages.has(lang)) {
    await highlighter.loadLanguage((await loader()) as Parameters<HighlighterCore['loadLanguage']>[number]);
    loadedLanguages.add(lang);
  }

  const html = highlighter.codeToHtml(code, {
    defaultColor: false,
    lang: loadedLanguages.has(lang) ? lang : 'text',
    themes: { dark: DARK_THEME, light: LIGHT_THEME },
  });

  cache.set(key, html);
  return html;
}

/** Human label for the code block header. */
export function codeLanguageLabel(language: string | undefined) {
  const lang = resolveLanguage(language);
  return lang === 'text' ? 'text' : lang;
}
