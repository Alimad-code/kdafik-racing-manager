import { Check } from "lucide-react";
import type { Driver, Team } from "@/entities";
import { countryFlagUrl, nationalityFlagUrl } from "@/shared/lib/countryFlags";
import { cn } from "@/shared/lib/utils";
import { TeamIcon } from "@/shared/ui";
import { formatRosterMoney, getDriverName } from "./rosterBudget";

const regionClass = "race-panel overflow-x-auto focus-visible:outline focus-visible:outline-ring";
const tableClass = "w-full border-collapse text-left";
const tableHeadClass =
  "metadata-label bg-background/50 max-sm:text-[10px] max-sm:tracking-[0.12em]";
const headingClass = "px-2.5 py-3 text-left sm:px-4";
const numberHeadingClass = "px-2.5 py-3 text-right sm:px-4";
const textClass = "whitespace-nowrap px-2.5 py-2.5 text-sm sm:px-4";
const valueClass =
  "whitespace-nowrap px-2.5 py-2.5 text-right font-mono text-xs font-bold tabular-nums sm:px-4 sm:text-sm";
const rowClass =
  "relative border-t border-border focus-within:ring-2 focus-within:ring-inset focus-within:ring-ring";
const selectableRowClass = "transition-colors hover:bg-muted/30";
const selectedRowClass = "bg-primary/10";

function SelectionMark({ selected, round = false }: { selected: boolean; round?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-5 shrink-0 place-items-center border border-line-strong",
        round && "rounded-full",
        selected && "border-primary bg-primary text-primary-foreground"
      )}
    >
      {selected ? <Check className="size-3.5" /> : null}
    </span>
  );
}

function FlagLabel({ flagUrl, label }: { flagUrl?: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      {flagUrl && (
        <img src={flagUrl} alt="" width={24} height={18} className="h-[18px] w-6 shrink-0" />
      )}
      {label}
    </span>
  );
}

type TeamOption = {
  team: Team;
  requiredCost: number;
  driverBudget: number;
  canAffordPair: boolean;
};

