import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import {
  CreateWorkOrderPayload,
  LineItemType,
  VehicleSummary,
  WorkOrder,
  WorkOrderPriority,
  WorkOrderStatus,
} from '../../models/fleet.models';
import { FleetApiService } from '../../services/fleet-api.service';
import { StatusLabelPipe } from '../../pipes/status-label.pipe';

@Component({
  selector: 'app-work-orders',
  standalone: true,
  imports: [CommonModule, FormsModule, ReactiveFormsModule, StatusLabelPipe],
  template: `
    <div class="page">
      <div class="page-header">
        <div>
          <h1>Work Orders</h1>
          <p class="subtitle">
            Create maintenance orders, track parts &amp; labor, and manage shop lifecycle
          </p>
        </div>
        <button class="btn btn-primary" (click)="toggleForm()">
          {{ showForm() ? 'Close Form' : '+ New Work Order' }}
        </button>
      </div>

      <!-- Error / Optimistic Concurrency Conflict Banner -->
      @if (errorMessage(); as err) {
        <div class="alert-banner">
          <span>{{ err }}</span>
          <button class="btn btn-secondary btn-sm" (click)="loadWorkOrders()">
            Reload Latest Data
          </button>
        </div>
      }

      <!-- Reactive Form for Creating a Work Order -->
      @if (showForm()) {
        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="card form-card">
          <h2 class="section-title">New Maintenance Work Order</h2>

          <div class="form-grid">
            <div class="form-field">
              <label>Vehicle *</label>
              <select class="input" formControlName="vehicleId">
                <option [ngValue]="0" disabled>Select a vehicle...</option>
                @for (v of vehicles(); track v.id) {
                  <option [ngValue]="v.id">
                    {{ v.assetCode }} — {{ v.year }} {{ v.make }} {{ v.model }}
                    @if (v.isPmDue) { (PM DUE) }
                  </option>
                }
              </select>
            </div>

            <div class="form-field">
              <label>Priority *</label>
              <select class="input" formControlName="priority">
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div class="form-field full-width">
              <label>Work Order Title *</label>
              <input
                type="text"
                class="input"
                formControlName="title"
                placeholder="e.g., 10,000km Preventive Maintenance & Brake Check"
              />
            </div>

            <div class="form-field full-width">
              <label>Description</label>
              <textarea
                rows="2"
                class="input"
                formControlName="description"
                placeholder="Notes for the shop technician..."
              ></textarea>
            </div>
          </div>

          <!-- Dynamic FormArray: Parts & Labor Line Items -->
          <div class="line-items-section">
            <div class="line-items-header">
              <h3>Parts &amp; Labor Line Items</h3>
              <button
                type="button"
                class="btn btn-secondary btn-sm"
                (click)="addLineItem()"
              >
                + Add Line Item
              </button>
            </div>

            <div formArrayName="lineItems" class="line-items-list">
              @for (itemGroup of lineItems.controls; track $index; let i = $index) {
                <div [formGroupName]="i" class="line-item-row">
                  <select class="input" formControlName="itemType">
                    <option value="Part">Part</option>
                    <option value="Labor">Labor</option>
                  </select>

                  <input
                    type="text"
                    class="input"
                    formControlName="description"
                    placeholder="Part name or labor task"
                  />

                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    class="input num-input"
                    formControlName="quantity"
                    placeholder="Qty"
                  />

                  <input
                    type="number"
                    step="1"
                    min="0"
                    class="input num-input"
                    formControlName="unitCost"
                    placeholder="Unit $"
                  />

                  <button
                    type="button"
                    class="btn btn-danger btn-sm"
                    [disabled]="lineItems.length <= 1"
                    (click)="removeLineItem(i)"
                  >
                    Remove
                  </button>
                </div>
              }
            </div>
          </div>

          <div class="form-footer">
            <label class="checkbox-label">
              <input type="checkbox" formControlName="startImmediately" />
              Start work immediately (sets vehicle status to InShop)
            </label>

            <div class="form-actions">
              <span class="total-preview">
                Estimated Total: <strong>{{ liveTotalCost() | currency }}</strong>
              </span>
              <button
                type="submit"
                class="btn btn-primary"
                [disabled]="form.invalid || submitting()"
              >
                {{ submitting() ? 'Saving...' : 'Create Work Order' }}
              </button>
            </div>
          </div>
        </form>
      }

      <!-- Status, Priority & Vehicle Filters -->
      <div class="card filter-bar">
        <label class="filter-label">Filters:</label>

        <select
          class="input"
          [ngModel]="statusFilter()"
          (ngModelChange)="onStatusFilterChange($event)"
        >
          <option value="">All Statuses</option>
          <option value="Open">Open</option>
          <option value="InProgress">In Progress</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>

        <select
          class="input"
          [ngModel]="priorityFilter()"
          (ngModelChange)="onPriorityFilterChange($event)"
        >
          <option value="">All Priorities</option>
          <option value="Low">Low</option>
          <option value="Medium">Medium</option>
          <option value="High">High</option>
          <option value="Critical">Critical</option>
        </select>

        <select
          class="input"
          [ngModel]="vehicleFilter()"
          (ngModelChange)="onVehicleFilterChange($event)"
        >
          <option [ngValue]="null">All Vehicles</option>
          @for (v of vehicles(); track v.id) {
            <option [ngValue]="v.id">{{ v.assetCode }} ({{ v.make }} {{ v.model }})</option>
          }
        </select>
      </div>

      <!-- Work Orders List -->
      @if (loading()) {
        <div class="card">
          <p class="empty-state">
            Loading work orders...<br />
            <small>Hosted on Azure Free Tier — initial load may take 15–30 seconds while the backend and SQL Database wake up.</small>
          </p>
        </div>
      } @else if (workOrders().length === 0) {
        <div class="card"><p class="empty-state">No work orders found.</p></div>
      } @else {
        @for (wo of workOrders(); track wo.id) {
          <div class="card wo-card">
            <div class="wo-header">
              <div>
                <div class="wo-title-row">
                  <span class="wo-number">{{ wo.workOrderNumber }}</span>
                  <h3>{{ wo.title }}</h3>
                </div>
                <p class="subtitle">
                  <strong>{{ wo.vehicleAssetCode }}</strong> ({{ wo.vehicleDisplayName }})
                  &bull; Odometer: {{ wo.odometerAtServiceKm | number }} km
                </p>
              </div>

              <div class="wo-badges">
                <span class="badge badge-neutral">{{ wo.priority }}</span>
                <span
                  class="badge"
                  [class.badge-amber]="wo.status === 'Open' || wo.status === 'InProgress'"
                  [class.badge-green]="wo.status === 'Completed'"
                  [class.badge-red]="wo.status === 'Cancelled'"
                >
                  {{ wo.status | statusLabel }}
                </span>
              </div>
            </div>

            @if (wo.description) {
              <p class="wo-desc">{{ wo.description }}</p>
            }

            <!-- Line Items Table -->
            <table class="data-table compact-table">
              <thead>
              <tr>
                <th>Type</th>
                <th>Description</th>
                <th>Qty</th>
                <th>Unit Cost</th>
                <th>Line Total</th>
              </tr>
              </thead>
              <tbody>
                @for (li of wo.lineItems; track li.id) {
                  <tr>
                    <td><span class="badge badge-neutral">{{ li.itemType }}</span></td>
                    <td>{{ li.description }}</td>
                    <td>{{ li.quantity }}</td>
                    <td>{{ li.unitCost | currency }}</td>
                    <td><strong>{{ li.lineTotal | currency }}</strong></td>
                  </tr>
                }
              </tbody>
            </table>

            <!-- Footer Actions -->
            <div class="wo-footer">
              <div class="wo-total">
                Total Cost: <strong>{{ wo.totalCost | currency }}</strong>
              </div>

              <div class="wo-actions">
                @if (wo.status === 'Open') {
                  <button
                    class="btn btn-primary btn-sm"
                    (click)="changeStatus(wo, 'InProgress', false)"
                  >
                    Start Work (In Shop)
                  </button>
                }

                @if (wo.status === 'InProgress') {
                  <button
                    class="btn btn-primary btn-sm"
                    (click)="changeStatus(wo, 'Completed', true)"
                  >
                    Complete &amp; Reset PM
                  </button>
                  <button
                    class="btn btn-secondary btn-sm"
                    (click)="changeStatus(wo, 'Completed', false)"
                  >
                    Complete Only
                  </button>
                }

                @if (wo.status === 'Open' || wo.status === 'InProgress') {
                  <button
                    class="btn btn-danger btn-sm"
                    (click)="changeStatus(wo, 'Cancelled', false)"
                  >
                    Cancel
                  </button>
                }
              </div>
            </div>
          </div>
        }
      }
    </div>
  `,
})
export class WorkOrdersComponent implements OnInit {
  private readonly api = inject(FleetApiService);
  private readonly fb = inject(FormBuilder);

