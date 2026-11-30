import type { BroadcastEvent, RadioMessage } from "../model/useLiveRace";
import { BroadcastReveal } from "./BroadcastReveal";
import { LiveBroadcastOverlay } from "./LiveBroadcastOverlay";
import { LiveRadio } from "./LiveRadio";

export function BroadcastChannel({
  event,
  radio
}: {
  event: BroadcastEvent | null;
  radio: RadioMessage | null;
}) {
  const content = event
    ? { id: `event:${event.id}`, node: <LiveBroadcastOverlay event={event} /> }
    : radio
      ? { id: `radio:${radio.id}`, node: <LiveRadio message={radio} /> }
      : null;

  return (
    <div className="channel-slot" data-channel>
      <div className="channel-background">
        <div className="radio-idle font-mono">
          <span className="font-black uppercase">Командный радиоканал</span>
        </div>
      </div>
      <div className="channel-foreground" aria-live="polite">
        <BroadcastReveal content={content} className="channel-reveal" />
      </div>
    </div>
  );
}
