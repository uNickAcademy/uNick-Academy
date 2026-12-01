import type { ContractInvitation } from './model';

/** A narrowly scoped correction; never changes the archived snapshot or PDF. */
export function correctedContractSchedule(invitation: ContractInvitation): ContractInvitation | null {
  let changed = false;
  const groups = invitation.groups.map(group => {
    if (group.id !== 'G4' || group.title !== 'Podcasts' || group.location !== 'Kaźmierz'
      || !group.schedule.startsWith('Wtorek 17:30–19:30 · ')) return group;
    changed = true;
    return { ...group, schedule: group.schedule.replace('17:30–19:30', '17:30–18:30') };
  });
  return changed ? {
    ...invitation,
    groups,
    documents: { ...invitation.documents, version: `${invitation.documents.version} · korekta 2026-12-01` },
  } : null;
}

export const SCHEDULE_CORRECTION_NOTICE = 'Korekta harmonogramu z 1 grudnia 2026 r.: Podcasts w Kaźmierzu odbywa się we wtorki 17:30–18:30 (1 godzina). W pierwotnej wersji błędnie podano 17:30–19:30. Ta wersja zawiera poprawione godziny; pozostałe dane pochodzą z pierwotnego dokumentu. Nie stanowi potwierdzenia podpisania poprawionej wersji.';
