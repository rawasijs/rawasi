---
'create-rawasi': patch
---

Arabic letters are whole wherever a line is cut. A line shortened to «…», a text box and a list of choices cut the dots under «ي» and the tail of «ج» in most fonts, so «في» read «فى». The admin and the site now have one rule for all of them (`@starter/tokens/lines.css`), and the phone app's lines are as tall as each of its fonts needs.

The lines of a title no longer touch: every large size comes with a line made for Arabic (`leading-title`, 1.45; 1.25 in English), so the tail of «ح» stands clear of the letters under it. A large figure has room above what it counts, and the picture beside the steps stands off their title.
