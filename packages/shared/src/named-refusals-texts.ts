import type { Locale } from './index';

/** The refusals that say of whom, of what or of when they speak. */
export const NAMED_REFUSALS = [
  'ACCOUNT_DEACTIVATED',
  'CLASS_ALREADY_HAS_LESSON',
  'CLASS_NOT_EMPTY',
  'EMAIL_ALREADY_USED',
  'INVOICE_HAS_PAYMENTS',
  'PLAN_STUDENT_LIMIT_EXCEEDED',
  'ROLL_CALL_NOT_TAKEN',
  'ROOM_ALREADY_USED',
  'TEACHER_ALREADY_TEACHING',
  'UPLOAD_TOO_LARGE',
] as const;
export type NamedRefusal = (typeof NAMED_REFUSALS)[number];

/** The roles whose account a school can have. */
export type AccountRole = 'PARENT' | 'TEACHER' | 'STAFF' | 'SCHOOL_ADMIN';

export interface NamedTexts {
  sentences: Record<NamedRefusal, string>;
  /** `ACCOUNT_DEACTIVATED` of the direction: only Klasso opens such an account again. */
  directionDeactivated: string;
  accounts: Record<AccountRole, string>;
}

export const NAMED_TEXTS: Record<Locale, NamedTexts> = {
  fr: {
    sentences: {
      ACCOUNT_DEACTIVATED:
        "Cette adresse e-mail appartient à {account} désactivé. Réactivez-le au lieu d'en créer un autre.",
      CLASS_ALREADY_HAS_LESSON: '{class} a déjà « {subject} » le {weekday} de {from} à {to}.',
      CLASS_NOT_EMPTY:
        'Élèves encore dans cette classe : {count}. Changez-les de classe avant de la supprimer.',
      EMAIL_ALREADY_USED:
        'Cette adresse e-mail est déjà utilisée par {account} de cet établissement.',
      INVOICE_HAS_PAYMENTS:
        "Des paiements sont enregistrés sur la facture {invoice}. Annulez-les d'abord.",
      PLAN_STUDENT_LIMIT_EXCEEDED:
        "Cette formule s'arrête à {limit} élèves et l'établissement en a {count}. Choisissez une formule plus large.",
      ROLL_CALL_NOT_TAKEN:
        "L'appel du {day} n'a pas été fait pour cette classe. Faites-le, ou choisissez un autre jour.",
      ROOM_ALREADY_USED: '{class} occupe déjà {room} le {weekday} de {from} à {to}.',
      TEACHER_ALREADY_TEACHING:
        '{teacher} enseigne déjà « {subject} » à {class} le {weekday} de {from} à {to}.',
      UPLOAD_TOO_LARGE: 'Ce fichier dépasse {megabytes} Mo. Choisissez-en un plus léger.',
    },
    directionDeactivated:
      'Cette adresse e-mail appartient à {account} désactivé. Contactez le support de Klasso pour le rouvrir.',
    accounts: {
      PARENT: 'un compte parent',
      TEACHER: 'un compte enseignant',
      STAFF: 'un compte du personnel',
      SCHOOL_ADMIN: 'un compte de direction',
    },
  },
  en: {
    sentences: {
      ACCOUNT_DEACTIVATED:
        'This email address belongs to {account} that is deactivated. Reactivate it instead of creating another one.',
      CLASS_ALREADY_HAS_LESSON: '{class} already has “{subject}” on {weekday} from {from} to {to}.',
      CLASS_NOT_EMPTY:
        'Students still in this class: {count}. Move them to another class before you delete it.',
      EMAIL_ALREADY_USED: 'This email address is already used by {account} of this school.',
      INVOICE_HAS_PAYMENTS: 'Payments are recorded on invoice {invoice}. Cancel them first.',
      PLAN_STUDENT_LIMIT_EXCEEDED:
        'This plan stops at {limit} students and the school has {count}. Choose a larger plan.',
      ROLL_CALL_NOT_TAKEN:
        'The roll was not called on {day} for this class. Call it, or choose another day.',
      ROOM_ALREADY_USED: '{class} already uses {room} on {weekday} from {from} to {to}.',
      TEACHER_ALREADY_TEACHING:
        '{teacher} already teaches “{subject}” to {class} on {weekday} from {from} to {to}.',
      UPLOAD_TOO_LARGE: 'This file is over {megabytes} MB. Choose a lighter one.',
    },
    directionDeactivated:
      'This email address belongs to {account} that is deactivated. Contact Klasso support to reopen it.',
    accounts: {
      PARENT: 'a parent account',
      TEACHER: 'a teacher account',
      STAFF: 'a staff account',
      SCHOOL_ADMIN: 'a school management account',
    },
  },
  es: {
    sentences: {
      ACCOUNT_DEACTIVATED:
        'Esta dirección de correo pertenece a {account} desactivada. Reactívala en lugar de crear otra.',
      CLASS_ALREADY_HAS_LESSON: '{class} ya tiene «{subject}» el {weekday} de {from} a {to}.',
      CLASS_NOT_EMPTY:
        'Alumnos que siguen en esta clase: {count}. Cámbialos de clase antes de eliminarla.',
      EMAIL_ALREADY_USED: 'Esta dirección de correo ya la usa {account} de este centro.',
      INVOICE_HAS_PAYMENTS: 'La factura {invoice} tiene pagos registrados. Anúlalos primero.',
      PLAN_STUDENT_LIMIT_EXCEEDED:
        'Este plan llega hasta {limit} alumnos y el centro tiene {count}. Elige un plan más amplio.',
      ROLL_CALL_NOT_TAKEN: 'No se pasó lista el {day} en esta clase. Pásala o elige otro día.',
      ROOM_ALREADY_USED: '{class} ya ocupa {room} el {weekday} de {from} a {to}.',
      TEACHER_ALREADY_TEACHING:
        '{teacher} ya da «{subject}» a {class} el {weekday} de {from} a {to}.',
      UPLOAD_TOO_LARGE: 'Este archivo supera los {megabytes} MB. Elige uno más ligero.',
    },
    directionDeactivated:
      'Esta dirección de correo pertenece a {account} desactivada. Contacta con el soporte de Klasso para reabrirla.',
    accounts: {
      PARENT: 'una cuenta de familiar',
      TEACHER: 'una cuenta de profesor',
      STAFF: 'una cuenta del personal',
      SCHOOL_ADMIN: 'una cuenta de la dirección',
    },
  },
  ar: {
    sentences: {
      ACCOUNT_DEACTIVATED:
        'هناك {account} معطّل بعنوان البريد الإلكتروني هذا. أعد تفعيله بدل إنشاء حساب آخر.',
      CLASS_ALREADY_HAS_LESSON: 'لدى {class} حصة «{subject}» يوم {weekday} من {from} إلى {to}.',
      CLASS_NOT_EMPTY: 'تلاميذ ما زالوا في هذا القسم: {count}. انقلهم إلى قسم آخر قبل حذفه.',
      EMAIL_ALREADY_USED: 'يوجد في هذه المؤسسة {account} بعنوان البريد الإلكتروني هذا.',
      INVOICE_HAS_PAYMENTS: 'سُجّلت دفعات على الفاتورة {invoice}. ألغها أوّلًا.',
      PLAN_STUDENT_LIMIT_EXCEEDED:
        'أقصى عدد من التلاميذ في هذه الصيغة {limit}، وعدد تلاميذ المؤسسة {count}. اختر صيغة أوسع.',
      ROLL_CALL_NOT_TAKEN: 'لم تتم المناداة في هذا القسم يوم {day}. قم بها أو اختر يومًا آخر.',
      ROOM_ALREADY_USED: 'توجد حصة مع {class} في {room} يوم {weekday} من {from} إلى {to}.',
      TEACHER_ALREADY_TEACHING:
        'لدى {teacher} حصة «{subject}» مع {class} يوم {weekday} من {from} إلى {to}.',
      UPLOAD_TOO_LARGE: 'يتجاوز هذا الملف {megabytes} ميغابايت. اختر ملفًا أخفّ.',
    },
    directionDeactivated:
      'هناك {account} معطّل بعنوان البريد الإلكتروني هذا. اتصل بدعم كلاسو لإعادة فتحه.',
    accounts: {
      PARENT: 'حساب وليّ',
      TEACHER: 'حساب معلّم',
      STAFF: 'حساب موظّف',
      SCHOOL_ADMIN: 'حساب إدارة',
    },
  },
};

