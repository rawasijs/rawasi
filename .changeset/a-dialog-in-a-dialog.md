---
'create-rawasi': patch
---

Closing a dialog that was opened from inside another closes that one only. In the web app both closed, and what was typed in the outer one was lost: React passes a dialog's `close` up to the one around it. In a project made before, take the `onClose` of `<dialog>` in `apps/web/src/components/Dialog.tsx`.
