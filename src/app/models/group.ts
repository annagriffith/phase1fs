export interface Group {
  id: number;
  name: string;
  description: string;
  minimumAge: number;
  themeColor: string;
  memberIds: number[];
  adminIds: number[];
  channelIds: number[];
  bannedUserIds: number[];
}
