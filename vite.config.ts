import fs from 'node:fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function patchSafariRegexLookbehinds(code: string, id = ''): string {
  let out = code;

  // 1. mdast-util-gfm-autolink-literal email autolink lookbehind
  // (findEmail already calls previous(match, true) to check the leading character)
  if (id.includes('mdast-util-gfm-autolink-literal') || out.includes('(?<=^|\\s|\\p{P}|\\p{S})')) {
    out = out.replace(/\(\?<=\^\|\\s\|\\p\{P\}\|\\p\{S\}\)/g, '');
  }

  // 2. mermaid ganttDiagram named capture groups (?<ids>...) -> positional group (1)
  if (id.includes('ganttDiagram') || id.includes('mermaid')) {
    if (out.includes('(?<ids>')) {
      out = out
        .replace(/\(\?<ids>\[\\d\\w- \]\+\)/g, '([\\d\\w- ]+)')
        .replace(/\.groups\.ids\b/g, '[1]');
    }
  }

  // 3. marked inline blockSkip named capture groups (?<a>...) / (?<b>...) -> positional groups
  // Keep precode- as group 2 so marked's `r[2] ? r[2].length : 0` stays intact.
  if (id.includes('marked') || out.includes('precode-code')) {
    if (out.includes('(?<a>`+)')) {
      out = out.replace(/\(\?<a>`\+\)\[\^`\]\+\\k<a>/g, '(`+)[^`]+\\1');
    }
    if (out.includes('(?<b>`+)')) {
      out = out.replace(/\(\?<b>`\+\)\[\^`\]\+\\k<b>/g, '(`+)[^`]+\\3');
    }
    if (out.includes('"(?<!`)()"')) {
      out = out.replace(/"\(\?<!`\)\(\)"/g, '"(^^|[^`])"');
    }
  }

  return out;
}

function iosSafariRegexCompatPlugin() {
  return {
    name: 'ios-safari-regex-compat',
    enforce: 'pre' as const,
    transform(code: string, id: string) {
      if (
        id.includes('mdast-util-gfm-autolink-literal') ||
        id.includes('ganttDiagram') ||
        id.includes('marked') ||
        id.includes('mermaid')
      ) {
        const patched = patchSafariRegexLookbehinds(code, id);
        if (patched !== code) {
          return { code: patched, map: null };
        }
      }
      return null;
    },
  };
}

export default defineConfig(({ mode }) => {
    loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
        hmr: false,
      },
      plugins: [
        iosSafariRegexCompatPlugin(),
        react(),
        tailwindcss(),
      ],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, './src'),
        },
        dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      },
      build: {
        rollupOptions: {
          output: {
            manualChunks(id) {
              if (!id.includes('node_modules')) return undefined;
              if (id.includes('/react-dom/') || id.includes('/react/') || id.includes('/scheduler/')) {
                return 'vendor-react';
              }
              if (id.includes('/motion/') || id.includes('/framer-motion/')) {
                return 'vendor-motion';
              }
              if (id.includes('/lucide-react/')) {
                return 'vendor-icons';
              }
              if (id.includes('/firebase/') || id.includes('/@firebase/')) {
                return 'vendor-firebase';
              }
              if (id.includes('/three/')) {
                return 'vendor-three';
              }
              if (id.includes('/recharts/') || id.includes('/d3-') || id.includes('/react-redux/') || id.includes('/use-sync-external-store/')) {
                return 'vendor-charts';
              }
              if (
                id.includes('/docx/') ||
                id.includes('/pptxgenjs/') ||
                id.includes('/jspdf/') ||
                id.includes('/jszip/')
              ) {
                return 'vendor-docs';
              }
              if (
                id.includes('/react-markdown/') ||
                id.includes('/remark-') ||
                id.includes('/rehype-') ||
                id.includes('/unified/') ||
                id.includes('/mdast-') ||
                id.includes('/hast-') ||
                id.includes('/micromark')
              ) {
                return 'vendor-markdown';
              }
              if (id.includes('/katex/')) {
                return 'vendor-katex';
              }
              return undefined;
            },
          },
        },
      },
      optimizeDeps: {
        include: [
          'react',
          'react-dom',
          'react-dom/client',
          'react/jsx-runtime',
          'react/jsx-dev-runtime',
          '@dnd-kit/core',
          '@dnd-kit/sortable',
          '@dnd-kit/utilities',
          'motion/react',
          'lucide-react',
          'react-markdown',
          'remark-gfm',
          'react-syntax-highlighter',
          'react-syntax-highlighter/dist/esm/styles/prism',
          'cannon-es',
          'd3',
          'docx',
          'firebase/app',
          'firebase/auth',
          'fuse.js',
          'JSCPP',
          'jspdf',
          'jszip',
          'mermaid',
          'pptxgenjs',
          'recharts',
          'three',
          'three/examples/jsm/controls/OrbitControls.js',
          'three/examples/jsm/environments/RoomEnvironment.js',
          'three/examples/jsm/exporters/GLTFExporter.js',
          'three/examples/jsm/exporters/OBJExporter.js',
          'three/examples/jsm/loaders/GLTFLoader.js',
          'three/examples/jsm/loaders/MTLLoader.js',
          'three/examples/jsm/loaders/OBJLoader.js',
        ],
        esbuildOptions: {
          plugins: [
            {
              name: 'esbuild-ios-safari-regex-compat',
              setup(build) {
                build.onLoad({ filter: /(?:mdast-util-gfm-autolink-literal[\\/]lib[\\/]index|ganttDiagram-[^\\/]+|marked\.esm|marked\.umd)\.(?:m?js|cjs)$/ }, async (args) => {
                  const source = await fs.promises.readFile(args.path, 'utf8');
                  return {
                    contents: patchSafariRegexLookbehinds(source, args.path),
                    loader: 'js',
                  };
                });
              },
            },
          ],
        },
      },
    };
});
