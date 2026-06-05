const { rankTask } = require("../pipeline/rank");

async function graphGet(accessToken, path) {
  const response = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    }
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Graph request failed: ${response.status} ${text}`);
  }

  return response.json();
}

function normalizeText(text) {
  return String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
}

function dedupeSuggestions(suggestions, maxItems) {
  const seen = new Set();
  const output = [];

  for (const item of suggestions) {
    const key = normalizeText(item.title);
    if (!key || seen.has(key)) {
      continue;
    }
    seen.add(key);
    output.push(item);

    if (output.length >= maxItems) {
      break;
    }
  }

  return output;
}

function toSuggestion(item) {
  const ranking = rankTask(item.title, item.hintText);
  return {
    id: item.id,
    title: item.title,
    sourceType: item.sourceType,
    sourceRef: item.sourceRef,
    rationale: ranking.rationale,
    confidence: ranking.confidence,
    suggestedQuadrant: ranking.quadrant,
    suggestedImpact: ranking.suggestedImpact,
    suggestedEffort: ranking.suggestedEffort,
    createdAt: new Date().toISOString()
  };
}

async function fetchWeeklySuggestions(accessToken) {
  const [messagesResult, eventsResult] = await Promise.all([
    graphGet(
      accessToken,
      "/me/messages?$top=20&$select=id,subject,bodyPreview,receivedDateTime,flag&$orderby=receivedDateTime desc"
    ),
    graphGet(
      accessToken,
      "/me/events?$top=12&$select=id,subject,start,end,isAllDay,webLink&$orderby=start/dateTime"
    )
  ]);

  const messageCandidates = (messagesResult.value || [])
    .filter((message) => message.subject)
    .map((message) => ({
      id: `msg-${message.id}`,
      title: message.subject.trim(),
      sourceType: "email",
      sourceRef: message.id,
      hintText: message.bodyPreview || ""
    }));

  const flaggedCandidates = (messagesResult.value || [])
    .filter((message) => {
      const status = message.flag && message.flag.flagStatus;
      return status === "flagged" && message.subject;
    })
    .map((message) => ({
      id: `flag-${message.id}`,
      title: `Follow up: ${message.subject.trim()}`,
      sourceType: "flagged_email",
      sourceRef: message.id,
      hintText: message.bodyPreview || ""
    }));

  const eventCandidates = (eventsResult.value || [])
    .filter((event) => event.subject)
    .map((event) => ({
      id: `evt-${event.id}`,
      title: `Prep: ${event.subject.trim()}`,
      sourceType: "meeting",
      sourceRef: event.webLink || event.id,
      hintText: "Meeting preparation"
    }));

  const merged = dedupeSuggestions(
    [...flaggedCandidates, ...messageCandidates, ...eventCandidates].map(toSuggestion),
    12
  );

  return merged;
}

module.exports = {
  fetchWeeklySuggestions
};
