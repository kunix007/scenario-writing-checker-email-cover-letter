// The three ready-to-adapt cover letter templates the guide page
// (/how-to-write-a-cover-letter/) promises. Single source of truth: the guide
// renders them from here, and the checker on / (CheckTool) loads one into the
// letter field when it is opened as /?template=<id>#check, so a template is
// directly usable in the tool — adapt the placeholders, paste the posting
// beside it, check.

export type LetterTemplate = {
  /** Stable id used in the /?template= links and the checker's prefill. */
  id: string;
  label: string;
  /** One line on who the template is for and when to pick it. */
  when: string;
  text: string;
};

export const TEMPLATES: LetterTemplate[] = [
  {
    id: "experienced",
    label: "Experienced professional, staying in the field",
    when: "You have direct experience in the kind of role the posting describes, and results with numbers behind them.",
    text: `Dear Ms. Okafor,

Your posting for a Senior Data Analyst asks for someone who can own reporting end to end — building the pipeline, presenting the findings, and defending them to leadership. That has been my core job for the past four years at Ledger & Lane, where I run the weekly trade reporting merchandising uses to set prices.

Three results from that work map directly to your requirements list. I rebuilt our demand forecast in SQL and dbt, cutting stock-outs 18% across 240 stores in one season. I present a monthly performance review to the commercial directors — the same "communicate findings to non-technical stakeholders" your posting names. And I onboarded two junior analysts, which is the mentoring your team-lead bullet asks for.

I have followed Brightline's move into same-day delivery this year, and the reporting questions it raises — which stores are genuinely ready, and what margin each one promises — are exactly the analyses I most enjoy building.

I would welcome a conversation about your Q3 reporting roadmap. I am reachable any weekday on the number below.

Sincerely,
Daniel Reyes`,
  },
  {
    id: "career-change",
    label: "Career changer, translating the old field",
    when: "Your experience comes from a different field. The template translates it into the posting's own vocabulary instead of apologising for it.",
    text: `Dear Mr. Tanaka,

Your posting for a Project Coordinator calls for someone who keeps many moving parts on schedule and communicates clearly with people who do not share the vocabulary. I have done that work for six years as a restaurant kitchen manager, and I am bringing it to project coordination as my next step.

The posting's three core requirements are things I already do daily. Running a twelve-person Saturday service is stakeholder coordination under real time pressure — your "coordinate parallel workstreams" bullet, at pace. Writing the weekly prep and ordering plan that suppliers and chefs both read is cross-team communication in writing. And training new staff to follow a process they did not design is the documentation habit your "maintain project records" line asks for.

The tools are the part I am still building: I have completed a Google Project Management certificate and run my current rota in Asana, and I learn software quickly because the kitchen taught me that systems change every season.

I would welcome twenty minutes to discuss how kitchen discipline translates to your rollout schedule. I am on the phone number below most afternoons.

Sincerely,
Priya Nair`,
  },
  {
    id: "graduate",
    label: "Recent graduate, leading with projects",
    when: "Your strongest evidence is a course project, an internship or student work — the template puts those where a job history would sit.",
    text: `Dear Hiring Manager,

Your posting for a Junior Content Marketer asks for someone who can write to a brief, on a schedule, in a brand's voice. That is what my final year at Kelburn gave me practice in — and what the student paper gave me deadlines for.

Three pieces of evidence, in the order of your requirements list. As culture editor of the Kelburn student paper, I planned, wrote and edited two 800-word features a fortnight for a full academic year. A group project for my digital marketing paper — where our campaign concept for a local bakery lifted its Instagram following 40% in six weeks — is the "run a small campaign end to end" your posting describes. And my internship at Hatch Agency had me drafting client social copy against a style guide, which is the brand-voice requirement.

I am applying to Ferndale specifically because your field-notes blog series is the kind of writing I want to do more of; two published clips are linked below my signature.

I would welcome the chance to talk about your autumn content calendar. I am reachable at the email below.

Sincerely,
Maya Chen`,
  },
];

export function templateById(id: string | null | undefined): LetterTemplate | undefined {
  if (!id) return undefined;
  return TEMPLATES.find((t) => t.id === id);
}
