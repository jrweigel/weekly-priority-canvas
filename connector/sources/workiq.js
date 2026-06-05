const { rankTask } = require("../pipeline/rank");

const WORKIQ_PROMPT = `Review my recent emails, meetings, calendar, and documents. 
Suggest 8-12 concrete, actionable tasks I should prioritize this week. 
For each task, include a short rationale and estimate the impact (high/low) and effort (high/low).
Return as JSON with array of tasks containing: title, rationale, estimatedImpact, estimatedEffort.`;

async function fetchFromWorkIQ() {
  try {
    const mcp = require("../mcp-bridge");
    if (!mcp || typeof mcp.askWorkIQ !== "function") {
      return fallbackToLocalHeuristic();
    }

    const response = await mcp.askWorkIQ(WORKIQ_PROMPT);
    if (!response || !Array.isArray(response.suggestions)) {
      return fallbackToLocalHeuristic();
    }

    return response.suggestions.map((item) => {
      const ranking = rankTask(item.title, item.rationale || "");
      return {
        id: `workiq-${Math.random().toString(36).substr(2, 9)}`,
        title: item.title,
        sourceType: "workiq",
        sourceRef: "workiq-suggestion",
        rationale: item.rationale || ranking.rationale,
        confidence: ranking.confidence,
        suggestedQuadrant: ranking.quadrant,
        suggestedImpact: ranking.suggestedImpact,
        suggestedEffort: ranking.suggestedEffort,
        createdAt: new Date().toISOString()
      };
    });
  } catch (error) {
    console.error("WorkIQ fetch failed:", error.message);
    return fallbackToLocalHeuristic();
  }
}

function fallbackToLocalHeuristic() {
  console.log("WorkIQ unavailable, using local heuristic suggestions.");
  const defaultSuggestions = [
    "Review and prioritize email backlog",
    "Prepare for scheduled meetings",
    "Follow up on open action items",
    "Update project status",
    "Schedule team sync"
  ];

  return defaultSuggestions.map((title, index) => {
    const ranking = rankTask(title, "");
    return {
      id: `heuristic-${index}`,
      title,
      sourceType: "heuristic",
      sourceRef: "fallback",
      rationale: "Default fallback suggestion",
      confidence: 0.5,
      suggestedQuadrant: ranking.quadrant,
      suggestedImpact: ranking.suggestedImpact,
      suggestedEffort: ranking.suggestedEffort,
      createdAt: new Date().toISOString()
    };
  });
}

module.exports = {
  fetchFromWorkIQ
};
