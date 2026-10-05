import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { LoginPage } from './pages/login/login.page';
import { DashboardPage } from './pages/dashboard.page';
import { ProfilePage } from './pages/profile/profile.page';
import { GroupsPage } from './pages/groups/groups.page';
import { GroupOverviewPage } from './pages/group-overview/group-overview.page';
import { RequestsPage } from './pages/requests.page';
import { RequestGroupPage } from './pages/request-group.page';
import { AdminGroupRequestsPage } from './pages/admin-group-requests.page';
import { GroupAdminPage } from './pages/group-admin.page';
import { SuperAdminPage } from './pages/super-admin/super-admin.page';
import { ChatRoomPage } from './pages/chat-room/chat-room.page';
import { calculateAge } from './models/user';
import { createApiMock, configurePage, setRouteParams } from './test-helpers';

describe('LoginPage', () => {
  let fixture: ComponentFixture<LoginPage>;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let session: { setCurrentUser: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    api = createApiMock({
      login: vi.fn(() => of({ user: { id: 4, email: 'member@example.com' } })),
    }) as Record<string, ReturnType<typeof vi.fn>>;
    const dependencies = await configurePage(LoginPage, api);
    session = dependencies.session;
    router = dependencies.router;
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(LoginPage);
    fixture.detectChanges();
  });

  it('renders sign-in inputs without demo credentials', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('form.login-form')).toBeTruthy();
    expect(element.querySelector('input[type="email"]')).toBeTruthy();
    expect(element.querySelector('input[type="password"]')).toBeTruthy();
    expect(element.querySelector('button[type="submit"]')?.textContent).toContain('Sign In');
    expect(element.querySelector('.demo-credentials')).toBeNull();
  });

  it('renders API login errors', () => {
    api['login'].mockReturnValue(throwError(() => ({ error: { message: 'Account is temporarily locked.' } })));
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('#email') as HTMLInputElement).value = 'member@example.com';
    element.querySelector('#email')?.dispatchEvent(new Event('input'));
    (element.querySelector('#password') as HTMLInputElement).value = 'invalid-password';
    element.querySelector('#password')?.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    fixture.detectChanges();
    expect(element.querySelector('.alert-error')?.textContent).toContain('Account is temporarily locked.');
  });

  it('creates a session and navigates after successful sign-in', () => {
    const element = fixture.nativeElement as HTMLElement;
    (element.querySelector('#email') as HTMLInputElement).value = '  MEMBER@EXAMPLE.COM  ';
    element.querySelector('#email')?.dispatchEvent(new Event('input'));
    (element.querySelector('#password') as HTMLInputElement).value = 'correct-password';
    element.querySelector('#password')?.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    expect(api['login']).toHaveBeenCalledWith('member@example.com', 'correct-password');
    expect(session.setCurrentUser).toHaveBeenCalledWith({ id: 4, email: 'member@example.com' });
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});

describe('DashboardPage', () => {
  let fixture: ComponentFixture<DashboardPage>;

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 7, firstName: 'Ari', role: 'user' }));
    const group = { id: 3, name: 'Robotics Club', description: 'Build together', minimumAge: 13, themeColor: '#123456', memberIds: [7], adminIds: [], channelIds: [], bannedUserIds: [] };
    const api = createApiMock({
      getGroups: vi.fn(() => of([group])),
      getMyGroups: vi.fn(() => of([group])),
      getUserRequests: vi.fn(() => of([{ id: 11, type: 'joinGroup', status: 'pending', groupId: 4 }])),
    });
    await configurePage(DashboardPage, api);
    fixture = TestBed.createComponent(DashboardPage);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('renders the signed-in name, group data, and pending request navigation', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Ari');
    expect(element.textContent).toContain('Robotics Club');
    expect(element.querySelector('a[href="/requests"]')).toBeTruthy();
    expect(element.textContent).toContain('Join request');
  });
});

describe('DashboardPage role navigation', () => {
  let fixture: ComponentFixture<DashboardPage>;

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 2, firstName: 'Morgan', role: 'superAdmin' }));
    await configurePage(DashboardPage, createApiMock());
    fixture = TestBed.createComponent(DashboardPage);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('shows system administration links instead of member group sections', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('System overview');
    expect(element.querySelector('a[href="/super-admin"]')).toBeTruthy();
    expect(element.textContent).not.toContain('Your Groups');
  });
});

