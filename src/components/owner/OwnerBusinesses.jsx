// The businesses of the platform (specs 25 and 27): the owner of the system sees every business with
// its signals (plan, trial, bookings, storage) and can suspend it, reactivate it, extend its trial,
// change its plan or its country by hand or delete it. It also adds a business, whose admin is invited by email
// (spec 51). It lives in the dashboard of the owner (`/owner`), never in
// the panel of a business.

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  allowResume,
  changeCountry,
  changePlan,
  deleteBusiness,
  extendTrial,
  getBusiness,
  getPlatformMetrics,
  listBusinesses,
  reactivateBusiness,
  resendInvitation,
  suspendBusiness,
} from '../../services/platformService.js';
import { PLANS, STATUS_LABELS, planName } from '../../billing/plans.js';
import { toast } from '../../ui/toast.js';
import Button from '../ui/Button.jsx';
import CountrySelect from '../ui/CountrySelect.jsx';
import Select from '../ui/Select.jsx';
import Spinner from '../ui/Spinner.jsx';
import { LABEL_CLASSES, SELECT_NATIVE_CLASSES, SELECT_TOGGLE_CLASSES } from '../ui/controls.js';
import {
  TABLE, TABLE_SCROLL, TABLE_WRAPPER, TBODY, TD, TD_ACTIONS, TD_FIRST, TH, TH_END, TH_START, TR,
} from '../admin/tableStyles.js';
import { CONTROL, Field } from '../admin/config/configParts.jsx';
import NewBusinessForm from './NewBusinessForm.jsx';

