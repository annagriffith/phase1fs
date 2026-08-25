import { Routes } from '@angular/router';
import { LoginPage } from './pages/login/login.page';
import { RegisterPage } from './pages/register/register.page';
import { DashboardPage } from './pages/dashboard.page';
import { ProfilePage } from './pages/profile/profile.page';
import { GroupsPage } from './pages/groups/groups.page';
import { GroupAdminPage } from './pages/group-admin.page';
import { SuperAdminPage } from './pages/super-admin/super-admin.page';
import { ChatRoomPage } from './pages/chat-room/chat-room.page';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', redirectTo: 'login' },
	{ path: 'login', component: LoginPage },
	{ path: 'register', component: RegisterPage },
	{ path: 'dashboard', component: DashboardPage },
	{ path: 'profile', component: ProfilePage },
	{ path: 'groups', component: GroupsPage },
	{ path: 'group-admin/:groupId', component: GroupAdminPage },
	{ path: 'super-admin', component: SuperAdminPage },
	{ path: 'chat-room/:groupId/:channelId', component: ChatRoomPage },
	{ path: '**', redirectTo: 'login' },
];
