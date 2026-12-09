export interface ItemTagOwner {
  id: string;
  displayName: string;
}

export interface ItemTagItem {
  id: string;
  token: string;
  itemName: string;
  categoryName: string | null;
  note: string | null;
  contactInfo: string | null;
  createdAt: string;
  owner: ItemTagOwner;
}

export interface CreateItemTagInput {
  contactInfo: string;
  itemName?: string;
  categoryName?: string;
  note?: string;
}

export interface UpdateItemTagInput {
  contactInfo?: string;
  itemName?: string;
  categoryName?: string;
  note?: string;
}
