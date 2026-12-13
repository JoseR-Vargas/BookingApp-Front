// Trade picker above the landing demo (SPEC 38): each trade swaps the business shown in the demo.

const FOCUS = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

/** `trades` is TRADES; `value` is the id of the picked trade. */
export default function TradePicker({ trades, value, onChange }) {
  return (
    <div role="group" aria-label="Rubro" className="mb-4 flex flex-wrap justify-center gap-2 md:justify-end">
      {trades.map((trade) => {
        const pressed = trade.id === value;
        return (
          <button
            key={trade.id}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange(trade.id)}
            className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors ${FOCUS} ${pressed ? 'border-accent bg-accent-muted text-text-primary' : 'border-border-subtle text-text-secondary hover:border-border'}`}
          >
            {trade.label}
          </button>
        );
      })}
    </div>
  );
}
