import type { Driver, Team } from "@/entities";
import { Button, MetricRow, TeamIcon } from "@/shared/ui";
import { formatRosterMoney, getDriverName } from "./rosterBudget";

export function RosterReview({
  team,
  drivers,
  driverCost,
  startingBudget,
  remainingBudget,
  isSubmitting,
  onEditTeam,
  onEditDrivers
}: {
  team: Team;
  drivers: Driver[];
  driverCost: number;
  startingBudget: number;
  remainingBudget: number;
  isSubmitting: boolean;
  onEditTeam: () => void;
  onEditDrivers: () => void;
}) {
  const costs = [
    { label: "Заявка команды", amount: team.price },
    { label: "Постройка двух болидов", amount: team.carBuildCost * 2 },
    { label: "Пилоты", amount: driverCost },
    { label: "Фонд ремонта", amount: team.minimumRepairReserve },
    { label: "Фонд настроек", amount: team.minimumSetupReserve }
  ];

  return (
    <div className="grid content-start items-start gap-3 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1fr)]">
      <div className="race-panel grid grid-cols-2 divide-x divide-border md:grid-cols-1 md:divide-x-0 md:divide-y">
        <div className="flex flex-col items-start justify-between gap-2 p-3 md:flex-row md:p-4">
          <div>
            <h3 className="metadata-label">Команда</h3>
            <p className="mt-2 flex items-center gap-2 text-sm font-black uppercase">
              <TeamIcon className="size-5 shrink-0" color={team.color} teamId={team.id} />
              {team.shortName}
            </p>
          </div>
          <Button
            variant="ghost"
            className="max-md:min-h-8 max-md:px-0 max-md:py-1"
            disabled={isSubmitting}
            onClick={onEditTeam}
            aria-label="Изменить команду"
          >
            Изменить
          </Button>
        </div>
        <div className="flex flex-col items-start justify-between gap-2 p-3 md:flex-row md:p-4">
          <div>
            <h3 className="metadata-label">Пилоты</h3>
            <ul className="mt-2 space-y-1 text-sm font-bold">
              {drivers.map((driver) => (
                <li key={driver.id}>{getDriverName(driver)}</li>
              ))}
            </ul>
          </div>
          <Button
            variant="ghost"
            className="max-md:min-h-8 max-md:px-0 max-md:py-1"
            disabled={isSubmitting}
            onClick={onEditDrivers}
            aria-label="Изменить пилотов"
          >
            Изменить
          </Button>
        </div>
      </div>

      <div className="race-panel">
        <h3 className="metadata-label px-3 pt-4 sm:px-4">Смета состава</h3>
        <MetricRow label="Стартовый бюджет" value={formatRosterMoney(startingBudget)} />
        {costs.map(({ label, amount }) => (
          <MetricRow key={label} label={label} value={formatRosterMoney(amount)} />
        ))}
        <div className="border-t border-primary/40 bg-primary/10">
          <MetricRow
            label="Свободный остаток"
            value={formatRosterMoney(remainingBudget)}
            trend="up"
          />
        </div>
      </div>
    </div>
  );
}
