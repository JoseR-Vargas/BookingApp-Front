// ===== NOTIFICACIONES DE RESERVAS EN TIEMPO REAL =====
// Owns the live side of the admin panel: socket connection, unread counter. The panel is silent: no sound is played.

import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig.js';
import { connectBookingSocket } from '../services/realtimeService.js';

/**
 * @param {(booking: object) => void | Promise<void>} onNewBooking called after the counter was handled; always the latest callback, so changing it never reconnects the socket.
 * @param {(payload: {id: string, status: string}) => void | Promise<void>} [onBookingCancelled] a
 *   client cancelled from their link. No counter: it is not a new booking.
 */
export function useBookingNotifications(onNewBooking, onBookingCancelled) {
  const [count, setCount] = useState(0);
  const handlerRef = useRef(onNewBooking);
  const cancelledRef = useRef(onBookingCancelled);
  const announceRef = useRef(() => undefined);

  /**
   * A booking arrived: the counter, then the handler of the panel.
   * The socket and the poll (there is no live socket in a serverless deployment)
   * both come through here, so a booking is never announced twice.
   */
  const announce = useCallback((payload) => {
    setCount((current) => current + 1);
    return handlerRef.current && handlerRef.current(payload);
  }, []);

  useEffect(() => {
    handlerRef.current = onNewBooking;
    cancelledRef.current = onBookingCancelled;
  });

  useEffect(() => {
    announceRef.current = announce;
  }, [announce]);

  useEffect(() => {
    const connection = connectBookingSocket(APP_CONFIG.BACKEND_URL, {
      onNewBooking: (booking) => announceRef.current(booking),
      onBookingCancelled: (payload) => cancelledRef.current && cancelledRef.current(payload),
    });

    // StrictMode mounts, unmounts and mounts again: tear everything down so only one socket stays live.
    return () => {
      connection.disconnect();
    };
  }, []);

  const clearCount = useCallback(() => setCount(0), []);

  return { count, clearCount, announce };
}
