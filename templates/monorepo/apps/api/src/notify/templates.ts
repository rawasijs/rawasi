import type { NotificationTemplate } from '@rawasi/notify';

/** Every message the app sends, in Arabic and English (`{{name}}` placeholders). */
export const TEMPLATES = {
  // rawasi:feature accounts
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
  // rawasi:end accounts
  // rawasi:feature organizations
  invitation: {
    key: 'users.invitation',
    email: {
      subject: {
        ar: 'دعوة للانضمام إلى {{organization}}',
        en: 'Your invitation to join {{organization}}',
      },
      body: {
        ar: 'دعاك {{inviter}} للانضمام إلى {{organization}} في {{app}}.\n\nافتح هذا الرابط لتنضم (ومن لا حساب له يكتب اسمه ويختار كلمة مروره):\n{{link}}\n\nيعمل الرابط مرة واحدة، حتى {{expires}}. إن لم تكن تنتظر هذه الدعوة فتجاهلها.',
        en: '{{inviter}} invited you to join {{organization}} on {{app}}.\n\nOpen this link to join (without an account yet, you enter your name and choose a password):\n{{link}}\n\nThe link works once, until {{expires}}. If you were not expecting this invitation, ignore it.',
      },
    },
  },
  // rawasi:end organizations
  // rawasi:feature billing
  invoiceDue: {
    key: 'billing.invoice-due',
    email: {
      subject: {
        ar: 'فاتورة اشتراك {{organization}} بانتظار الدفع',
        en: 'The {{organization}} subscription invoice is due',
      },
      body: {
        ar: 'فاتورة اشتراك {{organization}} في {{app}} بمبلغ {{amount}} لم تُدفع بعد.\n\nادفعها من صفحة الاشتراك:\n{{link}}\n\nيبقى الاشتراك يعمل أيامًا قليلة قبل أن يتوقف.',
        en: 'The {{organization}} subscription invoice on {{app}}, {{amount}}, is not paid yet.\n\nPay it on the subscription page:\n{{link}}\n\nThe subscription keeps working for a few days before it stops.',
      },
    },
  },
  // rawasi:end billing
  // rawasi:feature cms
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
  // rawasi:end cms
} satisfies Record<string, NotificationTemplate>;
