// © 2026 Domen Arnuš. Vse pravice pridržane.
// Pošiljanje v Discord prek webhooka. Naslov webhooka je skrivnost: nikoli ne gre v dnevnik ali nazaj v brskalnik.
const NASLOV = /^https:\/\/(?:ptb\.|canary\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/(\d{5,25})\/([\w-]{20,120})\/?$/

export function urediNaslov(v) {
  const m = typeof v === 'string' && v.trim().match(NASLOV)
  return m ? `https://discord.com/api/webhooks/${m[1]}/${m[2]}` : null
}

const klic = (naslov, moznosti) => fetch(naslov, { redirect: 'error', signal: AbortSignal.timeout(10000), ...moznosti })

// Ime webhooka ali null, če ne obstaja (več)
export async function preveriWebhook(naslov) {
  const r = await klic(naslov)
  if (r.status === 401 || r.status === 404) return null
  if (!r.ok) throw new Error(`Discord ${r.status}`)
  return (await r.json()).name || 'Discord'
}

// true = poslano, false = webhook ne obstaja več; začasna napaka vrže izjemo
export async function poslji(naslov, sporocilo) {
  for (let poskus = 0; ; poskus++) {
    const r = await klic(naslov, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'StudyOS', allowed_mentions: { parse: [] }, ...sporocilo }),
    })
    if (r.ok) return true
    if (r.status === 401 || r.status === 404) return false
    const pocakaj = r.status === 429 && poskus < 2 ? Number((await r.json().catch(() => ({}))).retry_after) : NaN
    if (!(pocakaj <= 10)) throw new Error(`Discord ${r.status}`)
    await new Promise(ok => setTimeout(ok, pocakaj * 1000 + 100))
  }
}
