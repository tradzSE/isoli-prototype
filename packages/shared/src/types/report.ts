export type ReportType = 'LOST' | 'FOUND';

export type ReportStatus = 'ACTIVE' | 'CLAIMED' | 'RECOVERED' | 'CLOSED' | 'REMOVED';

export interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  description: string | null;
}

export interface ReportAuthorSummary {
  id: string;
  displayName: string;
  profilePhotoUrl: string | null;
}

export interface ReportItem {
  id: string;
  type: ReportType;
  status: ReportStatus;
  itemName: string;
  description: string;
  incidentDate: string;
  locationName: string;
  latitude: number;
  longitude: number;
  hideExactLocation: boolean;
  photoUrl: string | null;
  category: CategoryItem;
  author: ReportAuthorSummary;
  myClaim?: { id: string; status: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedReportsResponse {
  items: ReportItem[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
