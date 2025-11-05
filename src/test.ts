#!/usr/bin/env node

/**
 * Local test script for check-restriction-days-action
 * 
 * This script allows you to test the action locally without GitHub Actions environment.
 * 
 * Usage:
 *   npm run test -- '{"type": "date-range", "start": "2024-01-01", "end": "2024-01-07"}'
 *   npm run test -- '[{"type": "weekly", "days": [0, 6]}]' UTC
 */

import * as core from "@actions/core";
import { formatInTimeZone, zonedTimeToUtc } from "date-fns-tz";
import { isWithinInterval, parseISO, getDay, getDate, getMonth, getYear } from "date-fns";

interface DateRangeRestriction {
  type: "date-range";
  start: string;
  end: string;
}

interface WeeklyRestriction {
  type: "weekly";
  days: number[];
}

interface MonthlyRestriction {
  type: "monthly";
  days: number[];
}

interface YearlyRestriction {
  type: "yearly";
  month: number;
  days: number[];
}

interface TimeRangeRestriction {
  type: "time-range";
  start: string;
  end: string;
  days?: number[];
}

type Restriction =
  | DateRangeRestriction
  | WeeklyRestriction
  | MonthlyRestriction
  | YearlyRestriction
  | TimeRangeRestriction;

// Mock core functions for local testing
const mockCore = {
  debug: (message: string) => console.log(`[DEBUG] ${message}`),
  warning: (message: string) => console.warn(`[WARNING] ${message}`),
  setOutput: (name: string, value: any) => {
    console.log(`[OUTPUT] ${name} = ${value}`);
  },
  setFailed: (message: string) => {
    console.error(`[FAILED] ${message}`);
    process.exit(1);
  },
};

function checkRestrictions(
  now: Date,
  restrictions: Restriction[],
  timezone: string
): boolean {
  for (const restriction of restrictions) {
    if (isWithinRestriction(now, restriction, timezone)) {
      mockCore.debug(`Match found in restriction: ${JSON.stringify(restriction)}`);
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
      mockCore.warning(`Unknown restriction type: ${(restriction as any).type}`);
      return false;
  }
}

function checkDateRange(
  now: Date,
  restriction: DateRangeRestriction,
  timezone: string
): boolean {
  try {
    const startDate = parseISO(`${restriction.start}T00:00:00`);
    const endDate = parseISO(`${restriction.end}T23:59:59`);

    const startUtc = zonedTimeToUtc(startDate, timezone);
    const endUtc = zonedTimeToUtc(endDate, timezone);

    return isWithinInterval(now, { start: startUtc, end: endUtc });
  } catch (error) {
    mockCore.warning(`Error checking date range: ${error}`);
    return false;
  }
}

function checkWeekly(
  now: Date,
  restriction: WeeklyRestriction,
  timezone: string
): boolean {
  try {
    const dateStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
    const dateInTz = parseISO(dateStr);
    const dayOfWeek = getDay(dateInTz);

    return restriction.days.includes(dayOfWeek);
  } catch (error) {
    mockCore.warning(`Error checking weekly restriction: ${error}`);
    return false;
  }
}

function checkMonthly(
  now: Date,
  restriction: MonthlyRestriction,
  timezone: string
): boolean {
  try {
    const dateStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
    const dateInTz = parseISO(dateStr);
    const dayOfMonth = getDate(dateInTz);

    return restriction.days.includes(dayOfMonth);
  } catch (error) {
    mockCore.warning(`Error checking monthly restriction: ${error}`);
    return false;
  }
}

function checkYearly(
  now: Date,
  restriction: YearlyRestriction,
  timezone: string
): boolean {
  try {
    const dateStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
    const dateInTz = parseISO(dateStr);
    const month = getMonth(dateInTz) + 1;
    const dayOfMonth = getDate(dateInTz);

    return month === restriction.month && restriction.days.includes(dayOfMonth);
  } catch (error) {
    mockCore.warning(`Error checking yearly restriction: ${error}`);
    return false;
  }
}

function checkTimeRange(
  now: Date,
  restriction: TimeRangeRestriction,
  timezone: string
): boolean {
  try {
    const dateStr = formatInTimeZone(now, timezone, "yyyy-MM-dd");
    const timeStr = formatInTimeZone(now, timezone, "HH:mm");

    if (restriction.days && restriction.days.length > 0) {
      const dateInTz = parseISO(dateStr);
      const dayOfWeek = getDay(dateInTz);
      if (!restriction.days.includes(dayOfWeek)) {
        return false;
      }
    }

    const [startHour, startMinute] = restriction.start.split(":").map(Number);
    const [endHour, endMinute] = restriction.end.split(":").map(Number);
    const [currentHour, currentMinute] = timeStr.split(":").map(Number);

    const startMinutes = startHour * 60 + startMinute;
    const endMinutes = endHour * 60 + endMinute;
    const currentMinutes = currentHour * 60 + currentMinute;

    if (startMinutes <= endMinutes) {
      return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
    } else {
      return currentMinutes >= startMinutes || currentMinutes <= endMinutes;
    }
  } catch (error) {
    mockCore.warning(`Error checking time range: ${error}`);
    return false;
  }
}

async function run() {
  const restrictionsInput = process.argv[2];
  const timezone = process.argv[3] || "UTC";

  if (!restrictionsInput) {
    console.error("Usage: npm run test -- '<restrictions_json>' [timezone]");
    console.error("Example: npm run test -- '[{\"type\": \"weekly\", \"days\": [0, 6]}]'");
    process.exit(1);
  }

  mockCore.debug("Start");

  try {
    mockCore.debug(`Restrictions input: ${restrictionsInput}`);
    mockCore.debug(`Timezone: ${timezone}`);

    const restrictions: Restriction[] = JSON.parse(restrictionsInput);
    mockCore.debug(`Parsed restrictions: ${JSON.stringify(restrictions, null, 2)}`);

    if (!Array.isArray(restrictions)) {
      throw new Error("Restrictions must be an array");
    }

    const now = new Date();
    const nowInTz = formatInTimeZone(now, timezone, "yyyy-MM-dd HH:mm:ss");
    mockCore.debug(`Current time: ${now.toISOString()}`);
    mockCore.debug(`Current time in ${timezone}: ${nowInTz}`);

    const isRestricted = checkRestrictions(now, restrictions, timezone);
    mockCore.setOutput("is-restricted", isRestricted);

    mockCore.debug(`Is restricted: ${isRestricted}`);
    mockCore.debug("End");
  } catch (error) {
    if (error instanceof Error) {
      mockCore.setFailed(`Action failed with error: ${error.message}`);
    } else {
      mockCore.setFailed(`Action failed with unknown error: ${error}`);
    }
  }
}

run().catch((err) => {
  mockCore.setFailed(`Action failed with error: ${err.message}`);
});

