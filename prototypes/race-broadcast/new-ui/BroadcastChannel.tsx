import { LiveBroadcastOverlay, LiveRadio } from "./BroadcastOverlays";
import { BroadcastReveal } from "./BroadcastReveal";
import type { DemoState } from "./demo-model";

export function BroadcastChannel({ state }: { state: DemoState }) {
  const racing = state.startStage === "racing";
  const content = !racing
    ? null
    : state.banner
      ? {
          id: `event:${state.banner.id}`,
          node: <LiveBroadcastOverlay state={state} />,
        }
      : state.radio
        ? { id: `radio:${state.radio.id}`, node: <LiveRadio state={state} /> }
        : null;
  return (
    <>
      <div className="channel-background">
        <LiveRadio state={{ ...state, radio: null }} />
      </div>
      <div className="channel-foreground">
        <BroadcastReveal
          content={content}
          playing={state.playing}
          offline={state.offline}
          className="channel-reveal"
        />
      </div>
    </>
  );
}
