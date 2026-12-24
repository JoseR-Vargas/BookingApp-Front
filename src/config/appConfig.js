// ===== CONFIGURACIÓN CENTRALIZADA =====
// Business data (professionals, services, opening hours) lives in the backend: see GET /api/catalog.

const LOCAL_BACKEND_URL = 'http://localhost:3000';

/** The backend of the page: read from the address bar when asked, not when the module loads. */
function backendUrl() {
    // Without a window (the prerender of SPEC 45) no request is sent: the local default is enough.
    if (typeof window === 'undefined') return LOCAL_BACKEND_URL;
    const hostname = window.location.hostname;
    const isLocalhost = hostname === 'localhost' || hostname === '127.0.0.1';

    if (isLocalhost) {
        return LOCAL_BACKEND_URL;
    }
    // Producción: el mismo sitio (www.bookingapp.lat). vercel.json reenvía /api y /socket.io
    // al backend, así el navegador ve un solo sitio y la cookie de sesión del admin viaja
    // (spec 20).
    return window.location.origin;
}

export const APP_CONFIG = {
    get BACKEND_URL() {
        return backendUrl();
    },

    TOAST_DURATION: 3000,
    ITEMS_PER_PAGE: 10,
};
