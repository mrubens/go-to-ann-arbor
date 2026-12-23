// PubCrawls' ticket listing for Dec 12, 2026 gives 4–10 PM, with
// check-in at The Circ Bar, 210 S First St, until 8.
// https://www.eventbrite.com/e/ann-arbor-santacon-bar-crawl-2026-tickets-1988121816873
// Replay that second Saturday in other years of the game.
export function santaConDay(year, month, day) {
  return month === 12 && day >= 8 && day <= 14 && new Date(Date.UTC(year, 11, day)).getUTCDay() === 6;
}

export function santaConSession({ year, month, day, hour }) {
  if (hour < 16 || hour >= 22 || !santaConDay(year, month, day)) return null;
  // The meet-up gives way to smaller groups heading down Liberty. The
  // distribution along the sidewalks is imagined, not a list of venues.
  return {
    checkIn: hour < 20,
    first: hour < 20 ? 1 : Math.max(0, 1 - (hour - 20) * 1.5),
    liberty: Math.min(.7, .15 + (hour - 16) * .42),
    main: Math.min(1, .22 + (hour - 16) * .52, .5 + (22 - hour))
  };
}
