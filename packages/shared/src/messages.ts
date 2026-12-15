import type { Locale } from './locale';
import { BASE_ERROR_CODES, type BaseErrorCode } from './errors';

/**
 * The words every screen uses, in both languages, so no project translates "Save" again.
 * Load them under a `common` namespace; a project's own namespaces carry the rest.
 */
const en = {
  actions: {
    save: 'Save',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    add: 'Add',
    create: 'Create',
    search: 'Search',
    filter: 'Filter',
    clearAll: 'Clear all',
    close: 'Close',
    confirm: 'Confirm',
    back: 'Back',
    next: 'Next',
    previous: 'Previous',
    retry: 'Try again',
    export: 'Export',
    loadMore: 'Load more',
    view: 'View',
    copy: 'Copy',
    signOut: 'Sign out',
  },
  states: {
    loading: 'Loading…',
    empty: 'Nothing here yet',
    noResults: 'No results match your search',
    error: 'Something went wrong',
    saved: 'Saved',
    deleted: 'Deleted',
    copied: 'Copied',
    yes: 'Yes',
    no: 'No',
  },
  confirm: {
    deleteTitle: 'Delete this?',
    deleteBody: 'This cannot be undone.',
  },
  pagination: {
    page: 'Page {{page}} of {{totalPages}}',
    total: '{{total}} in total',
    perPage: 'Per page',
  },
  errors: {
    VALIDATION_ERROR: 'Check the highlighted fields.',
    BAD_REQUEST: 'The request is not valid.',
    UNAUTHENTICATED: 'Please sign in again.',
    INVALID_CREDENTIALS: 'The email or password is wrong.',
    TOKEN_EXPIRED: 'Your session has ended. Please sign in again.',
    MFA_REQUIRED: 'Enter the code from your authenticator app.',
    MFA_INVALID: 'The code is wrong or has expired.',
    FORBIDDEN: 'You do not have permission to do this.',
    API_KEY_NOT_ALLOWED: 'Only a signed-in person can do this, not an API key.',
    NOT_FOUND: 'Not found.',
    ALREADY_EXISTS: 'This already exists.',
    CONFLICT: 'This was changed by someone else. Reload and try again.',
    INVALID_TRANSITION: 'This cannot be done in its current state.',
    RATE_LIMITED: 'Too many attempts. Wait a moment and try again.',
    IDEMPOTENCY_KEY_REUSED: 'This request was already sent with different details.',
    OTP_INVALID: 'The code is not correct.',
    OTP_EXPIRED: 'The code has expired. Ask for a new one.',
    FILE_TOO_LARGE: 'The file is too large.',
    FILE_TYPE_NOT_ALLOWED: 'This file type is not allowed.',
    URL_NOT_ALLOWED: 'This address is not allowed.',
    INTERNAL_ERROR: 'Something went wrong on our side. Try again.',
  } satisfies Record<BaseErrorCode, string>,
};

type Messages = typeof en;
type Shape<T> = { [K in keyof T]: T[K] extends string ? string : Shape<T[K]> };

const ar: Shape<Messages> = {
  actions: {
    save: 'حفظ',
    cancel: 'إلغاء',
    delete: 'حذف',
    edit: 'تعديل',
    add: 'إضافة',
    create: 'إنشاء',
    search: 'بحث',
    filter: 'تصفية',
    clearAll: 'مسح الكل',
    close: 'إغلاق',
    confirm: 'تأكيد',
    back: 'رجوع',
    next: 'التالي',
    previous: 'السابق',
    retry: 'حاول مرة أخرى',
    export: 'تصدير',
    loadMore: 'عرض المزيد',
    view: 'عرض',
    copy: 'نسخ',
    signOut: 'تسجيل الخروج',
  },
  states: {
    loading: 'جارٍ التحميل…',
    empty: 'لا يوجد شيء هنا بعد',
    noResults: 'لا توجد نتائج تطابق بحثك',
    error: 'حدث خطأ',
    saved: 'تم الحفظ',
    deleted: 'تم الحذف',
    copied: 'تم النسخ',
    yes: 'نعم',
    no: 'لا',
  },
  confirm: {
    deleteTitle: 'حذف هذا العنصر؟',
    deleteBody: 'لا يمكن التراجع عن هذا الإجراء.',
  },
  pagination: {
    page: 'صفحة {{page}} من {{totalPages}}',
    total: 'الإجمالي {{total}}',
    perPage: 'لكل صفحة',
  },
  errors: {
    VALIDATION_ERROR: 'تحقق من الحقول المحددة.',
    BAD_REQUEST: 'الطلب غير صالح.',
    UNAUTHENTICATED: 'سجّل الدخول مرة أخرى.',
    INVALID_CREDENTIALS: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    TOKEN_EXPIRED: 'انتهت جلستك. سجّل الدخول مرة أخرى.',
    MFA_REQUIRED: 'أدخل الرمز من تطبيق المصادقة.',
    MFA_INVALID: 'الرمز غير صحيح أو انتهت صلاحيته.',
    FORBIDDEN: 'ليست لديك صلاحية لهذا الإجراء.',
    API_KEY_NOT_ALLOWED: 'هذا الإجراء لشخص مسجّل الدخول فقط، وليس لمفتاح API.',
    NOT_FOUND: 'غير موجود.',
    ALREADY_EXISTS: 'هذا موجود مسبقاً.',
    CONFLICT: 'عدّله شخص آخر. أعد التحميل وحاول مرة أخرى.',
    INVALID_TRANSITION: 'لا يمكن تنفيذ هذا في حالته الحالية.',
    RATE_LIMITED: 'محاولات كثيرة. انتظر قليلاً ثم حاول مرة أخرى.',
    IDEMPOTENCY_KEY_REUSED: 'أُرسل هذا الطلب سابقاً ببيانات مختلفة.',
    OTP_INVALID: 'الرمز غير صحيح.',
    OTP_EXPIRED: 'انتهت صلاحية الرمز. اطلب رمزاً جديداً.',
    FILE_TOO_LARGE: 'حجم الملف كبير جداً.',
    FILE_TYPE_NOT_ALLOWED: 'نوع الملف غير مسموح.',
    URL_NOT_ALLOWED: 'هذا العنوان غير مسموح.',
    INTERNAL_ERROR: 'حدث خطأ من جهتنا. حاول مرة أخرى.',
  },
};

export type CommonMessages = Shape<Messages>;

export const COMMON_MESSAGES: Readonly<Record<Locale, CommonMessages>> = { ar, en };

/** The message for an error code in a locale; falls back to the server's message, then a generic one. */
export function errorMessage(code: string, locale: Locale, serverMessage?: string): string {
  const table = COMMON_MESSAGES[locale].errors as Record<string, string>;
  return (
    table[code] ?? serverMessage ?? COMMON_MESSAGES[locale].errors[BASE_ERROR_CODES.INTERNAL_ERROR]
  );
}
