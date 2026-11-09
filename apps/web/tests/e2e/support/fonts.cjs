const css = (family) => `/* latin */
@font-face { font-family: '${family}'; src: local('Arial'); }`;
module.exports = {
  "https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600&display=swap": css("Open Sans"),
  "https://fonts.googleapis.com/css2?family=Newsreader:opsz,wght@6..72,200..800&display=swap":
    css("Newsreader"),
  "https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@1,6..72,200..800&display=swap":
    css("Newsreader"),
};
