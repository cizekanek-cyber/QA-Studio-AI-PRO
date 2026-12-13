self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil((async()=>{if(!new URL(self.registration.scope).pathname.startsWith('/QA-Studio-AI-PRO/'))return;for(const key of await caches.keys())if(key.startsWith('qa-shell-'))await caches.delete(key);await self.clients.claim();await self.registration.unregister();})()));
