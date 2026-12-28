// The six comparison pages: every rival fact and every word of ours. `rival_pages.mjs` renders them.
// In any string, {s:key} prints that source's dated link and {a:/route/|words} a link of ours.
// Read the rivals again before editing: rival prices are re-read every 45 days, and the Akiflow codes and
// Morgen's offer (ends 14 Feb 2027) on 14 Feb 2027.

const read = '2026-12-28';
const src = (url) => ({ url, readOn: read });

export const SOURCES = {
  'motion-price': src('https://www.usemotion.com/pricing'),
  'motion-calendar': src('https://www.usemotion.com/features/ai-calendar'),
  'motion-notes': src('https://www.usemotion.com/help/knowledge-management/ai-notetaker'),
  'motion-chat': src('https://www.usemotion.com/help/knowledge-management/ai-chat'),
  'motion-cancel': src('https://www.usemotion.com/help/motion-support/cancel-your-plan'),
  'akiflow-price': src('https://akiflow.com/pricing'),
  'akiflow-home': src('https://akiflow.com/'),
  'akiflow-discounts': src('https://akiflow.com/discounts'),
  'akiflow-terms': src('https://akiflow.com/terms-of-service'),
  'akiflow-aki': src('https://akiflow.com/aki'),
  'akiflow-meetings': src('https://product.akiflow.com/help/articles/9068850-meeting-assistant'),
  'sunsama-price': src('https://www.sunsama.com/pricing'),
  'sunsama-billing': src('https://help.sunsama.com/docs/billing/overview/'),
  'sunsama-planning': src('https://help.sunsama.com/docs/usage-guides/daily-planning/'),
  'sunsama-sunny': src('https://help.sunsama.com/docs/ai/sunny/'),
  'sunsama-calendar': src('https://help.sunsama.com/docs/integrations/calendar/'),
  'sunsama-tasks': src('https://help.sunsama.com/docs/getting-started/basics/task-basics/'),
  'reclaim-price': src('https://reclaim.ai/pricing'),
  'morgen-price': src('https://www.morgen.so/pricing'),
  'clockwise-home': src('https://getclockwise.com'),
};

const PROMO = {
  motion: ['/motion-promo-code/', 'Motion promo code'],
  akiflow: ['/akiflow-promo-code/', 'Akiflow promo code'],
  sunsama: ['/sunsama-promo-code/', 'Sunsama promo code'],
};
const SHARED = ['/alternatives/daily-planners/', 'Motion, Akiflow and Sunsama compared'];
const MOTION_ALT = ['/alternatives/motion/', 'Motion alternative for one person'];
const MOTION_FREE = ['/questions/is-motion-free/', 'Is Motion free?'];
const others = (route) => [PROMO.motion, PROMO.akiflow, PROMO.sunsama, SHARED, MOTION_ALT, MOTION_FREE].filter(([r]) => r !== route);

