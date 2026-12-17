import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, switchMap, tap } from 'rxjs';
import {
  CreateVehiclePayload,
  DashboardSummary,
  FuelType,
  VehicleStatus,
  VehicleSummary,
} from '../../models/fleet.models';
import { FleetApiService, VehicleQueryFilters } from '../../services/fleet-api.service';
import { StatusLabelPipe } from '../../pipes/status-label.pipe';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, RouterLink, StatusLabelPipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1>Fleet Operations Dashboard</h1>
          <p class="subtitle">Real-time vehicle availability, preventive maintenance alerts, and work orders</p>
        </div>
        <div style="display: flex; gap: 8px;">
          <button class="btn btn-secondary" (click)="toggleAddForm()">
            {{ showAddForm() ? 'Close Form' : '+ Add Vehicle' }}
          </button>
          <a routerLink="/work-orders" class="btn btn-primary">+ Manage Work Orders</a>
        </div>
      </div>

      <!-- Error Banner (e.g., duplicate Asset Code 409 Conflict) -->
      @if (errorMessage(); as err) {
        <div class="alert-banner">
          <span>{{ err }}</span>
          <button class="btn btn-secondary btn-sm" (click)="errorMessage.set(null)">
            Dismiss
          </button>
        </div>
      }

      <!-- Reactive Form for Registering a New Vehicle -->
      @if (showAddForm()) {
        <form [formGroup]="vehicleForm" (ngSubmit)="onCreateVehicle()" class="card form-card">
          <h2 class="section-title">Register New Fleet Vehicle</h2>

          <div class="form-grid">
            <div class="form-field">
              <label>Asset Code *</label>
              <input
                type="text"
                class="input"
                formControlName="assetCode"
                placeholder="e.g., CAL-EV-405"
              />
            </div>

            <div class="form-field">
              <label>Fuel Type *</label>
              <select class="input" formControlName="fuelType">
                <option value="EV">EV</option>
                <option value="Diesel">Diesel</option>
                <option value="Gas">Gas</option>
                <option value="Hybrid">Hybrid</option>
              </select>
            </div>

            <div class="form-field">
              <label>Make *</label>
              <input
                type="text"
                class="input"
                formControlName="make"
                placeholder="e.g., Ford"
              />
            </div>

            <div class="form-field">
              <label>Model *</label>
              <input
                type="text"
                class="input"
                formControlName="model"
                placeholder="e.g., F-150 Lightning"
              />
            </div>

            <div class="form-field">
              <label>Model Year *</label>
              <input
                type="number"
                class="input"
                formControlName="year"
                min="1990"
                max="2030"
              />
            </div>

            <div class="form-field">
              <label>Current Odometer (km) *</label>
              <input
                type="number"
                class="input"
                formControlName="currentOdometerKm"
                min="0"
              />
            </div>

            <div class="form-field">
              <label>Default PM Schedule Task (Optional)</label>
              <input
                type="text"
                class="input"
                formControlName="defaultPmTaskName"
                placeholder="e.g., Standard 10,000km Inspection"
              />
            </div>

            <div class="form-field">
              <label>PM Interval (km, Optional)</label>
              <input
                type="number"
                class="input"
                formControlName="defaultPmIntervalKm"
                min="1000"
                max="100000"
                placeholder="e.g., 10000"
              />
            </div>
          </div>

          <div class="form-footer">
            <span class="subtitle">
              New vehicles start in <strong>Active</strong> status.
            </span>
            <div class="form-actions">
              <button type="button" class="btn btn-secondary" (click)="toggleAddForm()">
                Cancel
              </button>
              <button
                type="submit"
                class="btn btn-primary"
                [disabled]="vehicleForm.invalid || submitting()"
              >
                {{ submitting() ? 'Registering...' : 'Register Vehicle' }}
              </button>
            </div>
          </div>
        </form>
      }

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
          <p class="empty-state">
            Loading fleet vehicles...<br />
            <small>Hosted on Azure Free Tier — initial load may take 15–30 seconds while the backend and SQL Database wake up.</small>
          </p>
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
              <th>Action</th>
            </tr>
            </thead>
            <tbody>
              @for (v of vehicles(); track v.id) {
                <tr>
                  <td>
                    <a [routerLink]="['/vehicles', v.id]" class="link-code">
                      <strong>{{ v.assetCode }}</strong>
                    </a>
                  </td>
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
                      {{ v.status | statusLabel }}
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
                  <td>
                    <a [routerLink]="['/vehicles', v.id]" class="btn btn-secondary btn-sm">
                      Details / Fuel
                    </a>
                  </td>
                </tr>
              }
            </tbody>
          </table>

          @if (totalCount() > 0) {
            <div class="pagination-bar">
              <span class="subtitle">
                Showing {{ vehicles().length }} of {{ totalCount() }} vehicles (Page {{ page() }} of {{ totalPages() }})
              </span>
              <div style="display: flex; gap: 8px;">
                <button
                  class="btn btn-secondary btn-sm"
                  [disabled]="page() <= 1"
                  (click)="changePage(page() - 1)"
                >
                  Previous
                </button>
                <button
                  class="btn btn-secondary btn-sm"
                  [disabled]="page() >= totalPages()"
                  (click)="changePage(page() + 1)"
                >
                  Next
                </button>
              </div>
            </div>
          }
        }
      </div>
    </div>
  `,
})
export class DashboardComponent implements OnInit {
  private readonly api = inject(FleetApiService);
  private readonly fb = inject(FormBuilder);

  // Reactive state powered by Angular Signals
  summary = signal<DashboardSummary | null>(null);
  vehicles = signal<VehicleSummary[]>([]);
  loading = signal(false);

  // Vehicle registration form state
  showAddForm = signal(false);
  submitting = signal(false);
  errorMessage = signal<string | null>(null);

  // Filter signals
  search = signal('');
  fuelType = signal<FuelType | ''>('');
  status = signal<VehicleStatus | ''>('');
  pmDueOnly = signal(false);

  // Pagination signals
  page = signal(1);
  readonly pageSize = 10;
  totalCount = signal(0);
  totalPages = signal(1);

  vehicleForm: FormGroup = this.fb.group({
    assetCode: ['', [Validators.required, Validators.maxLength(32)]],
    make: ['', [Validators.required, Validators.maxLength(50)]],
    model: ['', [Validators.required, Validators.maxLength(50)]],
    year: [new Date().getFullYear(), [Validators.required, Validators.min(1990), Validators.max(2030)]],
    fuelType: ['EV' as FuelType, Validators.required],
    currentOdometerKm: [0, [Validators.required, Validators.min(0), Validators.max(2_000_000)]],
    defaultPmTaskName: ['', [Validators.maxLength(120)]],
    defaultPmIntervalKm: [null, [Validators.min(1000), Validators.max(100_000)]],
  });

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
          this.totalCount.set(res.totalCount);
          this.totalPages.set(Math.max(1, res.totalPages));
          this.loading.set(false);
        },
        error: () => this.loading.set(false),
      });
  }

  ngOnInit(): void {
    this.loadSummary();
    this.triggerFetch();
  }

  loadSummary(): void {
    this.api.getDashboardSummary().subscribe((kpi) => this.summary.set(kpi));
  }

  toggleAddForm(): void {
    this.showAddForm.update((open) => !open);
    this.errorMessage.set(null);
  }

  onCreateVehicle(): void {
    if (this.vehicleForm.invalid) {
      this.vehicleForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    const raw = this.vehicleForm.getRawValue();
    const hasPmSchedule =
      Boolean(raw.defaultPmTaskName?.trim()) && raw.defaultPmIntervalKm != null;

    const payload: CreateVehiclePayload = {
      assetCode: raw.assetCode.trim(),
      make: raw.make.trim(),
      model: raw.model.trim(),
      year: Number(raw.year),
      fuelType: raw.fuelType,
      currentOdometerKm: Number(raw.currentOdometerKm),
      defaultPmTaskName: hasPmSchedule ? raw.defaultPmTaskName.trim() : null,
      defaultPmIntervalKm: hasPmSchedule ? Number(raw.defaultPmIntervalKm) : null,
    };

    this.api.createVehicle(payload).subscribe({
      next: () => {
        this.submitting.set(false);
        this.showAddForm.set(false);
        this.resetVehicleForm();
        this.page.set(1);
        this.loadSummary();
        this.triggerFetch();
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.errorMessage.set(err.error?.message || 'Failed to register vehicle.');
      },
    });
  }

  private resetVehicleForm(): void {
    this.vehicleForm.reset({
      assetCode: '',
      make: '',
      model: '',
      year: new Date().getFullYear(),
      fuelType: 'EV',
      currentOdometerKm: 0,
      defaultPmTaskName: '',
      defaultPmIntervalKm: null,
    });
  }

  onSearchChange(value: string): void {
    this.search.set(value);
    this.page.set(1);
    this.triggerFetch();
  }

  onFuelTypeChange(value: FuelType | ''): void {
    this.fuelType.set(value);
    this.page.set(1);
    this.triggerFetch();
  }

  onStatusChange(value: VehicleStatus | ''): void {
    this.status.set(value);
    this.page.set(1);
    this.triggerFetch();
  }

  onPmDueToggle(value: boolean): void {
    this.pmDueOnly.set(value);
    this.page.set(1);
    this.triggerFetch();
  }

  changePage(nextPage: number): void {
    if (nextPage < 1 || nextPage > this.totalPages()) return;
    this.page.set(nextPage);
    this.triggerFetch();
  }

  private triggerFetch(): void {
    this.filterTrigger$.next({
      search: this.search(),
      fuelType: this.fuelType(),
      status: this.status(),
      pmDueOnly: this.pmDueOnly(),
      page: this.page(),
      pageSize: this.pageSize,
    });
  }
}
