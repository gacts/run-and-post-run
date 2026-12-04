import { defineConfig } from 'rolldown'

export default defineConfig({
  input: { main: 'src/stub.js', post: 'src/uploader.js' },
  platform: 'node',
  output: {
    dir: 'dist',
    format: 'es',
    entryFileNames: '[name].mjs',
    chunkFileNames: 'shared-[name].mjs',
    minify: true,
  },
})
