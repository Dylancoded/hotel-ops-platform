export function buildDefaultReservationDates(actionDate: string) {
  const arrivalAt = new Date(`${actionDate}T14:00:00.000Z`);
  const departureAt = new Date(`${actionDate}T11:00:00.000Z`);
  departureAt.setUTCDate(departureAt.getUTCDate() + 1);

  return { arrivalAt, departureAt };
}
