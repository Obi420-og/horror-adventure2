import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { validateScenes } from './game/scenes'
import { audio } from './audio/AudioEngine'

if (import.meta.env.DEV) {
  const errors = validateScenes()
  if (errors.length) {
    console.error('Scene graph errors:', errors)
  }
  ;(window as unknown as { __ashfallAudio: typeof audio }).__ashfallAudio = audio
}

createRoot(document.getElementById('root')!).render(<App />)
