// Device frames of the landing (SPEC 39), drawn with CSS and the landing tokens only: a phone for the
// client's screens and a desktop window for the owner's. The frame is decoration; the screen inside
// carries the description.

const FRAMES = {
  phone: 'w-full max-w-60 rounded-[2rem] border-[6px] border-text-primary bg-text-primary p-1 shadow-accent',
  desktop: 'w-full overflow-hidden rounded-xl border border-border bg-bg-secondary shadow-accent',
};

/** `kind`: 'phone' or 'desktop'. */
export default function DeviceFrame({ kind, children }) {
  return (
    <div data-device={kind} className={FRAMES[kind]}>
      {kind === 'desktop' && (
        <div aria-hidden="true" className="flex gap-1.5 border-b border-border-subtle px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-border" />
          <span className="h-2.5 w-2.5 rounded-full bg-border" />
          <span className="h-2.5 w-2.5 rounded-full bg-border" />
        </div>
      )}
      {kind === 'phone' ? <div className="overflow-hidden rounded-[1.6rem]">{children}</div> : children}
    </div>
  );
}
