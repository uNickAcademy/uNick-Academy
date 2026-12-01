export function formatParticipantAddress(street: string, houseNumber: string, town: string) {
  const clean = (value: string) => value.trim().replace(/\s+/g, " ");
  return clean(street)
    ? `${clean(street)} ${clean(houseNumber)}, ${clean(town)}`
    : `${clean(town)}, nr ${clean(houseNumber)}`;
}