describe('ProfilePage', () => {
  let fixture: ComponentFixture<ProfilePage>;
  let api: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 7 }));
    const user = { id: 7, email: 'ari@example.com', firstName: 'Ari', lastName: 'Lee', dateOfBirth: '2000-06-12', role: 'user', banned: false };
    api = createApiMock({
      getProfile: vi.fn(() => of(user)),
      updateProfile: vi.fn(() => of({ ...user, firstName: 'Aria' })),
      uploadProfileImage: vi.fn(() => of({ profileImageData: 'data:image/png;base64,c21hbGw=' })),
    }) as Record<string, ReturnType<typeof vi.fn>>;
    await configurePage(ProfilePage, api);
    fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('renders the loaded account details and date of birth', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h2')?.textContent).toContain('Ari Lee');
    expect((element.querySelector('#email') as HTMLInputElement).value).toBe('ari@example.com');
    expect((element.querySelector('#dateOfBirth') as HTMLInputElement).value).toBe('2000-06-12');
    expect(element.querySelector('.profile-initial')?.textContent).toContain('A');
  });

  it('validates edited names and saves valid profile changes', () => {
    const element = fixture.nativeElement as HTMLElement;
    const firstName = element.querySelector('#firstName') as HTMLInputElement;
    firstName.value = '   ';
    firstName.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    fixture.detectChanges();
    expect(element.textContent).toContain('Enter a valid name and date of birth.');
    expect(api['updateProfile']).not.toHaveBeenCalled();

    firstName.value = 'Aria';
    firstName.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    fixture.detectChanges();
    expect(api['updateProfile']).toHaveBeenCalledWith(7, { firstName: 'Aria', lastName: 'Lee', dateOfBirth: '2000-06-12' });
    expect(element.textContent).toContain('Profile updated.');
  });

  it('reads a profile image as a data URL and displays the returned value', async () => {
    const input = fixture.nativeElement.querySelector('#profile-image') as HTMLInputElement;
    const file = new File(['small'], 'profile.png', { type: 'image/png' });
    Object.defineProperty(input, 'files', { configurable: true, value: [file] });
    input.dispatchEvent(new Event('change'));
    await vi.waitFor(() => expect(api['uploadProfileImage']).toHaveBeenCalled());
    fixture.detectChanges();

    expect(api['uploadProfileImage']).toHaveBeenCalledWith(7, expect.stringMatching(/^data:image\/png;base64,/));
    expect((fixture.nativeElement as HTMLElement).querySelector<HTMLImageElement>('img.profile-initial')?.src).toContain('data:image/png;base64,c21hbGw=');
  });
});

describe('GroupsPage', () => {
  let fixture: ComponentFixture<GroupsPage>;
  let api: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 7, dateOfBirth: '1990-01-01' }));
    const groups = [
      { id: 3, name: 'Robotics Club', description: 'Build projects', minimumAge: 13, themeColor: '#123456', memberIds: [7], adminIds: [], channelIds: [], bannedUserIds: [] },
      { id: 4, name: 'Book Circle', description: 'Read together', minimumAge: 16, themeColor: '#654321', memberIds: [], adminIds: [], channelIds: [], bannedUserIds: [] },
    ];
    api = createApiMock({
      getGroups: vi.fn(() => of(groups)),
      getUserRequests: vi.fn(() => of([])),
      getChannels: vi.fn(() => of([])),
      createJoinRequest: vi.fn(() => of({ id: 15 })),
    }) as Record<string, ReturnType<typeof vi.fn>>;
    await configurePage(GroupsPage, api);
    fixture = TestBed.createComponent(GroupsPage);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('renders available groups without hiding membership actions', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Robotics Club');
    expect(element.textContent).toContain('Book Circle');
    expect(element.querySelector('[aria-label="Search groups"]')).toBeNull();
    const bookGroup = [...element.querySelectorAll('.group-card')].find((card) => card.textContent?.includes('Book Circle'));
    expect(bookGroup?.textContent).toContain('Request to Join');
  });

  it('submits a join request and changes the rendered group state', () => {
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.group-card button.btn-primary')!.click();
    fixture.detectChanges();
    expect(api['createJoinRequest']).toHaveBeenCalledWith(4, 7);
    expect(element.textContent).toContain('Join request submitted.');
    expect(element.textContent).toContain('Pending');
  });
});

