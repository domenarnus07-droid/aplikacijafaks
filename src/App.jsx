// © 2026 Domen Arnuš. Vse pravice pridržane.
import Ikona from './components/Ikona.jsx'
import { useState, useEffect, useCallback, useRef, createContext, useContext, lazy, Suspense } from 'react'
import { obrniList, poberiUre } from './vstop.jsx'
import { Noga } from './components/Stran.jsx'
import { registrirajToast } from './toast.js'
import GlobalnoIskanje  from './components/GlobalnoIskanje.jsx'
import PomodoroTimer    from './components/PomodoroTimer.jsx'
import SplashScreen     from './components/SplashScreen.jsx'
import TipkovneBliznjice from './components/TipkovneBliznjice.jsx'
import HitroZajemanje   from './components/HitroZajemanje.jsx'
import TedeniskiPregled from './components/TedeniskiPregled.jsx'
import GlobalniAI      from './components/GlobalniAI.jsx'
import Predmeti3D      from './components/Predmeti3D.jsx'
import PwaUpdate       from './components/PwaUpdate.jsx'
import { odkleniDosezek, DOSEZKI } from './dosezki.js'
import { preveriPovezavo, zamenjajUporabnika } from './api.js'
import { uskladi, zacniSinhro } from './sinhro.js'
import { menjajTemo, odpriIzGumba } from './tema.js'
import { nastaviSlogKode } from './knjiznice.js'
import StudyMusic        from './components/StudyMusic.jsx'
import HitraSeja         from './components/HitraSeja.jsx'
import Meni              from './components/Meni.jsx'
import HitriGumb         from './components/HitriGumb.jsx'
import Prijava           from './pages/Prijava.jsx'

export const AppKontekst = createContext(null)
export function useApp() { return useContext(AppKontekst) }

export const PREDMETI_PRIVZETI = [
  { id: 'matematika',  ime: 'Matematika',  ikona: '📐', barva: '#2563EB' },
  { id: 'fizika',      ime: 'Fizika',      ikona: '⚛️',  barva: '#22C55E' },
  { id: 'anglescina',  ime: 'Angleščina',  ikona: '🌍', barva: '#F59E0B' },
  { id: 'informatika', ime: 'Informatika', ikona: '💻', barva: '#EF4444' },
  { id: 'kemija',      ime: 'Kemija',      ikona: '🔬', barva: '#8B5CF6' },
]

function beriPredmete() {
  try {
    const s = localStorage.getItem('studyos-predmeti')
    if (s) { const p = JSON.parse(s); if (Array.isArray(p) && p.length > 0) return p }
  } catch {}
  return PREDMETI_PRIVZETI
}

// ── Toast ─────────────────────────────────────────────────────────────────────
function ToastPonudnik({ children }) {
  const [toasti, setToasti] = useState([])
  const dodajToast = useCallback((sporocilo, tip = 'uspeh') => {
    const id = Date.now() + Math.random()
    setToasti(prev => [...prev, { id, sporocilo, tip }])
    setTimeout(() => setToasti(prev => prev.filter(t => t.id !== id)), 3500)
  }, [])
  useEffect(() => { registrirajToast(dodajToast); return () => registrirajToast(null) }, [dodajToast])
  const ikona = { uspeh: '✓', napaka: '✕', info: 'ℹ' }
  return (
    <>
      {children}
      <div className="toast-vsebnik">
        {toasti.map(t => (
          <div key={t.id} className={`toast ${t.tip}`}>
            <span className="toast-ikona">{ikona[t.tip] ?? '•'}</span>
            {t.sporocilo}
          </div>
        ))}
      </div>
    </>
  )
}

