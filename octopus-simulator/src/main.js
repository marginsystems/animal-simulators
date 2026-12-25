import './style.css'
if (import.meta.env.VITE_PROOF && new URLSearchParams(location.search).has('proof')) import('./proof.js'); else import('./game.js')
