import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, ElementRef, OnDestroy, OnInit, signal, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { AuthenticatedShellComponent } from '../../authenticated-shell.component';
import { ChatMessage, SocketService } from '../../services/socket.service';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-chat-room-page',
  standalone: true,
  template: `
    <app-authenticated-shell>
    <main class="chat-shell" [style.--theme-color]="themeColor()">
      <div class="chat-workspace">
        <section class="room">
          <header class="room-heading"><div><span class="room-eyebrow">LIVE CHANNEL</span><h1>{{ groupName() }}</h1><p># {{ channelName() }}</p></div><span class="connection-dot" [class.connection-dot-offline]="!channelJoined()" [attr.aria-label]="channelJoined() ? 'Channel connected' : 'Joining channel'"></span></header>
          <div class="messages" #messagesContainer>
            <div *ngIf="messages().length === 0" class="empty-chat"><strong>No messages yet</strong><span>Start the conversation with your channel.</span></div>
            <p *ngFor="let message of messages()" [class.notification]="message.kind === 'notification'">
              <ng-container *ngIf="message.kind === 'message'; else notificationMessage">
                <img *ngIf="message.senderProfileImageUrl" class="message-avatar" [src]="imageUrl(message.senderProfileImageUrl)" [alt]="message.senderName + ' profile image'" />
                <span *ngIf="!message.senderProfileImageUrl" class="message-avatar-fallback">{{ message.senderName?.charAt(0) }}</span>
                <b>{{ message.senderName }}</b><span *ngIf="message.isAdmin" class="admin-badge">Group Admin</span>
                <small class="message-time">{{ message.createdAt | date:'shortTime' }}</small>
                <ng-container *ngIf="message.type === 'image'; else textContent">
                  <img *ngIf="!message.imageFailed" class="chat-image" [src]="imageUrl(message.imageUrl || message.content)" [alt]="message.caption || 'Shared image'" (error)="markImageFailed(message)" />
                  <span *ngIf="message.imageFailed" class="image-fallback">Image unavailable</span>
                  <span *ngIf="message.caption" class="image-caption">{{ message.caption }}</span>
                </ng-container>
                <ng-template #textContent><br />{{ message.content }}</ng-template>
              </ng-container>
              <ng-template #notificationMessage>{{ message.content }}</ng-template>
            </p>
          </div>
          <p *ngIf="typingUsers().length" class="typing-indicator">{{ typingUsers().join(', ') }} {{ typingUsers().length === 1 ? 'is' : 'are' }} typing...</p>
          <p *ngIf="errorMessage()" class="chat-error">{{ errorMessage() }}</p>
          <div *ngIf="selectedImage" class="attachment-preview">
            <img *ngIf="imagePreviewUrl" [src]="imagePreviewUrl" alt="Selected image preview" />
            <span>{{ selectedImage.name }}</span>
            <button type="button" (click)="clearSelectedImage()">Remove</button>
          </div>
          <form class="composer" (ngSubmit)="sendMessage()">
            <label class="attach-button" [class.attach-disabled]="!channelJoined()">Attach image<input type="file" accept="image/jpeg,image/png,image/gif,image/webp" [disabled]="!channelJoined()" (change)="selectImage($event)" /></label>
            <input name="message" [(ngModel)]="draftMessage" (ngModelChange)="onDraftMessageChange($event)" maxlength="1000" [disabled]="!channelJoined()" [placeholder]="channelJoined() ? (selectedImage ? 'Optional image caption...' : 'Type a message...') : 'Connecting to channel...'" />
            <button type="submit" [disabled]="!channelJoined()">Send</button>
          </form>
        </section>
        <aside class="members"><div class="members-heading"><h2>People here</h2><span>{{ users().length }}</span></div><p *ngFor="let user of users()"><span class="member-presence"></span>{{ user.firstName }} {{ user.isGroupAdmin ? '(Group Admin)' : '' }}</p><small>Live channel members</small></aside>
      </div>
    </main>
    </app-authenticated-shell>
  `,
  imports: [CommonModule, FormsModule, AuthenticatedShellComponent],
  styles: [`
    .chat-shell {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      background: var(--bg-light);
      color: var(--dark);
    }

    .topbar {
      height: var(--header-height);
      background: var(--bg-white);
      border-bottom: 1px solid var(--grey-lighter);
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 var(--content-padding);
    }

    .wordmark {
      font-weight: 600;
      font-size: 16px;
      color: var(--dark);
      text-decoration: none;
    }

    .chat-workspace {
      display: grid;
      grid-template-columns: minmax(0, 1fr) 260px;
      flex: 1;
      gap: 1px;
      background: var(--grey-lighter);
    }

    .sidebar {
      background: var(--bg-white);
      border-right: 1px solid var(--grey-lighter);
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      overflow-y: auto;
    }

    .sidebar a {
      padding: 8px 12px;
      border-radius: var(--radius-md);
      color: var(--charcoal);
      text-decoration: none;
      font-size: 14px;
      transition: background 160ms;
    }

    .sidebar a:hover,
    .sidebar a.active {
      background: var(--orange-soft);
      color: var(--primary-orange);
    }

    .room {
      display: flex;
      flex-direction: column;
      background: var(--bg-white);
      padding: 0;
    }

    .room-heading {
      padding: 16px 20px;
      border-bottom: 1px solid var(--grey-lighter);
      border-top: 4px solid var(--theme-color);
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .room-eyebrow { display: block; color: var(--primary-orange); font-size: 10px; font-weight: 700; letter-spacing: .12em; }
    .connection-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--success); box-shadow: 0 0 0 4px var(--success-light); }
    .connection-dot-offline { background: var(--grey); box-shadow: 0 0 0 4px var(--bg-light); }

    .room-heading h1 {
      font-size: 18px;
      font-weight: 600;
      margin: 0 0 4px 0;
      color: var(--theme-color);
    }

    .room-heading p {
      font-size: 13px;
      color: var(--grey);
      margin: 0;
    }

    .messages {
      flex: 1;
      overflow-y: auto;
      padding: 16px 20px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-height: 280px;
    }

    .empty-chat { display: flex; flex: 1; min-height: 220px; align-items: center; justify-content: center; flex-direction: column; gap: 4px; color: var(--ink-soft); text-align: center; }
    .empty-chat span { font-size: 12px; color: var(--grey); }

    .messages p {
      font-size: 14px;
      margin: 0;
      line-height: 1.4;
      overflow-wrap: anywhere;
    }

    .message-time { margin-left: 8px; color: var(--grey); font-size: 11px; }
    .message-avatar, .message-avatar-fallback { width: 24px; height: 24px; display: inline-flex; vertical-align: middle; align-items: center; justify-content: center; margin-right: 7px; border-radius: 50%; object-fit: cover; background: var(--orange-soft); color: var(--primary-orange); font-size: 11px; font-weight: 700; }

    .chat-error { margin: 0; padding: 8px 20px; color: #7F1D1D; background: var(--danger-light); font-size: 12px; }
    .typing-indicator { margin: 0; padding: 4px 20px; color: var(--grey); font-size: 12px; font-style: italic; }

    .chat-image { display: block; max-width: min(100%, 420px); max-height: 320px; margin-top: 6px; border-radius: 8px; object-fit: contain; }
    .image-caption, .image-fallback { display: block; margin-top: 4px; color: var(--grey); font-size: 12px; }
    .attachment-preview { display: flex; align-items: center; gap: 8px; padding: 8px 20px; border-top: 1px solid var(--grey-lighter); font-size: 12px; }
    .attachment-preview img { width: 42px; height: 42px; object-fit: cover; border-radius: 6px; }
    .attachment-preview button, .attach-button { border: 0; color: var(--primary-orange); background: transparent; cursor: pointer; font: inherit; }
    .attach-button.attach-disabled { color: var(--grey); cursor: not-allowed; }
    .attach-button input { display: none; }

    .notification {
      color: var(--grey);
      font-style: italic;
      font-size: 13px;
    }

    .admin-badge {
      display: inline-block;
      border: 1px solid var(--primary-orange);
      color: var(--primary-orange);
      padding: 2px 6px;
      font-size: 11px;
      border-radius: var(--radius-sm);
      margin-left: 8px;
    }

    .composer {
      display: flex;
      gap: 12px;
      padding: 16px 20px;
      border-top: 1px solid var(--grey-lighter);
      background: var(--bg-white);
    }

    .composer input {
      flex: 1;
      padding: 10px 12px;
      border: 1px solid var(--grey-lighter);
      border-radius: var(--radius-md);
      font-size: 14px;
      height: 40px;
    }

    .composer input:focus {
      outline: none;
      border-color: var(--primary-orange);
      box-shadow: 0 0 0 3px rgba(249, 115, 22, 0.1);
    }

    .composer button {
      background: var(--primary-orange);
      color: white;
      border: none;
      border-radius: var(--radius-md);
      padding: 10px 16px;
      font-size: 14px;
      cursor: pointer;
      height: 40px;
      white-space: nowrap;
    }

    .composer button:hover {
      background: #EA580C;
    }

    .members {
      background: var(--bg-white);
      border-left: 1px solid var(--grey-lighter);
      padding: 16px;
      overflow-y: auto;
    }

    .members h2 {
      margin: 0 0 12px 0;
      font-size: 14px;
      font-weight: 600;
    }

    .members-heading { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14px; }
    .members-heading h2 { margin: 0; }
    .members-heading span { min-width: 24px; padding: 2px 7px; border-radius: 12px; background: var(--orange-soft); color: var(--primary-orange); text-align: center; font-size: 11px; font-weight: 700; }

    .members p {
      font-size: 13px;
      margin: 0 0 8px 0;
      display: flex;
      align-items: center;
      gap: 7px;
    }

    .member-presence { width: 7px; height: 7px; border-radius: 50%; background: var(--success); }

    .members small {
      display: block;
      margin-top: 16px;
      font-size: 12px;
      color: var(--grey);
    }

    @media (max-width: 1024px) {
      .chat-workspace {
        grid-template-columns: minmax(0, 1fr) 220px;
      }
    }

    @media (max-width: 768px) {
      .chat-workspace {
        grid-template-columns: 1fr;
      }

      .sidebar {
        display: none;
      }

      .members {
        border-left: none;
        border-top: 1px solid var(--grey-lighter);
        order: 3;
      }
      .room-heading { padding: 14px 16px; }
      .composer { padding: 12px; gap: 8px; }
      .composer .attach-button { font-size: 0; padding: 0 8px; }
      .composer .attach-button::before { content: '+'; font-size: 22px; font-weight: 700; }
    }
  `],
})
export class ChatRoomPage implements OnInit, OnDestroy {
  groupName = signal('Loading group...');
  channelName = signal('Loading channel...');
  themeColor = signal('#F97316');
  users = signal<{ id: number; firstName: string; isGroupAdmin: boolean; profileImageUrl?: string }[]>([]);
  typingUsers = signal<string[]>([]);
  messages = signal<{ kind: 'message' | 'notification'; senderName?: string; senderProfileImageUrl?: string; content: string; createdAt?: string; isAdmin?: boolean; type?: 'text' | 'image'; imageUrl?: string; caption?: string; imageFailed?: boolean }[]>([]);
  errorMessage = signal('');
  channelJoined = signal(false);
  draftMessage = '';
  private readonly subscriptions = new Subscription();
  private currentGroupId = 0;
  private currentChannelId = 0;
  private currentUserId = 0;
  selectedImage: File | null = null;
  imagePreviewUrl: string | null = null;
  private typingTimeout: ReturnType<typeof setTimeout> | null = null;
  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLElement>;

