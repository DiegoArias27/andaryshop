import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// The browser's own back/forward scroll restoration ('auto', the default)
// races against Catalog.tsx's own POP-triggered restore effect — whichever
// one scrolls last wins, and the browser's can fire after ours already
// settled, snapping the page back to the top. Turning it off hands scroll
// restoration entirely to the app, which already does it deliberately.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
