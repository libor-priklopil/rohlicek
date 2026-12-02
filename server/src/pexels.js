const PEXELS_SEARCH_URL = 'https://api.pexels.com/v1/search';
const QUERY = 'cute baby animal';
const MAX_PAGE = 30;

export async function fetchRandomAnimalImage(apiKey, fetchImpl = fetch) {
  if (!apiKey) throw new Error('Pexels API key not configured');

  const page = Math.floor(Math.random() * MAX_PAGE) + 1;
  let photo = await fetchPage(apiKey, page, fetchImpl);
  if (!photo) {
    // the random page came up empty (past the end of results) — fall back to page 1
    photo = await fetchPage(apiKey, 1, fetchImpl);
  }
  if (!photo) throw new Error('No animal photos found');

  return {
    url: photo.src.large,
    alt: photo.alt || 'A cute baby animal',
    photographer: photo.photographer,
  };
}

async function fetchPage(apiKey, page, fetchImpl) {
  const url = `${PEXELS_SEARCH_URL}?query=${encodeURIComponent(QUERY)}&per_page=1&page=${page}`;
  const res = await fetchImpl(url, { headers: { Authorization: apiKey } });
  if (!res.ok) throw new Error(`Pexels API error: ${res.status}`);
  const data = await res.json();
  return data.photos?.[0] ?? null;
}
