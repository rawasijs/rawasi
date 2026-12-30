---
'@rawasi/server': minor
'@rawasi/cms': minor
'create-rawasi': minor
---

The site's footer shows a place on Google Maps, pictures and licences, and the media library takes SVG files safely.

- `cleanSvg` and `isSvg` (`@rawasi/server`): an SVG written again with only what draws, so no script, event, link or outside address is left in it; a file no browser reads is refused (`SvgUnreadableError`). The media library stores what it returns (`SVG_UNREADABLE` otherwise).
- `mapAddressIn`, `isMapAddress`, `mapOf`, `drawnAt` and `mapIn` (`@rawasi/cms`): a place from a share link or the code of «Embed a map», its link and the map to draw.
- The footer's builder has three more items: a map (a short link is followed once, never to a private address), pictures each with its link, and licences with their number, mark and where a visitor checks them. A file the footer shows is not deleted.
