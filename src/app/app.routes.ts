import { Routes } from '@angular/router';
import { AdminGroupRequestsPage } from './pages/admin-group-requests.page';
import { DashboardPage } from './pages/dashboard.page';
import { LoginPage } from './pages/login/login.page';
import { RegisterPage } from './pages/register/register.page';
import { DashboardBasicPage } from './pages/dashboard/dashboard.page';
import { ProfilePage } from './pages/profile/profile.page';
import { GroupAdminPage } from './pages/group-admin.page';
import { GroupsPage } from './pages/groups/groups.page';
import { GroupAdminBasicPage } from './pages/group-admin/group-admin.page';
import { RequestGroupPage } from './pages/request-group.page';
import { SuperAdminPage } from './pages/super-admin/super-admin.page';
import { ChatRoomPage } from './pages/chat-room/chat-room.page';
import { authGuard } from './auth.guard';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', redirectTo: 'login' },
	{ path: 'login', component: LoginPage },
	{ path: 'register', component: RegisterPage },
	{ path: 'dashboard-basic', component: DashboardBasicPage },
	{ path: 'dashboard', component: DashboardPage, canActivate: [authGuard] },
	{ path: 'profile', component: ProfilePage, canActivate: [authGuard] },
	{ path: 'groups', component: GroupsPage, canActivate: [authGuard] },
	{ path: 'group-admin-basic', component: GroupAdminBasicPage },
	{ path: 'group-admin', component: GroupAdminBasicPage, canActivate: [authGuard] },
	{ path: 'super-admin', component: SuperAdminPage, canActivate: [authGuard] },
	{ path: 'chat-room', component: ChatRoomPage, canActivate: [authGuard] },
	{ path: 'request-group', component: RequestGroupPage },
	{ path: 'admin/group-requests', component: AdminGroupRequestsPage },
	{ path: 'group-admin/:groupId', component: GroupAdminPage, canActivate: [authGuard] },
	{ path: '**', redirectTo: 'login' },
];
