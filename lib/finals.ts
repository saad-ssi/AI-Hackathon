// The finals: the shortlisted entries present live over two days and the judges score all three judged criteria
// on /judge while they watch.
//
// Who presents, in order, comes from the FINALISTS setting in Vercel: the participants' emails, one per line or
// separated by commas. The first 8 present on Day 1 and the next 8 on Day 2, in the order listed. The emails are
// kept in Vercel rather than in this file because the repo is public. While FINALISTS is empty, /judge lists every
// entry that passed Stage 1 instead.

export const FINAL_DAYS = [
  { label: "Day 1", date: "Tuesday, 5 January 2027" },
  { label: "Day 2", date: "Wednesday, 6 January 2027" },
];

/** Presentation times, the same on both days (Pakistan time) */
export const SLOT_TIMES = [
  "3:30 – 3:40 PM",
  "3:45 – 3:55 PM",
  "4:00 – 4:10 PM",
  "4:15 – 4:25 PM",
  "4:30 – 4:40 PM",
  "4:45 – 4:55 PM",
  "5:00 – 5:10 PM",
  "5:15 – 5:25 PM",
];

export type Slot = { email: string; day: number; slot: number; time: string };

/** The presenters in order, with their day (0-based), slot number on that day (from 1) and time. */
export function finalSchedule(): Slot[] {
  const emails: string[] = [];
  for (const raw of (process.env.FINALISTS || "").split(/[,\n]/)) {
    const email = raw.trim().toLowerCase();
    if (email.includes("@") && !emails.includes(email)) emails.push(email);
  }
  const perDay = SLOT_TIMES.length;
  return emails.map((email, i) => ({
    email,
    day: Math.floor(i / perDay),
    slot: (i % perDay) + 1,
    time: SLOT_TIMES[i % perDay],
  }));
}

export const dayOf = (day: number) => FINAL_DAYS[day] ?? { label: `Day ${day + 1}`, date: "" };
