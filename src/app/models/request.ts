export type RequestType = 'joinGroup' | 'createGroup' | 'createChannel' | 'banMember' | 'deleteUser' | 'deleteGroup' | 'userReport';
export type RequestStatus = 'pending' | 'approved' | 'rejected' | 'reviewed';

export interface AppRequest {
  id: number;
  type: RequestType;
  requesterId: number;
  groupId?: number;
  channelId?: number;
  targetUserId?: number;
  proposedName?: string;
  description?: string;
  minimumAge?: number;
  themeColor?: string;
  message?: string;
  reason?: string;
  status: RequestStatus;
  rejectionReason?: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: number;
  requesterName?: string;
  requesterEmail?: string;
}