// ===== ORQUESTADOR DEL FLUJO DE RESERVA =====
// React port of the legacy `bookingApp` (js/booking-app.js): the 3-step modal plus the loading and
// confirmation dialogs it drives. Mount it once (inside <BookingProvider>) and toggle `open`.

import { DialogTitle } from '@headlessui/react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { clientSchema } from '../../schemas/forms/client.schema.js';
import { validate } from '../../schemas/validate.js';
import { buildBookingPayload, checkAvailability, createBooking } from '../../services/bookingService.js';
import { useBooking } from '../../state/bookingState.jsx';
import { useCatalog } from '../../state/catalogState.jsx';
import { toast } from '../../ui/toast.js';
import { getChosenDuration, getServiceIds, getTotalPrice, isHourly, isLocationSelection } from '../../utils/serviceSelection.js';
import Button from '../ui/Button.jsx';
import Modal from '../ui/Modal.jsx';
import Spinner from '../ui/Spinner.jsx';
import ClientFormStep from './ClientFormStep.jsx';
import ConfirmationModal from './ConfirmationModal.jsx';
import LoadingModal from './LoadingModal.jsx';
import ScheduleStep from './ScheduleStep.jsx';
import ServiceSelectionStep from './ServiceSelectionStep.jsx';

const SCHEDULE_STEP = 2;
const LAST_STEP = 3;
const CONFIRMATION_DELAY = 150;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Legacy getFormData(): raw values (escaping happens in buildBookingPayload).
function readClientForm(form) {
  const data = new FormData(form);
  const value = (key) => String(data.get(key) || '');
  return {
    name: value('name'),
    id: value('id'),
    email: value('email'),
    phone: value('phone'),
    notes: value('notes'),
  };
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className="size-4">
      <path d="M.293.293a1 1 0 0 1 1.414 0L8 6.586 14.293.293a1 1 0 1 1 1.414 1.414L9.414 8l6.293 6.293a1 1 0 0 1-1.414 1.414L8 9.414l-6.293 6.293a1 1 0 0 1-1.414-1.414L6.586 8 .293 1.707a1 1 0 0 1 0-1.414z" />
    </svg>
  );
}

/**
 * @param prefill {{serviceId: string, date: string, time: string, professionalId?: string, locationId?: string}} [prefill] a turn picked
 *   elsewhere (the public availability page, SPEC 07): every opening starts with it chosen, on the client form step.
 *   A service by the hour opens on the schedule step instead: its hours are still to be chosen (SPEC 56).
 *   Without `professionalId` only for a service without professional (SPEC 52).
 */
