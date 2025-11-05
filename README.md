# Check Restriction Days Action

This action checks if the current date/time is within any of the specified restriction periods. It supports various restriction types including date ranges, weekly patterns, monthly patterns, yearly patterns, and time ranges.

## Inputs

### `restrictions`

**Required** The JSON array of restriction periods. Each restriction object must have a `type` field and type-specific fields.

#### Supported Restriction Types

##### 1. Date Range (`date-range`)

Restricts a specific date range from start to end (inclusive).

```json
{
  "type": "date-range",
  "start": "2024-01-01",
  "end": "2024-01-07"
}
```

##### 2. Weekly (`weekly`)

Restricts specific days of the week. Days are represented as numbers: 0 = Sunday, 1 = Monday, ..., 6 = Saturday.

```json
{
  "type": "weekly",
  "days": [0, 6]
}
```

This example restricts Sundays and Saturdays.

##### 3. Monthly (`monthly`)

Restricts specific days of the month (1-31).

```json
{
  "type": "monthly",
  "days": [1, 15, 31]
}
```

This example restricts the 1st, 15th, and 31st of every month.

##### 4. Yearly (`yearly`)

Restricts specific days in a specific month.

```json
{
  "type": "yearly",
  "month": 12,
  "days": [24, 25, 31]
}
```

This example restricts December 24th, 25th, and 31st every year.

##### 5. Time Range (`time-range`)

Restricts a specific time range. Optionally, you can specify days of the week.

```json
{
  "type": "time-range",
  "start": "22:00",
  "end": "02:00",
  "days": [1, 2, 3, 4, 5]
}
```

This example restricts weekdays (Monday-Friday) from 22:00 to 02:00 (spans midnight).

If `days` is not provided, the time restriction applies to all days of the week.

### `timezone`

**Optional** The timezone to use for date/time calculations (e.g., "America/New_York", "UTC", "Asia/Tokyo"). Defaults to "UTC".

## Outputs

### `is-restricted`

The boolean result indicating if the current date/time is within any restriction period (`true` if restricted, `false` otherwise).

## Example Usage

### Basic Example - Single Date Range

```yaml
on:
  schedule:
    - cron: '0 0 * * *' # Run daily at midnight

jobs:
  check_restriction:
    runs-on: ubuntu-latest
    steps:
      - name: Check if today is restricted
        id: check_restriction
        uses: tz895/check-restriction-days-action@v1.0.0
        with:
          restrictions: '[{"type": "date-range", "start": "2024-12-24", "end": "2024-12-31"}]'
      - name: Handle restriction
        if: steps.check_restriction.outputs.is-restricted == 'true'
        run: echo "Today is a restricted day!"
```

### Example - Multiple Restrictions

```yaml
jobs:
  check_restriction:
    runs-on: ubuntu-latest
    steps:
      - name: Check restrictions
        id: check_restriction
        uses: tz895/check-restriction-days-action@v1.0.0
        with:
          restrictions: |
            [
              {"type": "date-range", "start": "2024-12-24", "end": "2024-12-31"},
              {"type": "weekly", "days": [0, 6]},
              {"type": "monthly", "days": [1]}
            ]
      - name: Handle restriction
        if: steps.check_restriction.outputs.is-restricted == 'true'
        run: echo "Restricted!"
```

### Example - Weekly Restrictions (Weekends)

```yaml
jobs:
  check_restriction:
    runs-on: ubuntu-latest
    steps:
      - name: Check if weekend
        id: check_restriction
        uses: tz895/check-restriction-days-action@v1.0.0
        with:
          restrictions: '[{"type": "weekly", "days": [0, 6]}]'
      - name: Skip on weekends
        if: steps.check_restriction.outputs.is-restricted == 'true'
        run: echo "Skipping - it's a weekend"
```

### Example - Time Range Restrictions

```yaml
jobs:
  check_restriction:
    runs-on: ubuntu-latest
    steps:
      - name: Check if outside business hours
        id: check_restriction
        uses: tz895/check-restriction-days-action@v1.0.0
        with:
          timezone: "America/New_York"
          restrictions: |
            [
              {
                "type": "time-range",
                "start": "18:00",
                "end": "09:00",
                "days": [1, 2, 3, 4, 5]
              },
              {
                "type": "weekly",
                "days": [0, 6]
              }
            ]
      - name: Handle restriction
        if: steps.check_restriction.outputs.is-restricted == 'true'
        run: echo "Outside business hours or weekend"
```

### Example - Yearly Holiday Restrictions

