const KEY = 'boat.lastBackupAt';
export const BACKUP_REMINDER_DAYS = 30;

export function getLastBackup(): Date | null {
  try {
    const v = localStorage.getItem(KEY);
    const d = v ? new Date(v) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
  } catch {
    return null;
  }
}

export function markBackupDone(now: Date = new Date()): void {
  try {
    localStorage.setItem(KEY, now.toISOString());
  } catch {
    /* sin almacenamiento local: el aviso simplemente seguirá apareciendo */
  }
}

/** 'never' = hay datos y nunca se ha exportado; 'old' = última copia hace ≥30 días; null = sin aviso. */
export function backupReminder(hasData: boolean, now: Date = new Date(), last: Date | null = getLastBackup()) {
  if (!hasData) return null;
  if (!last) return { kind: 'never' as const };
  const days = Math.floor((now.getTime() - last.getTime()) / 86_400_000);
  return days >= BACKUP_REMINDER_DAYS ? { kind: 'old' as const, days } : null;
}