/** What is said otherwise in a nursery: it has children in groups, with educators. */
export const NURSERY_TEXTS: Record<
  Locale,
  { sentences: Partial<NamedTexts['sentences']>; accounts: Partial<NamedTexts['accounts']> }
> = {
  fr: {
    sentences: {
      CLASS_NOT_EMPTY:
        'Enfants encore dans ce groupe : {count}. Changez-les de groupe avant de le supprimer.',
      PLAN_STUDENT_LIMIT_EXCEEDED:
        "Cette formule s'arrête à {limit} enfants et l'établissement en a {count}. Choisissez une formule plus large.",
      ROLL_CALL_NOT_TAKEN:
        "L'appel du {day} n'a pas été fait pour ce groupe. Faites-le, ou choisissez un autre jour.",
      TEACHER_ALREADY_TEACHING:
        '{teacher} anime déjà « {subject} » avec {class} le {weekday} de {from} à {to}.',
    },
    accounts: { TEACHER: 'un compte animateur' },
  },
  en: {
    sentences: {
      CLASS_NOT_EMPTY:
        'Children still in this group: {count}. Move them to another group before you delete it.',
      PLAN_STUDENT_LIMIT_EXCEEDED:
        'This plan stops at {limit} children and the school has {count}. Choose a larger plan.',
      ROLL_CALL_NOT_TAKEN:
        'The roll was not called on {day} for this group. Call it, or choose another day.',
      TEACHER_ALREADY_TEACHING:
        '{teacher} already runs “{subject}” with {class} on {weekday} from {from} to {to}.',
    },
    accounts: { TEACHER: 'an educator account' },
  },
  es: {
    sentences: {
      CLASS_NOT_EMPTY:
        'Niños que siguen en este grupo: {count}. Cámbialos de grupo antes de eliminarlo.',
      PLAN_STUDENT_LIMIT_EXCEEDED:
        'Este plan llega hasta {limit} niños y el centro tiene {count}. Elige un plan más amplio.',
      ROLL_CALL_NOT_TAKEN: 'No se pasó lista el {day} en este grupo. Pásala o elige otro día.',
      TEACHER_ALREADY_TEACHING:
        '{teacher} ya tiene «{subject}» con {class} el {weekday} de {from} a {to}.',
    },
    accounts: { TEACHER: 'una cuenta de educador' },
  },
  ar: {
    sentences: {
      CLASS_ALREADY_HAS_LESSON: 'لدى {class} نشاط «{subject}» يوم {weekday} من {from} إلى {to}.',
      CLASS_NOT_EMPTY: 'أطفال ما زالوا في هذه المجموعة: {count}. انقلهم إلى مجموعة أخرى قبل حذفها.',
      PLAN_STUDENT_LIMIT_EXCEEDED:
        'أقصى عدد من الأطفال في هذه الصيغة {limit}، وعدد أطفال المؤسسة {count}. اختر صيغة أوسع.',
      ROLL_CALL_NOT_TAKEN: 'لم تتم المناداة في هذه المجموعة يوم {day}. قم بها أو اختر يومًا آخر.',
      ROOM_ALREADY_USED: 'يوجد نشاط مع {class} في {room} يوم {weekday} من {from} إلى {to}.',
      TEACHER_ALREADY_TEACHING:
        'لدى {teacher} نشاط «{subject}» مع {class} يوم {weekday} من {from} إلى {to}.',
    },
    accounts: { TEACHER: 'حساب منشّط' },
  },
};
