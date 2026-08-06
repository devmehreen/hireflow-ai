import { UserRole } from "@prisma/client";

export type RoleCapability =
  | "CREATE_JOBS"
  | "EDIT_JOBS"
  | "ARCHIVE_JOBS"
  | "ADD_CANDIDATES"
  | "DELETE_CANDIDATES"
  | "MOVE_PIPELINE_STAGES"
  | "SCHEDULE_INTERVIEWS"
  | "EDIT_INTERVIEWS"
  | "CANCEL_INTERVIEWS"
  | "REASSIGN_INTERVIEWERS"
  | "SEND_OFFERS"
  | "INVITE_USERS"
  | "MANAGE_ORG_SETTINGS"
  | "DELETE_ORGANISATION"
  | "VIEW_JOBS"
  | "VIEW_CANDIDATES"
  | "VIEW_ANALYTICS"
  | "VIEW_INTERVIEWS"
  | "VIEW_PIPELINE"
  | "SUBMIT_INTERVIEW_FEEDBACK"
  | "LEAVE_HIRING_FEEDBACK"
  | "MANAGE_BILLING"
  | "VIEW_AUDIT_LOGS";

export type RoleColor = "gold" | "purple" | "blue" | "green" | "orange" | "grey";

export type RoleDefinition = {
  label: string;
  /** Short line shown on invite role cards */
  inviteSummary: string;
  /** Fuller description shown in permission summary header */
  description: string;
  color: RoleColor;
  hierarchy: number;
  capabilities: Readonly<Record<RoleCapability, boolean>>;
};

/** Permissions shown in the invite dialog — single source for the live summary */
export const INVITE_PERMISSION_SUMMARY: ReadonlyArray<{
  label: string;
  capability: RoleCapability;
}> = [
  { label: "Create jobs", capability: "CREATE_JOBS" },
  { label: "Edit jobs", capability: "EDIT_JOBS" },
  { label: "Archive jobs", capability: "ARCHIVE_JOBS" },
  { label: "Add candidates", capability: "ADD_CANDIDATES" },
  {
    label: "Move candidates through stages",
    capability: "MOVE_PIPELINE_STAGES",
  },
  { label: "Schedule interviews", capability: "SCHEDULE_INTERVIEWS" },
  { label: "Send offers", capability: "SEND_OFFERS" },
  { label: "Invite users", capability: "INVITE_USERS" },
  { label: "Manage organisation", capability: "MANAGE_ORG_SETTINGS" },
  { label: "Delete organisation", capability: "DELETE_ORGANISATION" },
];

export const INVITABLE_ROLES_BY_ACTOR: Record<UserRole, readonly UserRole[]> = {
  OWNER: [
    UserRole.HR_ADMIN,
    UserRole.RECRUITER,
    UserRole.HIRING_MANAGER,
    UserRole.INTERVIEWER,
    UserRole.VIEWER,
  ],
  HR_ADMIN: [
    UserRole.RECRUITER,
    UserRole.HIRING_MANAGER,
    UserRole.INTERVIEWER,
    UserRole.VIEWER,
  ],
  RECRUITER: [],
  HIRING_MANAGER: [],
  INTERVIEWER: [],
  VIEWER: [],
};

const allViewCapabilities = {
  VIEW_JOBS: true,
  VIEW_CANDIDATES: true,
  VIEW_ANALYTICS: true,
  VIEW_INTERVIEWS: true,
  VIEW_PIPELINE: true,
} as const;

