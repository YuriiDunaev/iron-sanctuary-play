// The installed game without a network (specs/pwa/). js/install.js loads the copy, this file only gives it out.
// The page is asked from the web first, so a publication can always repair a mistake here.
'use strict'

const CACHE = 'tankonaut', KEPT = 'kept.json'
const NEWER = 'newer' // the web gave a newer page than the kept one: from then on nothing old is given out. Holds the list of its files
const WAIT = 4000     // ms for the web to answer when there is a copy

let memory = null
const kept = () => memory ||= (async () => {
  const cache = await caches.open(CACHE), [was, newer] = await Promise.all([cache.match(KEPT), cache.match(NEWER)])
  return { cache, copy: was ? await was.json() : null, newer: !!newer, list: newer ? newer.json().catch(() => null) : null }
})().catch(() => ({ copy: null }))

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', ev => ev.waitUntil(self.clients.claim()))
self.addEventListener('message', ev => { if (ev.data === 'kept') memory = null })

// The list of a newer page. Most of its files are the kept ones: only what has changed is asked from the web
async function renew(at, text) {
  at.newer = true
  await at.cache.put(NEWER, new Response(''))
  at.list = fetch('files.json', { cache: 'no-store' }).then(res => res.json()).then(async files => {
    // In the minutes of a publication the web may give an old list with a new page
    for (const [, name, hash] of text.matchAll(/(?:src|href)="([^"?]+)\?v=(\w+)"/g)) if (files[name] !== hash) return null
    if (at.newer && await at.cache.match(NEWER)) await at.cache.put(NEWER, new Response(JSON.stringify(files)))
    return files
  }).catch(() => null)
}

async function page(request) {
  const at = await kept()
  // After a newer page was played, an older one could spoil its saves
  if (!at.copy) return fetch(request)
  const web = fetch(request).then(async res => res.ok ? { res, text: await res.clone().text() } : null)
  if (at.newer) {
    const got = await web
    if (got && got.text === at.copy.page) { at.newer = false; await at.cache.delete(NEWER) }
    else if (got) await renew(at, got.text)
    return got ? got.res : Response.error()
  }
  const got = await Promise.race([web.catch(() => null), new Promise(done => setTimeout(done, WAIT))])
  if (!got) return new Response(at.copy.page, { headers: { 'content-type': 'text/html; charset=utf-8' } })
  if (got.text !== at.copy.page) await renew(at, got.text)
  return got.res
}

async function file(request, name, asked) {
  const at = await kept()
  if (!at.copy) return fetch(request)
  // A file is kept under its hash, so what is found is never of another version
  const files = asked ? null : at.newer ? await Promise.race([at.list, new Promise(done => setTimeout(done, WAIT))]) : at.copy.files
  const hash = asked || (files && files[name])
  return hash && await at.cache.match(encodeURI(name) + '?v=' + hash) || fetch(request)
}

self.addEventListener('fetch', ev => {
  const { request } = ev, url = new URL(request.url), home = new URL(self.registration.scope)
  if (request.method !== 'GET' || url.origin !== home.origin || !url.pathname.startsWith(home.pathname)) return
  const name = decodeURIComponent(url.pathname.slice(home.pathname.length))
  if (request.mode === 'navigate') { if (!name || name === 'index.html') ev.respondWith(page(request)) }
  else if (name && name !== 'files.json') ev.respondWith(file(request, name, url.searchParams.get('v')))
})
