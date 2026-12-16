import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CreateFuelLogPayload,
  CreateVehiclePayload,
  CreateWorkOrderPayload,
  DashboardSummary,
  FuelType,
  PagedResult,
  VehicleStatus,
  VehicleSummary,
  WorkOrder,
  WorkOrderStatus,
} from '../models/fleet.models';

export interface VehicleQueryFilters {
  search?: string;
  fuelType?: FuelType | '';
  status?: VehicleStatus | '';
  pmDueOnly?: boolean;
  page?: number;
  pageSize?: number;
}

@Injectable({
  // Singleton service available across the entire app via Dependency Injection
  providedIn: 'root',
})
export class FleetApiService {
  private readonly http = inject(HttpClient);

  // Update the port number to match your local .NET backend (launchSettings.json)
  private readonly apiUrl =
    window.location.hostname === 'localhost'
      ? 'http://localhost:5065/api'
      : 'https://fleet-pulse-g6fze5e4f4gzhvd6.westus3-01.azurewebsites.net/api';

  getDashboardSummary(): Observable<DashboardSummary> {
    return this.http.get<DashboardSummary>(`${this.apiUrl}/dashboard/summary`);
  }

  getVehicles(filters: VehicleQueryFilters): Observable<PagedResult<VehicleSummary>> {
    let params = new HttpParams()
      .set('page', String(filters.page ?? 1))
      .set('pageSize', String(filters.pageSize ?? 10));

    if (filters.search?.trim()) {
      params = params.set('search', filters.search.trim());
    }
    if (filters.fuelType) {
      params = params.set('fuelType', filters.fuelType);
    }
    if (filters.status) {
      params = params.set('status', filters.status);
    }
    if (filters.pmDueOnly) {
      params = params.set('pmDueOnly', 'true');
    }

    return this.http.get<PagedResult<VehicleSummary>>(`${this.apiUrl}/vehicles`, { params });
  }

  createVehicle(payload: CreateVehiclePayload): Observable<VehicleSummary> {
    return this.http.post<VehicleSummary>(`${this.apiUrl}/vehicles`, payload);
  }

  addFuelLog(vehicleId: number, payload: CreateFuelLogPayload): Observable<{
    fuelLogId: number;
    updatedOdometerKm: number;
    isPmDue: boolean;
  }> {
    return this.http.post<{
      fuelLogId: number;
      updatedOdometerKm: number;
      isPmDue: boolean;
    }>(`${this.apiUrl}/vehicles/${vehicleId}/fuel-logs`, payload);
  }

  getWorkOrders(status?: WorkOrderStatus | ''): Observable<WorkOrder[]> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<WorkOrder[]>(`${this.apiUrl}/workorders`, { params });
  }

  createWorkOrder(payload: CreateWorkOrderPayload): Observable<WorkOrder> {
    return this.http.post<WorkOrder>(`${this.apiUrl}/workorders`, payload);
  }

  updateWorkOrderStatus(
    id: number,
    payload: { status: WorkOrderStatus; rowVersion: string; completePmSchedules: boolean }
  ): Observable<WorkOrder> {
    return this.http.patch<WorkOrder>(`${this.apiUrl}/workorders/${id}/status`, payload);
  }
}
