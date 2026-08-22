import { Routes } from '@angular/router';
import { AdminGroupRequestsPage } from './pages/admin-group-requests.page';
import { DashboardPage } from './pages/dashboard.page';
import { LoginPage } from './pages/login/login.page';
import { RegisterPage } from './pages/register/register.page';
import { ProfilePage } from './pages/profile/profile.page';
import { GroupAdminPage } from './pages/group-admin.page';
import { GroupsPage } from './pages/groups/groups.page';
import { RequestGroupPage } from './pages/request-group.page';
import { SuperAdminPage } from './pages/super-admin/super-admin.page';
import { ChatRoomPage } from './pages/chat-room/chat-room.page';
import { authGuard, roleGuard } from './auth.guard';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', redirectTo: 'login' },
	{ path: 'login', component: LoginPage },
	{ path: 'register', component: RegisterPage },
	{ path: 'dashboard', component: DashboardPage, canActivate: [authGuard] },
	{ path: 'profile', component: ProfilePage, canActivate: [authGuard] },
	{ path: 'groups', component: GroupsPage, canActivate: [authGuard] },
	{ path: 'super-admin', component: SuperAdminPage, canActivate: [roleGuard], data: { roles: ['superAdmin'] } },
	{ path: 'chat-room/:groupId/:channelId', component: ChatRoomPage, canActivate: [authGuard] },
	{ path: 'chat-room', component: ChatRoomPage, canActivate: [authGuard] },
	{ path: 'request-group', component: RequestGroupPage, canActivate: [authGuard] },
	{ path: 'admin/group-requests', component: AdminGroupRequestsPage, canActivate: [roleGuard], data: { roles: ['superAdmin'] } },
	{ path: 'group-admin/:groupId', component: GroupAdminPage, canActivate: [roleGuard], data: { roles: ['groupAdmin', 'superAdmin'] } },
	{ path: '**', redirectTo: 'login' },
];
