export interface Channel {
  id: number;
  groupId: number;
  name: string;
  description: string;
  memberIds: number[];
  themeColor?: string;
}