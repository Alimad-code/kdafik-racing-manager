import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/shared/lib/utils";

type Content = { id: string; node: ReactNode };
type Props = {
  content: Content | null;
  playing: boolean;
  offline: boolean;
  className?: string;
};
const DURATION = 300;
// Flat unfolding only; exit reverses the same 300 ms track in place.
const frames = [
  {
    offset: 0,
    "--reveal-open": "0",
    "--reveal-density": ".2",
    "--reveal-alpha": "0",
  },
  {
    offset: 0.08,
    "--reveal-open": ".012",
    "--reveal-density": ".22",
    "--reveal-alpha": ".7",
  },
  {
    offset: 0.3,
    "--reveal-open": ".26",
    "--reveal-density": ".36",
    "--reveal-alpha": ".83",
  },
  {
    offset: 0.65,
    "--reveal-open": ".72",
    "--reveal-density": ".76",
    "--reveal-alpha": ".97",
  },
  {
    offset: 1,
    "--reveal-open": "1",
    "--reveal-density": "1",
    "--reveal-alpha": "1",
  },
];

export function BroadcastReveal({
  content,
  playing,
  offline,
  className,
}: Props) {
  const desiredId = content?.id ?? null;
  const [shownId, setShownId] = useState<string | null>(desiredId);
  const latest = useRef(content);
  const retained = useRef(content);
  const surface = useRef<HTMLDivElement>(null);
  const animation = useRef<Animation | null>(null);
  const direction = useRef<"enter" | "exit">("enter");
  const shown = shownId !== null;
  const displayed = desiredId === shownId ? content : retained.current;

  useLayoutEffect(() => {
    latest.current = content;
    if (content?.id === shownId) retained.current = content;
  }, [content, shownId]);

  useLayoutEffect(() => {
    if (!shownId) {
      if (desiredId) setShownId(desiredId);
      return;
    }
    const el = surface.current;
    if (!el) return;
    direction.current = desiredId === shownId ? "enter" : "exit";
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      animation.current?.cancel();
      animation.current = null;
      el.dataset.revealMotion = "visible";
      setShownId(desiredId);
      return;
    }
    let motion = animation.current;
    if (!motion) {
      motion = el.animate(frames, {
        duration: DURATION,
        fill: "both",
        easing: "linear",
      });
      animation.current = motion;
      motion.currentTime = direction.current === "enter" ? 0 : DURATION;
    }
    el.dataset.revealMotion = direction.current;
    const currentMotion = motion;
    motion.onfinish = () => {
      if (animation.current !== currentMotion) return;
      if (direction.current === "exit") {
        animation.current = null;
        el.dataset.revealMotion = "hidden";
        currentMotion.cancel();
        setShownId(latest.current?.id ?? null);
      } else el.dataset.revealMotion = "visible";
    };
    motion.updatePlaybackRate(direction.current === "enter" ? 1 : -1);
    motion.play();
  }, [desiredId, shownId]);

  useLayoutEffect(() => {
    const motion = animation.current;
    if (!motion || motion.playState === "finished") return;
    if (!playing || offline) motion.pause();
    else motion.play();
  }, [playing, offline, desiredId, shownId]);

  useLayoutEffect(() => {
    const el = surface.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      const halfRun = height / (2 * Math.tan(Math.PI / 3));
      el.style.setProperty("--reveal-diagonal-half", `${halfRun}px`);
      el.style.setProperty("--reveal-band-full", `${width / 2 + halfRun}px`);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [shown]);

  useEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const reduce = () => {
      if (!preference.matches) return;
      animation.current?.cancel();
      animation.current = null;
      if (surface.current) surface.current.dataset.revealMotion = "visible";
      setShownId(latest.current?.id ?? null);
    };
    preference.addEventListener("change", reduce);
    return () => {
      preference.removeEventListener("change", reduce);
      animation.current?.cancel();
    };
  }, []);

  if (!shown || !displayed) return null;
  return (
    <div
      ref={surface}
      className={cn("broadcast-reveal", className)}
      data-reveal-id={shownId}
    >
      {displayed.node}
    </div>
  );
}
