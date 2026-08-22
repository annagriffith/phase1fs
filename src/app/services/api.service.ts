import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { Group } from '../models/group';
import { AppRequest } from '../models/request';
import { User } from '../models/user';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly baseUrl = 'http://localhost:3000/api';

  constructor(private readonly http: HttpClient) {}

  login(email: string, password: string): Observable<Omit<User, 'password'>> {
    return this.http.post<Omit<User, 'password'>>(`${this.baseUrl}/login`, { email, password });
  }

  register(payload: {
    firstName: string;
    lastName: string;
    email: string;
    age: number;
    password: string;
  }): Observable<Omit<User, 'password'>> {
    return this.http.post<Omit<User, 'password'>>(`${this.baseUrl}/register`, payload);
  }

  getUsers(): Observable<User[]> {
    return this.http.get<User[]>(`${this.baseUrl}/users`);
  }

  getGroups(): Observable<Group[]> {
    return this.http.get<Group[]>(`${this.baseUrl}/groups`);
  }

  getMyGroups(userId: number): Observable<Group[]> {
    return this.http.get<Group[]>(`${this.baseUrl}/groups/my/${userId}`);
  }

  createJoinRequest(groupId: number, userId: number): Observable<AppRequest> {
    return this.http.post<AppRequest>(`${this.baseUrl}/groups/${groupId}/join-request`, { userId });
  }

  getUserRequests(userId: number): Observable<AppRequest[]> {
    return this.http.get<AppRequest[]>(`${this.baseUrl}/requests/user/${userId}`);
  }

  submitGroupRequest(payload: {
    requesterId: number;
    proposedName: string;
    description: string;
    minimumAge: number;
    themeColor: string;
    message: string;
  }): Observable<AppRequest> {
    return this.http.post<AppRequest>(`${this.baseUrl}/requests/group`, payload);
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

  getGroupDetails(groupId: number, requesterId: number): Observable<Group & { members: User[] }> {
    return this.http.get<Group & { members: User[] }>(`${this.baseUrl}/groups/${groupId}`, {
      headers: this.asRequesterHeader(requesterId),
    });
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
    return new HttpHeaders({ 'x-user-id': String(requesterId) });
  }
}
