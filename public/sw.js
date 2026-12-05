// ShareHat service worker: makes the site installable and receives files from the phone's Share menu.
// It caches nothing, so the app is always the latest version.
const DB = 'sharehat-share'
const STORE = 'inbox'

function put(value) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE)
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(value, 'latest')
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    }
  })
}

self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method === 'POST' && url.pathname === '/share-target') {
    event.respondWith(
      (async () => {
        try {
          const form = await event.request.formData()
          const files = form.getAll('files').filter((f) => f instanceof File && f.size > 0)
          const text = [form.get('title'), form.get('text'), form.get('url')].filter((v) => typeof v === 'string' && v.trim()).join('\n')
          await put({ files, text, at: Date.now() })
        } catch (e) {
          /* fall through to the app */
        }
        return Response.redirect('/?shared=1', 303)
      })()
    )
  }
})
