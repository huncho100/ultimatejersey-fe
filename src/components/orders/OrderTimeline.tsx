import type { TimelineStep } from "../../utils/orderStatus";

const MARKER: Record<TimelineStep["state"], string> = {
  complete: "border-green-600 bg-green-600 text-white",
  next: "border-blue-600 bg-white text-blue-600",
  upcoming: "border-slate-300 bg-white text-slate-400",
  problem: "border-red-600 bg-red-600 text-white",
};

const STATE_TEXT: Record<TimelineStep["state"], string> = {
  complete: "Completed",
  next: "In progress",
  upcoming: "Not yet",
  problem: "Stopped",
};

function formatWhen(value: string): string {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

export default function OrderTimeline({
  steps,
}: {
  steps: TimelineStep[];
}) {
  return (
    <ol aria-label="Order progress" className="space-y-6">

      {steps.map((step, index) => (
        <li
          key={step.key}
          data-state={step.state}
          aria-current={
            step.state === "next" ? "step" : undefined
          }
          className="flex gap-4"
        >

          <span
            aria-hidden="true"
            className={`
              mt-0.5
              flex
              h-7
              w-7
              shrink-0
              items-center
              justify-center
              rounded-full
              border-2
              text-xs
              font-bold

              ${MARKER[step.state]}
            `}
          >
            {step.state === "complete"
              ? "✓"
              : step.state === "problem"
                ? "!"
                : index + 1}
          </span>

          <div>

            <p
              className={`font-semibold ${
                step.state === "upcoming"
                  ? "text-slate-400"
                  : step.state === "problem"
                    ? "text-red-700"
                    : "text-slate-900"
              }`}
            >
              {step.label}
              <span className="sr-only">
                {" "}
                — {STATE_TEXT[step.state]}
              </span>
            </p>

            {step.at && (
              <p className="mt-0.5 text-sm text-slate-500">
                {formatWhen(step.at)}
              </p>
            )}

          </div>

        </li>
      ))}

    </ol>
  );
}
