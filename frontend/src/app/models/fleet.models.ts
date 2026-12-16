export type FuelType = 'Gas' | 'Diesel' | 'Hybrid' | 'EV';
export type VehicleStatus = 'Active' | 'InShop' | 'OutOfService';
export type WorkOrderStatus = 'Open' | 'InProgress' | 'Completed' | 'Cancelled';
export type WorkOrderPriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type LineItemType = 'Part' | 'Labor';

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface VehicleSummary {
  id: number;
  assetCode: string;
  make: string;
  model: string;
  year: number;
  fuelType: FuelType;
  currentOdometerKm: number;
  status: VehicleStatus;
  isPmDue: boolean;
  openWorkOrderCount: number;
}

export interface DashboardSummary {
  totalVehicles: number;
  activeVehicles: number;
  inShopVehicles: number;
  outOfServiceVehicles: number;
  availabilityRatePercent: number;
  pmDueVehiclesCount: number;
openWorkOrdersCount: number;
  totalMaintenanceCost: number;
  totalFuelCost: number;
}

export interface WorkOrderLineItem {
  id: number;
  itemType: LineItemType;
  description: string;
  quantity: number;
  unitCost: number;
  lineTotal: number;
}

export interface WorkOrder {
  id: number;
  workOrderNumber: string;
  vehicleId: number;
  vehicleAssetCode: string;
  vehicleDisplayName: string;
  title: string;
  description: string;
  status: WorkOrderStatus;
  priority: WorkOrderPriority;
  odometerAtServiceKm: number;
  totalCost: number;
  createdAt: string;
  completedAt: string | null;
  rowVersion: string;
  lineItems: WorkOrderLineItem[];
}

export interface CreateWorkOrderPayload {
  vehicleId: number;
  title: string;
  description: string;
  priority: WorkOrderPriority;
  startImmediately: boolean;
  lineItems: {
    itemType: LineItemType;
    description: string;
    quantity: number;
    unitCost: number;
  }[];
}

export interface CreateFuelLogPayload {
  odometerKm: number;
  quantity: number;
  totalCost: number;
  stationName: string;
}

export interface CreateVehiclePayload {
  assetCode: string;
  make: string;
  model: string;
  year: number;
  fuelType: FuelType;
  currentOdometerKm: number;
  defaultPmTaskName?: string | null;
  defaultPmIntervalKm?: number | null;
}

export interface PmSchedule {
  id: number;
  taskName: string;
  intervalKm: number;
  lastCompletedOdometerKm: number;
  nextDueOdometerKm: number;
  isDue: boolean;
  lastCompletedAt: string | null;
}

export interface FuelLog {
  id: number;
  loggedAt: string;
  odometerKm: number;
  quantity: number;
  totalCost: number;
  stationName: string;
}

export interface VehicleDetail {
  id: number;
  assetCode: string;
  make: string;
  model: string;
  year: number;
  fuelType: FuelType;
  currentOdometerKm: number;
  status: VehicleStatus;
  createdAt: string;
  pmSchedules: PmSchedule[];
  recentFuelLogs: FuelLog[];
}

export interface AddFuelLogResponse {
  fuelLogId: number;
  updatedOdometerKm: number;
  isPmDue: boolean;
}


