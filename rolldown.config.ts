import { defineConfig } from 'rolldown'

export default defineConfig({
  input: { main: 'src/main.ts', post: 'src/post.ts' },
  platform: 'node',
  output: {
    dir: 'dist',
    format: 'es',
    entryFileNames: '[name].mjs',
    chunkFileNames: 'shared-[name].mjs',
    minify: true,
  },
})
