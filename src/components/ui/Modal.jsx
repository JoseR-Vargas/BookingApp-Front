import { Dialog, DialogBackdrop, DialogPanel } from '@headlessui/react';
import { useLayoutEffect, useRef } from 'react';
import { useDialogPresence } from '../../hooks/useDialogPresence.js';

// Legacy `.modal-content` (legacy framework + base.css overrides): dark surface, subtle border, big shadow.
export const MODAL_CONTENT_CLASSES =
  'flex w-full flex-col rounded-lg border border-border-subtle bg-bg-secondary text-text-primary shadow-xl';

const noop = () => {};

/**
 * Thin wrapper over the Headless UI Dialog that reproduces the legacy framework modal:
 *  - centered dialog box with a 480px max width on phones, 680px from 768px
 *    and 880px from 1024px (content keeps the compact mobile styling; grids add columns), full width and flush on <=576px;
 *  - the box is a size container (`@container`): content styles itself with the `cq-*` container
 *    variants, so it follows the box width instead of the viewport;
 *  - STATIC backdrop (legacy `data-bs-backdrop="static"`): clicking outside the box never closes it;
 *  - `keyboard` mirrors `data-bs-keyboard`: Escape closes unless it is `false`;
 *  - the box scrolls inside the viewport when it is taller than the screen;
 *  - `scrollResetKey`: when it changes, the scroller jumps back to the top (e.g. a wizard step change);
 *  - Headless UI provides the focus trap, scroll lock, inert siblings and `aria-labelledby`
 *    (render a <DialogTitle> inside to label the dialog).
 *
 * The full-viewport scroller is the Dialog "panel": every pointer event around the box lands INSIDE
 * the panel, so the Dialog never sees an "outside click". The only close request left is Escape,
 * which is why `onClose` can be swapped for a no-op when `keyboard` is off.
 */
export default function Modal({
  open,
  onClose,
  keyboard = true,
  contentClassName = MODAL_CONTENT_CLASSES,
  scrollResetKey,
  children,
}) {
  const viewportRef = useRef(null);
  const present = useDialogPresence(open);

  useLayoutEffect(() => {
    if (viewportRef.current) viewportRef.current.scrollTop = 0;
  }, [scrollResetKey]);

  if (!present) return null;

  return (
    <Dialog
      transition
      open={open}
      onClose={keyboard ? onClose : noop}
      className="group relative z-1055 transition-opacity duration-150 ease-linear data-closed:opacity-0"
    >
      {/* The legacy framework default backdrop: black at 50%. */}
      <DialogBackdrop className="fixed inset-0 bg-black/50" />
      <DialogPanel ref={viewportRef} data-testid="modal-viewport" className="fixed inset-0 overflow-y-auto overflow-x-hidden">
        <div className="@container mx-auto my-2 flex min-h-[calc(100%-1rem)] w-full max-w-[480px] items-center md:max-w-[680px] lg:max-w-[880px] transition-transform duration-300 ease-out group-data-closed:-translate-y-12 sm:my-7 sm:min-h-[calc(100%-3.5rem)] lte-sm:my-0 lte-sm:max-w-full">
          <div className={contentClassName}>{children}</div>
        </div>
      </DialogPanel>
    </Dialog>
  );
}
