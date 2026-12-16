import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AddFuelLogResponse,
  CreateFuelLogPayload,
  CreateVehiclePayload,
  CreateWorkOrderPayload,
  DashboardSummary,
  FuelType,
  PagedResult, VehicleDetail,
  VehicleStatus,
  VehicleSummary,
  WorkOrder,
  WorkOrderPriority,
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

export interface WorkOrderQueryFilters {
  status?: WorkOrderStatus | '';
  priority?: WorkOrderPriority | '';
  vehicleId?: number | null;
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

  getVehicle(id: number): Observable<VehicleDetail> {
    return this.http.get<VehicleDetail>(`${this.apiUrl}/vehicles/${id}`);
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

  addFuelLog(
    vehicleId: number,
    payload: CreateFuelLogPayload
  ): Observable<AddFuelLogResponse> {
    return this.http.post<AddFuelLogResponse>(
      `${this.apiUrl}/vehicles/${vehicleId}/fuel-logs`,
      payload
    );
  }

  getWorkOrders(filters: WorkOrderQueryFilters = {}): Observable<WorkOrder[]> {
    let params = new HttpParams();
    if (filters.status) {
      params = params.set('status', filters.status);
    }
    if (filters.priority) {
      params = params.set('priority', filters.priority);
    }
    if (filters.vehicleId) {
      params = params.set('vehicleId', String(filters.vehicleId));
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
