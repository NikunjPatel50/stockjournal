const CHECKIN_HOUR = 6;

function startOfLocalDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** This week's Monday at local midnight. Sunday maps to the Monday just passed. */
export function mondayOfWeek(now = new Date()) {
  const local = startOfLocalDay(now);
  const daysSinceMonday = (local.getDay() + 6) % 7;
  local.setDate(local.getDate() - daysSinceMonday);
  return local;
}

/**
 * Weekly check-in that becomes available Monday morning (06:00 local).
 * Before 06:00 on Monday the previous week's note is still the current one.
 */
export function weeklyCheckInMonday(now = new Date()) {
  const thisMonday = mondayOfWeek(now);
  const release = new Date(thisMonday);
  release.setHours(CHECKIN_HOUR, 0, 0, 0);
  if (now < release) {
    thisMonday.setDate(thisMonday.getDate() - 7);
  }
  return thisMonday;
}

export function weeklyCheckInId(now = new Date()) {
  const monday = weeklyCheckInMonday(now);
  const month = String(monday.getMonth() + 1).padStart(2, "0");
  const day = String(monday.getDate()).padStart(2, "0");
  return `${monday.getFullYear()}-${month}-${day}`;
}
