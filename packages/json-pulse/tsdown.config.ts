import { defineConfig } from 'tsdown';

export default defineConfig([
  {
    entry: {
      index: 'src/index.ts',
    },
    format: ['esm'],
    dts: true,
    clean: true,
    sourcemap: true,
    minify: true,
    banner: {
      js: '"use client";',
    },
    deps: {
      neverBundle: ['react', 'react-dom', 'react/jsx-runtime'],
    },
    outExtensions: () => ({
      js: '.mjs',
      dts: '.d.ts',
    }),
  },
  {
    entry: {
      'core/index': 'src/core/index.ts',
    },
    format: ['esm'],
    dts: true,
    clean: false,
    sourcemap: true,
    minify: true,
    outExtensions: () => ({
      js: '.mjs',
      dts: '.d.ts',
    }),
  },
]);
