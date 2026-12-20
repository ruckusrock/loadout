// Evidence shown on /evidence. Edit this file to add real user-test results.
// Only add a test that actually happened; the page shows "testing in progress" while this is empty.

export const sources = [
  {
    id: "wolfe2016",
    cite:
      "Wolfe, J., Powell, E. A., Schlisserman, S., & Kirshon, A. (2016). Teamwork in Engineering Undergraduate Classes: What Problems Do Students Experience? 2016 ASEE Annual Conference & Exposition, New Orleans. Paper ID 16447.",
    url: "https://peer.asee.org/26069.pdf",
    finding:
      "Survey of 677 undergraduates and interviews with 63 more: 85% reported at least one team problem in the past year, and the most common was a “slacker teammate” (72–82% in the survey depending on group, 71% in interviews). Almost one in three said they were excluded from the main work.",
  },
  {
    id: "karau1993",
    cite:
      "Karau, S. J., & Williams, K. D. (1993). Social loafing: A meta-analytic review and theoretical integration. Journal of Personality and Social Psychology, 65(4), 681–706.",
    url: "https://doi.org/10.1037/0022-3514.65.4.681",
    finding:
      "Review of 78 studies: people put in less effort in a group when their own contribution can't be seen or judged. This is why Loadout shows a contribution ledger that records who did what.",
  },
  {
    id: "latane1979",
    cite:
      "Latané, B., Williams, K., & Harkins, S. (1979). Many hands make light the work: The causes and consequences of social loafing. Journal of Personality and Social Psychology, 37(6), 822–832.",
    url: "https://doi.org/10.1037/0022-3514.37.6.822",
    finding:
      "The original social-loafing experiments: effort per person dropped as group size grew when contributions were pooled.",
  },
];

// Our own reading of what each kind of tool does by default. Not a lab test.
export const compare = [
  { need: "Split a brief into tasks", chat: "Someone types a list", board: "You write every card by hand", loadout: "AI proposes tasks with skills, hours and a “done means” checklist" },
  { need: "Match tasks to skills and free time", chat: "Whoever volunteers", board: "You assign by feel", loadout: "Scored on skill fit and free hours, with the reasons shown" },
  { need: "Warn before someone is overloaded", chat: "No", board: "Rarely, and only after the fact", loadout: "Overload radar warns before you confirm a pick" },
  { need: "Show who did what", chat: "No", board: "Task owner only", loadout: "Contribution ledger in hours and %" },
  { need: "Check work before it is handed in", chat: "No", board: "No", loadout: "AI pre-review against “done means”" },
];

// Real user tests go here, e.g.
// { who: "Classmate, Grade 11", task: "Find who is overloaded", seconds: 40, stuck: "Did not see the radar", change: "Added a hint under the header" }
export const userTests: { who: string; task: string; seconds: number; stuck: string; change: string }[] = [];
