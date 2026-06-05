const QUADRANTS = {
  quick_wins: { impact: "high", effort: "low" },
  big_bets: { impact: "high", effort: "high" },
  fill_ins: { impact: "low", effort: "low" },
  money_pits: { impact: "low", effort: "high" }
};

function rankTask(title, hintText) {
  const text = `${title} ${hintText || ""}`.toLowerCase();

  const highImpactHints = [
    "launch", "customer", "incident", "security", "revenue", "qbr", "pricing", "renewal", "roadmap", "strategy", "exec", "board"
  ];
  const lowImpactHints = [
    "admin", "cleanup", "calendar", "inbox", "fyi", "courtesy"
  ];
  const highEffortHints = [
    "build", "refactor", "migrate", "investigate", "design", "rewrite", "implementation", "deep dive"
  ];
  const lowEffortHints = [
    "reply", "approve", "send", "schedule", "check", "review", "quick"
  ];

  let impact = 0;
  let effort = 0;

  highImpactHints.forEach((hint) => {
    if (text.includes(hint)) {
      impact += 2;
    }
  });

  lowImpactHints.forEach((hint) => {
    if (text.includes(hint)) {
      impact -= 2;
    }
  });

  highEffortHints.forEach((hint) => {
    if (text.includes(hint)) {
      effort += 2;
    }
  });

  lowEffortHints.forEach((hint) => {
    if (text.includes(hint)) {
      effort -= 2;
    }
  });

  if (/(today|asap|urgent|deadline|this week)/.test(text)) {
    impact += 1;
  }

  if (title.length > 80) {
    effort += 1;
  }

  const impactHigh = impact >= 1;
  const effortHigh = effort >= 1;

  let quadrant = "quick_wins";
  if (impactHigh && effortHigh) {
    quadrant = "big_bets";
  } else if (!impactHigh && !effortHigh) {
    quadrant = "fill_ins";
  } else if (!impactHigh && effortHigh) {
    quadrant = "money_pits";
  }

  const confidence = Math.min(1, 0.45 + Math.abs(impact) * 0.08 + Math.abs(effort) * 0.08);

  return {
    quadrant,
    suggestedImpact: QUADRANTS[quadrant].impact,
    suggestedEffort: QUADRANTS[quadrant].effort,
    confidence,
    rationale: `Local ranker impact=${impact}, effort=${effort}`
  };
}

module.exports = {
  rankTask
};
