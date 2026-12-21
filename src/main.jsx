import { createRoot } from 'react-dom/client'
import './global.css'
import App from './App'
import LiveInventory from './LiveInventory'

createRoot(document.getElementById('app')).render(new URLSearchParams(location.search).get('demo')==='1'||location.hash.startsWith('#DEMO-')||new URLSearchParams(location.search).has('match')?<App/>:<LiveInventory/>)
