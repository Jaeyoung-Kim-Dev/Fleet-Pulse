import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  CreateFuelLogPayload,
  VehicleDetail,
  WorkOrder,
} from '../../models/fleet.models';
import { FleetApiService } from '../../services/fleet-api.service';
import { StatusLabelPipe } from '../../pipes/status-label.pipe';

@Component({
  selector: 'app-vehicle-detail',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, StatusLabelPipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <a routerLink="/" class="back-link">&larr; Back to Fleet Dashboard</a>
          @if (vehicle(); as v) {
            <div class="wo-title-row" style="margin-top: 6px;">
              <h1>{{ v.assetCode }}</h1>
              <span
                class="badge"
                [class.badge-green]="v.status === 'Active'"
                [class.badge-amber]="v.status === 'InShop'"
                [class.badge-red]="v.status === 'OutOfService'"
              >
                {{ v.status | statusLabel }}
              </span>
              <span class="badge badge-neutral">{{ v.fuelType }}</span>
            </div>
            <p class="subtitle">
              {{ v.year }} {{ v.make }} {{ v.model }} &bull; Current Odometer:
              <strong>{{ v.currentOdometerKm | number }} km</strong>
            </p>
          }
        </div>
        <a routerLink="/work-orders" class="btn btn-primary">Manage Work Orders</a>
      </div>

      @if (errorMessage(); as err) {
        <div class="alert-banner">
          <span>{{ err }}</span>
          <button class="btn btn-secondary btn-sm" (click)="errorMessage.set(null)">
            Dismiss
          </button>
        </div>
      }

      @if (pmWarningBanner()) {
        <div class="warning-banner">
          <span>
            <strong>Preventive Maintenance Triggered!</strong> The new odometer reading
            exceeded a scheduled PM interval.
          </span>
          <a routerLink="/work-orders" class="btn btn-primary btn-sm">
            Create Work Order
          </a>
        </div>
      } @else if (successMessage(); as msg) {
        <div class="success-banner">
          <span>{{ msg }}</span>
          <button class="btn btn-secondary btn-sm" (click)="successMessage.set(null)">
            Dismiss
          </button>
        </div>
      }

      @if (loading()) {
        <div class="card">
          <p class="empty-state">
            Loading vehicle details...<br />
            <small>Hosted on Azure Free Tier — initial load may take 15–30 seconds while the backend and SQL Database wake up.</small>
          </p>
        </div>
      } @else if (vehicle(); as v) {
        <!-- Preventive Maintenance Schedules -->
        <div class="card">
          <h2 class="section-title">Preventive Maintenance (PM) Schedules</h2>
          @if (v.pmSchedules.length === 0) {
            <p class="empty-state">No PM schedules configured for this vehicle.</p>
          } @else {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Task Name</th>
                  <th>Interval</th>
                  <th>Last Completed</th>
                  <th>Next Due At</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                @for (pm of v.pmSchedules; track pm.id) {
                  <tr>
                    <td><strong>{{ pm.taskName }}</strong></td>
                    <td>Every {{ pm.intervalKm | number }} km</td>
                    <td>
                      {{ pm.lastCompletedOdometerKm | number }} km
                      @if (pm.lastCompletedAt) {
                        <span class="subtitle">({{ pm.lastCompletedAt | date: 'mediumDate' }})</span>
                      }
                    </td>
                    <td><strong>{{ pm.nextDueOdometerKm | number }} km</strong></td>
                    <td>
                      @if (pm.isDue) {
                        <span class="badge badge-red">PM DUE</span>
                      } @else {
                        <span class="badge badge-green">Up to Date</span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>

        <!-- Log Fuel / EV Charging & Odometer Form -->
        <form [formGroup]="fuelForm" (ngSubmit)="onLogFuel()" class="card form-card">
          <h2 class="section-title">
            Log Odometer &amp; {{ v.fuelType === 'EV' ? 'EV Charging' : 'Fueling' }}
          </h2>

          <div class="form-grid">
            <div class="form-field">
              <label>Odometer Reading (km) *</label>
              <input
                type="number"
                class="input"
                formControlName="odometerKm"
                [min]="0"
              />
            </div>

            <div class="form-field">
              <label>
                {{ v.fuelType === 'EV' ? 'Energy Added (kWh) *' : 'Fuel Volume (Liters) *' }}
              </label>
              <input
                type="number"
                step="0.1"
                class="input"
                formControlName="quantity"
              />
            </div>

            <div class="form-field">
              <label>Total Cost ($) *</label>
              <input
                type="number"
                step="0.01"
                class="input"
                formControlName="totalCost"
              />
            </div>

            <div class="form-field">
              <label>Station / Charger Name *</label>
              <input
                type="text"
                class="input"
                formControlName="stationName"
                [placeholder]="
                  v.fuelType === 'EV'
                    ? 'e.g., City Depot Fast Charger #2'
                    : 'e.g., Municipal Fuel Island A'
                "
              />
            </div>
          </div>

          <div class="form-footer">
            <span class="subtitle">
              Current odometer is {{ v.currentOdometerKm | number }} km. Entering a higher
              reading automatically checks PM intervals.
            </span>
            <button
              type="submit"
              class="btn btn-primary"
              [disabled]="fuelForm.invalid || submitting()"
            >
              {{ submitting() ? 'Saving Log...' : '+ Save Log & Update Odometer' }}
            </button>
          </div>
        </form>

        <!-- Recent Fuel / EV Charging Logs -->
        <div class="card">
          <h2 class="section-title">Recent Fuel / EV Charging Logs</h2>
          @if (v.recentFuelLogs.length === 0) {
            <p class="empty-state">No fuel or charging logs recorded yet.</p>
          } @else {
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Odometer</th>
                  <th>{{ v.fuelType === 'EV' ? 'Energy (kWh)' : 'Volume (L)' }}</th>
                  <th>Total Cost</th>
                  <th>Station</th>
                </tr>
              </thead>
              <tbody>
                @for (log of v.recentFuelLogs; track log.id) {
                  <tr>
                    <td>{{ log.loggedAt | date: 'medium' }}</td>
                    <td>{{ log.odometerKm | number }} km</td>
                    <td>{{ log.quantity | number: '1.1-2' }}</td>
                    <td><strong>{{ log.totalCost | currency }}</strong></td>
                    <td>{{ log.stationName }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>

        <!-- Vehicle Work Order History -->
        <div class="card">
          <h2 class="section-title">Work Order History ({{ workOrders().length }})</h2>
          @if (workOrders().length === 0) {
            <p class="empty-state">No work orders recorded for this vehicle.</p>
          } @else {
            <table class="data-table">
              <thead>
                <tr>
                  <th>WO #</th>
                  <th>Title</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th>Odometer</th>
                  <th>Total Cost</th>
                </tr>
              </thead>
              <tbody>
                @for (wo of workOrders(); track wo.id) {
                  <tr>
                    <td><span class="wo-number">{{ wo.workOrderNumber }}</span></td>
                    <td>{{ wo.title }}</td>
                    <td><span class="badge badge-neutral">{{ wo.priority }}</span></td>
                    <td>
                      <span
                        class="badge"
                        [class.badge-amber]="wo.status === 'Open' || wo.status === 'InProgress'"
                        [class.badge-green]="wo.status === 'Completed'"
                        [class.badge-red]="wo.status === 'Cancelled'"
                      >
                        {{ wo.status | statusLabel }}
                      </span>
                    </td>
                    <td>{{ wo.odometerAtServiceKm | number }} km</td>
                    <td><strong>{{ wo.totalCost | currency }}</strong></td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </div>
      }
    </div>
  `,
})
export class VehicleDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(FleetApiService);
  private readonly fb = inject(FormBuilder);

  vehicleId = signal(0);
  vehicle = signal<VehicleDetail | null>(null);
  workOrders = signal<WorkOrder[]>([]);
  loading = signal(false);
  submitting = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);
  pmWarningBanner = signal(false);

  fuelForm: FormGroup = this.fb.group({
    odometerKm: [0, [Validators.required, Validators.min(0), Validators.max(2_000_000)]],
    quantity: [10, [Validators.required, Validators.min(0.01), Validators.max(10_000)]],
    totalCost: [0, [Validators.required, Validators.min(0), Validators.max(100_000)]],
    stationName: ['', [Validators.required, Validators.maxLength(100)]],
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      this.errorMessage.set('Invalid vehicle ID.');
      return;
    }

    this.vehicleId.set(id);
    this.loadData(id);
  }

  private loadData(id: number): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.api.getVehicle(id).subscribe({
      next: (v) => {
        this.vehicle.set(v);
        this.fuelForm.patchValue({ odometerKm: v.currentOdometerKm });
        this.loading.set(false);
      },
      error: (err: HttpErrorResponse) => {
        this.errorMessage.set(err.error?.message || 'Failed to load vehicle details.');
        this.loading.set(false);
      },
    });

    this.api.getWorkOrders({ vehicleId: id }).subscribe({
      next: (list) => this.workOrders.set(list),
    });
  }

  onLogFuel(): void {
    if (this.fuelForm.invalid) {
      this.fuelForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.pmWarningBanner.set(false);

    const raw = this.fuelForm.getRawValue();
    const payload: CreateFuelLogPayload = {
      odometerKm: Number(raw.odometerKm),
      quantity: Number(raw.quantity),
      totalCost: Number(raw.totalCost),
      stationName: raw.stationName.trim(),
    };

    this.api.addFuelLog(this.vehicleId(), payload).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.pmWarningBanner.set(res.isPmDue);
        if (!res.isPmDue) {
          this.successMessage.set(
            `Fuel/charging log saved. Odometer updated to ${res.updatedOdometerKm.toLocaleString()} km.`
          );
        }
        this.fuelForm.patchValue({
          odometerKm: res.updatedOdometerKm,
          quantity: 10,
          totalCost: 0,
          stationName: '',
        });
        this.loadData(this.vehicleId());
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.errorMessage.set(err.error?.message || 'Failed to save fuel log.');
      },
    });
  }
}
