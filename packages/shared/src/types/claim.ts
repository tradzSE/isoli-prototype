import type { ReportType } from './report';

export type ClaimStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'COMPLETED';

export interface ClaimParticipant {
  id: string;
  displayName: string;
  profilePhotoUrl: string | null;
}

export interface ClaimReportSummary {
  id: string;
  type: ReportType;
  itemName: string;
  locationName: string;
  photoUrl: string | null;
  authorId: string;
  author: ClaimParticipant;
}

export interface ClaimItem {
  id: string;
  reportId: string;
  claimantId: string;
  status: ClaimStatus;
  proofDescription: string;
  responderNote: string | null;
  respondedAt: string | null;
  createdAt: string;
  updatedAt: string;
  claimant: ClaimParticipant;
  report: ClaimReportSummary;
  unreadCount?: number;
  chatHidden?: boolean;
  lastMessage?: {
    content: string;
    createdAt: string;
    senderId: string;
  } | null;
}

export interface MessageItem {
  id: string;
  claimId: string;
  senderId: string;
  content: string;
  readAt: string | null;
  createdAt: string;
  sender: ClaimParticipant;
}
