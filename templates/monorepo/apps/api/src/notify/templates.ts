import type { NotificationTemplate } from '@rawasi/notify';

/** Every message the app sends, in Arabic and English (`{{name}}` placeholders). */
export const TEMPLATES = {
  resetCode: {
    key: 'auth.reset-code',
    email: {
      subject: { ar: 'رمز استعادة كلمة المرور', en: 'Your password reset code' },
      body: {
        ar: 'رمز استعادة كلمة المرور: {{code}}\n\nيعمل مرة واحدة، ولدقائق قليلة. إن لم تطلبه فتجاهل هذه الرسالة: كلمة مرورك لم تتغير.',
        en: 'Your password reset code: {{code}}\n\nIt works once, for a few minutes. If you did not ask for it, ignore this email: your password has not changed.',
      },
    },
    sms: {
      body: {
        ar: 'رمز استعادة كلمة المرور: {{code}}. لا تعطه لأحد.',
        en: 'Password reset code: {{code}}. Do not share it.',
      },
    },
  },
  invitation: {
    key: 'users.invitation',
    email: {
      subject: { ar: 'دعوة للانضمام إلى {{app}}', en: 'Your invitation to {{app}}' },
      body: {
        ar: 'دعاك {{inviter}} للانضمام إلى {{app}}.\n\nافتح هذا الرابط لتكتب اسمك وتختار كلمة مرورك:\n{{link}}\n\nيعمل الرابط مرة واحدة، حتى {{expires}}. إن لم تكن تنتظر هذه الدعوة فتجاهلها.',
        en: '{{inviter}} invited you to join {{app}}.\n\nOpen this link to enter your name and choose your password:\n{{link}}\n\nThe link works once, until {{expires}}. If you were not expecting this invitation, ignore it.',
      },
    },
  },
  invoiceDue: {
    key: 'billing.invoice-due',
    email: {
      subject: { ar: 'فاتورة اشتراكك بانتظار الدفع', en: 'Your subscription invoice is due' },
      body: {
        ar: 'فاتورة اشتراكك في {{app}} بمبلغ {{amount}} لم تُدفع بعد.\n\nادفعها من صفحة اشتراكك:\n{{link}}\n\nيبقى اشتراكك يعمل أيامًا قليلة قبل أن يتوقف.',
        en: 'Your {{app}} subscription invoice of {{amount}} is not paid yet.\n\nPay it on your subscription page:\n{{link}}\n\nYour subscription keeps working for a few days before it stops.',
      },
    },
  },
  cmsMessage: {
    key: 'cms.message',
    email: {
      subject: {
        ar: 'رسالة جديدة من الموقع: {{subject}}',
        en: 'New message from the site: {{subject}}',
      },
      body: {
        ar: 'وصلت رسالة من نموذج التواصل في الموقع.\n\nالاسم: {{name}}\nالبريد: {{email}}\nالجوال: {{mobile}}\n\n{{body}}\n\nكل الرسائل في لوحة التحكم:\n{{link}}',
        en: 'A message came in from the site’s contact form.\n\nName: {{name}}\nEmail: {{email}}\nMobile: {{mobile}}\n\n{{body}}\n\nEvery message is in the admin:\n{{link}}',
      },
    },
  },
} satisfies Record<string, NotificationTemplate>;
