import * as core from "@actions/core";
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { isWithinInterval, parseISO, getDay, getDate, getMonth, getYear } from "date-fns";

interface DateRangeRestriction {
  type: "date-range";
  start: string; // ISO date string (YYYY-MM-DD)
  end: string; // ISO date string (YYYY-MM-DD)
}

interface WeeklyRestriction {
  type: "weekly";
  days: number[]; // 0 = Sunday, 1 = Monday, ..., 6 = Saturday
}

interface MonthlyRestriction {
  type: "monthly";
  days: number[]; // Day of month (1-31)
}

interface YearlyRestriction {
  type: "yearly";
  month: number; // Month (1-12)
  days: number[]; // Day of month (1-31)
}

interface TimeRangeRestriction {
  type: "time-range";
  start: string; // Time in HH:mm format
  end: string; // Time in HH:mm format
  days?: number[]; // Optional: specific days of week (0-6), if not provided, applies to all days
}

type Restriction =
  | DateRangeRestriction
  | WeeklyRestriction
  | MonthlyRestriction
  | YearlyRestriction
  | TimeRangeRestriction;

async function run() {
  core.debug("Start");

  try {
    const restrictionsInput = core.getInput("restrictions", { required: true });
    const timezone = core.getInput("timezone") || "UTC";

    core.debug(`Restrictions input: ${restrictionsInput}`);
    core.debug(`Timezone: ${timezone}`);

    const restrictions: Restriction[] = JSON.parse(restrictionsInput);
    core.debug(`Parsed restrictions: ${JSON.stringify(restrictions, null, 2)}`);

    if (!Array.isArray(restrictions)) {
      throw new Error("Restrictions must be an array");
    }

    const now = new Date();
    const nowInTz = formatInTimeZone(now, timezone, "yyyy-MM-dd HH:mm:ss");
    core.debug(`Current time: ${now.toISOString()}`);
    core.debug(`Current time in ${timezone}: ${nowInTz}`);

    const isRestricted = checkRestrictions(now, restrictions, timezone);
    core.setOutput("is-restricted", isRestricted);

    core.debug(`Is restricted: ${isRestricted}`);
    core.debug("End");
  } catch (error) {
    if (error instanceof Error) {
      core.setFailed(`Action failed with error: ${error.message}`);
    } else {
      core.setFailed(`Action failed with unknown error: ${error}`);
    }
  }
}

function checkRestrictions(
  now: Date,
  restrictions: Restriction[],
  timezone: string
): boolean {
  for (const restriction of restrictions) {
    if (isWithinRestriction(now, restriction, timezone)) {
      core.debug(`Match found in restriction: ${JSON.stringify(restriction)}`);
      return true;
    }
  }
  return false;
}

function isWithinRestriction(
  now: Date,
  restriction: Restriction,
  timezone: string
): boolean {
  switch (restriction.type) {
    case "date-range":
      return checkDateRange(now, restriction, timezone);

    case "weekly":
      return checkWeekly(now, restriction, timezone);

    case "monthly":
      return checkMonthly(now, restriction, timezone);

    case "yearly":
      return checkYearly(now, restriction, timezone);

    case "time-range":
      return checkTimeRange(now, restriction, timezone);

    default:
      core.warning(`Unknown restriction type: ${(restriction as any).type}`);
      return false;
  }
}

function checkDateRange(
  now: Date,
  restriction: DateRangeRestriction,
  timezone: string
): boolean {
  try {
    // Parse dates in the specified timezone
    const startDate = parseISO(`${restriction.start}T00:00:00`);
    const endDate = parseISO(`${restriction.end}T23:59:59`);

    // Convert to UTC for comparison
    const startUtc = zonedTimeToUtc(startDate, timezone);
    const endUtc = zonedTimeToUtc(endDate, timezone);

    return isWithinInterval(now, { start: startUtc, end: endUtc });
  } catch (error) {
    core.warning(`Error checking date range: ${error}`);
    return false;
  }
}

function checkWeekly(
  now: Date,
  restriction: WeeklyRestriction,
  timezone: string
): boolean {
  try {
    // Get current day of week in the specified timezone
    const dateStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
    const dateInTz = parseISO(dateStr);
    const dayOfWeek = getDay(dateInTz);

    return restriction.days.includes(dayOfWeek);
  } catch (error) {
    core.warning(`Error checking weekly restriction: ${error}`);
    return false;
  }
}

function checkMonthly(
  now: Date,
  restriction: MonthlyRestriction,
  timezone: string
): boolean {
  try {
    // Get current day of month in the specified timezone
    const dateStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
    const dateInTz = parseISO(dateStr);
    const dayOfMonth = getDate(dateInTz);

    return restriction.days.includes(dayOfMonth);
  } catch (error) {
    core.warning(`Error checking monthly restriction: ${error}`);
    return false;
  }
}

function checkYearly(
  now: Date,
  restriction: YearlyRestriction,
  timezone: string
): boolean {
  try {
    // Get current month and day in the specified timezone
    const dateStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
    const dateInTz = parseISO(dateStr);
    const month = getMonth(dateInTz) + 1; // getMonth returns 0-11, we need 1-12
    const dayOfMonth = getDate(dateInTz);

    return month === restriction.month && restriction.days.includes(dayOfMonth);
  } catch (error) {
    core.warning(`Error checking yearly restriction: ${error}`);
    return false;
  }
}

function checkTimeRange(
  now: Date,
  restriction: TimeRangeRestriction,
  timezone: string
): boolean {
  try {
    // Get current date and time in the specified timezone
    const dateStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
    const timeStr = formatInTimeZone(now, timezone, "HH:mm");

    // Check if day restriction applies
    if (restriction.days && restriction.days.length > 0) {
      const dateInTz = parseISO(dateStr);
      const dayOfWeek = getDay(dateInTz);
      if (!restriction.days.includes(dayOfWeek)) {
        return false;
      }
    }

    // Parse time strings (HH:mm format)
    const [startHour, startMinute] = restriction.start.split(":").map(Number);
    const [endHour, endMinute] = restriction.end.split(":").map(Number);
    const [currentHour, currentMinute] = timeStr.split(":").map(Number);

    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;
    const currentMinutes = currentHour * 60 + currentMinute;

    // Handle time range that spans midnight
    if (startMinutes <= endMinutes) {
      return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
    } else {
      // Time range spans midnight (e.g., 22:00 to 02:00)
      return currentMinutes >= startMinutes || currentMinutes <= endMinutes;
    }
  } catch (error) {
    core.warning(`Error checking time range: ${error}`);
    return false;
  }
}

run().catch((err) => {
  core.setFailed(`Action failed with error: ${err.message}`);
});
