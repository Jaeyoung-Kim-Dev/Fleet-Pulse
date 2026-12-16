import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap, tap } from 'rxjs';
import {
  DashboardSummary,
  FuelType,
  VehicleStatus,
  VehicleSummary,
} from '../../models/fleet.models';
import { FleetApiService, VehicleQueryFilters } from '../../services/fleet-api.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1>Fleet Operations Dashboard</h1>
          <p class="subtitle">Real-time vehicle availability, preventive maintenance alerts, and work orders</p>
        </div>
        <a routerLink="/work-orders" class="btn btn-primary">+ Manage Work Orders</a>
      </div>

      <!-- KPI Cards -->
      @if (summary(); as kpi) {
        <div class="kpi-grid">
          <div class="kpi-card">
            <span class="kpi-label">Fleet Availability</span>
            <strong class="kpi-value">{{ kpi.availabilityRatePercent }}%</strong>
            <span class="kpi-meta">{{ kpi.activeVehicles }} / {{ kpi.totalVehicles }} Active</span>
          </div>
          <div class="kpi-card" [class.kpi-alert]="kpi.pmDueVehiclesCount > 0">
            <span class="kpi-label">PM Overdue Alerts</span>
            <strong class="kpi-value">{{ kpi.pmDueVehiclesCount }}</strong>
            <span class="kpi-meta">Vehicles requiring service</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Open Work Orders</span>
            <strong class="kpi-value">{{ kpi.openWorkOrdersCount }}</strong>
            <span class="kpi-meta">{{ kpi.inShopVehicles }} currently in shop</span>
          </div>
          <div class="kpi-card">
            <span class="kpi-label">Total Maintenance Cost</span>
            <strong class="kpi-value">{{ kpi.totalMaintenanceCost | currency }}</strong>
            <span class="kpi-meta">Fuel/EV: {{ kpi.totalFuelCost | currency }}</span>
          </div>
        </div>
      }

      <!-- Filters Bar -->
      <div class="card filter-bar">
        <input
          type="text"
          class="input search-input"
          placeholder="Search by Asset Code, Make, or Model..."
          [ngModel]="search()"
          (ngModelChange)="onSearchChange($event)"
        />

        <select
          class="input"
          [ngModel]="fuelType()"
          (ngModelChange)="onFuelTypeChange($event)"
        >
          <option value="">All Fuel Types</option>
          <option value="EV">EV</option>
          <option value="Diesel">Diesel</option>
          <option value="Gas">Gas</option>
          <option value="Hybrid">Hybrid</option>
        </select>

        <select
          class="input"
          [ngModel]="status()"
          (ngModelChange)="onStatusChange($event)"
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="InShop">In Shop</option>
          <option value="OutOfService">Out of Service</option>
        </select>

        <label class="checkbox-label">
          <input
            type="checkbox"
            [ngModel]="pmDueOnly()"
            (ngModelChange)="onPmDueToggle($event)"
          />
          PM Due Only
        </label>
      </div>

      <!-- Vehicles Table -->
      <div class="card">
        @if (loading()) {
          <p class="empty-state">Loading fleet vehicles...</p>
        } @else if (vehicles().length === 0) {
          <p class="empty-state">No vehicles match the selected filters.</p>
        } @else {
          <table class="data-table">
            <thead>
              <tr>
                <th>Asset Code</th>
                <th>Vehicle</th>
                <th>Fuel</th>
                <th>Odometer</th>
                <th>Status</th>
                <th>PM Status</th>
                <th>Open WOs</th>
              </tr>
            </thead>
            <tbody>
              @for (v of vehicles(); track v.id) {
                <tr>
                  <td><strong>{{ v.assetCode }}</strong></td>
                  <td>{{ v.year }} {{ v.make }} {{ v.model }}</td>
                  <td><span class="badge badge-neutral">{{ v.fuelType }}</span></td>
                  <td>{{ v.currentOdometerKm | number }} km</td>
                  <td>
                    <span
                      class="badge"
                      [class.badge-green]="v.status === 'Active'"
                      [class.badge-amber]="v.status === 'InShop'"
                      [class.badge-red]="v.status === 'OutOfService'"
                    >
                      {{ v.status }}
                    </span>
                  </td>
                  <td>
                    @if (v.isPmDue) {
                      <span class="badge badge-red">PM DUE</span>
                    } @else {
                      <span class="badge badge-green">Up to Date</span>
                    }
                  </td>
                  <td>{{ v.openWorkOrderCount }}</td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(FleetApiService);

  // Reactive state powered by Angular Signals
  summary = signal<DashboardSummary | null>(null);
  vehicles = signal<VehicleSummary[]>([]);
  loading = signal(false);

  // Filter signals
  search = signal('');
  fuelType = signal<FuelType | ''>('');
  status = signal<VehicleStatus | ''>('');
  pmDueOnly = signal(false);

  // RxJS stream for debounced, auto-cancelled API searches
  private readonly filterTrigger$ = new Subject<VehicleQueryFilters>();

  constructor() {
    this.filterTrigger$
      .pipe(
        debounceTime(250),
        tap(() => this.loading.set(true)),
        // switchMap automatically cancels any in-flight HTTP request when filters change
        switchMap((filters) => this.api.getVehicles(filters)),
        takeUntilDestroyed()
      )
      .subscribe({
        next: (res) => {
          this.vehicles.set(res.items);
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  ngOnInit(): void {
    this.api.getDashboardSummary().subscribe((kpi) => this.summary.set(kpi));
    this.triggerFetch();
  }

  onSearchChange(value: string): void {
    this.search.set(value);
    this.triggerFetch();
  }

  onFuelTypeChange(value: FuelType | ''): void {
    this.fuelType.set(value);
    this.triggerFetch();
  }

  onStatusChange(value: VehicleStatus | ''): void {
    this.status.set(value);
    this.triggerFetch();
  }

  onPmDueToggle(value: boolean): void {
    this.pmDueOnly.set(value);
    this.triggerFetch();
  }

  private triggerFetch(): void {
    this.filterTrigger$.next({
      search: this.search(),
      fuelType: this.fuelType(),
      status: this.status(),
      pmDueOnly: this.pmDueOnly(),
      page: 1,
      pageSize: 20,
    });
  }
}