// Vrstni red je enak kot v meniju, po njem se ravna smer prehoda
const STRANI = {
  danes:      { oznaka: 'Danes',      ikona: 'ti-sun',              nalozi: () => import('./pages/Danes.jsx') },
  zapiski:    { oznaka: 'Zapiski',    ikona: 'ti-notebook',         nalozi: () => import('./pages/Zapiski.jsx') },
  naloge:     { oznaka: 'Naloge',     ikona: 'ti-checkbox',            nalozi: () => import('./pages/Naloge.jsx') },
  urnik:      { oznaka: 'Urnik',      ikona: 'ti-calendar-week',    nalozi: () => import('./pages/Urnik.jsx') },
  izpiti:     { oznaka: 'Izpiti',     ikona: 'ti-calendar-event',   nalozi: () => import('./pages/Izpiti.jsx') },
  ocene:      { oznaka: 'Ocene',      ikona: 'ti-star',             nalozi: () => import('./pages/Ocene.jsx') },
  kviz:       { oznaka: 'Kviz',       ikona: 'ti-cards',            nalozi: () => import('./pages/GlobalniKviz.jsx') },
  vzorec:     { oznaka: 'Miselni vzorci', ikona: 'ti-share',        nalozi: () => import('./pages/MiselniVzorec.jsx') },
  bralnik:    { oznaka: 'Bralnik',   ikona: 'ti-bookmarks',        nalozi: () => import('./pages/Bralnik.jsx') },
  koledar:    { oznaka: 'Koledar',    ikona: 'ti-calendar',         nalozi: () => import('./pages/Koledar.jsx') },
  semester:   { oznaka: 'Semester',   ikona: 'ti-timeline',         nalozi: () => import('./pages/Semester.jsx') },
  projekti:   { oznaka: 'Projekti',   ikona: 'ti-users',            nalozi: () => import('./pages/Projekti.jsx') },
  pregled:    { oznaka: 'Pregled',    ikona: 'ti-layout-dashboard', nalozi: () => import('./pages/Dashboard.jsx') },
  statistike: { oznaka: 'Statistike', ikona: 'ti-chart-bar',        nalozi: () => import('./pages/Statistike.jsx') },
  navade:     { oznaka: 'Navade',    ikona: 'ti-repeat',            nalozi: () => import('./pages/Navade.jsx') },
  dosezki:    { oznaka: 'Dosežki',    ikona: 'ti-trophy',           nalozi: () => import('./pages/Dosezki.jsx') },
  nastavitve: { oznaka: 'Nastavitve', ikona: 'ti-settings',         nalozi: () => import('./pages/Nastavitve.jsx') },
}

// Vsaka stran je svoja datoteka: najprej se naloži odprta, ostale v prostem času
for (const s of Object.values(STRANI)) s.komponenta = lazy(s.nalozi)

function beriPrijavo() {
  try {
    const jwt      = localStorage.getItem('studyos-jwt')
    const username = localStorage.getItem('studyos-username')
    const vloga    = localStorage.getItem('studyos-vloga')
    if (username) return { username, vloga: vloga || 'uporabnik', jwt }
  } catch {}
  return null
}