describe('GroupOverviewPage', () => {
  let fixture: ComponentFixture<GroupOverviewPage>;
  let api: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 7 }));
    const group = {
      id: 5, name: 'Film Club', description: 'Weekly screenings', minimumAge: 16, themeColor: '#123456',
      memberIds: [7], adminIds: [], channelIds: [9], bannedUserIds: [], isGroupAdmin: false,
      channels: [{ id: 9, groupId: 5, name: 'Announcements', description: 'Updates', memberIds: [7] }],
      members: [
        { id: 7, firstName: 'Ari', lastName: 'Lee', isGroupAdmin: false },
        { id: 8, firstName: 'Sam', lastName: 'Rao', isGroupAdmin: false },
      ],
    };
    api = createApiMock({
      getGroupDetails: vi.fn(() => of(group)),
      getUserRequests: vi.fn(() => of([])),
      reportUser: vi.fn(() => of({ id: 44, type: 'userReport', status: 'pending' })),
    }) as Record<string, ReturnType<typeof vi.fn>>;
    await configurePage(GroupOverviewPage, api);
    fixture = TestBed.createComponent(GroupOverviewPage);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('renders group details, channels, and member channel actions', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Film Club');
    expect(element.textContent).toContain('Announcements');
    expect(element.querySelector('.overview-actions button')?.textContent).toContain('Propose Channel');
  });

  it('opens the channel proposal dialog and validates the required fields', () => {
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.overview-actions button')!.click();
    fixture.detectChanges();
    expect(element.querySelector('[role="dialog"] h2')?.textContent).toContain('Propose Channel');
    element.querySelector<HTMLButtonElement>('.proposal-actions .btn-primary')!.click();
    fixture.detectChanges();
    expect(element.textContent).toContain('Channel name and description are required.');
  });

  it('refreshes and displays the pending report after submission without reload', () => {
    fixture.componentInstance.groupId = 5;
    api['getUserRequests'].mockReturnValue(of([
      { id: 44, type: 'userReport', status: 'pending', groupId: 5, requesterId: 7, targetUserId: 8, reason: 'Repeated spam' },
    ]));
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.member-row button')!.click();
    fixture.detectChanges();
    const reason = element.querySelector<HTMLTextAreaElement>('#report-reason')!;
    reason.value = 'Repeated spam';
    reason.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('.proposal-actions .btn-primary')!.click();
    fixture.detectChanges();

    expect(api['reportUser']).toHaveBeenCalledWith(5, 8, 7, 'Repeated spam');
    expect(api['getGroupDetails']).toHaveBeenCalledTimes(2);
    expect(api['getUserRequests']).toHaveBeenCalledTimes(2);
    expect(element.textContent).toContain('Report submitted for Group Admin review.');
    expect(element.textContent).toContain('Your Pending Reports');
    expect(element.textContent).toContain('Repeated spam');
    expect(element.querySelector('[role="dialog"]')).toBeNull();
  });
});

describe('RequestsPage', () => {
  let fixture: ComponentFixture<RequestsPage>;

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 7 }));
    const requests = [
      { id: 1, type: 'joinGroup', status: 'pending', groupId: 3, createdAt: '2025-01-01T00:00:00.000Z' },
      { id: 2, type: 'createGroup', status: 'approved', proposedName: 'Music Circle', createdAt: '2025-01-02T00:00:00.000Z' },
    ];
    const groups = [{ id: 3, name: 'Robotics Club', description: '', minimumAge: 13, themeColor: '#123456', memberIds: [], adminIds: [], channelIds: [], bannedUserIds: [] }];
    const api = createApiMock({ getUserRequests: vi.fn(() => of(requests)), getGroups: vi.fn(() => of(groups)) });
    await configurePage(RequestsPage, api);
    fixture = TestBed.createComponent(RequestsPage);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('renders the full request history with status summaries', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Robotics Club');
    expect(element.textContent).toContain('Music Circle');
    expect(element.textContent).toContain('Join group request');
    expect(element.querySelector('.request-summary')?.textContent).toContain('2');
  });
});

