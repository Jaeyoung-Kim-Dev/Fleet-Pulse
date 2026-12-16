import { Routes } from '@angular/router';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { WorkOrdersComponent } from './pages/work-orders/work-orders.component';

export const routes: Routes = [
  { path: '', component: DashboardComponent },
  { path: 'work-orders', component: WorkOrdersComponent },
  { path: '**', redirectTo: '' },
];
