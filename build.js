import { cp, mkdir } from 'node:fs/promises'
import { build, context } from 'esbuild'

const serve = process.argv.includes('--serve')
const config = {
  entryPoints: {main:'src/atlanta/main.jsx',demo:'src/main.jsx'},
  loader: {'.ttf':'file'}, assetNames:'fonts/[name]',
  outdir: 'dist',
  bundle: true,
  minify: !serve,
  define: { 'process.env.NODE_ENV': JSON.stringify(serve ? 'development' : 'production') },
  jsx: 'automatic',
  target: 'es2022',
}

await mkdir('dist', {recursive: true})
await cp('index.html', 'dist/index.html')
await cp('static','dist',{recursive:true})
await cp('value.html','dist/value.html')
await cp('data', 'dist/data', {recursive:true})
if (serve) {
  const app = await context(config)
  await app.watch()
  const {port} = await app.serve({servedir: 'dist', host: '127.0.0.1', port: Number(process.env.PORT || 4173)})
  console.log(`Motorlist running at http://127.0.0.1:${port}`)
} else {
  await build(config)
}
