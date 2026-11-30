import { useId } from "react";
import { BroadcastReveal } from "./BroadcastReveal";
export function StartNotification({
  lights,
  lightsOut
}: {
  lights: number | null;
  lightsOut: boolean;
}) {
  const patternId = useId();
  const content =
    lights !== null
      ? {
          id: "race-start",
          node: (
            <div
              className="start-channel"
              data-start-phase={lightsOut ? "lights-out" : "countdown"}
            >
              <div
                className="start-lights"
                role="img"
                aria-label={lightsOut ? "Стартовые огни погасли" : `Стартовые огни: ${lights} из 5`}
              >
                {[0, 1, 2, 3, 4].map((i) => (
                  <svg
                    key={i}
                    className="start-light"
                    data-lit={lights > i}
                    viewBox="0 0 60 60"
                    aria-hidden="true"
                  >
                    <defs>
                      <pattern
                        id={`${patternId}-led-${i}`}
                        width="6"
                        height="6"
                        patternUnits="userSpaceOnUse"
                      >
                        <circle cx="3" cy="3" r="1.9" fill="currentColor" />
                      </pattern>
                    </defs>
                    <circle className="start-light-housing" cx="30" cy="30" r="29" />
                    <circle
                      className="start-light-glow"
                      cx="30"
                      cy="30"
                      r="25"
                      fill="currentColor"
                    />
                    <circle cx="30" cy="30" r="25" fill={`url(#${patternId}-led-${i})`} />
                  </svg>
                ))}
              </div>
            </div>
          )
        }
      : null;
  return (
    <div className="start-slot">
      <BroadcastReveal content={content} className="start-reveal" />
    </div>
  );
}
