import { Injectable } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';

export interface ChatMessage {
  id: number;
  groupId: number;
  channelId: number;
  senderId: number;
  senderName: string;
  senderProfileImageUrl?: string;
  type: 'text' | 'image';
  content: string;
  imageUrl?: string;
  caption?: string;
  createdAt: string;
}

export interface ChannelPresenceEvent {
  userId: number;
  userName: string;
  groupId: number;
  channelId: number;
}

export interface SocketError {
  code: string;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class SocketService {
  private readonly socketUrl = 'http://localhost:3000';
  private socket: Socket | null = null;
  private connectedUserId: number | null = null;
  private readonly historySubject = new Subject<ChatMessage[]>();
  private readonly messageSubject = new Subject<ChatMessage>();
  private readonly joinedSubject = new Subject<ChannelPresenceEvent>();
  private readonly leftSubject = new Subject<ChannelPresenceEvent>();
  private readonly errorSubject = new Subject<SocketError>();
  private readonly connectionSubject = new Subject<boolean>();

  readonly history$ = this.historySubject.asObservable();
  readonly messages$ = this.messageSubject.asObservable();
  readonly joined$ = this.joinedSubject.asObservable();
  readonly left$ = this.leftSubject.asObservable();
  readonly errors$ = this.errorSubject.asObservable();
  readonly connection$ = this.connectionSubject.asObservable();

  connect(userId: number): void {
    if (this.socket) {
      if (this.connectedUserId === userId) {
        if (!this.socket.connected) this.socket.connect();
        return;
      }
      this.disconnect();
    }

    this.socket = io(this.socketUrl, {
      autoConnect: false,
      reconnection: true,
      auth: { token: localStorage.getItem('authToken') },
    });
    this.connectedUserId = userId;
    this.registerListeners(this.socket);
    this.socket.connect();
  }

  joinChannel(groupId: number, channelId: number): Observable<{ ok: boolean; alreadyJoined?: boolean }> {
    return new Observable((subscriber) => {
      if (!this.socket) {
        subscriber.error(new Error('Chat connection is not available.'));
        return;
      }

      const emitJoin = () => {
        this.socket?.emit('join-channel', { groupId, channelId }, (response: { ok: boolean; alreadyJoined?: boolean; error?: SocketError }) => {
          if (response.ok) {
            subscriber.next(response);
            subscriber.complete();
          } else {
            subscriber.error(response.error || { message: 'Unable to join this channel.' });
          }
        });
      };

      if (this.socket.connected) {
        emitJoin();
      } else {
        this.socket.once('connect', emitJoin);
      }

      return () => this.socket?.off('connect', emitJoin);
    });
  }

  sendMessage(content: string): void {
    this.socket?.emit('send-message', { type: 'text', content });
  }

  leaveChannel(): void {
    this.socket?.emit('leave-channel');
  }

  disconnect(): void {
    this.socket?.disconnect();
    this.socket?.removeAllListeners();
    this.socket = null;
    this.connectedUserId = null;
  }

  private registerListeners(socket: Socket): void {
    socket.on('connect', () => this.connectionSubject.next(true));
    socket.on('disconnect', () => this.connectionSubject.next(false));
    socket.on('connect_error', (error: Error) => this.errorSubject.next({ code: 'CONNECTION_ERROR', message: error.message }));
    socket.on('socket-error', (error: SocketError) => this.errorSubject.next(error));
    socket.on('channel-history', (messages: ChatMessage[]) => this.historySubject.next(messages));
    socket.on('chat-message', (message: ChatMessage) => this.messageSubject.next(message));
    socket.on('user-joined', (event: ChannelPresenceEvent) => this.joinedSubject.next(event));
    socket.on('user-left', (event: ChannelPresenceEvent) => this.leftSubject.next(event));
  }
}
