// Serves the real typefaces from local copies (the sandbox can't reach Google Fonts), for design screenshots.
const fs = require("fs");
const DIR = process.env.FONTS_DIR || require("path").join(__dirname, "../fonts/node_modules");
const FILES = {
  "archivo.woff2": DIR + "/@fontsource-variable/archivo/files/archivo-latin-standard-normal.woff2",
  "atkinson-400.woff2": DIR + "/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-400-normal.woff2",
  "atkinson-700.woff2": DIR + "/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2",
  "barlow-600.woff2": DIR + "/@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2",
  "barlow-700.woff2": DIR + "/@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2",
  "barlow-800.woff2": DIR + "/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff2",
};
const G = "https://fonts.gstatic.com/local/";
const CSS = `
@font-face { font-family: "Archivo"; font-weight: 100 900; font-stretch: 62% 125%; src: url(${G}archivo.woff2) format("woff2"); }
@font-face { font-family: "Atkinson Hyperlegible"; font-weight: 400; src: url(${G}atkinson-400.woff2) format("woff2"); }
@font-face { font-family: "Atkinson Hyperlegible"; font-weight: 700; src: url(${G}atkinson-700.woff2) format("woff2"); }
@font-face { font-family: "Barlow Condensed"; font-weight: 600; src: url(${G}barlow-600.woff2) format("woff2"); }
@font-face { font-family: "Barlow Condensed"; font-weight: 700; src: url(${G}barlow-700.woff2) format("woff2"); }
@font-face { font-family: "Barlow Condensed"; font-weight: 800; src: url(${G}barlow-800.woff2) format("woff2"); }`;
module.exports = async ctx => {
  await ctx.route("https://fonts.googleapis.com/**", r => r.fulfill({ contentType: "text/css", body: CSS }));
  await ctx.route("https://fonts.gstatic.com/**", r => {
    const f = FILES[r.request().url().split("/").pop()];
    return f ? r.fulfill({ contentType: "font/woff2", body: fs.readFileSync(f), headers: { "access-control-allow-origin": "*" } })
             : r.fulfill({ status: 404, body: "" });
  });
};
module.exports.CSS = CSS;
