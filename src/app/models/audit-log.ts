export interface AuditLog {
  id: number;
  action: string;
  actorUserId: number;
  targetType: string;
  targetId: number;
  details: Record<string, unknown>;
  createdAt: string;
}
