// © 2026 Domen Arnuš. Vse pravice pridržane.
// Zapisek v obliki Markdown pretvori v HTML. Izhod gre vedno skozi čiščenje, ker se zapiski delijo.
import DOMPurify from 'dompurify'

export const ubezi = t => t.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')

function pretvori(raw, wikiZapiski = []) {
  if (!raw) return ''

  // 1. Extract placeholders before HTML escaping
  const ph = {}
  let idx = 0
  const pid = () => `\x00PH${idx++}\x00`

  // Mermaid blocks
  let s = raw.replace(/```mermaid\r?\n([\s\S]*?)```/g, (_, code) => {
    const id = pid()
    ph[id] = `<div class="mermaid">${ubezi(code.trim())}</div>`
    return id
  })

  // Code blocks (with highlight.js if available)
  s = s.replace(/```(\w*)\r?\n?([\s\S]*?)```/g, (_, lang, code) => {
    const id = pid()
    const raw = code.replace(/^\n/, '')
    let body = raw.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    if (window.hljs) {
      try {
        body = lang
          ? window.hljs.highlight(raw, { language: lang, ignoreIllegals: true }).value
          : window.hljs.highlightAuto(raw).value
      } catch {}
    }
    ph[id] = `<pre><code class="hljs${lang ? ` language-${lang}` : ''}">${body}</code></pre>`
    return id
  })

  // Block math $$...$$
  s = s.replace(/\$\$([\s\S]+?)\$\$/g, (_, math) => {
    const id = pid()
    try {
      ph[id] = window.katex
        ? `<div class="math-block">${window.katex.renderToString(math.trim(), { displayMode: true, throwOnError: false })}</div>`
        : `<div class="math-block"><code>$$${ubezi(math.trim())}$$</code></div>`
    } catch { ph[id] = `<div class="math-block"><code>${ubezi(math.trim())}</code></div>` }
    return id
  })

  // Inline math $...$
  s = s.replace(/\$([^$\n]{1,200})\$/g, (_, math) => {
    const id = pid()
    try {
      ph[id] = window.katex
        ? window.katex.renderToString(math.trim(), { displayMode: false, throwOnError: false })
        : `<code class="math-inline">${ubezi(math.trim())}</code>`
    } catch { ph[id] = `<code class="math-inline">${ubezi(math.trim())}</code>` }
    return id
  })

  // Images (before HTML escape so src survives)
  s = s.replace(/!\[([^\]]*)\]\(((?:data:|https?:)[^)]+)\)/g, (_, alt, src) => {
    const id = pid()
    ph[id] = `<img src="${ubezi(src)}" alt="${ubezi(alt || 'slika')}" class="md-slika" loading="lazy" />`
    return id
  })

  // 2. HTML escape
  s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

  // 3. Headings
  s = s.replace(/^#### (.+)$/gm, '<h4>$1</h4>')
  s = s.replace(/^### (.+)$/gm,  '<h3>$1</h3>')
  s = s.replace(/^## (.+)$/gm,   '<h2>$1</h2>')
  s = s.replace(/^# (.+)$/gm,    '<h1>$1</h1>')

  // 4. HR
  s = s.replace(/^---+$/gm, '<hr>')

  // 5. Blockquote
  s = s.replace(/^&gt; (.+)$/gm, '<blockquote>$1</blockquote>')

  // 6. Inline formatting
  s = s.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>')
  s = s.replace(/\*\*(.+?)\*\*/g,     '<strong>$1</strong>')
  s = s.replace(/\*([^*\n]+)\*/g,     '<em>$1</em>')
  s = s.replace(/__(.+?)__/g,         '<strong>$1</strong>')
  s = s.replace(/_([^_\n]+)_/g,       '<em>$1</em>')
  s = s.replace(/~~(.+?)~~/g,         '<del>$1</del>')
  s = s.replace(/==(.+?)==/g,         '<mark>$1</mark>')
  s = s.replace(/`([^`]+)`/g,         '<code>$1</code>')

  // Wiki links [[Naslov]]
  s = s.replace(/\[\[([^\]]+)\]\]/g, (_, naslov) => {
    const found = wikiZapiski.find(z => z.naslov.toLowerCase() === naslov.toLowerCase())
    const id = found ? found._id : ''
    const exists = !!found
    return `<a href="#" class="wiki-link${exists ? '' : ' wiki-link-manjka'}" data-wiki-naslov="${naslov.replace(/"/g, '&quot;')}" data-wiki-id="${id}">${naslov}</a>`
  })

  // 7. Interactive checkboxes (before list processing)
  let cbIdx = 0
  s = s.replace(/^- \[([ xX])\] (.+)$/gm, (_, checked, text) => {
    const i = cbIdx++
    const isChecked = checked !== ' '
    return `<div class="md-cb-item"><input type="checkbox" class="md-checkbox" data-idx="${i}" ${isChecked ? 'checked' : ''}><span class="${isChecked ? 'md-cb-done' : ''}">${text}</span></div>`
  })

  // 8. Tables (| col | col |)
  s = s.replace(/((?:^\|[^\n]+\|\s*\n?)+)/gm, (block) => {
    const rows = block.trim().split('\n').filter(r => r.trim())
    if (rows.length < 1) return block
    const isSep = (r) => /^\|[\s\-:|]+\|$/.test(r.trim())
    let html = '<table class="md-tabela">'
    let thead = true
    rows.forEach((row, ri) => {
      if (isSep(row)) { html += '</thead><tbody>'; thead = false; return }
      if (ri === 0 && !isSep(row)) html += thead ? '<thead>' : ''
      const cells = row.trim().slice(1, -1).split('|')
      const tag = (thead && ri === 0) ? 'th' : 'td'
      html += `<tr>${cells.map(c => `<${tag}>${c.trim()}</${tag}>`).join('')}</tr>`
    })
    html += thead ? '</thead>' : '</tbody>'
    html += '</table>'
    return html
  })

  // 9. Lists
  const lines = s.split('\n')
  const out = []; let inUl = false, inOl = false, olNum = 0
  for (const ln of lines) {
    const ulM = ln.match(/^[-*•] (.+)$/)
    const olM = ln.match(/^\d+\. (.+)$/)
    if (ulM) {
      if (inOl) { out.push('</ol>'); inOl = false }
      if (!inUl) { out.push('<ul>'); inUl = true }
      out.push(`<li>${ulM[1]}</li>`)
    } else if (olM) {
      if (inUl) { out.push('</ul>'); inUl = false }
      if (!inOl) { out.push('<ol>'); inOl = true }
      out.push(`<li>${olM[1]}</li>`)
    } else {
      if (inUl) { out.push('</ul>'); inUl = false }
      if (inOl) { out.push('</ol>'); inOl = false }
      out.push(ln)
    }
  }
  if (inUl) out.push('</ul>')
  if (inOl) out.push('</ol>')
  s = out.join('\n')

  // 10. Paragraphs
  s = s.split(/\n\n+/).map(b => {
    const t = b.trim(); if (!t) return ''
    if (/^<(h[1-6]|ul|ol|pre|hr|blockquote|table|div)/.test(t)) return t
    if (/^\x00PH\d+\x00$/.test(t)) return t
    return `<p>${t.replace(/\n/g, '<br>')}</p>`
  }).join('\n')

  // 11. Restore placeholders
  for (const [id, html] of Object.entries(ph)) {
    s = s.split(id).join(html)
  }

  return s
}

export const renderMd = (vsebina, zapiski) =>
  DOMPurify.sanitize(pretvori(vsebina, zapiski), { ADD_TAGS: ['semantics', 'annotation'], FORBID_TAGS: ['style', 'form', 'button', 'textarea', 'select'] })
