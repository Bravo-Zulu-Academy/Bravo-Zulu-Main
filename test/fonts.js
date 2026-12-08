// Tests run without the internet: answer Google Fonts requests with empty files so pages
// don't wait on them (text falls back to system fonts in screenshots).
module.exports = async ctx => {
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.fulfill({ status: 200, contentType: /css/.test(r.request().url()) || /googleapis/.test(r.request().url()) ? "text/css" : "font/woff2", body: "" }));
};
