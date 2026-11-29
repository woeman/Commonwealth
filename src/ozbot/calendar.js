// The OzBot calendar. The hub counts months; the Commonwealth engine counts quarters.
//
//   m  = months since the start of the game (0 = the first month played)
//   t  = engine quarter that month belongs to = 1 + floor(m / 3)   (engine quarter 0 is the quarter
//        just before the game starts: the engine solves it when the simulation is created)
//   k  = month within the quarter (0, 1, 2). The engine commits the quarter when k = 2.
//
// A game must start in the first month of a calendar quarter (January, April, July or October).

export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** RBA Board meetings: eight a year, as since 2024. Modelled as these months. */
export const RBA_MEETING_MONTHS = [2, 4, 5, 7, 8, 9, 11, 12];
export const BUDGET_MONTH = 5;        // Federal Budget, takes effect 1 July
export const MYEFO_MONTH = 12;        // Mid-Year Economic and Fiscal Outlook
export const WAGE_REVIEW_MONTH = 7;   // Fair Work annual wage review takes effect 1 July
export const CPI_RELEASE_MONTHS = [1, 4, 7, 10];

const SEASONS = ['summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter', 'winter', 'winter', 'spring', 'spring', 'spring', 'summer'];

export function validStart(start) {
  return Number.isInteger(start?.year) && [1, 4, 7, 10].includes(start?.month);
}

/** Engine scenario start ({ year, q } of engine quarter 0) for a hub start month. */
export function engineStart(start) {
  const q = (start.month - 1) / 3 + 1;                 // calendar quarter of the first month played
  return q === 1 ? { year: start.year - 1, q: 4 } : { year: start.year, q: q - 1 };
}

/** Everything the calendar knows about month m. */
export function calendar(m, start) {
  const idx = start.year * 12 + (start.month - 1) + m;
  const year = Math.floor(idx / 12), month = (idx % 12) + 1;
  const k = ((m % 3) + 3) % 3;
  const q = Math.floor((month - 1) / 3) + 1;
  const fyStart = month >= 7 ? year : year - 1;
  return {
    m, year, month, monthName: MONTH_NAMES[month - 1],
    date: `${year}-${String(month).padStart(2, '0')}`,
    quarter: `${year}Q${q}`, q, k, t: 1 + Math.floor(m / 3),
    season: SEASONS[month - 1],
    wetSeasonNorth: month >= 11 || month <= 4,
    financialYear: `${fyStart}-${String((fyStart + 1) % 100).padStart(2, '0')}`,
    flags: {
      rbaMeeting: RBA_MEETING_MONTHS.includes(month),
      budget: month === BUDGET_MONTH,
      myefo: month === MYEFO_MONTH,
      wageReview: month === WAGE_REVIEW_MONTH,
      cpiRelease: CPI_RELEASE_MONTHS.includes(month),
      quarterEnd: k === 2,
    },
  };
}

/** Months from m (exclusive) until the next RBA meeting month (1 = next month). */
export function monthsToNextMeeting(m, start) {
  for (let d = 1; d <= 12; d++) if (calendar(m + d, start).flags.rbaMeeting) return d;
  return 12;
}
