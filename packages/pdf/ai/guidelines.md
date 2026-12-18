HTML to PDF with Chromium, locked down.

- One `PdfRenderer({ executablePath, args })` for the app: it starts a browser on the first PDF and
  keeps it. In a container, Chromium and an Arabic font are installed in the image
  (`apk add chromium font-noto-arabic`), and its path comes from a setting.
- Build the HTML with the `html` template tag: every value is escaped; `raw()` only for HTML you
  made.
- Scripts are off and every network request is blocked: embed fonts and images as `data:` URLs.
- Without Chromium (development, tests), answer that the PDF is unavailable rather than fail.