export default function App() {
  const [splash,          setSplash]          = useState(true)
  const [prijavljenUporabnik, setPrijavljenUporabnik] = useState(beriPrijavo)
  const [stran,           nastaviStran]       = useState(() => { const p = location.hash.slice(2).split('?')[0]; return STRANI[p] ? p : 'danes' })
  const [temno,           uveljaviTemo]       = useState(() => {
    try { return localStorage.getItem('studyos-tema') === 'temno' } catch { return false }
  })
  const [aktivniPredmet,  setAktivniPredmet]  = useState(null)
  const [nalogeBadge,     setNalogeBadge]     = useState(() => {
    try { return JSON.parse(localStorage.getItem('studyos-local-naloge') || '[]').filter(n => !n.opravljeno).length } catch { return 0 }
  })
  const [iskanjeOdprto,   setIskanjeOdprto]   = useState(false)
  const [predmeti,        setPredmeti]        = useState(beriPredmete)
  const [bliznjiceOdprte, setBliznjiceOdprte] = useState(false)
  const [hitroZajem,      setHitroZajem]      = useState(false)
  const [aktivniTag,      setAktivniTag]      = useState(null)
  const [tedenski,        setTedenski]        = useState(false)
  const [dosezekPopup,    setDosezekPopup]    = useState(null)
  const [hitraSeja,       setHitraSeja]       = useState(false)
  const [jeOnline,        setJeOnline]        = useState(null)  // null = preverjanje
  const [vseTagi,         setVseTagi]         = useState(() => {
    try { return JSON.parse(localStorage.getItem('studyos-tagi-cache') || '[]') } catch { return [] }
  })
  const [barvaAkcent,     setBarvaAkcent]     = useState(() =>
    localStorage.getItem('studyos-barva-akcent') || '#2563EB'
  )

  const setTemno = useCallback(nova => {
    const v = typeof nova === 'function' ? nova(document.body.classList.contains('temno')) : nova
    if (v !== document.body.classList.contains('temno')) menjajTemo(v, () => uveljaviTemo(v))
  }, [])

  useEffect(() => {
    document.body.classList.toggle('temno', temno)
    localStorage.setItem('studyos-tema', temno ? 'temno' : 'svetlo')
    nastaviSlogKode(temno)
  }, [temno])

  useEffect(() => {
    document.title = `${STRANI[stran]?.oznaka ?? 'Danes'} · StudyOS`
  }, [stran])

  // Ostale strani v prostem času, da je preklop takojšen
  useEffect(() => {
    if (!prijavljenUporabnik) return
    const t = setTimeout(() => Object.values(STRANI).forEach(s => s.nalozi().catch(() => {})), 2500)
    return () => clearTimeout(t)
  }, [prijavljenUporabnik])

  function odjava() {
    for (const k of ['jwt', 'username', 'vloga']) localStorage.removeItem(`studyos-${k}`)
    setPrijavljenUporabnik(null)
  }
  // Prijava je potekla: nazaj na prijavo, podatki v brskalniku ostanejo
  useEffect(() => {
    window.addEventListener('studyos:prijava-potekla', odjava)
    return () => window.removeEventListener('studyos:prijava-potekla', odjava)
  }, [])

  // Ocene, izpiti, navade in projekti v računu; odprta stran pokaže, kar pride z druge naprave
  const [sveze, setSveze] = useState(0)
  const odprtoOb = useRef(performance.now()), stranRef = useRef(stran)
  stranRef.current = stran
  // Pred menjavo se stari list obrne kot v zvezku
  const setStran = useCallback(k => {
    if (k !== stranRef.current && STRANI[k]) {
      const vrsta = Object.keys(STRANI)
      if (!poberiUre(stranRef.current, k)) obrniList(vrsta.indexOf(k) > vrsta.indexOf(stranRef.current) ? 1 : -1)
      odprtoOb.current = performance.now()
    }
    nastaviStran(k)
  }, [])
  useEffect(() => {
    // podatki iz računa počakajo, da se stran do konca sestavi
    let t = 0
    const h = () => { clearTimeout(t); t = setTimeout(() => { setPredmeti(beriPredmete()); setSveze(n => n + 1) }, Math.max(0, odprtoOb.current + 1900 - performance.now())) }
    window.addEventListener('studyos:sinhro', h)
    const ustavi = zacniSinhro()
    return () => { clearTimeout(t); window.removeEventListener('studyos:sinhro', h); ustavi() }
  }, [])

  // Preverjanje povezave z backendom
  useEffect(() => {
    let aktiven = true
    const preveri = async () => {
      const ok = await preveriPovezavo()
      if (aktiven) setJeOnline(ok)
    }
    preveri()
    const interval = setInterval(preveri, 30000)  // vsako 30s
    return () => { aktiven = false; clearInterval(interval) }
  }, [])

  // Apply accent color as CSS variable
  useEffect(() => {
    document.documentElement.style.setProperty('--modra', barvaAkcent)
    // Derived lighter shade for backgrounds
    document.documentElement.style.setProperty('--modra-akcent', barvaAkcent)
    localStorage.setItem('studyos-barva-akcent', barvaAkcent)
  }, [barvaAkcent])

  // Začetni zaslon počaka na podatke iz računa, a največ dve sekundi in pol
  const [prvaSinhro] = useState(() => Promise.race([uskladi({ tudiMedPisanjem: true }), new Promise(r => setTimeout(r, 2500))]))
  const konecSplasha = useCallback(() => prvaSinhro.finally(() => setSplash(false)), [prvaSinhro])

  function shraniPredmete(novi) {
    setPredmeti(novi)
    try { localStorage.setItem('studyos-predmeti', JSON.stringify(novi)) } catch {}
  }

  // ── Bližnjice ─────────────────────────────────────────────────────────────
  useEffect(() => {
    function handler(e) {
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.key === 'k') { e.preventDefault(); setIskanjeOdprto(o => !o); return }
      if (ctrl && e.shiftKey && (e.key === 'N' || e.key === 'n')) {
        e.preventDefault(); setHitroZajem(o => !o); return
      }
      if (ctrl && e.shiftKey && (e.key === 'A' || e.key === 'a')) {
        e.preventDefault()
        window.dispatchEvent(new CustomEvent('studyos:toggle-ai'))
        return
      }
      if (ctrl && e.key === 'n') {
        e.preventDefault(); setStran('zapiski')
        setTimeout(() => window.dispatchEvent(new CustomEvent('studyos:nov-zapisek')), 80); return
      }
      if (ctrl && e.key === 't') {
        e.preventDefault(); setStran('naloge')
        setTimeout(() => window.dispatchEvent(new CustomEvent('studyos:nova-naloga')), 80); return
      }
      if (e.key === '?' && !['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName)) {
        e.preventDefault(); setBliznjiceOdprte(o => !o); return
      }
      if (e.key === 'Escape') { setIskanjeOdprto(false); setBliznjiceOdprte(false); setHitroZajem(false) }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  // ── Deep link: read hash on mount ──────────────────────────────────────────
  useEffect(() => {
    const hash = window.location.hash
    if (hash.startsWith('#/')) {
      const [page, query] = hash.slice(2).split('?')
      if (page && STRANI[page]) setStran(page)
      if (page === 'zapiski' && query) {
        const params = new URLSearchParams(query)
        const noteId = params.get('z')
        if (noteId) localStorage.setItem('studyos-zadnji-zapisek', noteId)
      }
    }
  }, [])

  // Gumb Nazaj v brskalniku in ročno vpisan naslov
  useEffect(() => {
    const h = () => { const p = location.hash.slice(2).split('?')[0]; if (STRANI[p]) setStran(p) }
    window.addEventListener('hashchange', h)
    return () => window.removeEventListener('hashchange', h)
  }, [])

  // ── Deep link: sync hash on navigation ─────────────────────────────────────
  useEffect(() => {
    if (location.hash.slice(2).split('?')[0] !== stran) window.location.hash = `#/${stran}`
  }, [stran])

  useEffect(() => {
    const h = () => setStran('nastavitve')
    window.addEventListener('studyos:pojdi-nastavitve', h)
    return () => window.removeEventListener('studyos:pojdi-nastavitve', h)
  }, [])

  // Dosezek listener
  useEffect(() => {
    const h = e => {
      const def = DOSEZKI.find(d => d.id === e.detail?.id)
      if (def) {
        setDosezekPopup(def)
        setTimeout(() => setDosezekPopup(null), 4000)
      }
    }
    window.addEventListener('studyos:dosezek', h)
    return () => window.removeEventListener('studyos:dosezek', h)
  }, [])

  // Dnevni opomnik za učenje
  useEffect(() => {
    function preveriDnevniOpomnik() {
      try {
        const cfg = JSON.parse(localStorage.getItem('studyos-dnevni-opomnik') || '{}')
        if (!cfg.aktiven || !cfg.ura) return
        if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
        const kljuc = `studyos-dnevni-${new Date().toISOString().slice(0, 10)}`
        if (localStorage.getItem(kljuc)) return
        const [h, m] = cfg.ura.split(':').map(Number)
        const zdaj = new Date()
        if (zdaj.getHours() > h || (zdaj.getHours() === h && zdaj.getMinutes() >= m)) {
          new Notification('Čas za učenje!', {
            body: 'StudyOS te čaka — odpri in nadaljuj',
            icon: '/icon.svg',
          })
          localStorage.setItem(kljuc, '1')
        }
      } catch {}
    }
    preveriDnevniOpomnik()
    const interval = setInterval(preveriDnevniOpomnik, 60000)
    return () => clearInterval(interval)
  }, [])

  // Ponedeljek: opomni na tedenski pregled
  useEffect(() => {
    const danes = new Date()
    const jeNedelja = danes.getDay() === 0
    const kljuc = `studyos-pregled-opomnik-${danes.toISOString().slice(0, 10)}`
    if (jeNedelja && !localStorage.getItem(kljuc)) {
      setTimeout(() => {
        setTedenski(true)
        localStorage.setItem(kljuc, '1')
      }, 3000)
    }
  }, [])

  // Samodejni dnevni backup ob polnoči
  useEffect(() => {
    const BACKUP_KLJUC = 'studyos-zadnji-backup'

    async function narediBackup() {
      const danes = new Date().toISOString().slice(0, 10)
      if (localStorage.getItem(BACKUP_KLJUC) === danes || !localStorage.getItem('studyos-jwt')) return
      try {
        const { pridobiZapiske, pridobiNaloge, pridobiUrnik } = await import('./api.js')
        const [z, n, u] = await Promise.all([pridobiZapiske(), pridobiNaloge(), pridobiUrnik()])
        const podatki = {
          verzija: '2.0', datum: new Date().toISOString(),
          zapiski: z, naloge: n, urnik: u,
        }
        const blob = new Blob([JSON.stringify(podatki, null, 2)], { type: 'application/json' })
        const url  = URL.createObjectURL(blob)
        const a    = document.createElement('a')
        a.href = url
        a.download = `studyos-backup-${danes}.json`
        document.body.appendChild(a); a.click()
        document.body.removeChild(a); URL.revokeObjectURL(url)
        localStorage.setItem(BACKUP_KLJUC, danes)
      } catch {}
    }

    // Preveri ob zagonu
    narediBackup()

    // Preveri vsako uro ali je polnoč
    const interval = setInterval(() => {
      const ura = new Date().getHours()
      const min = new Date().getMinutes()
      if (ura === 0 && min < 5) narediBackup()
    }, 60000)

    return () => clearInterval(interval)
  }, [])

  function klikPredmet(id) {
    if (aktivniPredmet === id) { setAktivniPredmet(null) }
    else { setAktivniPredmet(id); if (stran !== 'naloge') setStran('zapiski') }
  }

  function izberiZapisekIzIskanja(zapisek) {
    localStorage.setItem('studyos-zadnji-zapisek', zapisek._id)
    setStran('zapiski')
  }

  // Vsebina pride s tiste strani, na kateri je povezava v meniju; osvežitev podatkov je brez animacije
  const vstop = useRef({ stran, smer: 0, sveze })
  if (vstop.current.stran !== stran) {
    const vrsta = Object.keys(STRANI)
    vstop.current = { stran, sveze, smer: vrsta.indexOf(stran) > vrsta.indexOf(vstop.current.stran) ? 1 : -1 }
  }

  const Komponenta = (STRANI[stran] ?? STRANI.danes).komponenta

  if (splash) return <SplashScreen onDone={konecSplasha} vGlavo={!!prijavljenUporabnik} />
  if (!prijavljenUporabnik) return (
    <ToastPonudnik>
      <Prijava onPrijava={u => {
        // drug račun na istem računalniku dobi svoje podatke, ne tujih
        if (zamenjajUporabnika(u.username)) { location.reload(); return }
        // podatki iz računa pridejo, preden se odpre prva stran
        Promise.race([uskladi({ tudiMedPisanjem: true }), new Promise(r => setTimeout(r, 2500))]).finally(() => odpriIzGumba(() => setPrijavljenUporabnik(u)))
      }} />
    </ToastPonudnik>
  )

  return (
    <ToastPonudnik>
      <AppKontekst.Provider value={{
        aktivniPredmet, setAktivniPredmet,
        nalogeBadge, setNalogeBadge,
        temno, setTemno,
        setStran, predmeti, shraniPredmete,
        aktivniTag, setAktivniTag,
        vseTagi, setVseTagi,
        barvaAkcent, setBarvaAkcent,
      }}>
        <div className="app-okvir">
          <Meni
            strani={STRANI}
            stran={stran} setStran={setStran}
            temno={temno} setTemno={setTemno}
            nalogeBadge={nalogeBadge}
            aktivniPredmet={aktivniPredmet}
            setAktivniPredmet={setAktivniPredmet}
            predmeti={predmeti}
            onKlikPredmet={klikPredmet}
            onIskanje={() => setIskanjeOdprto(true)}
            vseTagi={vseTagi}
            setVseTagi={setVseTagi}
            aktivniTag={aktivniTag}
            setAktivniTag={setAktivniTag}
            onTedenski={() => setTedenski(true)}
            jeOnline={jeOnline}
            uporabnik={prijavljenUporabnik}
            onOdjava={odjava}
          />

          <main className="glavna-vsebina brez-odmika">
            <Predmeti3D stran={stran} />
            <div key={stran === 'zapiski' || stran === 'danes' ? stran : `${stran}-${sveze}`} className="stran-animacija" style={{ '--smer': vstop.current.smer }} data-tiho={vstop.current.sveze !== sveze || undefined}>
              <Suspense fallback={<div className="stran-nalaga"><div className="nalagalnik" /></div>}><Komponenta /></Suspense>
            </div>
          </main>
          <Noga />
        </div>

        {iskanjeOdprto && (
          <GlobalnoIskanje
            strani={STRANI}
            predmeti={predmeti}
            temno={temno} setTemno={setTemno}
            onZapri={() => setIskanjeOdprto(false)}
            onIzberiZapisek={izberiZapisekIzIskanja}
            onNavigiraj={(stran) => { setStran(stran); setIskanjeOdprto(false) }}
          />
        )}

        <PomodoroTimer />

        {bliznjiceOdprte && <TipkovneBliznjice onZapri={() => setBliznjiceOdprte(false)} />}

        {hitroZajem && (
          <HitroZajemanje
            onZapri={() => setHitroZajem(false)}
            onNovZapisek={nov => {
              setStran('zapiski')
              localStorage.setItem('studyos-zadnji-zapisek', nov._id)
            }}
          />
        )}

        <StudyMusic />
        <PwaUpdate />
        <HitriGumb onHitraSeja={() => setHitraSeja(true)} />
        <GlobalniAI />

        {hitraSeja && (
          <HitraSeja
            onZapri={() => setHitraSeja(false)}
            onZacniPomo={() => {
              setHitraSeja(false)
              window.dispatchEvent(new CustomEvent('studyos:zacni-pomo'))
            }}
            onOdpriZapiske={(predmetId) => {
              setHitraSeja(false)
              if (predmetId) setAktivniPredmet(predmetId)
              setStran('zapiski')
            }}
          />
        )}

        {tedenski && <TedeniskiPregled onZapri={() => setTedenski(false)} />}

        {/* Dosežek popup */}
        {dosezekPopup && (
          <div className="dosezek-popup" onClick={() => setDosezekPopup(null)}>
            <div className="dosezek-popup-ikona"><Ikona e={dosezekPopup.ikona} /></div>
            <div>
              <div style={{ fontSize: '0.68rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--zelena)', marginBottom: 2 }}>
                Dosežek odklenjen!
              </div>
              <div style={{ fontWeight: 700, fontSize: '0.92rem' }}>{dosezekPopup.ime}</div>
              <div style={{ fontSize: '0.72rem', opacity: 0.8 }}>{dosezekPopup.opis}</div>
            </div>
          </div>
        )}
      </AppKontekst.Provider>
    </ToastPonudnik>
  )
}