describe('RequestGroupPage', () => {
  let fixture: ComponentFixture<RequestGroupPage>;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  let router: Router;

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 7, firstName: 'Ari' }));
    api = createApiMock({ submitGroupRequest: vi.fn(() => of({ id: 44 })) }) as Record<string, ReturnType<typeof vi.fn>>;
    const dependencies = await configurePage(RequestGroupPage, api);
    router = dependencies.router;
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(RequestGroupPage);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('renders required request controls and submits valid group details', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('#group-name')).toBeTruthy();
    expect(element.querySelector('#group-description')).toBeTruthy();
    expect(element.querySelector('#minimum-age')).toBeTruthy();
    (element.querySelector('#group-name') as HTMLInputElement).value = '  Board Games  ';
    element.querySelector('#group-name')?.dispatchEvent(new Event('input'));
    (element.querySelector('#group-description') as HTMLTextAreaElement).value = 'Play together';
    element.querySelector('#group-description')?.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();

    expect(api['submitGroupRequest']).toHaveBeenCalledWith(7, {
      proposedName: 'Board Games', description: 'Play together', minimumAge: 18, themeColor: '#2563eb', message: '',
    });
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});

describe('AdminGroupRequestsPage', () => {
  let fixture: ComponentFixture<AdminGroupRequestsPage>;
  let api: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 2 }));
    api = createApiMock({
      getAdminGroupRequests: vi.fn(() => of([{ id: 18, proposedName: 'Garden Club', description: 'Grow together', minimumAge: 13, themeColor: '#123456', requesterId: 7, status: 'pending', createdAt: '2025-01-01T00:00:00.000Z' }])),
      approveGroupRequest: vi.fn(() => of({ message: 'Request approved.' })),
    }) as Record<string, ReturnType<typeof vi.fn>>;
    await configurePage(AdminGroupRequestsPage, api);
    fixture = TestBed.createComponent(AdminGroupRequestsPage);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('shows pending proposal details and calls the approval action', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Garden Club');
    expect(element.textContent).toContain('Grow together');
    element.querySelector<HTMLButtonElement>('.request-card button')!.click();
    fixture.detectChanges();
    expect(api['approveGroupRequest']).toHaveBeenCalledWith(18, 2);
    expect(api['getAdminGroupRequests']).toHaveBeenCalledTimes(2);
    expect(element.textContent).toContain('Garden Club');
  });

  it('requires a reason before rejecting a group proposal', () => {
    const element = fixture.nativeElement as HTMLElement;
    element.querySelectorAll<HTMLButtonElement>('.request-card button')[1].click();
    fixture.detectChanges();
    expect(element.textContent).toContain('Enter a rejection reason between 1 and 500 characters.');
  });
});