  workOrders = signal<WorkOrder[]>([]);
  vehicles = signal<VehicleSummary[]>([]);

  // Filter signals
  statusFilter = signal<WorkOrderStatus | ''>('');
  priorityFilter = signal<WorkOrderPriority | ''>('');
  vehicleFilter = signal<number | null>(null);

  showForm = signal(false);
  loading = signal(false);
  submitting = signal(false);
  errorMessage = signal<string | null>(null);
  liveTotalCost = signal(0);

  // Reactive Form with nested FormArray for dynamic Parts/Labor rows
  form: FormGroup = this.fb.group({
    vehicleId: [0, [Validators.required, Validators.min(1)]],
    title: ['', [Validators.required, Validators.maxLength(150)]],
    description: ['', [Validators.maxLength(1000)]],
    priority: ['Medium' as WorkOrderPriority, Validators.required],
    startImmediately: [true],
    lineItems: this.fb.array([this.createLineItemGroup('Part')]),
  });

  get lineItems(): FormArray {
    return this.form.get('lineItems') as FormArray;
  }

  constructor() {
    // Recalculate live total whenever any form input changes (Zoneless-safe via Signal)
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.recalculateTotal();
    });
  }

  ngOnInit(): void {
    this.loadVehicles();
    this.loadWorkOrders();
  }

  private createLineItemGroup(defaultType: LineItemType = 'Part'): FormGroup {
    return this.fb.group({
      itemType: [defaultType, Validators.required],
      description: ['', [Validators.required, Validators.maxLength(150)]],
      quantity: [1, [Validators.required, Validators.min(0.1)]],
      unitCost: [0, [Validators.required, Validators.min(0)]],
    });
  }

  addLineItem(): void {
    this.lineItems.push(this.createLineItemGroup('Labor'));
    this.recalculateTotal();
  }

  removeLineItem(index: number): void {
    if (this.lineItems.length > 1) {
      this.lineItems.removeAt(index);
      this.recalculateTotal();
    }
  }

  private recalculateTotal(): void {
    const items = this.lineItems.getRawValue() as { quantity: number; unitCost: number }[];
    const total = items.reduce(
      (sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unitCost) || 0),
      0
    );
    this.liveTotalCost.set(total);
  }

  toggleForm(): void {
    this.showForm.update((open) => !open);
  }

  onStatusFilterChange(status: WorkOrderStatus | ''): void {
    this.statusFilter.set(status);
    this.loadWorkOrders();
  }

  onPriorityFilterChange(priority: WorkOrderPriority | ''): void {
    this.priorityFilter.set(priority);
    this.loadWorkOrders();
  }

  onVehicleFilterChange(vehicleId: number | null): void {
    this.vehicleFilter.set(vehicleId);
    this.loadWorkOrders();
  }

  loadVehicles(): void {
    this.api.getVehicles({ page: 1, pageSize: 50 }).subscribe((res) => {
      this.vehicles.set(res.items);
    });
  }

  loadWorkOrders(): void {
    this.loading.set(true);
    this.errorMessage.set(null);

    this.api
      .getWorkOrders({
        status: this.statusFilter(),
        priority: this.priorityFilter(),
        vehicleId: this.vehicleFilter(),
      })
      .subscribe({
        next: (list) => {
          this.workOrders.set(list);
          this.loading.set(false);
        },
        error: () => {
          this.errorMessage.set('Failed to load work orders.');
          this.loading.set(false);
        },
      });
  }

  onSubmit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.errorMessage.set(null);

    const payload = this.form.getRawValue() as CreateWorkOrderPayload;
    this.api.createWorkOrder(payload).subscribe({
      next: () => {
        this.submitting.set(false);
        this.showForm.set(false);
        this.resetForm();
        this.loadWorkOrders();
        this.loadVehicles();
      },
      error: (err: HttpErrorResponse) => {
        this.submitting.set(false);
        this.errorMessage.set(err.error?.message || 'Failed to create work order.');
      },
    });
  }

  changeStatus(
    wo: WorkOrder,
    newStatus: WorkOrderStatus,
    completePmSchedules: boolean
  ): void {
    this.errorMessage.set(null);

    this.api
      .updateWorkOrderStatus(wo.id, {
        status: newStatus,
        rowVersion: wo.rowVersion,
        completePmSchedules,
      })
      .subscribe({
        next: () => {
          this.loadWorkOrders();
          this.loadVehicles();
        },
        error: (err: HttpErrorResponse) => {
          // Surface SQL Server optimistic concurrency conflicts (HTTP 409) clearly to the user
          if (err.status === 409) {
            this.errorMessage.set(
              err.error?.message ||
              'Conflict: This work order was updated by another user. Please reload.'
            );
          } else {
            this.errorMessage.set(err.error?.message || 'Failed to update work order status.');
          }
        },
      });
  }

  private resetForm(): void {
    this.lineItems.clear();
    this.lineItems.push(this.createLineItemGroup('Part'));
    this.form.reset({
      vehicleId: 0,
      title: '',
      description: '',
      priority: 'Medium',
      startImmediately: true,
    });
    this.liveTotalCost.set(0);
  }
}
