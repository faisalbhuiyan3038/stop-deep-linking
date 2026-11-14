// "Bounce": the extension loaded this page from the browser side; it now replaces itself
// with the target. That starts a navigation chain no tap belongs to, so Android keeps the
// page (and every redirect after it) in the browser.
const url = decodeURIComponent(location.hash.slice(1));
const nav = performance.getEntriesByType('navigation')[0];
document.getElementById('back').onclick = () => history.back();
if (nav && nav.type === 'back_forward') {
  history.back();
} else if (/^https?:\/\//i.test(url)) {
  location.replace(url);
}