describe('GroupAdminPage', () => {
  let fixture: ComponentFixture<GroupAdminPage>;
  let api: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 7 }));
    const group = {
      id: 5, name: 'Film Club', description: 'Weekly screenings', minimumAge: 16, themeColor: '#123456',
      memberIds: [7, 8], adminIds: [7], channelIds: [9], bannedUserIds: [],
      members: [
        { id: 7, firstName: 'Ari', lastName: 'Lee', email: 'ari@example.com', role: 'groupAdmin', isGroupAdmin: true },
        { id: 8, firstName: 'Sam', lastName: 'Rao', email: 'sam@example.com', role: 'user', isGroupAdmin: false },
      ],
      channels: [{ id: 9, groupId: 5, name: 'Announcements', description: 'News', memberIds: [7] }],
    };
    api = createApiMock({
      getGroupDetails: vi.fn(() => of(group)),
      getJoinRequests: vi.fn(() => of([{ id: 20, requesterId: 10, type: 'joinGroup', status: 'pending' }])),
      getChannelRequests: vi.fn(() => of([])),
      getGroupReports: vi.fn(() => of([])),
      getBanRequests: vi.fn(() => of([])),
      promoteAdmin: vi.fn(() => of({ message: 'Member promoted.' })),
      createChannelDirect: vi.fn(() => of({ id: 12 })),
      approveJoinRequest: vi.fn(() => of({ message: 'Request approved.' })),
      reportUser: vi.fn(() => of({ id: 21, type: 'userReport', status: 'pending' })),
    }) as Record<string, ReturnType<typeof vi.fn>>;
    await configurePage(GroupAdminPage, api);
    setRouteParams({ groupId: '5' });
    fixture = TestBed.createComponent(GroupAdminPage);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('renders members, join requests, and channel management controls', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Sam Rao');
    expect(element.textContent).toContain('Join Requests');
    expect(element.textContent).toContain('Channels');
    expect(element.querySelector('[aria-label="New channel name"]')).toBeTruthy();
    expect(element.textContent).toContain('Announcements');
  });

  it('promotes a member and creates a channel from the admin controls', () => {
    const element = fixture.nativeElement as HTMLElement;
    const promoteButton = Array.from(element.querySelectorAll('button')).find((button) => button.textContent?.includes('Promote to Admin'))!;
    promoteButton.click();
    expect(api['promoteAdmin']).toHaveBeenCalledWith(5, 8, 7);

    const name = element.querySelector<HTMLInputElement>('[aria-label="New channel name"]')!;
    const description = element.querySelector<HTMLInputElement>('[aria-label="New channel description"]')!;
    name.value = 'Events';
    name.dispatchEvent(new Event('input'));
    description.value = 'Event notices';
    description.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('.channel-form button')!.click();
    expect(api['createChannelDirect']).toHaveBeenCalledWith(5, 7, { name: 'Events', description: 'Event notices' });
  });

  it('refreshes pending reports after a successful report submission', () => {
    const report = { id: 21, type: 'userReport', status: 'pending', requesterId: 7, targetUserId: 8, reason: 'New pending report' };
    api['getGroupReports'].mockReturnValueOnce(of([report]));
    const element = fixture.nativeElement as HTMLElement;
    const reportButton = Array.from(element.querySelectorAll<HTMLButtonElement>('.member-row button'))
      .find((button) => button.textContent?.includes('Report User'))!;
    reportButton.click();
    fixture.detectChanges();
    const reason = element.querySelector<HTMLTextAreaElement>('[role="dialog"] textarea')!;
    reason.value = 'New pending report';
    reason.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('[role="dialog"] button:last-child')!.click();
    fixture.detectChanges();

    expect(api['reportUser']).toHaveBeenCalledWith(5, 8, 7, 'New pending report');
    expect(api['getGroupReports']).toHaveBeenCalledTimes(2);
    expect(element.textContent).toContain('New pending report');
  });
});

