import { useState } from 'react';
import BookingModal from '../components/booking/BookingModal.jsx';
import ContactSection from '../components/home/ContactSection.jsx';
import Footer from '../components/home/Footer.jsx';
import Hero from '../components/home/Hero.jsx';
import ServicesSection from '../components/home/ServicesSection.jsx';
import Navbar from '../components/layout/Navbar.jsx';
import { useAppManifest } from '../pwa/useAppManifest.js';
import BusinessPageMeta from '../seo/BusinessPageMeta.jsx';
import { BookingProvider } from '../state/bookingState.jsx';
import { CatalogProvider } from '../state/catalogState.jsx';

// Public landing page. Every "Reservar Cita" button opens the booking flow.
export default function Home() {
  const [bookingOpen, setBookingOpen] = useState(false);
  const openBooking = () => setBookingOpen(true);
  // The public page of a business is installable as its client app (spec 50).
  useAppManifest('client');

  return (
    <CatalogProvider>
      {/* Title, description and LocalBusiness of the booking page (SPEC 45). */}
      <BusinessPageMeta />
      <BookingProvider>
        <Navbar onReserve={openBooking} />
        <main>
          <Hero onReserve={openBooking} />
          <ServicesSection onReserve={openBooking} />
          <ContactSection onReserve={openBooking} />
        </main>
        <Footer />
        {/* Also renders the loading and confirmation dialogs the booking flow drives. */}
        <BookingModal open={bookingOpen} onClose={() => setBookingOpen(false)} />
      </BookingProvider>
    </CatalogProvider>
  );
}