function capabilities(
  values: Partial<Record<RoleCapability, boolean>>
): Readonly<Record<RoleCapability, boolean>> {
  const base: Record<RoleCapability, boolean> = {
    CREATE_JOBS: false,
    EDIT_JOBS: false,
    ARCHIVE_JOBS: false,
    ADD_CANDIDATES: false,
    DELETE_CANDIDATES: false,
    MOVE_PIPELINE_STAGES: false,
    SCHEDULE_INTERVIEWS: false,
    EDIT_INTERVIEWS: false,
    CANCEL_INTERVIEWS: false,
    REASSIGN_INTERVIEWERS: false,
    SEND_OFFERS: false,
    INVITE_USERS: false,
    MANAGE_ORG_SETTINGS: false,
    DELETE_ORGANISATION: false,
    VIEW_JOBS: false,
    VIEW_CANDIDATES: false,
    VIEW_ANALYTICS: false,
    VIEW_INTERVIEWS: false,
    VIEW_PIPELINE: false,
    SUBMIT_INTERVIEW_FEEDBACK: false,
    LEAVE_HIRING_FEEDBACK: false,
    MANAGE_BILLING: false,
    VIEW_AUDIT_LOGS: false,
  };

  return { ...base, ...values };
}

export const ROLE_DEFINITIONS: Record<UserRole, RoleDefinition> = {
  [UserRole.OWNER]: {
    label: "Owner",
    inviteSummary:
      "Full access to the organisation, users, settings and recruitment features.",
    description:
      "Full access to the organisation, users, settings and recruitment features.",
    color: "gold",
    hierarchy: 100,
    capabilities: capabilities({
      CREATE_JOBS: true,
      EDIT_JOBS: true,
      ARCHIVE_JOBS: true,
      ADD_CANDIDATES: true,
      DELETE_CANDIDATES: true,
      MOVE_PIPELINE_STAGES: true,
      SCHEDULE_INTERVIEWS: true,
      EDIT_INTERVIEWS: true,
      CANCEL_INTERVIEWS: true,
      REASSIGN_INTERVIEWERS: true,
      SEND_OFFERS: true,
      INVITE_USERS: true,
      MANAGE_ORG_SETTINGS: true,
      DELETE_ORGANISATION: true,
      ...allViewCapabilities,
      SUBMIT_INTERVIEW_FEEDBACK: true,
      LEAVE_HIRING_FEEDBACK: true,
      MANAGE_BILLING: true,
      VIEW_AUDIT_LOGS: true,
    }),
  },
  [UserRole.HR_ADMIN]: {
    label: "HR Admin",
    inviteSummary:
      "Manage users, jobs, candidates, offers and organisation settings.",
    description:
      "Manages recruiters, jobs, candidates and organisation users.",
    color: "purple",
    hierarchy: 80,
    capabilities: capabilities({
      CREATE_JOBS: true,
      EDIT_JOBS: true,
      ARCHIVE_JOBS: true,
      ADD_CANDIDATES: true,
      DELETE_CANDIDATES: true,
      MOVE_PIPELINE_STAGES: true,
      SCHEDULE_INTERVIEWS: true,
      EDIT_INTERVIEWS: true,
      CANCEL_INTERVIEWS: true,
      REASSIGN_INTERVIEWERS: true,
      SEND_OFFERS: true,
      INVITE_USERS: true,
      MANAGE_ORG_SETTINGS: true,
      ...allViewCapabilities,
      SUBMIT_INTERVIEW_FEEDBACK: true,
      LEAVE_HIRING_FEEDBACK: true,
      VIEW_AUDIT_LOGS: true,
    }),
  },
  [UserRole.RECRUITER]: {
    label: "Recruiter",
    inviteSummary:
      "Create and manage jobs, candidates, interviews and offers.",
    description:
      "Creates jobs, manages candidates, schedules interviews and sends offers.",
    color: "blue",
    hierarchy: 60,
    capabilities: capabilities({
      CREATE_JOBS: true,
      EDIT_JOBS: true,
      ARCHIVE_JOBS: true,
      ADD_CANDIDATES: true,
      MOVE_PIPELINE_STAGES: true,
      SCHEDULE_INTERVIEWS: true,
      EDIT_INTERVIEWS: true,
      CANCEL_INTERVIEWS: true,
      REASSIGN_INTERVIEWERS: true,
      SEND_OFFERS: true,
      ...allViewCapabilities,
      SUBMIT_INTERVIEW_FEEDBACK: true,
      LEAVE_HIRING_FEEDBACK: true,
    }),
  },
  [UserRole.HIRING_MANAGER]: {
    label: "Hiring Manager",
    inviteSummary:
      "Review applicants, move candidates through stages and collaborate with recruiters.",
    description:
      "Reviews applicants, manages hiring stages and schedules interviews for their roles.",
    color: "green",
    hierarchy: 40,
    capabilities: capabilities({
      MOVE_PIPELINE_STAGES: true,
      SCHEDULE_INTERVIEWS: true,
      EDIT_INTERVIEWS: true,
      CANCEL_INTERVIEWS: true,
      REASSIGN_INTERVIEWERS: true,
      ...allViewCapabilities,
      SUBMIT_INTERVIEW_FEEDBACK: true,
      LEAVE_HIRING_FEEDBACK: true,
    }),
  },
  [UserRole.INTERVIEWER]: {
    label: "Interviewer",
    inviteSummary: "Conduct interviews and submit interview feedback.",
    description:
      "Views assigned candidates, interview schedules and submits interview feedback.",
    color: "orange",
    hierarchy: 20,
    capabilities: capabilities({
      ...allViewCapabilities,
      EDIT_INTERVIEWS: true,
      SUBMIT_INTERVIEW_FEEDBACK: true,
    }),
  },
  [UserRole.VIEWER]: {
    label: "Viewer",
    inviteSummary: "Read-only access to jobs, candidates and analytics.",
    description:
      "Read-only access to jobs, candidates, interviews and analytics. Cannot create, edit or delete anything.",
    color: "grey",
    hierarchy: 10,
    capabilities: capabilities({
      ...allViewCapabilities,
    }),
  },
};

