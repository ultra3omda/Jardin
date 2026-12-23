import type { NoticeCatalogue } from './catalogue';

const SEVERITY = { MINOR: 'بسيطة', MAJOR: 'خطيرة', SUSPENSION: 'إيقاف مؤقت عن الدراسة' };

export const ar: NoticeCatalogue = {
  message: ({ sender }) => ({
    title: `رسالة جديدة من ${sender}`,
    body: `وصلتكم رسالة جديدة من ${sender}.`,
    action: 'قراءة الرسالة',
  }),
  announcement: ({ title }, { quote }) => ({
    title: `إعلان: ${quote(title)}`,
    body: `نُشر إعلان جديد: «${quote(title)}».`,
    action: 'قراءة الإعلان',
  }),
  grade: ({ student, course, period }) => ({
    title: `عدد جديد: ${course}`,
    body: `نُشر عدد جديد في ${course} يخص ${student}${period ? ` (${period})` : ''}.`,
    action: 'الاطلاع على الأعداد',
  }),
  absence: ({ student, day, isExcused }, format) => ({
    title: `تسجيل غياب: ${student}`,
    body: `سُجّل غياب ${isExcused ? 'مبرّر' : 'غير مبرّر'} باسم ${student} يوم ${format.day(day)}.`,
    action: 'الاطلاع على الغيابات',
  }),
  'late-arrival': ({ student, day }, format) => ({
    title: `تسجيل تأخير: ${student}`,
    body: `سُجّل تأخير باسم ${student} يوم ${format.day(day)}.`,
    action: 'الاطلاع على الغيابات',
  }),
  'attendance-correction': ({ student, day, was, is }, format) => {
    const action = 'الاطلاع على الغيابات';
    if (was === 'late') {
      return {
        title: `إلغاء تأخير: ${student}`,
        body: `أُلغي التأخير المسجّل باسم ${student} يوم ${format.day(day)}: كان الوصول في الوقت المحدد.`,
        action,
      };
    }
    return {
      title: `إلغاء غياب: ${student}`,
      body: `أُلغي الغياب المسجّل باسم ${student} يوم ${format.day(day)}: ${is === 'late' ? 'كان مجرد تأخير' : 'تم تأكيد الحضور'}.`,
      action,
    };
  },
  invoice: ({ student, amount, currency }, format) => ({
    title: 'فاتورة جديدة',
    body: `صدرت فاتورة جديدة بمبلغ ${format.money(amount, currency)} باسم ${student}.`,
    action: 'الاطلاع على الفاتورة',
  }),
  'payment-reminder': (due, format) => ({
    title: 'تذكير بالدفع',
    body: `${due.fee} (${due.instalment}) باسم ${due.student}: ${format.money(due.amount, due.currency)}، أجل الدفع ${format.day(due.dueDay)}.`,
    action: 'الاطلاع على فواتيري',
  }),
  observation: ({ title }, { quote }) => ({
    title: 'ملاحظة جديدة',
    body: quote(title),
    action: 'قراءة الملاحظة',
    discreet: { title: 'ملاحظة جديدة', body: 'افتحوا كلاسو لقراءتها.' },
  }),
  'activity-report': ({ activity, title }, { quote }) => ({
    title: `تقرير: ${quote(activity)}`,
    body: quote(title),
    action: 'قراءة التقرير',
  }),
  appointment: ({ event, other, student, reason, at }, format) => {
    const action = 'الاطلاع على مواعيدي';
    if (event === 'confirmed') {
      return {
        title: 'تم تأكيد الموعد',
        body: `تم تأكيد موعدكم مع ${other}: ${format.moment(at)}.`,
        action,
      };
    }
    if (event === 'cancelled') {
      return {
        title: 'أُلغي الموعد',
        body: `أُلغي الموعد مع ${other}: ${format.moment(at)}.`,
        action,
      };
    }
    return {
      title: 'طلب موعد جديد',
      body: `وصلكم طلب موعد من ${other}${student ? ` بخصوص ${student}` : ''}: ${format.moment(at)}.${reason ? ` السبب: ${format.quote(reason)}.` : ''}`,
      action,
    };
  },
  discipline: ({ student, severity }) => ({
    title: `مخالفة انضباطية: ${student}`,
    body: `سُجّلت مخالفة انضباطية (${SEVERITY[severity]}) تخص ${student}.`,
    action: 'الاطلاع على التفاصيل',
    discreet: {
      title: `رسالة من المؤسسة بخصوص ${student}`,
      body: 'افتحوا كلاسو لقراءتها.',
    },
  }),
  infirmary: ({ student, outcome }) => {
    const action = 'الاطلاع على التفاصيل';
    const body = 'افتحوا كلاسو لمعرفة المزيد.';
    if (outcome === 'EMERGENCY') {
      return {
        title: `حالة عاجلة في قاعة التمريض: ${student}`,
        body: `تتولى قاعة التمريض رعاية ${student} بصفة عاجلة. اتصلوا بالمؤسسة فورًا.`,
        action,
        discreet: { title: `عاجل: اتصلوا بالمؤسسة بخصوص ${student}`, body },
      };
    }
    return {
      title: `زيارة قاعة التمريض: ${student}`,
      body: `بعد المرور بقاعة التمريض، نرجو اصطحاب ${student} إلى المنزل. اتصلوا بالمؤسسة.`,
      action,
      discreet: { title: `نرجو الاتصال بالمؤسسة بخصوص ${student}`, body },
    };
  },
  journal: ({ student, day }, format) => ({
    title: `يوميات ${student}`,
    body: `يوميات ${format.day(day)} جاهزة وتخص ${student}.`,
    action: 'قراءة اليوميات',
  }),
};
