import { useEffect, useState } from "react";
import { LogOut, Maximize, Minimize, Tv, UserCircle } from "lucide-react";
import { Link, NavLink, useMatch, useNavigate, useOutlet } from "react-router-dom";
import { useAuthStore } from "@/features/auth/model/useAuthStore";
import { seasonRepository } from "@/features/season/api/seasonDataSource";
import { getTeam } from "@/features/season/lib/seasonViewData";
import { useSeasonStore } from "@/features/season/model/useSeasonStore";
import { appNavigation } from "@/shared/config/navigation";
import { ROUTES } from "@/shared/constants/routes";
import { cn } from "@/shared/lib/utils";
import {
  BroadcastRouteTransition,
  Button,
  ButtonLink,
  KdafikLogo,
  LegalFooter,
  StatusBadge,
  TeamIcon,
  useBroadcastTransitionPreference
} from "@/shared/ui";

export function AppShell() {
  const navigate = useNavigate();
  const outlet = useOutlet();
  const isLiveRace = Boolean(useMatch(ROUTES.liveRace));
  const [fullscreen, setFullscreen] = useState(
    () => document.fullscreenElement === document.documentElement
  );
  const [fullscreenError, setFullscreenError] = useState(false);
  const logout = useAuthStore((state) => state.logout);
  const user = useAuthStore((state) => state.user);
  const resetSessionState = useSeasonStore((state) => state.resetSessionState);
  const isSeasonSetup = useSeasonStore((state) => state.seasonStatus === "setup");
  const selectedTeamId = useSeasonStore((state) => state.selectedTeamId);
  const stageProgress = useSeasonStore((state) => state.stageProgress);
  const budget = useSeasonStore((state) => state.budget);
  const { enabled: broadcastTransitionsEnabled, setEnabled: setBroadcastTransitionsEnabled } =
    useBroadcastTransitionPreference();
  const selectedTeam = getTeam(selectedTeamId ?? "");
  const stages = seasonRepository.getStages();
  const stagesCount = stages.length;
  const completedStagesCount = stageProgress.filter((p) => p.raceStatus === "completed").length;
  const isSeasonFinished = stagesCount > 0 && completedStagesCount === stagesCount;
  const teamLabel = selectedTeamId ? selectedTeam.shortName : "Команда не выбрана";
  const profileDisplayName = user?.displayName ?? "Профиль";
  const fullscreenLabel = fullscreen ? "Выйти из полноэкранного режима" : "Полноэкранный режим";

  useEffect(() => {
    const syncFullscreen = () =>
      setFullscreen(document.fullscreenElement === document.documentElement);
    document.addEventListener("fullscreenchange", syncFullscreen);
    return () => document.removeEventListener("fullscreenchange", syncFullscreen);
  }, []);

  async function toggleFullscreen() {
    setFullscreenError(false);
    try {
      if (fullscreen) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setFullscreenError(true);
    }
  }

  const topNavigation = appNavigation.filter(
    (item) =>
      item.to === ROUTES.home ||
      item.to === ROUTES.seasonOverview ||
      item.to === ROUTES.championshipSummary
  );

  async function handleLogout() {
    await logout();
    resetSessionState();
    navigate(ROUTES.login, { replace: true });
  }

  return (
    <div className="flex min-h-screen flex-col text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 shadow-insetLine backdrop-blur">
        <div className={cn("mx-auto px-3 py-2.5 sm:px-5", !isLiveRace && "max-w-7xl lg:px-8")}>
          <div
            className={cn(
              "flex gap-2 lg:gap-4",
              isSeasonSetup
                ? "items-center justify-between"
                : "flex-col lg:flex-row lg:items-center lg:justify-between"
            )}
          >
            <div className="flex min-w-0 items-center justify-between gap-3 lg:shrink-0">
              {isSeasonSetup ? (
                <div className="grid min-h-10 shrink-0 place-items-center">
                  <KdafikLogo alt="Kdafik Racing Manager" className="h-7 w-28 sm:h-8 sm:w-32" />
                </div>
              ) : (
                <Link
                  aria-label="Kdafik Racing Manager"
                  to={ROUTES.home}
                  className="group grid min-h-10 shrink-0 place-items-center"
                >
                  <KdafikLogo className="h-7 w-28 sm:h-8 sm:w-32" />
                </Link>
              )}

              {!isSeasonSetup && (
                <div className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-4 gap-y-1 sm:justify-start">
                  <span className="min-w-0">
                    <span className="block text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground sm:text-[10px]">
                      Команда
                    </span>
                    <span className="flex max-w-28 items-center gap-1.5 sm:max-w-36">
                      {selectedTeamId ? (
                        <TeamIcon
                          className="size-4 shrink-0"
                          color={selectedTeam.color}
                          teamId={selectedTeamId}
                        />
                      ) : null}
                      <span className="truncate font-mono text-[11px] font-black uppercase leading-tight tracking-[0.08em] text-foreground">
                        {teamLabel}
                      </span>
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground sm:text-[10px]">
                      Бюджет
                    </span>
                    <span className="block font-mono text-[11px] font-black uppercase leading-tight tracking-[0.08em] text-foreground">
                      ${budget.availableMillions.toFixed(1)}М
                    </span>
                  </span>
                  {isSeasonFinished ? (
                    <span className="hidden 2xl:inline-flex">
                      <StatusBadge variant="completed">Финал</StatusBadge>
                    </span>
                  ) : null}
                </div>
              )}
            </div>

            <div className="flex min-w-0 items-center gap-2 lg:flex-1 lg:justify-end">
              {!isSeasonSetup && (
                <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto border border-border bg-card/70 p-1 shadow-insetLine lg:flex-none">
                  {topNavigation.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === ROUTES.home}
                      className={({ isActive }) =>
                        cn(
                          "inline-flex min-h-9 shrink-0 items-center gap-2 px-2.5 py-1.5 font-mono text-[10px] font-black uppercase tracking-[0.08em] transition sm:px-3 sm:py-2 sm:text-[11px]",
                          "text-muted-foreground hover:bg-secondary hover:text-foreground",
                          isActive && "bg-primary/15 text-foreground shadow-insetLine"
                        )
                      }
                    >
                      <span>{item.label}</span>
                    </NavLink>
                  ))}
                </nav>
              )}
              <ButtonLink
                to={ROUTES.profile}
                variant="secondary"
                aria-label={`Открыть профиль: ${profileDisplayName}`}
                className={cn(
                  "max-w-[9.5rem] shrink-0 gap-1.5 bg-card/70 px-2.5 py-1.5 text-[10px] tracking-[0.08em] shadow-insetLine sm:max-w-[12rem] sm:px-3 sm:py-2 sm:text-[11px]",
                  isSeasonSetup && "min-w-0 shrink"
                )}
                title={profileDisplayName}
              >
                <UserCircle className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 truncate">{profileDisplayName}</span>
              </ButtonLink>
              {!isSeasonSetup && (
                <Button
                  aria-label={`ТВ-переходы ${broadcastTransitionsEnabled ? "включены" : "выключены"}`}
                  aria-pressed={broadcastTransitionsEnabled}
                  className="min-h-9 shrink-0 px-2.5 py-1.5 text-[10px] sm:px-3 sm:py-2 sm:text-[11px]"
                  title="ТВ-переходы"
                  variant={broadcastTransitionsEnabled ? "secondary" : "ghost"}
                  onClick={() => setBroadcastTransitionsEnabled(!broadcastTransitionsEnabled)}
                >
                  <Tv className="size-4" />
                  <span className="hidden xl:inline">ТВ</span>
                </Button>
              )}
              <Button
                aria-label="Выйти"
                className="min-h-9 shrink-0 px-2.5 py-1.5 text-[10px] sm:px-3 sm:py-2 sm:text-[11px]"
                variant="ghost"
                onClick={handleLogout}
              >
                <LogOut className="size-4" />
                <span className="hidden sm:inline">Выйти</span>
              </Button>
              {(isLiveRace || fullscreen) && document.fullscreenEnabled && (
                <Button
                  variant="secondary"
                  aria-label={fullscreenLabel}
                  title={fullscreenLabel}
                  aria-pressed={fullscreen}
                  onClick={() => void toggleFullscreen()}
                  className="min-h-9 shrink-0 px-2.5 py-1.5 sm:px-3 sm:py-2"
                >
                  {fullscreen ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
                </Button>
              )}
            </div>
          </div>
          {isLiveRace && fullscreenError && (
            <p className="mt-2 text-right font-mono text-xs text-warning" role="status">
              Полноэкранный режим недоступен
            </p>
          )}
        </div>
      </header>

      <main
        className={cn(
          "mx-auto flex w-full flex-1 flex-col",
          isLiveRace ? "px-2 py-3.5 sm:px-4" : "max-w-7xl px-3 py-4 sm:px-5 sm:py-6 lg:px-8"
        )}
      >
        <BroadcastRouteTransition enabled={broadcastTransitionsEnabled}>
          {outlet}
        </BroadcastRouteTransition>
      </main>
      <LegalFooter />
    </div>
  );
}
