const MAX_SHEETS = 12;
const SHEET_GAP = 3;
/** Small sideways shifts, so it looks like a real pile and not like a block. */
const SHIFTS = [0, 2, -1.5, 1, -2.5, 1.5, -0.5, 2.5, -2, 0.5, -1, 2];

/** A pile of papers that grows with the number of items waiting: one sheet for each, up to 12. */
export function ApprovalPile({ count }: { count: number }) {
  const sheets = Math.min(count, MAX_SHEETS);
  return (
    <svg viewBox="0 0 64 58" aria-hidden className="mx-auto h-14 w-16">
      <ellipse cx="32" cy="50" rx="25" ry="6" className="fill-black/8 dark:fill-white/10" />
      {Array.from({ length: sheets }, (_, index) => {
        const x = 32 + SHIFTS[index];
        const y = 46 - index * SHEET_GAP;
        const top = index === sheets - 1;
        return (
          <g key={index}>
            <path
              d={`M${x - 24} ${y} L${x} ${y - 9} L${x + 24} ${y} L${x} ${y + 9} Z`}
              strokeWidth="1"
              strokeLinejoin="round"
              className={`stroke-amber-700/70 dark:stroke-amber-900 ${
                top ? "fill-white dark:fill-amber-50" : "fill-amber-100 dark:fill-amber-200"
              }`}
            />
            {top ? (
              <path
                d={`M${x - 10} ${y - 1} L${x + 2} ${y - 5.5} M${x - 5} ${y + 1.5} L${x + 9} ${y - 3.5} M${x} ${y + 4} L${x + 9} ${y + 0.5}`}
                strokeWidth="1.2"
                strokeLinecap="round"
                className="fill-none stroke-amber-700/60"
              />
            ) : null}
          </g>
        );
      })}
    </svg>
  );
}