  constructor(
    private readonly api: ApiService,
    private readonly route: ActivatedRoute,
    private readonly socketService: SocketService,
    private readonly cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.subscriptions.add(this.socketService.history$.subscribe((messages) => {
      this.messages.set(messages.map((message) => this.toMessageEntry(message)));
      this.errorMessage.set('');
      this.cdr.detectChanges();
      this.scrollToBottom();
    }));
    this.subscriptions.add(this.socketService.messages$.subscribe((message) => {
      if (!this.isCurrentChannel(message)) return;
      this.messages.update((current) => [...current, this.toMessageEntry(message)]);
      this.cdr.detectChanges();
      this.scrollToBottom();
    }));
    this.subscriptions.add(this.socketService.joined$.subscribe((event) => {
      if (event.groupId === this.currentGroupId && event.channelId === this.currentChannelId) {
        this.messages.update((current) => [...current, { kind: 'notification', content: `${event.userName} joined the channel` }]);
        this.cdr.detectChanges();
      }
    }));
    this.subscriptions.add(this.socketService.left$.subscribe((event) => {
      if (event.groupId === this.currentGroupId && event.channelId === this.currentChannelId) {
        this.typingUsers.update((users) => users.filter((userName) => userName !== event.userName));
        this.messages.update((current) => [...current, { kind: 'notification', content: `${event.userName} left the channel` }]);
        this.cdr.detectChanges();
      }
    }));
    this.subscriptions.add(this.socketService.typing$.subscribe((event) => {
      if (event.groupId !== this.currentGroupId || event.channelId !== this.currentChannelId) return;
      this.typingUsers.update((users) => event.isTyping
        ? [...new Set([...users, event.userName])]
        : users.filter((userName) => userName !== event.userName));
      this.cdr.detectChanges();
    }));
    this.subscriptions.add(this.socketService.errors$.subscribe((error) => {
      this.errorMessage.set(error.message);
      this.cdr.detectChanges();
    }));
    this.subscriptions.add(this.route.paramMap.subscribe((params) => {
      const pathParts = window.location.pathname.split('/');
      const groupId = Number(params.get('groupId') || pathParts[2]);
      const channelId = Number(params.get('channelId') || pathParts[3]);
      const storedUser = localStorage.getItem('currentUser');
      const requesterId = storedUser ? Number((JSON.parse(storedUser) as { id: number }).id) : 0;
      if (!groupId || !channelId || !requesterId) return;
      this.currentGroupId = groupId;
      this.currentChannelId = channelId;
      this.currentUserId = requesterId;
      this.channelJoined.set(false);
      this.messages.set([]);
      this.typingUsers.set([]);
      this.errorMessage.set('');
      this.api.getChannelDetails(groupId, channelId, requesterId).subscribe({
        next: (channel) => {
          this.groupName.set(channel.groupName);
          this.channelName.set(channel.name);
          this.themeColor.set(channel.themeColor || '#F97316');
          this.users.set(channel.users);
          this.socketService.connect(requesterId);
          this.subscriptions.add(this.socketService.joinChannel(groupId, channelId).subscribe({
            next: () => {
              this.channelJoined.set(true);
              this.errorMessage.set('');
              this.cdr.detectChanges();
            },
            error: (error: { message?: string }) => {
              this.channelJoined.set(false);
              this.errorMessage.set(error?.message || 'Unable to join this channel.');
              this.cdr.detectChanges();
            },
          }));
        },
        error: (error) => {
          this.groupName.set('This group is unavailable');
          this.channelName.set('Access denied');
          this.users.set([]);
          this.errorMessage.set(error?.error?.message || 'Unable to load this channel.');
        },
      });
    }));
  }

