/** Sets counted as chalk strokes: thick when done, thin while pending. */
export function TallyMarks({ done, total }: { done: number; total: number }) {
  const completed = Math.max(0, done);
  const planned = Math.max(0, total);

  return (
    <span className="inline-flex flex-col items-start gap-2">
      <span aria-hidden="true" className="inline-flex h-12 items-center gap-3">
        {/* Extra sets get their own stroke instead of being cut off at the plan. */}
        {Array.from({ length: Math.max(completed, planned) }, (_, index) => {
          const isDone = index < completed;
          return (
            <span
              key={index}
              data-mark={isDone ? "done" : "pending"}
              className={`rounded-full ${isDone ? "h-12 w-2.5 bg-action" : "h-11 w-[3px] bg-pending"} ${
                index % 2 ? "-rotate-3" : "rotate-6"
              }`}
            />
          );
        })}
      </span>
      <span className="text-base text-text">{`${completed} de ${planned} series`}</span>
    </span>
  );
}
