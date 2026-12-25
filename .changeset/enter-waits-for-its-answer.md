---
'@rawasi/react-hooks': minor
---

`useLookup` says whether its items answer what is typed now: `settled`. It is false from a letter typed until the answer is here, while the list still shows the one before, so a picker that chooses with Enter never chooses a row of the last search.
