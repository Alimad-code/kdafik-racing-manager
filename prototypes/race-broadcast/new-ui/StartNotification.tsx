import { BroadcastReveal } from "./BroadcastReveal";
import { START_GO_SECONDS, type DemoState } from "./demo-model";

const HOLD_AFTER_GO = 1.25;

export function StartNotification({ state }: { state: DemoState }) {
  const visible =
    state.startStage !== "racing" ||
    state.startElapsed < START_GO_SECONDS + HOLD_AFTER_GO;
  const content = visible
    ? {
        id: "race-start",
        node: (
          <div
            className="start-channel"
            data-start-phase={
              state.startStage === "racing" ? "lights-out" : "countdown"
            }
          >
            <div
              className="start-lights"
              role="img"
              aria-label={
                state.startStage === "racing"
                  ? "Стартовые огни погасли"
                  : `Стартовые огни: ${state.lights} из 5`
              }
            >
              {[0, 1, 2, 3, 4].map((i) => (
                <svg
                  key={i}
                  className="start-light"
                  data-lit={state.lights > i}
                  viewBox="0 0 60 60"
                  aria-hidden="true"
                >
                  <defs>
                    <pattern
                      id={`start-led-${i}`}
                      width="6"
                      height="6"
                      patternUnits="userSpaceOnUse"
                    >
                      <circle cx="3" cy="3" r="1.9" fill="currentColor" />
                    </pattern>
                  </defs>
                  <circle
                    className="start-light-housing"
                    cx="30"
                    cy="30"
                    r="29"
                  />
                  <circle
                    className="start-light-glow"
                    cx="30"
                    cy="30"
                    r="25"
                    fill="currentColor"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r="25"
                    fill={`url(#start-led-${i})`}
                  />
                </svg>
              ))}
            </div>
          </div>
        ),
      }
    : null;
  return (
    <div className="start-slot">
      <BroadcastReveal
        content={content}
        playing={state.playing}
        offline={state.offline}
        className="start-reveal"
      />
    </div>
  );
}
