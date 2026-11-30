import { useEffect, useState } from "react";
import {
  LogOut,
  Tv,
  UserCircle,
  Maximize,
  Minimize,
  SlidersHorizontal,
} from "lucide-react";
import { appNavigation } from "@/shared/config/navigation";
import { Button } from "@/shared/ui/Button";
import { KdafikLogo } from "@/shared/ui/KdafikLogo";
import { TeamIcon } from "@/shared/ui/TeamIcon";

// AppShell header adapted for a portable page: navigation is deliberately inert.
export function DemoHeader({
  presentation,
  onPresentation,
}: {
  presentation: boolean;
  onPresentation: () => void;
}) {
  const [fullscreen, setFullscreen] = useState(!!document.fullscreenElement);
  const [fullscreenError, setFullscreenError] = useState("");
  useEffect(() => {
    const update = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);
  async function toggleFullscreen() {
    try {
      setFullscreenError("");
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFullscreenError("Браузер не разрешил полноэкранный режим.");
    }
  }
  return (
    <header className="project-header sticky top-0 z-50 border-b border-border bg-background/95 shadow-insetLine backdrop-blur">
      <div className="header-identity">
        <button
          type="button"
          aria-label="Kdafik Racing Manager"
          className="grid min-h-10 shrink-0 place-items-center"
        >
          <KdafikLogo className="h-7 w-28 sm:h-8 sm:w-32" />
        </button>
        <div className="header-team-budget">
          <span>
            <small>Команда</small>
            <strong>
              <TeamIcon className="size-4" color="#D91E36" teamId="team-apex" />
              Эйпекс
            </strong>
          </span>
          <span>
            <small>Бюджет</small>
            <strong>$28.4М</strong>
          </span>
        </div>
      </div>
      <div className="header-actions">
        <nav
          className="flex min-w-0 gap-1 overflow-x-auto border border-border bg-card/70 p-1 shadow-insetLine"
          aria-label="Основная навигация"
        >
          {appNavigation
            .filter((item) => ["01", "03", "04"].includes(item.code))
            .map((item) => (
              <button
                key={item.code}
                type="button"
                className="inline-flex min-h-9 shrink-0 items-center px-2.5 py-1.5 font-mono text-[10px] font-black uppercase tracking-[0.08em] text-muted-foreground transition hover:bg-secondary hover:text-foreground sm:px-3 sm:py-2 sm:text-[11px]"
              >
                {item.label}
              </button>
            ))}
        </nav>
        <Button
          variant="secondary"
          aria-label="Профиль менеджера"
          className="header-icon-button gap-1.5 bg-card/70 shadow-insetLine"
        >
          <UserCircle className="size-4 text-primary" />
          <span className="header-profile-label">Менеджер</span>
        </Button>
        <Button
          variant="secondary"
          aria-label="ТВ-переходы"
          className="header-icon-button"
        >
          <Tv className="size-4" />
        </Button>
        <Button
          variant="ghost"
          aria-label="Выйти"
          className="header-icon-button"
        >
          <LogOut className="size-4" />
        </Button>
        <Button
          variant="secondary"
          aria-label={
            presentation ? "Показать панель демо" : "Скрыть панель демо"
          }
          title="Панель демонстрации"
          aria-pressed={presentation}
          onClick={onPresentation}
          className="header-icon-button"
        >
          <SlidersHorizontal className="size-4" />
        </Button>
        <Button
          variant="secondary"
          aria-label={
            fullscreen
              ? "Выйти из полноэкранного режима"
              : "Полноэкранный режим"
          }
          title={
            fullscreen
              ? "Выйти из полноэкранного режима"
              : "Полноэкранный режим"
          }
          aria-pressed={fullscreen}
          onClick={() => void toggleFullscreen()}
          className="header-icon-button"
        >
          {fullscreen ? (
            <Minimize className="size-4" />
          ) : (
            <Maximize className="size-4" />
          )}
        </Button>
      </div>
      {fullscreenError && (
        <span role="status" className="fullscreen-error font-mono">
          {fullscreenError}
        </span>
      )}
    </header>
  );
}
