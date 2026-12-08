// The Feedback link opens a Google Form in the page's language. The only thing the
// app puts in the address is its own version number, so that a report can be matched
// to a release. Nothing about orders or the basket goes along.

const FORMS = {
  en: 'https://docs.google.com/forms/d/e/1FAIpQLSdqY52USctt9cnr7xg8p-veAU-tcQIIsnYJh0VBD_rtIo-J3A/viewform',
  cs: 'https://docs.google.com/forms/d/e/1FAIpQLSeigB4FzCSxOWmBnnJZBuTe5ooGdow2_b7faAVQlCPN7TbCqA/viewform',
};
const VERSION_FIELD = 'entry.219129871'; // the "App version" question, same ID in both forms

export function feedbackUrl(language, version) {
  const url = new URL(FORMS[language] ?? FORMS.en);
  if (version) {
    url.searchParams.set('usp', 'pp_url'); // Google's marker for a pre-filled link
    url.searchParams.set(VERSION_FIELD, version);
  }
  return url.href;
}