  sendMessage(): void {
    const text = this.draftMessage.trim();
    const storedUser = localStorage.getItem('currentUser');
    if (!storedUser || !this.currentUserId || !this.channelJoined()) return;
    this.clearTypingStatus();
    if (this.selectedImage) {
      this.api.uploadChatImage(this.currentGroupId, this.currentChannelId, this.currentUserId, this.selectedImage, text).subscribe({
        next: () => { this.clearSelectedImage(); this.draftMessage = ''; this.errorMessage.set(''); },
        error: (error) => this.errorMessage.set(error?.error?.message || 'Image upload failed.'),
      });
      return;
    }
    if (!text || text.length > 1000) {
      if (text.length > 1000) this.errorMessage.set('Messages must be 1000 characters or fewer.');
      return;
    }
    this.socketService.sendMessage(text);
    this.draftMessage = '';
  }

  ngOnDestroy(): void {
    this.clearTypingStatus();
    this.socketService.leaveChannel();
    this.socketService.disconnect();
    this.subscriptions.unsubscribe();
    this.clearSelectedImage();
  }

  onDraftMessageChange(value: string): void {
    this.draftMessage = value;
    if (!this.channelJoined()) return;
    this.socketService.setTyping(!!value.trim());
    if (this.typingTimeout) clearTimeout(this.typingTimeout);
    if (value.trim()) this.typingTimeout = setTimeout(() => this.clearTypingStatus(), 1200);
  }

