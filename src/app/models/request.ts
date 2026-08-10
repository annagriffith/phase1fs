export type RequestType = 'joinGroup' | 'createGroup';
export type RequestStatus = 'pending' | 'approved' | 'rejected';

export interface AppRequest {
  id: number;
  type: RequestType;
  requesterId: number;
  groupId?: number;
  proposedName?: string;
  description?: string;
  minimumAge?: number;
  themeColor?: string;
  message?: string;
  status: RequestStatus;
  rejectionReason?: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: number;
}
