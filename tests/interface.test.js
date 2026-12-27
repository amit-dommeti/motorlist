import {test} from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'

// Exercise the complete layout in both modes, including opening Watch with saved VINs.
test('the real catalog shares the original Motorlist UI and keeps the demo isolated', async () => {
  const bundle = await build({
    stdin: {
      contents: `
        import {renderToStaticMarkup} from 'react-dom/server'
        import App from './src/App.jsx'
        import {WatchHome} from './src/Watch.jsx'
        import {catalog} from './src/catalog.js'
        import {feeds} from './src/live-feed.js'
        import rx from './data/rx.json'
        import fresh from './data/new.json'
        import used from './data/used.json'
        import shortlist from './data/shortlist.json'
        import other from './data/other.json'
        import rz from './data/rz.json'
        import market from './data/rz-market.json'
        const {inventory} = catalog(feeds.map(feed=>({feed,data:({rx,new:fresh,used,other,rz,'rz-market':market,shortlist})[feed]})))
        const saved = inventory.slice(0, 1)
        export const render = live => renderToStaticMarkup(<App live={live} />)
        export const watch = renderToStaticMarkup(<WatchHome saved={saved} live watches={[]} missing={[]}
          changes={{added:[], drops:[], proved:[], steals:[]}} />)
        export const savedVin = saved[0]?.vin
      `, loader:'jsx',resolveDir:process.cwd(),
    },
    jsx:'automatic', platform:'node', format:'cjs', bundle:true, write:false, loader:{'.css':'empty'},
  })
  const {createRequire} = await import('node:module')
  const module = {exports:{}}
  new Function('module','exports','require',bundle.outputFiles[0].text)(module, module.exports, createRequire(import.meta.url))
  const {render, watch, savedVin} = module.exports
  const live = render(true)
  for (const page of [live,render(false)]) {
    for (const item of ['Vehicle inventory','Watch search','Find my match','List view','Grid view','Deal guide','Mark Levinson'])
      assert.ok(page.includes(item), item)
  }
  assert.doesNotMatch(live,/Sample data|Illustrative offers|Fictional listings|DEMO-|Find your next great deal/)
  assert.match(live,/Reload latest inventory/)
  assert.match(render(false),/Sample data/)
  assert.ok(!savedVin || watch.includes(savedVin.slice(-6)))
})