describe('SuperAdminPage', () => {
  let fixture: ComponentFixture<SuperAdminPage>;
  let api: Record<string, ReturnType<typeof vi.fn>>;

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 2, role: 'superAdmin' }));
    const user = {
      id: 7, email: 'ari@example.com', firstName: 'Ari', lastName: 'Lee', role: 'user', banned: false,
      age: 26, groupIds: [5], groupMemberships: [{ groupId: 5, name: 'Film Club', isAdmin: false }],
      adminGroupNames: [], channelIds: [9], channelMemberships: [{ channelId: 9, name: 'Announcements', groupName: 'Film Club' }],
    };
    api = createApiMock({
      getAdminUsers: vi.fn(() => of([user])),
      getBannedEmails: vi.fn(() => of(['blocked@example.com'])),
      getAuditLogs: vi.fn(() => of([{ id: 1, action: 'USER_CREATED', actorUserId: 2, targetType: 'user', targetId: 7, details: {}, createdAt: '2025-01-01T00:00:00.000Z' }])),
      getGroupDeletionRequests: vi.fn(() => of([])),
      getUserDeletionRequests: vi.fn(() => of([])),
      getUserReports: vi.fn(() => of([{ id: 30, type: 'userReport', status: 'pending', reportedUserName: 'Sam Rao', reportedByName: 'Ari Lee', groupName: 'Film Club', reason: 'Repeated spam', createdAt: '2025-01-01T00:00:00.000Z' }])),
      reviewUserReport: vi.fn(() => of({ message: 'Report reviewed.' })),
    }) as Record<string, ReturnType<typeof vi.fn>>;
    await configurePage(SuperAdminPage, api);
    fixture = TestBed.createComponent(SuperAdminPage);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  it('renders system summaries, user data, audit events, and pending reports', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Super Admin');
    expect(element.textContent).toContain('USER_CREATED');
    expect(element.textContent).toContain('Sam Rao');
    expect(element.textContent).toContain('blocked@example.com');
  });

  it('opens user details and marks a report reviewed', () => {
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('.user-row:not(.heading) button')!.click();
    fixture.detectChanges();
    expect(element.querySelector('[role="dialog"]')?.textContent).toContain('Film Club');
    expect(element.querySelector('[role="dialog"]')?.textContent).toContain('Announcements');
    element.querySelector<HTMLButtonElement>('.deletion-panel button')!.click();
    fixture.detectChanges();
    expect(api['reviewUserReport']).toHaveBeenCalledWith(30, 2);
    expect(element.textContent).not.toContain('Repeated spam');
  });

  it('displays age from date of birth when stored age is missing', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-05T12:00:00'));
    fixture.componentInstance.selectUser({
      id: 8, email: 'sam@example.com', password: 'unused', firstName: 'Sam', lastName: 'Rao', dateOfBirth: '2000-10-06',
      role: 'user', banned: false, groupIds: [], groupMemberships: [], adminGroupNames: [], channelIds: [], channelMemberships: [],
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]')?.textContent).toContain('Age 25');
    expect(calculateAge('2000-10-06', new Date('2026-10-06T12:00:00'))).toBe(26);
  });
});

describe('ChatRoomPage', () => {
  let fixture: ComponentFixture<ChatRoomPage>;
  let socket: { history$: { next(value: unknown): void }; members$: { next(value: unknown): void }; sendMessage: ReturnType<typeof vi.fn>; joinChannel: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    localStorage.setItem('currentUser', JSON.stringify({ id: 7 }));
    window.history.replaceState({}, '', '/chat-room/5/9');
    const api = createApiMock({
      getChannelDetails: vi.fn(() => of({
        id: 9, groupId: 5, name: 'announcements', description: 'News', memberIds: [7], groupName: 'Film Club', themeColor: '#123456',
        users: [{ id: 7, firstName: 'Ari', isGroupAdmin: true }, { id: 8, firstName: 'Rae', isGroupAdmin: false }],
      })),
    });
    const dependencies = await configurePage(ChatRoomPage, api);
    socket = dependencies.socket as unknown as typeof socket;
    fixture = TestBed.createComponent(ChatRoomPage);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
  });

  it('renders channel members and socket history including image messages', () => {
    socket.members$.next({ groupId: 5, channelId: 9, userIds: [7] });
    socket.history$.next([
      {
        id: 1, groupId: 5, channelId: 9, senderId: 7, senderName: 'Ari',
        type: 'image', content: 'data:image/png;base64,ZHJhd2luZw==', caption: 'Sketch', createdAt: '2025-01-01T00:00:00.000Z',
      },
    ]);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Film Club');
    expect(element.textContent).toContain('Ari (Group Admin)');
    expect(element.textContent).not.toContain('Rae');
    expect(element.querySelector('.members-heading span')?.textContent).toContain('1');
    expect(element.querySelector('.chat-image')?.getAttribute('src')).toContain('data:image/png;base64,ZHJhd2luZw==');
    expect(element.textContent).toContain('Sketch');
    expect(socket.joinChannel).toHaveBeenCalledWith(5, 9);
  });

  it('sends a typed message through the socket service', () => {
    const element = fixture.nativeElement as HTMLElement;
    const input = element.querySelector<HTMLInputElement>('input[name="message"]')!;
    input.value = '  Hello channel  ';
    input.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('.composer button[type="submit"]')!.click();
    fixture.detectChanges();
    expect(socket.sendMessage).toHaveBeenCalledWith('Hello channel');
    expect(fixture.componentInstance.draftMessage).toBe('');
  });
});