const MB = 1024 * 1024;
const megabytes = (bytes) => (bytes === null || bytes === undefined ? '—' : `${(bytes / MB).toFixed(1)} MB`);
const date = (iso) => (iso ? new Date(iso).toLocaleDateString('es-UY', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export default function OwnerBusinesses() {
  const navigate = useNavigate();
  const [state, setState] = useState(undefined);
  const detailRef = useRef(null);
  const [metrics, setMetrics] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  // The plan picked in the detail of a business (the select is controlled).
  const [planChoice, setPlanChoice] = useState('pro');
  const [countryChoice, setCountryChoice] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    try {
      const [list, agg] = await Promise.all([listBusinesses(), getPlatformMetrics()]);
      setState(list.businesses || []);
      setMetrics(agg);
      setError('');
    } catch (err) {
      // The session of the owner ended: back to the login.
      if (err.status === 401) {
        navigate('/owner', { replace: true });
        return;
      }
      setError(err.message);
    }
  }, [navigate]);

  useEffect(() => { load(); }, [load]);

  const act = async (key, action, success) => {
    setBusy(key);
    try {
      await action();
      toast.success(success);
      await load();
      // The business that is open is read again by ITS id (`selected` is the whole detail, not the business).
      if (selected) await openDetail(selected.business.id);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  const openDetail = async (id) => {
    try {
      const detail = await getBusiness(id);
      setSelected(detail);
      // The detail opens under the table, out of sight on a long list: bring it into view.
      requestAnimationFrame(() => detailRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }));
      setPlanChoice(detail.business.plan ? detail.business.plan.id : 'pro');
      setCountryChoice(detail.business.country ?? '');
    } catch (err) {
      toast.error(err.message);
    }
  };

  // The business exists even when its invitation could not leave: the owner resends it from the detail.
  const businessAdded = async (answer, email) => {
    setAdding(false);
    if (answer && answer.invitationSent === false) {
      toast.error('Negocio creado, pero no pudimos enviar la invitación. Ábrelo y usa "Reenviar invitación".');
    } else {
      toast.success(`Negocio creado. Le enviamos la invitación a ${email}.`);
    }
    await load();
  };

  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-4 py-12 text-center text-text-secondary">
        <p>{error}</p>
        <Button size="sm" onClick={load}>Reintentar</Button>
      </div>
    );
  }

  if (state === undefined) {
    return (
      <div className="flex items-center justify-center gap-3 py-12 text-text-secondary">
        <Spinner />
        <span>Cargando negocios...</span>
      </div>
    );
  }

  return (
    <section aria-label="Negocios">
      {metrics && (
        <div data-testid="platform-metrics" className="mb-6 grid grid-cols-2 gap-4 rounded-lg border border-border bg-accent-muted p-4 text-sm md:grid-cols-4">
          <div><strong>{metrics.businesses.total}</strong> negocios</div>
          <div><strong>{metrics.businesses.active}</strong> activos</div>
          <div><strong>{metrics.businesses.inTrial}</strong> en prueba</div>
          <div><strong>{metrics.bookings.thisMonth}</strong> reservas este mes</div>
        </div>
      )}

      {adding ? (
        <NewBusinessForm onCreated={businessAdded} onCancel={() => setAdding(false)} />
      ) : (
        <div className="mb-4 flex justify-end">
          <Button size="sm" disabled={busy !== ''} onClick={() => setAdding(true)}>Agregar negocio</Button>
        </div>
      )}

      <div className={TABLE_WRAPPER}>
        <div className={TABLE_SCROLL}>
          <table className={TABLE} data-testid="platform-tenants">
            <thead>
              <tr>
                <th className={TH_START}>Negocio</th>
                <th className={TH}>Plan</th>
                <th className={TH}>Prueba</th>
                <th className={TH}>Reservas</th>
                <th className={TH}>Almacenamiento</th>
                <th className={TH}>Estado</th>
                <th className={TH_END}>Acciones</th>
              </tr>
            </thead>
            <tbody className={TBODY}>
              {state.map((business) => (
                <tr key={business.id} className={TR} data-testid={`platform-tenant-${business.slug}`}>
                  <td className={TD_FIRST}>
                    <button type="button" className="text-accent underline" onClick={() => openDetail(business.id)}>
                      {business.name}
                    </button>
                    <small className="block text-text-secondary">/n/{business.slug}</small>
                  </td>
                  <td className={TD}>{business.plan ? planName(business.plan.id) : '—'}</td>
                  <td className={TD}>
                    {business.trial
                      ? `${business.trial.daysLeft} días (${date(business.trial.endsAt)})`
                      : '—'}
                  </td>
                  <td className={TD}>{business.bookingsThisMonth}</td>
                  <td className={TD}>{megabytes(business.storage && business.storage.usedBytes)}</td>
                  <td className={TD}>{business.status === 'suspended' ? 'Suspendido' : 'Activo'}</td>
                  <td className={TD_ACTIONS}>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button
                        size="sm"
                        disabled={busy !== ''}
                        data-testid={`platform-detail-${business.slug}`}
                        aria-label={`Administrar ${business.name}`}
                        onClick={() => openDetail(business.id)}
                      >
                        Administrar
                      </Button>
                      {business.status === 'active' ? (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy !== ''}
                          onClick={() => act(`suspend-${business.id}`, () => suspendBusiness(business.id), 'Negocio suspendido')}
                        >
                          Suspender
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          disabled={busy !== ''}
                          onClick={() => act(`reactivate-${business.id}`, () => reactivateBusiness(business.id), 'Negocio reactivado')}
                        >
                          Reactivar
                        </Button>
                      )}
                      {!business.isDefault && (
                        <Button
                          variant="secondary"
                          size="sm"
                          disabled={busy !== ''}
                          data-testid={`platform-delete-${business.slug}`}
                          onClick={() => {
                            // The deletion is confirmed by writing the address of the business.
                            const written = window.prompt(
                              `Se va a eliminar "${business.name}" con TODO lo que tiene (reservas, datos de clientes, usuarios). Escribí "${business.slug}" para confirmar:`,
                            );
                            if (written === null) return;
                            act(`delete-${business.id}`, () => deleteBusiness(business.id, written.trim()), 'Negocio eliminado');
                          }}
                        >
                          Eliminar
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {selected && (
        <div ref={detailRef} data-testid="platform-detail" className="mt-8 rounded-lg border border-border p-4">
          <h3 className="mb-3 text-lg font-bold">{selected.business.name}</h3>
          {selected.invitation && selected.invitation.pending && (
            <div data-testid="platform-invitation" className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-border bg-accent-muted p-3 text-sm">
              <span>Invitación pendiente (vence el {date(selected.invitation.expiresAt)})</span>
              <Button
                size="sm"
                variant="secondary"
                disabled={busy !== ''}
                onClick={() => act(`invitation-${selected.business.id}`, () => resendInvitation(selected.business.id), 'Invitación reenviada')}
              >
                Reenviar invitación
              </Button>
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <h4 className="mb-2 font-semibold">Prueba</h4>
              <form
                className="flex items-end gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  const days = Number(event.currentTarget.elements.days.value);
                  act(`trial-${selected.business.id}`, () => extendTrial(selected.business.id, days), 'Prueba extendida');
                }}
              >
                <Field id="trial-days" label="Días">
                  <input id="trial-days" name="days" type="number" min="1" max="365" defaultValue="7" className={CONTROL} />
                </Field>
                <Button type="submit" size="sm" disabled={busy !== ''}>Extender</Button>
              </form>
            </div>
            <div>
              <h4 className="mb-2 font-semibold">Plan</h4>
              <div className="flex items-end gap-2">
                <div className="min-w-48">
                  <span className={LABEL_CLASSES}>Plan</span>
                  <Select
                    ariaLabel="Plan del negocio"
                    placeholder="Elige un plan"
                    toggleClassName={SELECT_TOGGLE_CLASSES}
                    nativeClassName={SELECT_NATIVE_CLASSES}
                    plainOptions
                    options={PLANS.map((plan) => ({ value: plan.id, label: plan.name }))}
                    value={planChoice}
                    onChange={(planId) => setPlanChoice(planId || planChoice)}
                  />
                </div>
                <Button
                  size="sm"
                  disabled={busy !== ''}
                  onClick={() => {
                    act(`plan-${selected.business.id}`, () => changePlan(selected.business.id, planChoice), 'Plan cambiado');
                  }}
                >
                  Cambiar
                </Button>
              </div>
              {selected.business.plan && (
                <div className="mt-3">
                  <p className="mb-1 text-sm text-text-secondary">
                    Un cliente puede deshacer una cancelación una sola vez. Si pide otra, puedes permitírsela.
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={busy !== ''}
                    onClick={() => act(`resume-${selected.business.id}`, () => allowResume(selected.business.id), 'Reanudación permitida')}
                  >
                    Permitir reanudar otra vez
                  </Button>
                </div>
              )}
            </div>
          </div>
          {selected.business.country && (
            <div className="mt-4">
              <h4 className="mb-2 font-semibold">País</h4>
              <div className="flex items-end gap-2">
                <CountrySelect
                  className="min-w-48"
                  ariaLabel="País del negocio"
                  value={countryChoice}
                  onChange={(country) => setCountryChoice(country || countryChoice)}
                />
                <Button
                  size="sm"
                  aria-label="Cambiar país"
                  disabled={busy !== '' || countryChoice === selected.business.country}
                  onClick={() => act(`country-${selected.business.id}`, () => changeCountry(selected.business.id, countryChoice), 'País cambiado')}
                >
                  Cambiar
                </Button>
              </div>
              <p className="mt-1 text-xs text-text-secondary">
                Define la moneda del negocio. No se puede cambiar si ya tiene reservas.
              </p>
            </div>
          )}
          <div className="mt-4">
            <h4 className="mb-2 font-semibold">Reservas del mes</h4>
            <p className="text-sm text-text-secondary">
              {selected.breakdown.professionals.length} profesionales, {selected.breakdown.services.length} servicios,{' '}
              {selected.breakdown.locations.length} locales con reservas. Catálogo: {selected.breakdown.catalog.professionals} profesionales,{' '}
              {selected.breakdown.catalog.services} servicios, {selected.breakdown.catalog.locations} locales.
            </p>
          </div>
          <div className="mt-4 flex justify-end">
            <Button variant="secondary" size="sm" onClick={() => setSelected(null)}>Cerrar</Button>
          </div>
        </div>
      )}
    </section>
  );
}
