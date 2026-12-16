import { Routes } from '@angular/router';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { VehicleDetailComponent } from './pages/vehicle-detail/vehicle-detail.component';
import { WorkOrdersComponent } from './pages/work-orders/work-orders.component';

export const routes: Routes = [
  { path: '', component: DashboardComponent },
  { path: 'vehicles/:id', component: VehicleDetailComponent },
  { path: 'work-orders', component: WorkOrdersComponent },
  { path: '**', redirectTo: '' },
];
