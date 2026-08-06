export type CalendarInterviewSummary = {
  id: string;
  title: string;
  type: string;
  status: string;
  scheduledAt: string;
  duration: number;
  location: string | null;
  meetingUrl: string | null;
  notes?: string | null;
  assigneeId?: string | null;
  assignee?: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  application: {
    candidate: {
      id?: string;
      firstName: string;
      lastName: string;
    };
    job: {
      id?: string;
      title: string;
      createdById?: string;
    };
  };
};

export type InterviewDetail = CalendarInterviewSummary & {
  notes: string | null;
  assigneeId: string | null;
  createdById: string;
  assignee: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  application: {
    candidate: {
      id: string;
      firstName: string;
      lastName: string;
    };
    job: {
      id: string;
      title: string;
      createdById: string;
    };
  };
};

export type InterviewAssignee = {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
};

export type InterviewDialogMode =
  | "view"
  | "edit"
  | "reschedule"
  | "reassign"
  | "cancel";
