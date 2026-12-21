import { createRoot } from 'react-dom/client'
import './global.css'
import App from './App'

const demo = new URLSearchParams(location.search).get('demo') === '1' || location.hash.startsWith('#DEMO-')
if (demo) document.title = 'Motorlist · Vehicle comparison demo'
createRoot(document.getElementById('app')).render(<App live={!demo} />)
