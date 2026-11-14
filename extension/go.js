// "bounce" routing: the extension page replaces itself with the target URL.
// This navigation has no user gesture, which also keeps Android from handing it to an app.
const url = decodeURIComponent(location.hash.slice(1));
if (/^https?:\/\//i.test(url)) location.replace(url);