export default function BookingModal({ open, onClose, prefill }) {
  const booking = useBooking();
  const catalog = useCatalog();
  const { state, setStep, setSubmitting, reset, toggleService, setDate, setTime, setProfessional, setLocation } = booking;
  const { currentStep, selectedDate, selectedTime, selectedProfessional, isSubmitting } = state;
  const askLocation = (catalog.locations || []).length > 1;

  const [validated, setValidated] = useState(false);
  const [loadingOpen, setLoadingOpen] = useState(false);
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  // Kept after the confirmation closes so its content does not vanish during the fade-out.
  const [confirmation, setConfirmation] = useState(null);

  const formRef = useRef(null);
  const submitLock = useRef(false);
  const latest = useRef(state);
  latest.current = state;

  // Legacy openModal -> resetState: every opening starts from step 1 with a clean form.
  useLayoutEffect(() => {
    if (!open) return;
    reset();
    setValidated(false);
    if (formRef.current) formRef.current.reset();
  }, [open, reset]);

  // A prefilled turn is applied once per opening, as soon as the catalog can resolve its service and
  // professional (anything it cannot resolve is ignored and the flow starts at step 1 as usual).
  const prefillApplied = useRef(false);
  useLayoutEffect(() => {
    if (!open) {
      prefillApplied.current = false;
      return;
    }
    if (!prefill || prefillApplied.current || catalog.status !== 'ready') return;
    const service = catalog.services.find((candidate) => candidate.id === prefill.serviceId);
    const professional = catalog.professionals.find((candidate) => candidate.id === prefill.professionalId);
    if (!service || (!professional && !isLocationSelection([service]))) return;
    // With several locations the turn belongs to one of them; a prefill without a valid one is ignored.
    const location = (catalog.locations || []).find((candidate) => candidate.id === prefill.locationId);
    if (askLocation && !location) return;
    prefillApplied.current = true;
    toggleService(service);
    if (askLocation) setLocation(location);
    setDate(prefill.date);
    if (professional) setProfessional(professional);
    setTime(prefill.time);
    setStep(isHourly(service) ? SCHEDULE_STEP : LAST_STEP);
  }, [open, prefill, catalog.status, catalog.services, catalog.professionals, catalog.locations, askLocation, toggleService, setLocation, setDate, setProfessional, setTime, setStep]);

  // Legacy validateCurrentStep(): `false` means a toast was shown and the flow must stop.
  const validateStep = useCallback((step, current) => {
    switch (step) {
      case 1:
        if (current.selectedServices.length === 0) {
          toast.error('Por favor selecciona un servicio');
          return false;
        }
        break;
      case 2:
        // SPEC 08: with several locations the hours and professionals belong to one of them.
        if (askLocation && !current.selectedLocation) {
          toast.error('Por favor selecciona un local');
          return false;
        }
        if (!current.selectedDate) {
          toast.error('Por favor selecciona una fecha');
          return false;
        }
        // Times belong to a professional, so the professional comes before the time.
        if (!current.selectedProfessional && !isLocationSelection(current.selectedServices)) {
          toast.error('Por favor selecciona un profesional');
          return false;
        }
        if (!current.selectedTime) {
          toast.error('Por favor selecciona una hora');
          return false;
        }
        break;
      case 3:
        if (formRef.current) {
          const problem = validate(clientSchema, readClientForm(formRef.current));
          if (problem) {
            setValidated(true);
            toast.error(problem);
            return false;
          }
        }
        break;
      default:
        break;
    }
    return true;
  }, [askLocation]);

  // Legacy submitBooking(). `isSubmitting` is raised as soon as the button is pressed, so the
  // button already shows "Procesando..." while the availability pre-check runs (legacy did the same
  // visually); `submitLock` makes a double click impossible even before React re-renders.
  const submitBooking = async () => {
    submitLock.current = true;
    setSubmitting(true);

    try {
      const { selectedServices: services, selectedDate: date, selectedTime: time, selectedProfessional: professional, selectedLocation } = latest.current;
      const location = askLocation ? selectedLocation : null;
      const formData = readClientForm(formRef.current);

      // Last-second check. A failing check must not block the booking (legacy behavior).
      let available = true;
      try {
        const ids = getServiceIds(services);
        const duration = getChosenDuration(services);
        const extra = duration ? [location?.id, duration] : location ? [location.id] : [];
        available = await checkAvailability(date, time, professional?.id, ids, ...extra);
      } catch {
        available = true;
      }
      if (!available) {
        toast.error(
          professional
            ? 'Lo sentimos, ' + professional.name + ' ya tiene una reserva para ' + date + ' a las ' + time
              + '. Por favor selecciona otra hora o profesional.'
            : 'Lo sentimos, ya hay una reserva para ' + date + ' a las ' + time + '. Por favor selecciona otra hora.',
        );
        return;
      }

      setLoadingOpen(true);
      try {
        await createBooking(buildBookingPayload({ formData, services, professional, date, time, location }));
        setLoadingOpen(false);

        await wait(CONFIRMATION_DELAY);

        // Deliberate improvement: the confirmation shows the email exactly as typed (legacy showed
        // the HTML-escaped value). The payload sent to the backend is still the escaped one.
        setConfirmation({
          serviceNames: services.map((service) => service.name),
          professionalName: professional ? professional.name : null,
          locationName: location ? location.name : null,
          date,
          time,
          duration: getChosenDuration(services),
          price: getTotalPrice(services),
          email: formData.email,
        });
        setConfirmationOpen(true);
        onClose();
      } catch (error) {
        setLoadingOpen(false);
        toast.error('Error al procesar la reserva: ' + error.message, 5000);
      }
    } finally {
      submitLock.current = false;
      setSubmitting(false);
    }
  };

  // Legacy nextStep()
  const handleNext = () => {
    if (isSubmitting || submitLock.current) return;
    // The chosen time is dropped when it turns out taken, even after leaving the schedule step.
    if (currentStep === LAST_STEP && !validateStep(SCHEDULE_STEP, state)) {
      setStep(SCHEDULE_STEP);
      return;
    }
    if (!validateStep(currentStep, state)) return;

    if (currentStep < LAST_STEP) {
      setStep(currentStep + 1);
    } else {
      submitBooking();
    }
  };

  // Legacy previousStep()
  const handleBack = () => {
    if (currentStep > 1) setStep(currentStep - 1);
  };

  return (
    <>
      <Modal open={open} onClose={onClose} scrollResetKey={currentStep}>
        <div className="flex shrink-0 items-center justify-between rounded-t-lg border-b border-border bg-bg-primary p-4 cq-compact:px-4 cq-compact:py-3">
          <DialogTitle
            as="h5"
            className="mb-0 text-[1.25rem] leading-normal font-bold text-text-primary cq-compact:text-[1.1rem]"
          >
            Reservar tu Cita
          </DialogTitle>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="-my-2 -mr-2 box-content size-4 cursor-pointer rounded-md border-0 bg-transparent p-1 text-[#ccc] opacity-70 transition-opacity duration-150 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-accent touch:-my-3 touch:-mr-3 touch:p-[14px]"
          >
            <CloseIcon />
          </button>
        </div>

        <div className="flex-auto bg-bg-secondary p-4 cq-compact:p-3">
          {catalog.status === 'loading' && (
            <div className="flex items-center justify-center gap-3 py-12 text-text-secondary">
              <Spinner />
              <span>Cargando servicios...</span>
            </div>
          )}
          {catalog.status === 'error' && (
            <div role="alert" className="flex flex-col items-center gap-4 py-12 text-center text-text-secondary">
              <p>No pudimos cargar los servicios. Revisa tu conexión e intenta nuevamente.</p>
              <Button size="sm" onClick={catalog.reload}>
                Reintentar
              </Button>
            </div>
          )}
          {/* All steps stay mounted (only hidden) like legacy: values typed in a step survive "Anterior". */}
          {catalog.status === 'ready' && (
            <>
              <div hidden={currentStep !== 1}>
                <ServiceSelectionStep />
              </div>
              <div hidden={currentStep !== 2}>
                <ScheduleStep />
              </div>
              <div hidden={currentStep !== 3}>
                <ClientFormStep formRef={formRef} validated={validated} />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end border-t border-border-subtle bg-bg-secondary p-3 cq-lte-sm:flex-col-reverse *:m-1 cq-lte-sm:*:mx-0 cq-lte-sm:*:w-full">
          {currentStep > 1 && (
            <Button variant="secondary" size="sm" onClick={handleBack}>
              Anterior
            </Button>
          )}
          <Button size="sm" onClick={handleNext} disabled={isSubmitting || catalog.status !== 'ready'}>
            {currentStep === LAST_STEP ? (
              isSubmitting ? (
                <>
                  <Spinner className="-my-0.5" barClassName="bg-primary-foreground" />
                  Procesando...
                </>
              ) : (
                <>
                  Confirmar Reserva
                </>
              )
            ) : (
              <>
                Siguiente
                {/* ml-3.5 = legacy `ms-2` + the whitespace a flex button would otherwise swallow. */}
              </>
            )}
          </Button>
        </div>
      </Modal>

      <LoadingModal open={loadingOpen} onClose={() => setLoadingOpen(false)} />
      <ConfirmationModal
        open={confirmationOpen}
        onClose={() => setConfirmationOpen(false)}
        details={confirmation}
      />
    </>
  );
}