```yaml
jobs:
  check_restriction:
    runs-on: ubuntu-latest
    steps:
      - name: Check if holiday
        id: check_restriction
        uses: tz895/check-restriction-days-action@v1.0.0
        with:
          timezone: "America/New_York"
          restrictions: |
            [
              {"type": "yearly", "month": 1, "days": [1]},
              {"type": "yearly", "month": 7, "days": [4]},
              {"type": "yearly", "month": 12, "days": [25]}
            ]
      - name: Handle holiday
        if: steps.check_restriction.outputs.is-restricted == 'true'
        run: echo "Today is a holiday"
```

### Example - Conditional Workflow Execution

```yaml
on:
  push:
    branches:
      - main

jobs:
  check_restriction:
    runs-on: ubuntu-latest
    outputs:
      is-restricted: ${{ steps.check.outputs.is-restricted }}
    steps:
      - name: Check restrictions
        id: check
        uses: tz895/check-restriction-days-action@v1.0.0
        with:
          restrictions: '[{"type": "weekly", "days": [0, 6]}]'

  deploy:
    needs: check_restriction
    if: needs.check_restriction.outputs.is-restricted != 'true'
    runs-on: ubuntu-latest
    steps:
      - name: Deploy
        run: echo "Deploying..."
```

## Restriction Type Reference

| Type | Fields | Description |
|------|--------|-------------|
| `date-range` | `start` (YYYY-MM-DD), `end` (YYYY-MM-DD) | Restricts a specific date range |
| `weekly` | `days` (number[]) | Restricts specific days of week (0=Sunday, 6=Saturday) |
| `monthly` | `days` (number[]) | Restricts specific days of month (1-31) |
| `yearly` | `month` (1-12), `days` (number[]) | Restricts specific days in a specific month |
| `time-range` | `start` (HH:mm), `end` (HH:mm), `days` (optional, number[]) | Restricts a time range, optionally for specific weekdays |

## Notes

- If multiple restrictions are provided, the action returns `true` if the current date/time matches **any** of them (OR logic).
- Date ranges are inclusive of both start and end dates.
- Time ranges can span midnight (e.g., 22:00 to 02:00).
- All date/time calculations are performed in the specified timezone.
- Weekly days: 0 = Sunday, 1 = Monday, 2 = Tuesday, 3 = Wednesday, 4 = Thursday, 5 = Friday, 6 = Saturday.

## Local Development and Testing

### Prerequisites

This action requires Node.js to be installed on your system. On macOS, you can install Node.js in several ways:

#### Method 1: Using Homebrew (Recommended)

If you have Homebrew installed, run:
```bash
brew install node
```

If you don't have Homebrew, you can install it first:
```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

#### Method 2: Direct Download

Visit [Node.js website](https://nodejs.org/) to download and install the macOS installer.

#### Method 3: Using nvm (Node Version Manager)

```bash
# Install nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.39.0/install.sh | bash

# Reload shell configuration
source ~/.zshrc

# Install and use the latest LTS version
nvm install --lts
nvm use --lts
```

### Installing Dependencies

After installing Node.js, run:

```bash
npm install
```

### Running Tests

This repository includes a local test script that allows you to test the action without a GitHub Actions environment.

#### Basic Testing

Test a single restriction:
```bash
npm run test -- '[{"type": "weekly", "days": [0, 6]}]'
```

Test a date range:
```bash
npm run test -- '[{"type": "date-range", "start": "2024-12-24", "end": "2024-12-31"}]'
```

Test multiple restrictions:
```bash
npm run test -- '[{"type": "weekly", "days": [0, 6]}, {"type": "monthly", "days": [1]}]'
```

Specify a timezone:
```bash
npm run test -- '[{"type": "time-range", "start": "22:00", "end": "02:00"}]' "America/New_York"
```

#### Run Example Tests

```bash
npm run test:examples
```

### Test Examples

#### Test Weekend Restriction (Saturday and Sunday)
```bash
npm run test -- '[{"type": "weekly", "days": [0, 6]}]'
```

#### Test Date Range
```bash
npm run test -- '[{"type": "date-range", "start": "2024-12-24", "end": "2024-12-31"}]'
```

#### Test First Day of Month
```bash
npm run test -- '[{"type": "monthly", "days": [1]}]'
```

#### Test Yearly Holiday (December 25th)
```bash
npm run test -- '[{"type": "yearly", "month": 12, "days": [25]}]'
```

#### Test Time Range (Weekday Evenings)
```bash
npm run test -- '[{"type": "time-range", "start": "22:00", "end": "06:00", "days": [1, 2, 3, 4, 5]}]'
```

#### Test Timezone
```bash
npm run test -- '[{"type": "time-range", "start": "09:00", "end": "17:00"}]' "Asia/Shanghai"
```

### Building the Project

Build the GitHub Action:
```bash
npm run build
```

After building, the `dist/index.js` file will be ready for use in GitHub Actions.
