import type { Driver, Team } from "@/entities";

export function getDriverName(driver: Driver) {
  return `${driver.firstName} ${driver.lastName}`;
}

export function roundRosterMoney(amount: number) {
  return Math.round(amount * 100) / 100;
}

export function formatRosterMoney(amount: number) {
  const rounded = roundRosterMoney(amount);
  const decimals = Math.round(rounded * 100) % 10 === 0 ? 1 : 2;
  return `$${rounded.toFixed(decimals)}М`;
}

export function getTeamSetupCost(team: Team) {
  return roundRosterMoney(
    team.price + team.carBuildCost * 2 + team.minimumRepairReserve + team.minimumSetupReserve
  );
}
