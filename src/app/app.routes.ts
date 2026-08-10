import { Routes } from '@angular/router';
import { AdminGroupRequestsPage } from './pages/admin-group-requests.page';
import { DashboardPage } from './pages/dashboard.page';
import { GroupAdminPage } from './pages/group-admin.page';
import { RequestGroupPage } from './pages/request-group.page';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', redirectTo: 'dashboard' },
	{ path: 'dashboard', component: DashboardPage },
	{ path: 'request-group', component: RequestGroupPage },
	{ path: 'admin/group-requests', component: AdminGroupRequestsPage },
	{ path: 'group-admin/:groupId', component: GroupAdminPage },
	{ path: '**', redirectTo: 'dashboard' },
];
