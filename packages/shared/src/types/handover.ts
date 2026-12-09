export type HandoverStatus =
  | 'INITIATED'
  | 'CODE_VERIFIED'
  | 'COMPLETED'
  | 'DISPUTED'
  | 'CANCELLED';

export interface HandoverLocationItem {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
}

export interface HandoverItem {
  id: string;
  claimId: string;
  status: HandoverStatus;
  handoverLocationId: string | null;
  handoverLocation: HandoverLocationItem | null;
  customLocationName: string | null;
  scheduledAt: string | null;
  notes: string | null;
  codeExpiresAt: string;
  codeVerifiedAt: string | null;
  ownerConfirmedAt: string | null;
  claimantConfirmedAt: string | null;
  disputeReason: string | null;
  resolutionNote: string | null;
  resolvedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
