import { LogoutButton } from "@/components/AdminActions";
import AdminLogin from "@/components/AdminLogin";
import ScoreForm from "@/components/ScoreForm";
import StaffRubric from "@/components/StaffRubric";
import { getJudge, judgeConfigured, judgeCriteria } from "@/lib/auth";
import { SCORE_MAX, SCORE_MIN } from "@/lib/config";
import { ensureSchema, sql, type Score } from "@/lib/db";
import { dayOf, finalSchedule, type Slot } from "@/lib/finals";
import { JUDGED } from "@/lib/judging";
import type { Entry } from "@/lib/results";
import { useCaseTitle } from "@/lib/validate";

type Row = Entry & { stage1: "passed" | "filtered" | null };

// The judging page (/judge): Stages 2 and 3 together, for the live finals. Judges sign in with their email (on a judges
// list) + the judge password and score all three judged criteria for each finalist, in presentation order (FINALISTS in
// Vercel, see lib/finals.ts), Day 1 first. They never see Stage 1 scores, filter reasons or other judges' scores.
export default async function JudgePage() {
  const judge = await getJudge();

  if (!judge) {
    return (
      <section className="section">
        <div className="wrap" style={{ maxWidth: 520 }}>
          <p className="stage-eyebrow">Judging</p>
          <h1>Sign in to score</h1>
          {judgeConfigured() ? (
            <AdminLogin role="judge" />
          ) : (
            <div className="alert err">Judging isn&apos;t set up yet. Please contact the organizers.</div>
          )}
        </div>
      </section>
    );
  }

  const keys = judgeCriteria(judge.email);
  const criteria = JUDGED.filter((c) => keys.includes(c.key)).map((c) => ({ key: c.key, label: c.label }));
  const schedule = finalSchedule();

  let entries: Row[] = [];
  let mineRows: Score[] = [];
  let dbError = "";
  try {
    await ensureSchema();
    const q = sql();
    // Only the Stage 1 status is read here, never the architects' scores or notes
    entries = (await q`
      SELECT s.*, r.name, r.department, sc.status AS stage1
      FROM submissions s
      JOIN registrations r ON r.email = s.email
      LEFT JOIN screenings sc ON sc.submission_email = s.email
      ORDER BY s.submitted_at`) as Row[];
    mineRows = (await q`SELECT * FROM scores WHERE judge = ${judge.email}`) as Score[];
  } catch (err) {
    dbError = err instanceof Error ? err.message : String(err);
  }

  const byEmail = new Map(entries.map((e) => [e.email, e]));
  const mine = new Map(mineRows.map((s) => [s.submission_email, s]));
  // Finalists in presentation order; without a schedule, every entry that passed Stage 1
  const slots: (Slot & { entry?: Row })[] = schedule.length
    ? schedule.map((s) => ({ ...s, entry: byEmail.get(s.email) }))
    : entries.filter((e) => e.stage1 === "passed").map((e, i) => ({ email: e.email, day: -1, slot: i + 1, time: "", entry: e }));
  const scorable = slots.filter((s) => s.entry?.stage1 === "passed");
  const isScored = (e: Row) => {
    const m = mine.get(e.email);
    return Boolean(m && keys.length > 0 && keys.every((k) => Number(m.scores?.[k]) > 0));
  };
  const done = scorable.filter((s) => isScored(s.entry!)).length;

  const card = (s: Slot & { entry?: Row }) => {
    const e = s.entry;
    const where = s.time ? `#${s.slot} · ${s.time}` : `#${s.slot}`;
    if (!e) {
      return (
        <article key={s.email} className="card white entry-card waiting">
          <p className="slot-label">{where}</p>
          <p className="muted">No submission found for this presenter. <em>Organizers: check the FINALISTS setting.</em></p>
        </article>
      );
    }
    const open = e.stage1 === "passed";
    const m = mine.get(e.email);
    return (
      <article key={e.email} className={`card white entry-card ${open ? "" : "waiting"}`}>
        <p className="slot-label">{where}</p>
        <div className="entry-head">
          <div>
            <h3>
              {e.project_name}{" "}
              {open && isScored(e) && <span className="pill green">Scored</span>}
            </h3>
            <p className="muted small"><strong>{e.name}</strong> · {e.department} · <em>{useCaseTitle(e.use_case)}</em></p>
          </div>
          <div className="btn-row" style={{ marginTop: 0 }}>
            <a className="btn" href={e.live_url} target="_blank" rel="noreferrer">Open live app ↗</a>
            <a className="btn dark" href={e.repo_url} target="_blank" rel="noreferrer">GitHub ↗</a>
          </div>
        </div>
        <p className="entry-summary">{e.pitch}</p>
        {criteria.length > 0 && (
          <ScoreForm
            email={e.email} stage="all" criteria={criteria} min={SCORE_MIN} max={SCORE_MAX}
            initial={open ? m?.scores ?? null : null} initialComment={open ? m?.comment || m?.stage3_comment || "" : ""}
            disabledNote={open ? undefined : "This entry hasn't passed Stage 1, so it can't be scored."}
          />
        )}
      </article>
    );
  };

  const days = [...new Set(slots.map((s) => s.day))];

  return (
    <section className="section">
      <div className="wrap">
        <div className="admin-head">
          <div>
            <p className="stage-eyebrow">Judging · Finals</p>
            <h1>Creativity, business value and presentation</h1>
          </div>
          <div className="btn-row" style={{ marginTop: 0 }}>
            <span className="muted small" title={judge.email}>Signed in as <strong>{judge.name}</strong></span>
            <LogoutButton role="judge" />
          </div>
        </div>
        {dbError && <div className="alert err">Database error: {dbError}</div>}
        {criteria.length === 0 && (
          <div className="alert err">You haven&apos;t been assigned any criteria yet. Please contact the organizers.</div>
        )}

        <div className="grid cols-4" style={{ marginBottom: 24 }}>
          <div className="tile red"><div className="big">{scorable.length - done}</div><div className="small">Left for you to score</div></div>
          <div className="tile dark"><div className="big">{done}/{scorable.length}</div><div className="small">Scored by you</div></div>
          {schedule.length > 0 && (
            <div className="tile light"><div className="big">{schedule.length}</div><div className="small">Finalists, in presentation order</div></div>
          )}
        </div>

        <StaffRubric view="judge" criteria={keys} />

        {slots.length === 0 && <div className="closed">No finalists to score yet.</div>}

        {days.map((d) => {
          const list = slots.filter((s) => s.day === d);
          const day = d >= 0 ? dayOf(d) : null;
          return (
            <div key={d}>
              <h2 className="entry-group">
                {day ? <>{day.label}{day.date && <span className="muted day-date"> · {day.date}</span>}</> : "Finalists"}
                <span className="count">{list.length}</span>
              </h2>
              <div className="grid">{list.map(card)}</div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
