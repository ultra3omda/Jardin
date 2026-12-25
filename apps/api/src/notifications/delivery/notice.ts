/** What people are told, and the facts the text is made of. */
interface NoticeFacts {
  message: { sender: string; conversationId: string };
  announcement: { title: string; announcementId: string };
  /** Never the mark itself: a notice shows on a locked phone. */
  grade: {
    student: string;
    course: string;
    period?: string;
    /** The family knew of a mark already: this one takes its place. */
    isCorrection: boolean;
  };
  absence: { student: string; day: Date; isExcused: boolean };
  'late-arrival': { student: string; day: Date };
  /** What was told before was a mistake: `was` is what the parents believe, `is` the truth. */
  'attendance-correction': {
    student: string;
    day: Date;
    was: 'away' | 'late';
    is: 'present' | 'late';
  };
  invoice: { student: string; amount: number; currency: string; invoiceId?: string };
  'payment-reminder': {
    fee: string;
    instalment: string;
    student: string;
    amount: number;
    currency: string;
    dueDay: Date;
    installmentId: string;
  };
  observation: { title: string; studentId: string };
  'activity-report': { activity: string; title: string; activityId: string };
  appointment: {
    event: 'requested' | 'confirmed' | 'cancelled';
    /** The person on the other side of the table. */
    other: string;
    student?: string;
    reason?: string;
    at: Date;
    appointmentId: string;
  };
  discipline: { student: string; severity: 'MINOR' | 'MAJOR' | 'SUSPENSION' };
  infirmary: { student: string; outcome: 'SENT_HOME' | 'EMERGENCY' };
  journal: { student: string; day: Date; studentId: string };
  leave: { firstDay: Date; lastDay: Date; leaveId: string } & LeaveEvent;
}

/** What becomes of the leave of an employee. `request-cancelled`: nobody had answered it yet. */
type LeaveEvent =
  | { event: 'requested'; employee: string }
  | { event: 'refused'; reason: string }
  | { event: 'approved' | 'request-cancelled' | 'cancelled' };

export type NoticeSubject = keyof NoticeFacts;
export type NoticeOf<S extends NoticeSubject> = {
  [K in S]: { subject: K } & NoticeFacts[K];
}[S];
export type Notice = NoticeOf<NoticeSubject>;