/** `p` holds our own prices, read from config/aplayermode_plan_prices.json. */
export function pages(p) {
  const then = `For 3 months, then ${p.std} a month until you cancel.`;
  const introThen = `${p.intro} a month for 3 months, then ${p.std}`;
  const raw = [
    {
      route: '/motion-promo-code/',
      file: 'aplayermode/pages/motion-promo-code.html',
      crumb: 'Motion promo code',
      published: read,
      title: `Motion promo code: none found. A year here is ${p.year}`,
      description: `We saw no Motion promo code on 28 December 2026. Motion for one person is $348 paid yearly; A Player Mode is ${p.year} paid yearly.`,
      h1: `Motion promo code? We found none. Our whole year is ${p.year}, not $348`,
      definition: `We read Motion's pricing page on 28 December 2026 and saw no promo, discount or referral code. Motion for one person is $348 paid yearly. {s:motion-price} A Player Mode is ${p.year} paid yearly, or ${introThen}.`,
      notAffiliated: `We don't sell Motion codes. A Player Mode is not affiliated with Motion.`,
      table: {
        h2: `Like Motion? Get your day planned, plus more, for ${p.year} a year`,
        columns: ['What you get', 'A Player Mode', 'Motion'],
        rows: [
          ['A year, one person, paid yearly', p.year, '$348 {s:motion-price}'],
          ['Paid by the month', introThen, '$49 a month {s:motion-price}'],
          ['Your day, ready', 'An agenda built for you, already prioritized', 'Schedules your day and highlights your #1 priority {s:motion-calendar}'],
          ['Time on your calendar', `Autopilot (${p.auto} a month) moves flexible items inside rules you set, with Undo`, 'Places tasks on your calendar by deadline, length and priority {s:motion-calendar}'],
          ['Promises and follow-ups', 'Radar catches promises and deadlines you have added before they slip past', 'Alerts you to at-risk deadlines {s:motion-calendar} and pulls action items out of meetings {s:motion-notes}'],
          ['Plus: a smaller day on a bad day', 'A minimum day, with no catch-up pile', 'Re-plans your day when something comes up {s:motion-calendar}'],
          ['Plus: coaching by text', 'Five modes, one question at a time. AI, not a human coach', 'AI Chat creates and manages tasks {s:motion-chat}'],
        ],
      },
      sections: [
        { h2: 'Is there a Motion promo code right now?', answer: `We saw none on Motion's pricing page on 28 December 2026. {s:motion-price}`, body: [`If Motion runs an offer, look for it on that page or at checkout. We cannot vouch for a code that only a coupon site shows: check the total before you pay.`] },
        { h2: 'What Motion costs without a code', answer: `For one person, Pro AI is $49 a month, or $29 a month billed yearly, which is $348. {s:motion-price}`, body: [`Business AI is $69 a month, or $39 billed yearly. The pricing page opens on team prices per seat, so choose Individuals to see these.`, `{a:/questions/is-motion-free/|Is Motion free?} covers the trial and the free version.`] },
        { h2: 'How to cancel Motion', steps: [`On the web, open app.usemotion.com, then the gear, then Manage Plan.`, `Choose Cancel Plan, then Continue, give a reason and press Cancel Subscription.`, `Bought on an iPhone? Use Settings, then Subscriptions, then Motion.`], body: [`Motion says purchases are non-refundable, though it may refund at its own discretion. {s:motion-cancel}`] },
        { h2: 'What is in A Player Mode', answer: `On the ${p.std} plan you get an agenda, follow-up on the promises you add, goals turned into daily steps, and coaching.`, body: [`It connects one Google, Outlook or phone calendar and warns you when the day is overloaded. It does not read your email, import tasks or run team projects. There is no free plan or trial.`], card: true },
        { h2: 'When Motion is the better choice', body: ['Comparing day to day instead of price? {a:/alternatives/motion/|Motion or A Player Mode} goes through it.'], bullets: [`You run projects with a team and want capacity planning. {s:motion-price}`, `You want every task placed on your calendar without paying for our ${p.auto} plan. {s:motion-calendar}`] },
      ],
      faqs: [
        ['Is there a Motion discount code?', `We saw no discount code on Motion's pricing page on 28 December 2026. Paying yearly is the lower price it shows: $348 against $588 across twelve monthly payments.`],
        ['Does Motion have a referral code?', `We saw no referral code or referral credit on the pricing page we read on 28 December 2026.`],
        ['Is there a Motion student discount?', `We saw no student price on Motion's pricing page. Ask Motion's support before you pay.`],
        ['Is there an A Player Mode promo code?', `No. We have no code to type. The price shown, ${introThen}, is what you pay.`],
      ],
    },
    {
      route: '/akiflow-promo-code/',
      file: 'aplayermode/pages/akiflow-promo-code.html',
      crumb: 'Akiflow promo code',
      published: '2026-12-23',
      title: 'Akiflow promo code: THANKYOU25 and 1HOUR (read 28 Dec 2026)',
      description: `Akiflow's own site showed THANKYOU25 (25% off) and 1HOUR (15% off yearly) on 28 December 2026. We did not test either at checkout.`,
      h1: 'Akiflow promo code: THANKYOU25 (25% off) and 1HOUR (15% off yearly)',
      definition: `Both were on Akiflow's own site on 28 December 2026. {s:akiflow-home} We did not test them at checkout. Comparing? Three months here are ${p.quarter}; Akiflow monthly is $102. After that we are ${p.std} a month.`,
      notAffiliated: `We don't sell Akiflow codes. A Player Mode is not affiliated with Akiflow.`,
      table: {
        h2: `Like Akiflow? Get your day planned, plus more: ${p.intro} a month for 3 months, then ${p.std}`,
        priceLine: then,
        columns: ['What you get', 'A Player Mode', 'Akiflow'],
        rows: [
          ['First three months, paid monthly', `${p.quarter} (${p.intro} x 3)`, '$102 ($34 x 3) {s:akiflow-price}'],
          ['Month four on', `${p.std} a month`, '$34 a month {s:akiflow-price}'],
          ['Your morning plan', 'An agenda built for you, already prioritized', 'Aki writes a daily brief and can auto-schedule {s:akiflow-aki}'],
          ['Calendars', 'One Google, Outlook or phone calendar', 'Google, Outlook and iCloud {s:akiflow-price}'],
          ['Promises and follow-ups', 'Radar catches promises and deadlines you have added before they slip past', 'Aki sets reminders and drafts follow-ups {s:akiflow-aki}, and Meeting Assistant pulls action items out of meetings {s:akiflow-meetings}'],
          ['Plus: no catch-up pile', 'A missed day gets a minimum day, not a backlog', 'Aki auto-schedules your tasks {s:akiflow-aki}'],
          ['Plus: coaching by text', 'Five modes, one question at a time. AI, not a human coach', 'Aki is a chat assistant for tasks and calendar {s:akiflow-aki}'],
        ],
      },
      sections: [
        {
          h2: 'The Akiflow codes we saw',
          answer: 'THANKYOU25 appeared in an exit pop-up on a computer. The pop-up did not say which plan it covers. 1HOUR was in a countdown banner for the yearly plan.',
          table: {
            columns: ['Code', 'What Akiflow said', 'Source'],
            rows: [
              ['THANKYOU25', '"Start with 25% off"', 'Exit pop-up {s:akiflow-home}'],
              ['1HOUR', '"1 Hour Only: Save 15% on yearly plan. Use coupon 1HOUR."', 'Banner {s:akiflow-home}'],
            ],
          },
          body: ['A countdown can restart or end without notice. If a code is refused at checkout, pay attention to the total before you confirm.'],
        },
        { h2: `Akiflow's other discounts`, answer: 'Students and researchers get 40% off Pro Yearly for life, teams get 40%, and a referral pays $25 to each side, up to $300. {s:akiflow-discounts}', body: ['For the student price, write to support@akiflow.com from your academic address. That page showed neither of the two codes above.'] },
        { h2: 'What Akiflow costs without a code', answer: '$34 a month billed monthly. The yearly plan showed $19 struck through to $16 a month, billed yearly. {s:akiflow-price}', body: ['There is a 7-day trial that asks for a card, and no free plan. Akiflow says payments are non-refundable, with a 14-day right of withdrawal in the EU. {s:akiflow-terms}'] },
        { h2: 'How to cancel Akiflow', answer: `We found no step-by-step cancel instructions on the Akiflow pages we read.`, body: ['Cancel before the trial or the renewal date: look in your account settings, or write to Akiflow support and keep the reply.'] },
        { h2: 'What is in A Player Mode', answer: `Each morning the ${p.std} plan hands you a prioritized agenda. You add your promises, and Radar keeps watch on them.`, body: ['A goal becomes a plan with daily steps, and coaching is there when you are stuck. It does not import tasks from other tools, and it has no free plan or trial.'], card: true },
        { h2: 'When Akiflow is the better choice', bullets: [`If price for a year is the only question, take Akiflow yearly: it showed $194 to $228 against our ${p.year}. {s:akiflow-price}`, 'You want tasks pulled in from the other tools you already use. {s:akiflow-price}'] },
      ],
      faqs: [
        ['Is there an Akiflow discount code?', `Akiflow's site showed THANKYOU25 (25% off) and 1HOUR (15% off the yearly plan) on 28 December 2026. We did not test them.`],
        ['Does Akiflow have a referral code?', 'It has a referral program: $25 for you and $25 for the person you refer, up to $300.'],
        ['Is there an Akiflow student discount?', 'Yes: 40% off Pro Yearly for life after academic email verification, according to Akiflow.'],
        ['Is there an A Player Mode promo code?', `No. There is nothing to type: you pay ${introThen}.`],
      ],
    },
    {
      route: '/sunsama-promo-code/',
      file: 'aplayermode/pages/sunsama-promo-code.html',
      crumb: 'Sunsama promo code',
      published: read,
      title: `Sunsama promo code: none. 3 months ${p.quarter}, then ${p.std}/mo`,
      description: `We saw no public Sunsama promo code on 28 December 2026. Three months of A Player Mode are ${p.quarter}, then ${p.std} a month, for one person.`,
      h1: `Sunsama promo code? None found. 3 months here: ${p.quarter}, then ${p.std}/mo`,
      definition: `We saw no public code on Sunsama's site on 28 December 2026. It does give a $22 referral credit, and student and nonprofit prices if you ask. {s:sunsama-billing} Here you pay ${introThen}; Sunsama is $22 a month throughout.`,
      notAffiliated: `We don't sell Sunsama codes. A Player Mode is not affiliated with Sunsama.`,
      table: {
        h2: `Like Sunsama? Get your day planned, plus more: ${p.intro} a month for 3 months, then ${p.std}`,
        priceLine: then,
        columns: ['What you get', 'A Player Mode', 'Sunsama'],
        rows: [
          ['First three months, paid monthly', `${p.quarter}, then ${p.std} a month`, '$66, and stays $22 a month {s:sunsama-price}'],
          ['Your morning plan', 'An agenda built for you, already prioritized', 'Agentic daily planning (beta) drafts your day from your tools {s:sunsama-planning}'],
          ['Calendars', 'One Google, Outlook or phone calendar', 'Google, Outlook, iCloud and CalDAV {s:sunsama-calendar}'],
          ['Promises and follow-ups', 'Radar catches promises and deadlines you have added before they slip past', 'The planning agent reads your connected tools {s:sunsama-planning}'],
          ['Plus: no catch-up pile', 'A missed day gets a minimum day, not a backlog', 'Unfinished tasks roll over to tomorrow {s:sunsama-tasks}'],
          ['Plus: coaching by text', 'Five modes, one question at a time. AI, not a human coach', 'Sunny, its AI assistant, creates tasks and plans your day {s:sunsama-sunny}'],
        ],
      },
      sections: [
        { h2: 'Is there a Sunsama promo code right now?', answer: 'We saw no public code on 28 December 2026. {s:sunsama-billing}', body: ['What Sunsama does offer is a referral credit of $22 for each side. A code from a coupon site that Sunsama itself does not show is one we cannot vouch for.'] },
        { h2: 'The Sunsama student discount', answer: 'Sunsama says it has a student price, and does not state the amount. {s:sunsama-billing}', body: ['Email support@sunsama.com with your graduation month and year. It lasts until you graduate or for four years, and is not applied to past payments. Non-profits can ask about their own plans.'] },
        { h2: 'What Sunsama costs without a code', answer: '$22 a month, or $17 a month billed yearly, which is $204. {s:sunsama-price}', body: ['The trial is 14 days and asks for no card. Sunsama says there are no refunds or prorated credits when you cancel. {s:sunsama-billing}'] },
        { h2: 'How to cancel Sunsama', steps: ['Click Sunsama at the top left, then Settings, Workspace, Billing.', 'Press Cancel Subscription, then confirm.', 'Only workspace admins can cancel. app.sunsama.com/billing goes straight there.'], body: ['Sunsama says it deletes your data 30 days after the plan ends, so export what you need. {s:sunsama-billing}'] },
        { h2: 'What is in A Player Mode', answer: `No planning session to run first: on the ${p.std} plan the agenda is waiting, with one priority on top.`, body: ['Radar watches the promises you add, a bad day shrinks to a minimum day, and a coach is one message away. There is no free plan or trial, and no task import.'], card: true },
        { h2: 'When Sunsama is the better choice', bullets: [`You would rather pay yearly: Sunsama is $204 a year against our ${p.year}, with a 14-day trial and no card. {s:sunsama-price}`, 'You like to plan the day by hand: its step-by-step planning flow is still there. {s:sunsama-planning}'] },
      ],
      faqs: [
        ['Is there a Sunsama discount code?', 'We saw no public discount code on 28 December 2026. Yearly billing lowers the price to $17 a month.'],
        ['Does Sunsama have a referral code?', 'Sunsama gives a referral credit of $22 to each side.'],
        ['Is there a Sunsama coupon for students?', 'There is a student price you ask for by email. The amount is not stated.'],
        ['Is there an A Player Mode promo code?', `No code exists. The offer is on the price itself: ${introThen}.`],
      ],
    },
    {
      route: '/alternatives/daily-planners/',
      file: 'aplayermode/pages/alternatives-daily-planners.html',
      crumb: 'Daily planners compared',
      notAffiliated: 'A Player Mode is not affiliated with any other product named on this page.',
      published: '2026-11-21',
      shared: true,
      title: 'Daily planner apps compared: Motion, Akiflow, Sunsama prices',
      description: `Prices and daily planning for Motion, Akiflow, Sunsama and A Player Mode, read from each maker's pages on 28 December 2026.`,
      h1: 'Motion vs Akiflow vs Sunsama vs A Player Mode: prices and what each plans for you',
      definition: `All four now offer to build your day. They differ on price, on what happens to a dropped promise and on a bad day. Three months paid monthly: ${p.quarter} here (then ${p.std}), $147 at Motion, $102 at Akiflow, $66 at Sunsama. Read on 28 December 2026.`,
      table: {
        h2: 'The four side by side',
        columns: ['What you compare', 'A Player Mode', 'Motion', 'Akiflow', 'Sunsama'],
        rows: [
          ['First three months', `${p.quarter}, then ${p.std} a month`, '$147 {s:motion-price}', '$102 {s:akiflow-price}', '$66 {s:sunsama-price}'],
          ['Who builds the morning plan', 'It arrives built and prioritized', 'AI Calendar schedules your day {s:motion-calendar}', 'Aki: daily brief and auto-schedule {s:akiflow-aki}', 'Agentic planning, in beta {s:sunsama-planning}'],
          ['Follow-up', 'Radar on promises and deadlines you add', 'At-risk deadline alerts {s:motion-calendar} and meeting action items {s:motion-notes}', 'Reminders, action items and follow-up emails {s:akiflow-aki} {s:akiflow-meetings}', 'Planning agent reads your tools {s:sunsama-planning}'],
          ['A bad day', 'A minimum day, no catch-up', 'Re-plans your day {s:motion-calendar}', 'Auto-schedules tasks {s:akiflow-aki}', 'Tasks roll to tomorrow {s:sunsama-tasks}'],
          ['Coaching', 'AI coaching by text, five modes', 'AI Chat for tasks {s:motion-chat}', 'Aki chat assistant {s:akiflow-aki}', 'Sunny assistant {s:sunsama-sunny}'],
          ['Calendars', 'One Google, Outlook or phone calendar', 'AI Calendar {s:motion-calendar}', 'Google, Outlook, iCloud {s:akiflow-price}', 'Google, Outlook, iCloud, CalDAV {s:sunsama-calendar}'],
          ['Team projects', 'No: it plans one person', 'Team plans with capacity planning {s:motion-price}', 'Team plans {s:akiflow-discounts}', 'Shared workspaces {s:sunsama-billing}'],
          ['Codes', `Ours: none to type`, `{a:/motion-promo-code/|What we found for Motion}`, `{a:/akiflow-promo-code/|The two Akiflow codes}`, `{a:/sunsama-promo-code/|What we found for Sunsama}`],
        ],
        linkRows: ['Codes'],
        after: ['Also worth knowing: Reclaim has a free plan. {s:reclaim-price} Morgen runs a New Year price until 14 February. {s:morgen-price} Clockwise stopped being available on 27 March 2026. {s:clockwise-home}'],
      },
      sections: [
        { h2: 'What is different about A Player Mode', answer: 'It is built for one person’s whole day: the priority first, the promise you forgot, a smaller plan when the day breaks, and coaching when you are stuck.', body: [`The planning plan is ${p.std} a month or ${p.year} a year. ${p.intro} a month applies to the first 3 months. There is no free plan or trial.`], card: true },
        { h2: 'When another one is the better choice', bullets: [`Motion, for team projects and for tasks placed on your calendar without our ${p.auto} plan. {s:motion-price}`, `Akiflow, for a lower yearly bill ($194 to $228) and tasks gathered from many tools. {s:akiflow-price}`, `Sunsama, for $204 a year, 14 days without a card, or planning by hand. {s:sunsama-price}`] },
      ],
      faqs: [
        ['Which of these planners has a promo code?', 'On 28 December 2026 Akiflow showed two codes on its own site. We saw no public code from Motion or Sunsama.'],
        ['Which is cheapest for a year?', `Paid yearly: Akiflow showed $194 to $228, Sunsama $204, A Player Mode ${p.year} and Motion $348.`],
        ['Which of these has a free plan?', 'None of these four. Motion, Akiflow and Sunsama offer trials; A Player Mode has no free plan or trial. Reclaim has a free plan.'],
      ],
    },
    {
      route: '/alternatives/motion/',
      file: 'aplayermode/pages/alternatives-motion.html',
      crumb: 'Motion alternative',
      published: '2026-11-21',
      title: 'Motion alternative for one person | A Player Mode',
      description: `For one person, a year of A Player Mode is ${p.year} against $348 for Motion. See which of the two fits the day you actually have.`,
      h1: `Motion alternative for one person: your day planned for ${p.year} a year`,
      definition: `Motion is built to schedule tasks and projects, for teams as well as individuals. A Player Mode plans one person's day and follows up. Paid yearly it is ${p.year}; Motion's individual plan is $348. {s:motion-price}`,
      notAffiliated: `We don't sell Motion codes. A Player Mode is not affiliated with Motion.`,
      table: {
        h2: 'Motion or A Player Mode: which fits a day like yours?',
        columns: ['The moment', 'A Player Mode', 'Motion'],
        rows: [
          ['What one person pays', `${p.year} a year, or ${introThen}`, '$348 a year, or $49 month to month {s:motion-price}'],
          ['A morning with six meetings', 'The agenda arrives with one priority first and flags the overload', 'Schedules tasks around your meetings {s:motion-calendar}'],
          ['A promise you forgot', 'Radar catches it, once you have added it', 'Alerts you to at-risk deadlines {s:motion-calendar} and lists action items from a meeting {s:motion-notes}'],
          ['The day falls apart', `A minimum day, no catch-up. Autopilot (${p.auto}) moves flexible items`, 'Re-plans your day {s:motion-calendar}'],
          ['A decision you are stuck on', 'Coaching by text, one question at a time', 'AI Chat works with your tasks {s:motion-chat}'],
          ['Bills, birthdays, appointments', `On Suite (${p.suite} a month)`, 'Tasks you create, placed on your calendar {s:motion-calendar}'],
          ['A team project', 'Not for teams', 'Team plans with capacity planning {s:motion-price}'],
          ['Docs and notes', 'Not part of the app', 'AI Docs, wiki and notes {s:motion-price}'],
        ],
      },
      sections: [
        { h2: 'What you pay for one person', answer: `${p.year} a year here, or ${introThen}. Motion is $348 a year, or $49 month to month. {s:motion-price}`, body: [`Looking for a discount first? Here is {a:/motion-promo-code/|what we found for Motion}.`], card: true },
        { h2: 'When Motion is the better choice', bullets: ['Several people share the work and you need to see who has room. {s:motion-price}', 'You want one tool that holds projects, documents and the calendar together. {s:motion-price}'] },
      ],
      faqs: [
        ['Is there a simpler alternative to Motion for one person?', 'A Player Mode plans a single person’s day: one priority, the promises you add, and a smaller day when things go wrong. It has no team projects.'],
        ['Does A Player Mode schedule tasks onto my calendar?', `On the ${p.std} plan it flags clashes and overload. Booking time on your calendar is on Suite and Autopilot.`],
        ['Can I move my Motion tasks over?', 'No. There is no import. You add the promises and goals that matter now.'],
      ],
    },
    {
      route: '/questions/is-motion-free/',
      file: 'aplayermode/questions/is-motion-free/index.html',
      crumb: 'Is Motion free?',
      published: read,
      title: 'Is Motion free? What it costs after the trial',
      description: 'We saw no free plan on Motion’s pricing page on 28 December 2026. After the trial one person pays $49 a month or $348 a year.',
      h1: 'Is Motion free? There is a trial, then $49 a month or $348 a year',
      definition: `Motion offers a free trial. We saw no free plan on its pricing page on 28 December 2026. {s:motion-price} After the trial, one person pays $49 a month, or $348 for a year.`,
      notAffiliated: `We don't sell Motion codes. A Player Mode is not affiliated with Motion.`,
      table: {
        h2: `What a year costs one person: Motion $348 or $588, A Player Mode ${p.year} or ${p.firstYearMonthly}`,
        columns: ['What you compare', 'A Player Mode', 'Motion'],
        rows: [
          ['Paid yearly', p.year, '$348 {s:motion-price}'],
          ['Paid monthly, first year', `${p.firstYearMonthly}; later years ${p.laterYearMonthly}`, '$588 {s:motion-price}'],
          ['First three months', `${p.quarter}, then ${p.std} a month`, '$147 {s:motion-price}'],
          ['How you start', `No trial or free plan: you pay ${introThen}`, 'A free trial; we saw no length stated {s:motion-price}'],
          ['How you cancel', 'Where you bought it: the App Store, Google Play or the web', 'In your Motion settings or account {s:motion-cancel}'],
          ['Refunds', 'Store purchases follow Apple’s or Google’s rules; card payments case by case', 'Non-refundable, at Motion’s discretion {s:motion-cancel}'],
          ['What the price covers', 'One person: agenda, follow-up, goals, coaching', 'Pro AI: calendar, tasks, projects and AI tools {s:motion-price}'],
        ],
      },
      sections: [
        { h2: 'Before you start a Motion trial', answer: 'Put the renewal date in your calendar the day you sign up: a subscription that renews is not refunded automatically when you cancel. {s:motion-cancel}', body: ['To stop it, open the gear in app.usemotion.com, then Manage Plan, then Cancel Plan. On an iPhone purchase, use Settings, then Subscriptions.'] },
        { h2: 'If free is what you need', answer: 'Use our {a:/weekly-plan/|one-page weekly plan}: it costs nothing. The app itself has no free plan.', body: [`A Player Mode is for people who want the day planned for them and will pay ${introThen}.`], card: true },
      ],
      faqs: [
        ['Is Motion free for students?', 'We saw no student or free plan on Motion’s pricing page on 28 December 2026.'],
        ['How much is Motion after the free trial?', 'For one person: $49 a month, or $29 a month billed yearly ($348).'],
        ['Is A Player Mode free?', `No. It is ${introThen} a month, with no free plan or trial.`],
      ],
    },
  ];
  return raw.map((page) => ({ ...page, related: others(page.route) }));
}
