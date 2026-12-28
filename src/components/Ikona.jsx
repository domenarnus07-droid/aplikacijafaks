// © 2026 Domen Arnuš. Vse pravice pridržane.
// Emoji iz podatkov (predmeti, navade, dosežki) prikaže kot enotno črtno ikono.
// Česar ni na seznamu, ostane tako, kot je uporabnik vpisal.
const SLIKE = {
  '📐': 'ti-ruler-2', '⚛': 'ti-atom', '🌍': 'ti-language', '💻': 'ti-device-laptop', '🔬': 'ti-microscope',
  '📚': 'ti-books', '📝': 'ti-note', '📖': 'ti-book', '🗂': 'ti-folders', '🏛': 'ti-building-bank',
  '🔗': 'ti-link', '🖼': 'ti-photo', '📜': 'ti-script', '✅': 'ti-circle-check', '💪': 'ti-barbell',
  '🏅': 'ti-medal', '🏆': 'ti-trophy', '⏰': 'ti-alarm', '🍅': 'ti-clock-play', '🔥': 'ti-flame',
  '🌊': 'ti-ripple', '🧘': 'ti-yoga', '⚡': 'ti-bolt', '🤖': 'ti-robot', '💬': 'ti-message', '🃏': 'ti-cards',
  '🌟': 'ti-star', '⭐': 'ti-star', '🎓': 'ti-school', '🎤': 'ti-microphone', '🎨': 'ti-palette',
  '🗓': 'ti-calendar-event', '📅': 'ti-calendar-event', '💎': 'ti-diamond', '👑': 'ti-crown',
  '🏃': 'ti-run', '💧': 'ti-droplet', '😴': 'ti-moon', '🎯': 'ti-target', '🍎': 'ti-apple', '✍': 'ti-pencil',
  '🎵': 'ti-music', '🌿': 'ti-leaf', '☀': 'ti-sun', '🧠': 'ti-brain', '🏋': 'ti-barbell', '🚴': 'ti-bike',
  '🤸': 'ti-stretching', '🌧': 'ti-cloud-rain', '☕': 'ti-coffee', '🛋': 'ti-sofa', '📋': 'ti-clipboard-list',
  '🧭': 'ti-compass', '🗺': 'ti-sitemap', '🔖': 'ti-bookmark', '📊': 'ti-chart-bar', '🎉': 'ti-confetti',
  '🔑': 'ti-key', '🚀': 'ti-rocket', '😐': 'ti-mood-neutral', '💤': 'ti-zzz', '🦙': 'ti-device-desktop', '🔶': 'ti-letter-a',
  '📘': 'ti-note', '📗': 'ti-note', '📙': 'ti-note', '💡': 'ti-bulb', '📍': 'ti-map-pin', '👤': 'ti-user', '🌐': 'ti-world', '💾': 'ti-device-floppy', '📎': 'ti-paperclip', '🎧': 'ti-headphones',
}
const KROGI = { '🔴': 'var(--rdeca)', '🟡': 'var(--rumena)', '🟢': 'var(--zelena)', '🔵': 'var(--modra)' }

export default function Ikona({ e, barva }) {
  const z = String(e || '').replace(/\uFE0F/g, '').trim()
  if (KROGI[z]) return <span className="ikona-pika" style={{ background: KROGI[z] }} />
  if (SLIKE[z]) return <i className={`ti ${SLIKE[z]} ikona-znak`} style={barva && { color: barva }} aria-hidden="true" />
  return <>{e}</>
}
