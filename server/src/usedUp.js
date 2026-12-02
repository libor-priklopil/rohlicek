import {
  buildAlternative,
  fetchDetailsMap,
  foldDiacritics,
  hasMeaningfulOverlap,
  isAvailable,
  searchCandidatesForNames,
  tokenize,
} from './basket.js';

export const USED_UP_LIMIT = 3;

// Rank = position in Rohlik's own relevance order, nudged by what we know about
// the household. Lower is better. A history item can leapfrog a few places, but
// not so far that an unrelated item you buy a lot beats a clear text match.
export const HISTORY_BOOST = 3;
export const FAVOURITE_BOOST = 1.5;
export const PARTIAL_WORD_PENALTY = 10;

function words(str) {
  return foldDiacritics(str || '').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

// Requests are English but product names are Czech, so a name word that merely
// *starts with* the query ("Milko" for "milk") is a coincidence, not a match.
// Rohlik's fuzzy search happily returns these; push them to the bottom.
export function hasPartialWordMatch(query, name) {
  const queryWords = words(query).filter((w) => w.length >= 3);
  const nameWords = words(name);
  return queryWords.some((q) => nameWords.some((w) => w !== q && w.startsWith(q)));
}

// `candidates` are in Rohlik search order: [{ entry, detail }].
// `historyById` maps productId -> purchase frequency, for items bought often enough to count.
export function rankUsedUpCandidates(candidates, historyById, query, limit = USED_UP_LIMIT) {
  return candidates
    .map((c, index) => ({ ...c, index }))
    .filter((c) => c.detail && isAvailable(c.detail))
    .map((c) => {
      const frequency = historyById.get(c.entry.productId) ?? 0;
      let score = c.index;
      if (frequency > 0) score -= HISTORY_BOOST;
      else if (c.entry.favourite) score -= FAVOURITE_BOOST;
      if (hasPartialWordMatch(query, c.detail.name)) score += PARTIAL_WORD_PENALTY;
      return { ...c, frequency, score };
    })
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .slice(0, limit)
    .map((c) => ({
      ...buildAlternative(c.entry, c.detail),
      source: c.frequency > 0 ? 'history' : 'new',
      frequency: c.frequency,
    }));
}

const EXPANSION_TERM_LIMIT = 3;

function isCleanCandidate(candidate, query) {
  return Boolean(candidate.detail) && isAvailable(candidate.detail) && !hasPartialWordMatch(query, candidate.detail.name);
}

// Rohlik search returns only ~5 hits, and a short English word can be swamped by
// a brand that happens to start with it ("milk" -> four Milko products). When
// fewer than a full set of clean hits came back, learn the Czech wording from the
// best clean hit and search again with that — works for any word, no dictionary.
export function expansionQueryFor(candidates, query, limit = USED_UP_LIMIT) {
  const clean = candidates.filter((c) => isCleanCandidate(c, query));
  if (clean.length === 0 || clean.length >= limit) return null;
  const terms = tokenize(clean[0].detail.name).slice(0, EXPANSION_TERM_LIMIT);
  if (terms.length === 0) return null;
  return { keyword: terms.join(' '), seedName: clean[0].detail.name };
}

export async function computeUsedUp(requests, historyById, callTool) {
  if (requests.length === 0) return [];

  const candidateLists = await searchCandidatesForNames(requests.map((r) => r.text), callTool);
  const detailMap = await fetchDetailsMap(candidateLists.flat().map((entry) => entry.productId), callTool);
  const candidatesByRequest = candidateLists.map((list) =>
    list.map((entry) => ({ entry, detail: detailMap[entry.productId] })),
  );

  const expansions = candidatesByRequest
    .map((candidates, i) => ({ i, expansion: expansionQueryFor(candidates, requests[i].text) }))
    .filter((x) => x.expansion);

  if (expansions.length > 0) {
    const expandedLists = await searchCandidatesForNames(expansions.map((x) => x.expansion.keyword), callTool);
    const unseenIds = expandedLists.flat().map((entry) => entry.productId).filter((id) => detailMap[id] === undefined);
    Object.assign(detailMap, await fetchDetailsMap(unseenIds, callTool));

    expansions.forEach(({ i, expansion }, k) => {
      const have = new Set(candidatesByRequest[i].map((c) => c.entry.productId));
      const extra = (expandedLists[k] ?? [])
        .filter((entry) => !have.has(entry.productId))
        .map((entry) => ({ entry, detail: detailMap[entry.productId] }))
        .filter((c) => c.detail && hasMeaningfulOverlap(expansion.seedName, c.detail.name));
      candidatesByRequest[i] = [...candidatesByRequest[i], ...extra];
    });
  }

  return requests.map((request, i) => ({
    id: request.id,
    text: request.text,
    options: rankUsedUpCandidates(candidatesByRequest[i], historyById, request.text),
  }));
}