export function TeamCatalog({
  options,
  selectedId,
  onSelect
}: {
  options: TeamOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  return (
    <div className={regionClass} tabIndex={0} role="region" aria-label="Таблица команд">
      <table className={cn(tableClass, "min-w-[44rem]")}>
        <caption className="sr-only">Каталог команд</caption>
        <thead className={tableHeadClass}>
          <tr>
            <th scope="col" className={headingClass}>
              Команда
            </th>
            <th scope="col" className={headingClass}>
              Страна
            </th>
            <th scope="col" className={headingClass}>
              Силовая установка
            </th>
            <th scope="col" className={numberHeadingClass}>
              Рейтинг болида
            </th>
            <th scope="col" className={numberHeadingClass}>
              Обязательные расходы
            </th>
            <th scope="col" className={numberHeadingClass}>
              На пилотов
            </th>
          </tr>
        </thead>
        <tbody>
          {options.map(({ team, requiredCost, driverBudget, canAffordPair }) => {
            const isSelected = team.id === selectedId;
            const id = `roster-team-${team.id}`;

            return (
              <tr
                key={team.id}
                className={cn(
                  rowClass,
                  canAffordPair && selectableRowClass,
                  isSelected && selectedRowClass
                )}
              >
                <td className={textClass}>
                  <div className="flex items-center gap-2 sm:gap-3">
                    <input
                      id={id}
                      name="roster-team"
                      type="radio"
                      checked={isSelected}
                      disabled={!canAffordPair}
                      className="sr-only scroll-mb-32 scroll-mt-24"
                      aria-describedby={canAffordPair ? undefined : `${id}-reason`}
                      onChange={() => onSelect(team.id)}
                    />
                    <SelectionMark selected={isSelected} round />
                    <TeamIcon className="size-5 shrink-0" color={team.color} teamId={team.id} />
                    <label
                      htmlFor={id}
                      className={cn(
                        "font-black uppercase",
                        canAffordPair && "cursor-pointer after:absolute after:inset-0"
                      )}
                    >
                      {team.shortName}
                    </label>
                  </div>
                </td>
                <td className={textClass}>
                  <FlagLabel flagUrl={countryFlagUrl(team.baseCountry)} label={team.baseCountry} />
                </td>
                <td className={textClass}>{team.powerUnit}</td>
                <td className={valueClass}>{team.carRating}</td>
                <td className={valueClass}>{formatRosterMoney(requiredCost)}</td>
                <td className={cn(valueClass, !canAffordPair && "text-warning")}>
                  {driverBudget < 0 ? "—" : formatRosterMoney(driverBudget)}
                  {!canAffordPair && (
                    <p
                      id={`${id}-reason`}
                      className="whitespace-normal font-sans text-xs font-normal"
                    >
                      На пару пилотов не хватит бюджета
                    </p>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

type DriverOption = {
  driver: Driver;
  selected: boolean;
  disabled: boolean;
  reason?: string;
};

export function DriverCatalog({
  options,
  onToggle
}: {
  options: DriverOption[];
  onToggle: (id: string) => void;
}) {
  const hasBudgetLimits = options.some(({ reason }) => Boolean(reason));

  return (
    <div className={regionClass} tabIndex={0} role="region" aria-label="Таблица пилотов">
      <table className={cn(tableClass, hasBudgetLimits ? "min-w-[48rem]" : "min-w-[36rem]")}>
        <caption className="sr-only">Каталог пилотов</caption>
        <thead className={tableHeadClass}>
          <tr>
            <th scope="col" className={cn(numberHeadingClass, "w-px")}>
              №
            </th>
            <th scope="col" className={headingClass}>
              Пилот
            </th>
            <th scope="col" className={headingClass}>
              Национальность
            </th>
            <th scope="col" className={numberHeadingClass}>
              Темп
            </th>
            <th scope="col" className={numberHeadingClass}>
              Стабильность
            </th>
            <th scope="col" className={numberHeadingClass}>
              Цена
            </th>
            {hasBudgetLimits && (
              <th scope="col" className={headingClass}>
                Ограничение
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {options.map(({ driver, selected, disabled, reason }) => {
            const id = `roster-driver-${driver.id}`;

            return (
              <tr
                key={driver.id}
                className={cn(
                  rowClass,
                  !disabled && selectableRowClass,
                  selected && selectedRowClass,
                  disabled && "text-muted-foreground"
                )}
              >
                <td className={valueClass}>
                  <div className="flex items-center justify-between gap-2 sm:gap-3">
                    <input
                      id={id}
                      type="checkbox"
                      checked={selected}
                      disabled={disabled}
                      className="sr-only scroll-mb-32 scroll-mt-24"
                      aria-describedby={reason ? `${id}-reason` : undefined}
                      onChange={() => onToggle(driver.id)}
                    />
                    <SelectionMark selected={selected} />
                    <span>{driver.number}</span>
                  </div>
                </td>
                <td className={textClass}>
                  <label
                    htmlFor={id}
                    className={cn(
                      "font-black uppercase",
                      !disabled && "cursor-pointer after:absolute after:inset-0"
                    )}
                  >
                    {getDriverName(driver)}
                  </label>
                </td>
                <td className={textClass}>
                  <FlagLabel
                    flagUrl={nationalityFlagUrl(driver.nationality)}
                    label={driver.nationality}
                  />
                </td>
                <td className={valueClass}>{driver.pace}</td>
                <td className={valueClass}>{driver.stability}</td>
                <td className={valueClass}>{formatRosterMoney(driver.price)}</td>
                {hasBudgetLimits && (
                  <td
                    id={reason ? `${id}-reason` : undefined}
                    className={cn(textClass, "text-xs text-warning")}
                  >
                    {reason}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
