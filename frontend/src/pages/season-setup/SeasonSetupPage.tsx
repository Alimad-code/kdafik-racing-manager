import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import type { Driver } from "@/entities";
import { seasonRepository } from "@/features/season/api/seasonDataSource";
import { useSeasonStore, type RosterStep } from "@/features/season/model/useSeasonStore";
import { cn } from "@/shared/lib/utils";
import { Button, PageHeader, PageSurface } from "@/shared/ui";
import { DriverCatalog, TeamCatalog } from "./RosterCatalogs";
import { RosterReview } from "./RosterReview";
import { formatRosterMoney, getTeamSetupCost, roundRosterMoney } from "./rosterBudget";

const steps = [
  { id: "team", label: "Команда", title: "Выберите команду" },
  { id: "drivers", label: "Пилоты", title: "Выберите двух пилотов" },
  { id: "review", label: "Подтверждение", title: "Проверьте состав" }
] as const;

export function SeasonSetupPage() {
  const selectedTeamId = useSeasonStore((state) => state.selectedTeamId);
  const selectedDriverIds = useSeasonStore((state) => state.selectedDriverIds);
  const startingBudget = useSeasonStore((state) => state.budget.startingMillions);
  const availableBudget = useSeasonStore((state) => state.budget.availableMillions);
  const selectTeam = useSeasonStore((state) => state.selectTeam);
  const setDrivers = useSeasonStore((state) => state.setDrivers);
  const confirmRoster = useSeasonStore((state) => state.confirmRoster);
  const rosterStep = useSeasonStore((state) => state.rosterStep);
  const setRosterStep = useSeasonStore((state) => state.setRosterStep);
  const isSubmitting = useSeasonStore((state) => state.isLoading);
  const errorMessage = useSeasonStore((state) => state.errorMessage);
  const stepHeading = useRef<HTMLHeadingElement>(null);

  const teams = seasonRepository.getTeams();
  const drivers = seasonRepository.getDrivers();
  const selectedDrivers = selectedDriverIds
    .map((id) => drivers.find((driver) => driver.id === id))
    .filter((driver): driver is Driver => Boolean(driver));
  const cheapestDrivers = [...drivers].sort((left, right) => left.price - right.price);
  const cheapestPairCost =
    cheapestDrivers.length < 2
      ? Infinity
      : roundRosterMoney(cheapestDrivers[0].price + cheapestDrivers[1].price);
  const teamOptions = teams.map((team) => {
    const requiredCost = getTeamSetupCost(team);
    const driverBudget = roundRosterMoney(availableBudget - requiredCost);
    return { team, requiredCost, driverBudget, canAffordPair: driverBudget >= cheapestPairCost };
  });
  const selectedTeam = teamOptions.find(({ team }) => team.id === selectedTeamId);
  const hasTeam = Boolean(selectedTeam?.canAffordPair);
  const driverCost = roundRosterMoney(
    selectedDrivers.reduce((sum, driver) => sum + driver.price, 0)
  );
  const remainingBudget = roundRosterMoney((selectedTeam?.driverBudget ?? 0) - driverCost);
  const pairSelected =
    selectedDrivers.length === 2 && selectedDrivers[0].id !== selectedDrivers[1].id;
  const canReview = hasTeam && pairSelected && remainingBudget >= 0;
  const step = !hasTeam ? "team" : rosterStep === "review" && !canReview ? "drivers" : rosterStep;
  const activeStepIndex = steps.findIndex(({ id }) => id === step);
  const canChooseDrivers = selectedDrivers.length < 2;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
    stepHeading.current?.focus({ preventScroll: true });
  }, [step]);

  function getBudgetReason(driver: Driver) {
    if (roundRosterMoney(remainingBudget - driver.price) < 0) {
      return "Не хватает бюджета";
    }

    if (selectedDrivers.length === 0) {
      const partner = cheapestDrivers.find(({ id }) => id !== driver.id);
      if (!partner || roundRosterMoney(remainingBudget - driver.price - partner.price) < 0) {
        return "Не хватит на второго пилота";
      }
    }

    return undefined;
  }

  const driverOptions = drivers.map((driver) => {
    const selected = selectedDriverIds.includes(driver.id);
    const reason = !selected && canChooseDrivers ? getBudgetReason(driver) : undefined;
    return {
      driver,
      selected,
      reason,
      disabled: !selected && (!canChooseDrivers || Boolean(reason))
    };
  });
  const shouldReplaceDriver =
    selectedDrivers.length === 1 &&
    driverOptions.every(({ selected, disabled }) => selected || disabled);

  function toggleDriver(driverId: string) {
    const option = driverOptions.find(({ driver }) => driver.id === driverId);
    if (!option || option.disabled) return;

    setDrivers(
      option.selected
        ? selectedDriverIds.filter((id) => id !== driverId)
        : [...selectedDrivers.map(({ id }) => id), driverId]
    );
  }

  function goToStep(next: RosterStep) {
    if (isSubmitting || next === step) return;
    setRosterStep(next);
  }

  async function submitRoster() {
    if (!canReview || isSubmitting) return;

    try {
      await confirmRoster();
      window.scrollTo({ top: 0, behavior: "instant" });
    } catch {
      // The store exposes the error so the user can retry with the same selection.
    }
  }

  return (
    <PageSurface>
      <PageHeader title="Настройка состава" />
      <nav aria-label="Шаги настройки состава">
        <ol className="grid grid-cols-[1fr_1fr_1.25fr] border border-border bg-card/70 sm:grid-cols-3">
          {steps.map(({ id, label }, index) => {
            const isCurrent = id === step;
            const isComplete = index < activeStepIndex;
            const canOpen = id === "team" || (id === "drivers" ? hasTeam : canReview);

            return (
              <li key={id} className="min-w-0 border-r border-border last:border-r-0">
                <button
                  type="button"
                  aria-current={isCurrent ? "step" : undefined}
                  disabled={!canOpen || isSubmitting}
                  onClick={() => goToStep(id)}
                  className={cn(
                    "flex min-h-12 w-full items-center justify-center gap-1.5 px-1 py-2 text-[11px] font-bold transition-colors focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-ring sm:justify-start sm:gap-3 sm:px-4 sm:text-sm",
                    isCurrent
                      ? "bg-primary/15 text-foreground shadow-insetLine"
                      : "text-muted-foreground",
                    canOpen && !isCurrent && "hover:bg-muted/40",
                    !canOpen && "cursor-not-allowed"
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      "grid size-4 shrink-0 place-items-center border border-border font-mono text-[10px] sm:size-6 sm:text-xs",
                      isCurrent && "border-primary bg-primary text-primary-foreground",
                      isComplete && "border-primary/40 text-foreground"
                    )}
                  >
                    {isComplete ? <Check className="size-3" /> : index + 1}
                  </span>
                  {label}
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      <section className="space-y-3" aria-labelledby="roster-step-heading">
        <h2
          id="roster-step-heading"
          ref={stepHeading}
          tabIndex={-1}
          className="text-xl font-black uppercase tracking-tight outline-none sm:text-2xl"
        >
          {steps[activeStepIndex].title}
        </h2>

        {step === "team" && (
          <>
            <p className="text-sm text-muted-foreground">
              В обязательные расходы входят заявка, два болида и фонды ремонта и настроек.
            </p>
            {teams.length > 0 && drivers.length >= 2 ? (
              <TeamCatalog
                options={teamOptions}
                selectedId={selectedTeamId}
                onSelect={selectTeam}
              />
            ) : (
              <p className="race-panel p-4 text-sm text-warning">
                Каталог команд или пилотов недоступен.
              </p>
            )}
          </>
        )}
        {step === "drivers" && (
          <>
            {remainingBudget < 0 || shouldReplaceDriver ? (
              <p className="text-sm text-warning" role="status">
                Замените пилота или выберите другую команду, чтобы уложиться в бюджет.
              </p>
            ) : null}
            <DriverCatalog options={driverOptions} onToggle={toggleDriver} />
          </>
        )}
        {step === "review" && selectedTeam && (
          <RosterReview
            team={selectedTeam.team}
            drivers={selectedDrivers}
            driverCost={driverCost}
            startingBudget={startingBudget}
            remainingBudget={remainingBudget}
            isSubmitting={isSubmitting}
            onEditTeam={() => goToStep("team")}
            onEditDrivers={() => goToStep("drivers")}
          />
        )}
      </section>

      <div className="sticky bottom-0 z-20 border border-border bg-background p-2.5 shadow-[0_-6px_20px_hsl(var(--background)/0.65)] sm:p-3">
        {step === "review" && errorMessage && (
          <p
            className="mb-3 border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger"
            role="alert"
          >
            {errorMessage}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-4">
          {step === "team" && (
            <div>
              <p className="metadata-label max-sm:text-[10px] max-sm:tracking-[0.1em]">
                Стартовый бюджет
              </p>
              <p className="timing-value">{formatRosterMoney(startingBudget)}</p>
            </div>
          )}
          {step === "drivers" && (
            <div role="status">
              <p className="metadata-label">
                {remainingBudget < 0
                  ? "Не хватает"
                  : pairSelected
                    ? "Свободный остаток"
                    : "Осталось на пилотов"}
              </p>
              <p className={cn("timing-value", remainingBudget < 0 && "text-danger")}>
                {formatRosterMoney(Math.abs(remainingBudget))}
              </p>
            </div>
          )}
          {step === "review" && (
            <p className="timing-value">После подтверждения состав изменить нельзя</p>
          )}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {step === "team" && (
              <Button disabled={!hasTeam} onClick={() => goToStep("drivers")}>
                К выбору пилотов
              </Button>
            )}
            {step === "drivers" && (
              <Button disabled={!canReview} onClick={() => goToStep("review")}>
                Проверить состав
              </Button>
            )}
            {step === "review" && (
              <Button disabled={isSubmitting} onClick={() => void submitRoster()}>
                {isSubmitting ? "Подтверждаем..." : "Подтвердить состав"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </PageSurface>
  );
}
