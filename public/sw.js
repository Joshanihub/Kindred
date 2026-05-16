// ACCORD Service Worker - Offline-First Support

const CACHE_VERSION = 'accord-v1';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const DYNAMIC_CACHE = `${CACHE_VERSION}-dynamic`;
const API_CACHE = `${CACHE_VERSION}-api`;

const STATIC_ASSETS = [
  '/',
  '/styles/globals.css',
  '/favicon.ico',
];

// Install event - cache static assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (
            cacheName !== STATIC_CACHE &&
            cacheName !== DYNAMIC_CACHE &&
            cacheName !== API_CACHE
          ) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
});

// Fetch event - implement offline-first strategy
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // API calls - Network first, fallback to cache
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            caches.open(API_CACHE).then((cache) => {
              cache.put(request, response.clone());
            });
          }
          return response;
        })
        .catch(() => {
          return caches.match(request).then((response) => {
            return response || new Response('Offline - No cached data', { status: 503 });
          });
        })
    );
    return;
  }

  // Static assets - Cache first
  if (
    request.method === 'GET' &&
    (url.pathname.match(/\.(js|css|png|jpg|jpeg|svg|gif|webp)$/) ||
      request.destination === 'image')
  ) {
    event.respondWith(
      caches.match(request).then((response) => {
        return (
          response ||
          fetch(request).then((response) => {
            return caches.open(DYNAMIC_CACHE).then((cache) => {
              cache.put(request, response.clone());
              return response;
            });
          })
        );
      })
    );
    return;
  }

  // HTML pages - Network first, fallback to cache
  event.respondWith(
    fetch(request)
      .then((response) => {
        return caches.open(DYNAMIC_CACHE).then((cache) => {
          cache.put(request, response.clone());
          return response;
        });
      })
      .catch(() => {
        return caches.match(request);
      })
  );
});

// Handle background sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-donations') {
    event.waitUntil(syncDonations());
  }
  if (event.tag === 'sync-messages') {
    event.waitUntil(syncMessages());
  }
  if (event.tag === 'sync-aid-requests') {
    event.waitUntil(syncAidRequests());
  }
  if (event.tag === 'sync-api-actions') {
    event.waitUntil(syncApiActions());
  }
});

async function syncDonations() {
  const db = await openDatabase();
  const pendingDonations = await getFromDatabase(db, 'pendingDonations');
  
  for (const donation of pendingDonations) {
    try {
      await fetch('/api/donations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(donation),
      });
      await deleteFromDatabase(db, 'pendingDonations', donation.id);
    } catch (error) {
      console.error('Failed to sync donation:', error);
    }
  }
}

async function syncMessages() {
  const db = await openDatabase();
  const pendingMessages = await getFromDatabase(db, 'pendingMessages');
  
  for (const message of pendingMessages) {
    try {
      await fetch('/api/mentor/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(message),
      });
      await deleteFromDatabase(db, 'pendingMessages', message.id);
    } catch (error) {
      console.error('Failed to sync message:', error);
    }
  }
}

async function syncAidRequests() {
  const db = await openDatabase();
  const pendingRequests = await getFromDatabase(db, 'pendingAidRequests');
  
  for (const request of pendingRequests) {
    try {
      await fetch('/api/family-reunification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      });
      await deleteFromDatabase(db, 'pendingAidRequests', request.id);
    } catch (error) {
      console.error('Failed to sync aid request:', error);
    }
  }
}

async function syncApiActions() {
  const db = await openDatabase();
  const pendingActions = await getFromDatabase(db, 'pendingApiActions');

  for (const queued of pendingActions) {
    try {
      const action = queued.data || queued;
      const response = await fetch(action.url, {
        method: action.method || 'POST',
        headers: action.headers || { 'Content-Type': 'application/json' },
        body: JSON.stringify(action.body || {}),
      });

      if (response.ok) {
        await deleteFromDatabase(db, 'pendingApiActions', queued.id);
      }
    } catch (error) {
      console.error('Failed to sync queued API action:', error);
    }
  }
}

// IndexedDB helpers
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('AccordDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('pendingDonations')) {
        db.createObjectStore('pendingDonations', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('pendingMessages')) {
        db.createObjectStore('pendingMessages', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('pendingAidRequests')) {
        db.createObjectStore('pendingAidRequests', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('pendingApiActions')) {
        db.createObjectStore('pendingApiActions', { keyPath: 'id' });
      }
    };
  });
}

function getFromDatabase(db, storeName) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readonly');
    const objectStore = transaction.objectStore(storeName);
    const request = objectStore.getAll();
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

function deleteFromDatabase(db, storeName, key) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const objectStore = transaction.objectStore(storeName);
    const request = objectStore.delete(key);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}
