import { WorkspaceFile } from '../types';

export function detectWorkspaceLanguages(files: WorkspaceFile[]): string[] {
  const langs = new Set<string>();
  for (const f of files) {
    const base = f.path.split('/').pop()?.toLowerCase() || '';
    const ext = base.includes('.') ? base.split('.').pop() || '' : '';
    if (ext === 'tsx' || ext === 'ts' || ext === 'mts' || ext === 'cts') langs.add('TypeScript');
    else if (ext === 'jsx' || ext === 'js' || ext === 'mjs' || ext === 'cjs') langs.add('JavaScript');
    else if (ext === 'vue') langs.add('Vue');
    else if (ext === 'svelte') langs.add('Svelte');
    else if (ext === 'astro') langs.add('Astro');
    else if (ext === 'html' || ext === 'htm') langs.add('HTML');
    else if (ext === 'css' || ext === 'scss' || ext === 'sass' || ext === 'less') langs.add('CSS');
    else if (ext === 'py' || ext === 'pyw') langs.add('Python');
    else if (ext === 'json' || ext === 'jsonc' || ext === 'json5') langs.add('JSON');
    else if (ext === 'sql') langs.add('SQL');
    else if (ext === 'go') langs.add('Go');
    else if (ext === 'rs') langs.add('Rust');
    else if (ext === 'cpp' || ext === 'cc' || ext === 'cxx' || ext === 'c' || ext === 'h' || ext === 'hh' || ext === 'hpp') langs.add('C/C++');
    else if (ext === 'java') langs.add('Java');
    else if (ext === 'kt' || ext === 'kts') langs.add('Kotlin');
    else if (ext === 'scala') langs.add('Scala');
    else if (ext === 'cs') langs.add('C#');
    else if (ext === 'fs' || ext === 'fsx') langs.add('F#');
    else if (ext === 'gradle') langs.add('Gradle');
    else if (ext === 'frag' || ext === 'vert' || ext === 'glsl' || ext === 'wgsl' || ext === 'hlsl') langs.add('GLSL');
    else if (ext === 'bf' || ext === 'b') langs.add('Brainfuck');
    else if (ext === 'md' || ext === 'mdx') langs.add('Markdown');
    else if (ext === 'php') langs.add('PHP');
    else if (ext === 'rb') langs.add('Ruby');
    else if (ext === 'swift') langs.add('Swift');
    else if (ext === 'dart') langs.add('Dart');
    else if (ext === 'lua') langs.add('Lua');
    else if (ext === 'sh' || ext === 'bash' || ext === 'zsh' || ext === 'ps1') langs.add('Shell');
    else if (ext === 'yml' || ext === 'yaml') langs.add('YAML');
    else if (ext === 'toml') langs.add('TOML');
    else if (ext === 'xml') langs.add('XML');
    else if (ext === 'zig') langs.add('Zig');
    else if (ext === 'ex' || ext === 'exs') langs.add('Elixir');
    else if (ext === 'hs') langs.add('Haskell');
    else if (ext === 'r') langs.add('R');
    else if (ext === 'jl') langs.add('Julia');
    else if (ext === 'pl' || ext === 'pm') langs.add('Perl');
    else if (base === 'dockerfile') langs.add('Docker');
    else if (base === 'makefile') langs.add('Makefile');
  }
  return Array.from(langs);
}
