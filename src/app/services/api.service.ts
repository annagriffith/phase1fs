import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Group } from '../models/group';
import { AppRequest } from '../models/request';
import { User } from '../models/user';
import { Channel } from '../models/channel';
import { AuditLog } from '../models/audit-log';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = 'http://localhost:3000/api';

  constructor(private readonly http: HttpClient) {}

  login(email: string, password: string): Observable<{ user: Omit<User, 'password'>; token: string }> {
    return this.http.post<{ user: Omit<User, 'password'>; token: string }>(`${this.baseUrl}/login`, { email, password });
  }

  uploadChatImage(groupId: number, channelId: number, requesterId: number, image: File, caption = ''): Observable<{
    id: number;
    groupId: number;
    channelId: number;
    senderId: number;
    senderName: string;
    type: 'image';
    content: string;
    imageUrl: string;
    caption: string;
    createdAt: string;
  }> {
    const formData = new FormData();
    formData.append('image', image, image.name);
    formData.append('groupId', String(groupId));
    formData.append('channelId', String(channelId));
    formData.append('caption', caption);
    return this.http.post<{
      id: number;
      groupId: number;
      channelId: number;
      senderId: number;
      senderName: string;
      type: 'image';
      content: string;
      imageUrl: string;
      caption: string;
      createdAt: string;
    }>(`${this.baseUrl}/chat/images`, formData, { headers: this.asRequesterHeader(requesterId) });
  }

  uploadProfileImage(userId: number, image: File): Observable<{ profileImageUrl: string }> {
    const formData = new FormData();
    formData.append('image', image, image.name);
    return this.http.post<{ profileImageUrl: string }>(`${this.baseUrl}/users/${userId}/profile-image`, formData, {
      headers: this.asRequesterHeader(userId),
    });
  }

  register(payload: {
    firstName: string;
    lastName: string;
    email: string;
    dateOfBirth: string;
    password: string;
  }): Observable<Omit<User, 'password'>> {
    return this.http.post<Omit<User, 'password'>>(`${this.baseUrl}/register`, payload);
  }

  getSetupStatus(): Observable<{ setupRequired: boolean }> {
    return this.http.get<{ setupRequired: boolean }>(`${this.baseUrl}/setup/status`);
  }

  createFirstSuperAdmin(payload: { name: string; email: string; dateOfBirth: string; password: string }): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/setup`, payload);
  }

  getProfile(userId: number): Observable<Omit<User, 'password'>> {
    return this.http.get<Omit<User, 'password'>>(`${this.baseUrl}/users/${userId}/profile`, { headers: this.asRequesterHeader(userId) });
  }

  updateProfile(userId: number, payload: { firstName: string; lastName: string; dateOfBirth: string; password?: string }): Observable<Omit<User, 'password'>> {
    return this.http.put<Omit<User, 'password'>>(`${this.baseUrl}/users/${userId}/profile`, payload, { headers: this.asRequesterHeader(userId) });
  }

  getGroups(): Observable<Group[]> {
    return this.http.get<Group[]>(`${this.baseUrl}/groups`);
  }

  getMyGroups(userId: number): Observable<Group[]> {
    return this.http.get<Group[]>(`${this.baseUrl}/groups/my/${userId}`, { headers: this.asRequesterHeader(userId) });
  }

  createJoinRequest(groupId: number, userId: number): Observable<AppRequest> {
    return this.http.post<AppRequest>(`${this.baseUrl}/groups/${groupId}/join-request`, {}, { headers: this.asRequesterHeader(userId) });
  }

  getUserRequests(userId: number): Observable<AppRequest[]> {
    return this.http.get<AppRequest[]>(`${this.baseUrl}/requests/user/${userId}`, { headers: this.asRequesterHeader(userId) });
  }

  getJoinRequests(groupId: number, requesterId: number): Observable<AppRequest[]> {
    return this.http.get<AppRequest[]>(`${this.baseUrl}/groups/${groupId}/join-requests`, { headers: this.asRequesterHeader(requesterId) });
  }

  approveJoinRequest(groupId: number, requestId: number, requesterId: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/groups/${groupId}/join-requests/${requestId}/approve`, {}, { headers: this.asRequesterHeader(requesterId) });
  }

  rejectJoinRequest(groupId: number, requestId: number, requesterId: number, rejectionReason: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/groups/${groupId}/join-requests/${requestId}/reject`, { rejectionReason }, { headers: this.asRequesterHeader(requesterId) });
  }

  submitGroupRequest(requesterId: number, payload: {
    proposedName: string;
    description: string;
    minimumAge: number;
    themeColor: string;
    message: string;
  }): Observable<AppRequest> {
    return this.http.post<AppRequest>(`${this.baseUrl}/requests/group`, payload, {
      headers: this.asRequesterHeader(requesterId),
    });
  }

  getAdminGroupRequests(requesterId: number): Observable<AppRequest[]> {
    return this.http.get<AppRequest[]>(`${this.baseUrl}/admin/group-requests`, {
      headers: this.asRequesterHeader(requesterId),
    });
  }

  approveGroupRequest(requestId: number, requesterId: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.baseUrl}/admin/group-requests/${requestId}/approve`,
      { requesterId },
      { headers: this.asRequesterHeader(requesterId) }
    );
  }

  rejectGroupRequest(
    requestId: number,
    requesterId: number,
    rejectionReason: string
  ): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.baseUrl}/admin/group-requests/${requestId}/reject`,
      { requesterId, rejectionReason },
      { headers: this.asRequesterHeader(requesterId) }
    );
  }

  getGroupDetails(groupId: number, requesterId: number): Observable<Group & { members?: User[]; channels: Channel[]; bannedUsers?: User[]; isGroupAdmin: boolean }> {
    return this.http.get<Group & { members?: User[]; channels: Channel[]; bannedUsers?: User[]; isGroupAdmin: boolean }>(`${this.baseUrl}/groups/${groupId}`, {
      headers: this.asRequesterHeader(requesterId),
    });
  }

  getChannels(groupId: number, requesterId: number): Observable<Channel[]> {
    return this.http.get<Channel[]>(`${this.baseUrl}/groups/${groupId}/channels`, { headers: this.asRequesterHeader(requesterId) });
  }

  getChannelDetails(groupId: number, channelId: number, requesterId: number): Observable<Channel & { groupName: string; users: (User & { isGroupAdmin: boolean })[] }> {
    return this.http.get<Channel & { groupName: string; users: (User & { isGroupAdmin: boolean })[] }>(`${this.baseUrl}/groups/${groupId}/channels/${channelId}`, { headers: this.asRequesterHeader(requesterId) });
  }

  requestChannel(
    groupId: number,
    requesterId: number,
    payload: { name: string; description: string }
  ): Observable<AppRequest> {
    return this.http.post<AppRequest>(`${this.baseUrl}/groups/${groupId}/channel-requests`, payload, {
      headers: this.asRequesterHeader(requesterId),
    });
  }

  getChannelRequests(groupId: number, requesterId: number): Observable<AppRequest[]> {
    return this.http.get<AppRequest[]>(`${this.baseUrl}/groups/${groupId}/channel-requests`, { headers: this.asRequesterHeader(requesterId) });
  }

  approveChannelRequest(groupId: number, requestId: number, requesterId: number): Observable<Channel> {
    return this.http.post<Channel>(`${this.baseUrl}/groups/${groupId}/channel-requests/${requestId}/approve`, {}, { headers: this.asRequesterHeader(requesterId) });
  }

  rejectChannelRequest(groupId: number, requestId: number, requesterId: number, rejectionReason: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/groups/${groupId}/channel-requests/${requestId}/reject`, { rejectionReason }, { headers: this.asRequesterHeader(requesterId) });
  }

  createChannelDirect(groupId: number, requesterId: number, payload: { name: string; description: string }): Observable<Channel> {
    return this.http.post<Channel>(`${this.baseUrl}/groups/${groupId}/channels`, payload, { headers: this.asRequesterHeader(requesterId) });
  }

  updateChannel(
    groupId: number,
    channelId: number,
    requesterId: number,
    payload: { name: string; description: string }
  ): Observable<Channel> {
    return this.http.put<Channel>(`${this.baseUrl}/groups/${groupId}/channels/${channelId}`, payload, {
      headers: this.asRequesterHeader(requesterId),
    });
  }

  deleteChannel(groupId: number, channelId: number, requesterId: number): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`${this.baseUrl}/groups/${groupId}/channels/${channelId}`, {
      headers: this.asRequesterHeader(requesterId),
    });
  }

  addChannelMember(groupId: number, channelId: number, userId: number, requesterId: number): Observable<Channel> {
    return this.http.post<Channel>(
      `${this.baseUrl}/groups/${groupId}/channels/${channelId}/members/${userId}`,
      {},
      { headers: this.asRequesterHeader(requesterId) }
    );
  }

  removeChannelMember(groupId: number, channelId: number, userId: number, requesterId: number): Observable<Channel> {
    return this.http.delete<Channel>(
      `${this.baseUrl}/groups/${groupId}/channels/${channelId}/members/${userId}`,
      { headers: this.asRequesterHeader(requesterId) }
    );
  }

  removeGroupMember(groupId: number, userId: number, requesterId: number): Observable<Group> {
    return this.http.delete<Group>(`${this.baseUrl}/groups/${groupId}/members/${userId}`, { headers: this.asRequesterHeader(requesterId) });
  }

  banGroupMember(groupId: number, targetUserId: number, requesterId: number, reason: string): Observable<AppRequest> {
    return this.http.post<AppRequest>(`${this.baseUrl}/groups/${groupId}/ban-requests`, { targetUserId, reason }, { headers: this.asRequesterHeader(requesterId) });
  }

  getBanRequests(groupId: number, requesterId: number): Observable<AppRequest[]> {
    return this.http.get<AppRequest[]>(`${this.baseUrl}/groups/${groupId}/ban-requests`, { headers: this.asRequesterHeader(requesterId) });
  }

  approveBanRequest(groupId: number, requestId: number, requesterId: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/groups/${groupId}/ban-requests/${requestId}/approve`, {}, { headers: this.asRequesterHeader(requesterId) });
  }

  rejectBanRequest(groupId: number, requestId: number, requesterId: number, rejectionReason: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/groups/${groupId}/ban-requests/${requestId}/reject`, { rejectionReason }, { headers: this.asRequesterHeader(requesterId) });
  }

  reportUser(groupId: number, targetUserId: number, requesterId: number, reason: string): Observable<AppRequest> {
    return this.http.post<AppRequest>(`${this.baseUrl}/groups/${groupId}/reports`, { targetUserId, reason }, { headers: this.asRequesterHeader(requesterId) });
  }

  getGroupReports(groupId: number, requesterId: number): Observable<AppRequest[]> {
    return this.http.get<AppRequest[]>(`${this.baseUrl}/groups/${groupId}/reports`, { headers: this.asRequesterHeader(requesterId) });
  }

  approveGroupReport(groupId: number, requestId: number, requesterId: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/groups/${groupId}/reports/${requestId}/approve`, {}, { headers: this.asRequesterHeader(requesterId) });
  }

  rejectGroupReport(groupId: number, requestId: number, requesterId: number, rejectionReason: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/groups/${groupId}/reports/${requestId}/reject`, { rejectionReason }, { headers: this.asRequesterHeader(requesterId) });
  }

  requestUserDeletion(groupId: number, targetUserId: number, requesterId: number, reason: string): Observable<AppRequest> {
    return this.http.post<AppRequest>(`${this.baseUrl}/groups/${groupId}/delete-user-requests`, { targetUserId, reason }, { headers: this.asRequesterHeader(requesterId) });
  }

  getUserDeletionRequests(requesterId: number): Observable<AppRequest[]> {
    return this.http.get<AppRequest[]>(`${this.baseUrl}/admin/delete-user-requests`, { headers: this.asRequesterHeader(requesterId) });
  }

  approveUserDeletion(requestId: number, requesterId: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/admin/delete-user-requests/${requestId}/approve`, {}, { headers: this.asRequesterHeader(requesterId) });
  }

  rejectUserDeletion(requestId: number, requesterId: number, rejectionReason: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/admin/delete-user-requests/${requestId}/reject`, { rejectionReason }, { headers: this.asRequesterHeader(requesterId) });
  }

  getUserReports(requesterId: number): Observable<AppRequest[]> {
    return this.http.get<AppRequest[]>(`${this.baseUrl}/admin/user-reports`, { headers: this.asRequesterHeader(requesterId) });
  }

  reviewUserReport(requestId: number, requesterId: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/admin/user-reports/${requestId}/review`, {}, { headers: this.asRequesterHeader(requesterId) });
  }

  requestGroupDeletion(groupId: number, requesterId: number, message: string): Observable<AppRequest> {
    return this.http.post<AppRequest>(`${this.baseUrl}/groups/${groupId}/delete-requests`, { message }, { headers: this.asRequesterHeader(requesterId) });
  }

  getGroupDeletionRequests(requesterId: number): Observable<AppRequest[]> {
    return this.http.get<AppRequest[]>(`${this.baseUrl}/admin/delete-group-requests`, { headers: this.asRequesterHeader(requesterId) });
  }

  approveGroupDeletion(requestId: number, requesterId: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/admin/delete-group-requests/${requestId}/approve`, {}, { headers: this.asRequesterHeader(requesterId) });
  }

  rejectGroupDeletion(requestId: number, requesterId: number, rejectionReason: string): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(`${this.baseUrl}/admin/delete-group-requests/${requestId}/reject`, { rejectionReason }, { headers: this.asRequesterHeader(requesterId) });
  }

  getAdminUsers(requesterId: number): Observable<(User & { groupIds: number[]; groupMemberships: { groupId: number; name: string; isAdmin: boolean }[]; adminGroupNames: string[]; channelIds: number[]; channelMemberships: { channelId: number; name: string; groupName: string }[]; groupBanned?: boolean })[]> {
    return this.http.get<(User & { groupIds: number[]; groupMemberships: { groupId: number; name: string; isAdmin: boolean }[]; adminGroupNames: string[]; channelIds: number[]; channelMemberships: { channelId: number; name: string; groupName: string }[]; groupBanned?: boolean })[]>(`${this.baseUrl}/admin/users`, {
      headers: this.asRequesterHeader(requesterId),
    });
  }

  getAuditLogs(requesterId: number): Observable<AuditLog[]> {
    return this.http.get<AuditLog[]>(`${this.baseUrl}/admin/audit-logs`, {
      headers: this.asRequesterHeader(requesterId),
    });
  }

  getBannedEmails(requesterId: number): Observable<string[]> {
    return this.http.get<string[]>(`${this.baseUrl}/admin/banned-emails`, { headers: this.asRequesterHeader(requesterId) });
  }

  updateGroup(
    groupId: number,
    requesterId: number,
    payload: { name: string; description: string; themeColor: string; minimumAge: number }
  ): Observable<{ message: string; removedMemberIds: number[] }> {
    return this.http.put<{ message: string; removedMemberIds: number[] }>(
      `${this.baseUrl}/groups/${groupId}`,
      { requesterId, ...payload },
      { headers: this.asRequesterHeader(requesterId) }
    );
  }

  promoteAdmin(groupId: number, targetUserId: number, requesterId: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.baseUrl}/groups/${groupId}/admins/${targetUserId}/promote`,
      { requesterId },
      { headers: this.asRequesterHeader(requesterId) }
    );
  }

  demoteAdmin(groupId: number, targetUserId: number, requesterId: number): Observable<{ message: string }> {
    return this.http.post<{ message: string }>(
      `${this.baseUrl}/groups/${groupId}/admins/${targetUserId}/demote`,
      { requesterId },
      { headers: this.asRequesterHeader(requesterId) }
    );
  }

  private asRequesterHeader(requesterId: number): HttpHeaders {
    return new HttpHeaders();
  }
}
