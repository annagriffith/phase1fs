export interface AuditLog {
  id: number;
  type: string;
  message: string;
  userId: number;
  createdAt: string;
}
