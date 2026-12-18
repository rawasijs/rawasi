---
name: rawasi-notification
description: Tell a person something from this project (an email, an SMS, a WhatsApp template, an in-app notification in the bell). Use when a feature must notify someone.
---

# A notification

1. **A template** in `apps/api/src/notify/templates.ts`: its key and its texts in Arabic and
   English, with `{{name}}` placeholders; an `inApp` block (title, body, `link` inside the web app)
   puts it in the bell.
2. **Send it from a job**, never inside the request (`pnpm rawasi make:job …`):

   ```ts
   await this.notifier.notify({
     templateKey: TEMPLATES.taskAssigned.key,
     recipient: { userId: person.id, email: person.email, locale: person.locale },
     vars: { title: task.title, taskId: task.id },
     subject: { type: 'tasks', id: task.id },
   });
   ```

3. It never throws: check the returned records when it matters (`status: 'sent'`).
4. **Optional** (people may turn it off): add its key and channels to `NOTIFICATION_CHOICES` in
   `modules/notifications/catalog.ts`. Codes and invitations always go out.