  private clearTypingStatus(): void {
    if (this.typingTimeout) clearTimeout(this.typingTimeout);
    this.typingTimeout = null;
    if (this.channelJoined()) this.socketService.setTyping(false);
  }

  selectImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const acceptedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!acceptedTypes.includes(file.type)) {
      this.errorMessage.set('Only JPEG, PNG, GIF and WebP images are supported.');
      input.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.errorMessage.set('Image must be smaller than 5 MB.');
      input.value = '';
      return;
    }
    this.clearSelectedImage();
    this.selectedImage = file;
    this.imagePreviewUrl = URL.createObjectURL(file);
    this.errorMessage.set('');
  }

  clearSelectedImage(): void {
    if (this.imagePreviewUrl) URL.revokeObjectURL(this.imagePreviewUrl);
    this.selectedImage = null;
    this.imagePreviewUrl = null;
  }

  imageUrl(url: string): string {
    if (url.startsWith('http')) return url;
    const apiPort = typeof window !== 'undefined' && window.location.port === '4201' ? 3100 : 3000;
    return `http://localhost:${apiPort}${url}`;
  }

  markImageFailed(message: { imageFailed?: boolean }): void {
    message.imageFailed = true;
  }

  private isCurrentChannel(message?: ChatMessage): boolean {
    return !!message && message.groupId === this.currentGroupId && message.channelId === this.currentChannelId;
  }

  private toMessageEntry(message: ChatMessage): { kind: 'message'; senderName: string; senderProfileImageUrl?: string; content: string; createdAt: string; isAdmin: boolean; type: 'text' | 'image'; imageUrl?: string; caption?: string } {
    return {
      kind: 'message',
      senderName: message.senderName,
      senderProfileImageUrl: message.senderProfileImageUrl,
      content: message.content,
      createdAt: message.createdAt,
      isAdmin: this.users().some((user) => user.id === message.senderId && user.isGroupAdmin),
      type: message.type,
      imageUrl: message.imageUrl,
      caption: message.caption,
    };
  }

  private scrollToBottom(): void {
    setTimeout(() => {
      const element = this.messagesContainer?.nativeElement;
      if (element) element.scrollTop = element.scrollHeight;
    });
  }
}

