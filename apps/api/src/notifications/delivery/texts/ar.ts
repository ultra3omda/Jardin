import type { NoticeCatalogue } from './catalogue';

const SEVERITY = { MINOR: 'بسيطة', MAJOR: 'خطيرة', SUSPENSION: 'رفت مؤقت' };

export const ar: NoticeCatalogue = {
  message: ({ sender }) => ({
    title: `رسالة جديدة من ${sender}`,
    body: `وصلتك رسالة جديدة من ${sender}.`,
    action: 'قراءة الرسالة',
  }),
  announcement: ({ title }) => ({
    title: `إعلان: ${title}`,
    body: `نُشر إعلان جديد: «${title}».`,
    action: 'قراءة الإعلان',
  }),
  grade: ({ student, course, period, isCorrection }) => {
    const term = period ? ` (${period})` : '';
    const action = 'الاطلاع على الأعداد';
    if (isCorrection) {
      return {
        title: `تعديل عدد: ${course}`,
        body: `عُدّل عدد ${student} في ${course}${term}.`,
        action,
      };
    }
    return {
      title: `عدد جديد: ${course}`,
      body: `نُشر عدد جديد في ${course} يخص ${student}${term}.`,
      action,
    };
  },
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
  // The number stands alone: what is counted changes with it, not a figure after a colon.
  invoices: ({ student, count, total, currency, firstDay, lastDay }, format) => ({
    title: 'فواتير جديدة',
    body:
      `عدد الفواتير الصادرة باسم ${student}: ${count}، بمبلغ جملي قدره ${format.money(total, currency)}. ` +
      `آجال الدفع من ${format.day(firstDay)} إلى ${format.day(lastDay)}.`,
    action: 'الاطلاع على فواتيري',
  }),
  'payment-reminder': ({ student, total, currency, dues }, format) => {
    const title = 'تذكير بالدفع';
    const left = `المبلغ المتبقي للدفع باسم ${student}: ${format.money(total, currency)}.`;
    const details = dues.map(({ fee, instalment, amount, dueDay }) => {
      const money = dues.length > 1 ? `: ${format.money(amount, currency)}` : '';
      return `${fee} (${instalment})${money}، أجل الدفع ${format.day(dueDay)}.`;
    });
    return {
      title,
      body: [left, ...details].join(' '),
      action: 'الاطلاع على فواتيري',
      discreet: { title, body: left },
    };
  },
  observation: ({ title }) => ({
    title: 'ملاحظة جديدة',
    body: title,
    action: 'قراءة الملاحظة',
    discreet: { title: 'ملاحظة جديدة', body: 'افتح كلاسو لقراءتها.' },
  }),
  'activity-report': ({ activity, title }) => ({
    title: `تقرير: ${activity}`,
    body: title,
    action: 'قراءة التقرير',
  }),
  appointment: ({ event, other, student, reason, at }, format) => {
    const action = 'الاطلاع على مواعيدي';
    if (event === 'confirmed') {
      return {
        title: 'تم تأكيد الموعد',
        body: `تم تأكيد موعدك مع ${other}: ${format.moment(at)}.`,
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
      body: `وصلك طلب موعد من ${other}${student ? ` بخصوص ${student}` : ''}: ${format.moment(at)}.${reason ? ` السبب: ${reason}.` : ''}`,
      action,
    };
  },
  discipline: ({ student, severity }) => ({
    title: `حادثة سلوك: ${student}`,
    body: `سُجّلت حادثة سلوك (${SEVERITY[severity]}) تخص ${student}.`,
    action: 'الاطلاع على التفاصيل',
    discreet: {
      title: `رسالة من المؤسسة بخصوص ${student}`,
      body: 'افتح كلاسو لقراءتها.',
    },
  }),
  infirmary: ({ student, outcome }) => {
    const action = 'الاطلاع على التفاصيل';
    const body = 'افتح كلاسو لمعرفة المزيد.';
    if (outcome === 'EMERGENCY') {
      return {
        title: `حالة عاجلة في غرفة التمريض: ${student}`,
        body: `تتولى غرفة التمريض رعاية ${student} بصفة عاجلة. اتصل بالمؤسسة فورًا.`,
        action,
        discreet: { title: `عاجل: اتصل بالمؤسسة بخصوص ${student}`, body },
      };
    }
    return {
      title: `زيارة غرفة التمريض: ${student}`,
      body: `بعد المرور بغرفة التمريض، نرجو اصطحاب ${student} إلى المنزل. اتصل بالمؤسسة.`,
      action,
      discreet: { title: `نرجو الاتصال بالمؤسسة بخصوص ${student}`, body },
    };
  },
  journal: ({ student, day }, format) => ({
    title: `يوميات ${student}`,
    body: `يوميات ${format.day(day)} جاهزة وتخص ${student}.`,
    action: 'قراءة اليوميات',
  }),
  leave: ({ firstDay, lastDay, ...leave }, format) => {
    const isOneDay = firstDay.getTime() === lastDay.getTime();
    const days = isOneDay
      ? `يوم ${format.day(firstDay)}`
      : `من ${format.day(firstDay)} إلى ${format.day(lastDay)}`;
    const action = 'الاطلاع على إجازاتي';
    switch (leave.event) {
      case 'requested':
        return {
          title: 'طلب إجازة',
          body: `${leave.employee}، ${days}.`,
          action: 'الاطلاع على الطلبات',
        };
      case 'approved':
        return {
          title: 'تمت الموافقة على الإجازة',
          body: `تمت الموافقة على إجازتك ${days}.`,
          action,
        };
      case 'refused': {
        const title = 'رُفضت الإجازة';
        const body = `رُفض طلب إجازتك ${days}.`;
        return {
          title,
          body: `${body} السبب: ${leave.reason}`,
          action,
          discreet: { title, body: `${body} افتح كلاسو لقراءة السبب.` },
        };
      }
      case 'withdrawn':
        return {
          title: 'سُحب طلب الإجازة',
          body: `سُحب طلب إجازة ${leave.employee} ${days}.`,
          action: 'الاطلاع على الطلبات',
        };
      case 'request-cancelled':
        return {
          title: 'أُلغي طلب الإجازة',
          body: `ألغت الإدارة طلب إجازتك ${days}.`,
          action,
        };
      case 'cancelled':
        return {
          title: 'أُلغيت الإجازة',
          body: `ألغت الإدارة إجازتك ${days}.`,
          action,
        };
    }
  },
  payslip: ({ month: period, event }, format) => {
    const action = 'الاطلاع على بطاقات خلاصي';
    const month = format.month(period);
    if (event === 'cancelled') {
      return {
        title: 'أُلغيت بطاقة الخلاص',
        body: `ألغت الإدارة بطاقة خلاصك لشهر ${month}: لا تستعملها بعد الآن.`,
        action,
      };
    }
    return {
      title: 'بطاقة خلاص جديدة',
      body: `بطاقة خلاصك لشهر ${month} متوفرة.`,
      action,
    };
  },
  'staff-account-closed': ({ employee, hasRunningContract }) => ({
    title: 'حذف أحد الموظفين حسابه',
    body: hasRunningContract
      ? `حُذف حساب ${employee} على كلاسو بطلب من صاحبه. العقد ما زال ساريًا: إن انتهى، حدّد تاريخ نهايته.`
      : `حُذف حساب ${employee} على كلاسو بطلب من صاحبه.`,
    action: 'الاطلاع على العقود',
  }),
};
