import { Routes } from '@angular/router';
import { LoginPage } from './pages/login/login.page';
import { SetupPage } from './pages/setup/setup.page';
import { RegisterPage } from './pages/register/register.page';
import { DashboardPage } from './pages/dashboard.page';
import { ProfilePage } from './pages/profile/profile.page';
import { GroupsPage } from './pages/groups/groups.page';
import { GroupOverviewPage } from './pages/group-overview/group-overview.page';
import { GroupAdminPage } from './pages/group-admin.page';
import { SuperAdminPage } from './pages/super-admin/super-admin.page';
import { ChatRoomPage } from './pages/chat-room/chat-room.page';
import { RequestGroupPage } from './pages/request-group.page';
import { AdminGroupRequestsPage } from './pages/admin-group-requests.page';
import { RequestsPage } from './pages/requests.page';
import { authGuard, groupAdminGuard, roleGuard, rootGuard } from './auth.guard';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', canActivate: [rootGuard], component: LoginPage },
	{ path: 'setup', component: SetupPage },
	{ path: 'login', component: LoginPage },
	{ path: 'register', component: RegisterPage },
	{ path: 'dashboard', component: DashboardPage, canActivate: [authGuard] },
	{ path: 'profile', component: ProfilePage, canActivate: [authGuard] },
	{ path: 'groups', component: GroupsPage, canActivate: [authGuard] },
	{ path: 'groups/:groupId', component: GroupOverviewPage, canActivate: [authGuard] },
	{ path: 'request-group', component: RequestGroupPage, canActivate: [authGuard] },
	{ path: 'requests', component: RequestsPage, canActivate: [authGuard] },
	{ path: 'group-admin/:groupId', component: GroupAdminPage, canActivate: [authGuard, groupAdminGuard] },
	{ path: 'admin/group-requests', component: AdminGroupRequestsPage, canActivate: [authGuard, roleGuard], data: { roles: ['superAdmin'] } },
	{ path: 'super-admin', component: SuperAdminPage, canActivate: [authGuard, roleGuard], data: { roles: ['superAdmin'] } },
	{ path: 'chat-room/:groupId/:channelId', component: ChatRoomPage, canActivate: [authGuard] },
	{ path: '**', redirectTo: 'login' },
];
