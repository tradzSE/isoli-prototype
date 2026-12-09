export type NotificationType =
  | 'CLAIM_SUBMITTED'
  | 'CLAIM_ACCEPTED'
  | 'CLAIM_REJECTED'
  | 'NEW_MESSAGE'
  | 'HANDOVER_INITIATED'
  | 'HANDOVER_CONFIRM_REQUIRED'
  | 'ITEM_RECOVERED'
  | 'REPORT_STATUS_CHANGED'
  | 'ACCOUNT_NOTICE';

export interface NotificationItem {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  referenceType: string | null;
  referenceId: string | null;
  readAt: string | null;
  createdAt: string;
}

export type ModerationTargetType = 'REPORT' | 'USER';

export type ModerationReason =
  | 'INAPPROPRIATE_LISTING'
  | 'MISLEADING_REPORT'
  | 'SUSPICIOUS_ACCOUNT'
  | 'HARASSMENT_MISUSE';

export type ModerationStatus = 'PENDING' | 'REVIEWED' | 'ACTION_TAKEN' | 'DISMISSED';

export interface ModerationReportItem {
  id: string;
  reporterId: string;
  targetType: ModerationTargetType;
  targetReportId: string | null;
  targetUserId: string | null;
  reason: ModerationReason;
  explanation: string | null;
  status: ModerationStatus;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}