export const ROLE_BADGE_CLASSES: Record<RoleColor, string> = {
  gold: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200",
  purple:
    "border-purple-500/30 bg-purple-500/10 text-purple-800 dark:text-purple-200",
  blue: "border-blue-500/30 bg-blue-500/10 text-blue-800 dark:text-blue-200",
  green:
    "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200",
  orange:
    "border-orange-500/30 bg-orange-500/10 text-orange-800 dark:text-orange-200",
  grey: "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-200",
};

export const ROLE_SELECT_CLASSES: Record<RoleColor, string> = {
  gold: "border-amber-500/40 bg-amber-500/5 ring-amber-500/30",
  purple: "border-purple-500/40 bg-purple-500/5 ring-purple-500/30",
  blue: "border-blue-500/40 bg-blue-500/5 ring-blue-500/30",
  green: "border-emerald-500/40 bg-emerald-500/5 ring-emerald-500/30",
  orange: "border-orange-500/40 bg-orange-500/5 ring-orange-500/30",
  grey: "border-slate-500/40 bg-slate-500/5 ring-slate-500/30",
};

export function getRoleDefinition(role: UserRole): RoleDefinition {
  return ROLE_DEFINITIONS[role];
}

export function hasCapability(
  role: UserRole,
  capability: RoleCapability
): boolean {
  return ROLE_DEFINITIONS[role].capabilities[capability];
}

export function getInvitableRoles(actorRole: UserRole): UserRole[] {
  return [...INVITABLE_ROLES_BY_ACTOR[actorRole]];
}

export function getRolePermissionSummary(role: UserRole) {
  const capabilitiesForRole = ROLE_DEFINITIONS[role].capabilities;

  const items = INVITE_PERMISSION_SUMMARY.map((item) => ({
    label: item.label,
    allowed: capabilitiesForRole[item.capability],
  }));

  return {
    granted: items.filter((item) => item.allowed),
    denied: items.filter((item) => !item.allowed),
  };
}

export const ROLE_LABELS = Object.fromEntries(
  Object.entries(ROLE_DEFINITIONS).map(([role, definition]) => [
    role,
    definition.label,
  ])
) as Record<UserRole, string>;

export const ROLE_HIERARCHY = Object.fromEntries(
  Object.entries(ROLE_DEFINITIONS).map(([role, definition]) => [
    role,
    definition.hierarchy,
  ])
) as Record<UserRole, number>;

export const RECRUITER_ROLES: readonly UserRole[] = [
  UserRole.RECRUITER,
  UserRole.HR_ADMIN,
];
