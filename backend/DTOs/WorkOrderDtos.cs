using System.ComponentModel.DataAnnotations;
using FleetPulse.Api.Models;

namespace FleetPulse.Api.DTOs;

public record WorkOrderLineItemDto(
    int Id,
    LineItemType ItemType,
    string Description,
    decimal Quantity,
    decimal UnitCost,
    decimal LineTotal
);

public record WorkOrderDto(
    int Id,
    string WorkOrderNumber,
    int VehicleId,
    string VehicleAssetCode,
    string VehicleDisplayName,
    string Title,
    string Description,
    WorkOrderStatus Status,
    WorkOrderPriority Priority,
    int OdometerAtServiceKm,
    decimal TotalCost,
    DateTime CreatedAt,
    DateTime? CompletedAt,
    string RowVersion,
    IReadOnlyList<WorkOrderLineItemDto> LineItems
);

public record CreateWorkOrderLineItemDto(
    LineItemType ItemType,
    [Required, MaxLength(150)] string Description,
    [Range(0.1, 1000)] decimal Quantity,
    [Range(0, 100_000)] decimal UnitCost
);

public record CreateWorkOrderDto(
    int VehicleId,
    [Required, MaxLength(150)] string Title,
    [MaxLength(1000)] string Description,
    WorkOrderPriority Priority,
    bool StartImmediately,
    [MinLength(1)] List<CreateWorkOrderLineItemDto> LineItems
);

public record UpdateWorkOrderStatusDto(
    WorkOrderStatus Status,
    // Base64-encoded SQL Server rowversion for optimistic concurrency check
    [Required] string RowVersion,
    // When completing a work order, optionally reset overdue PM schedules for this vehicle
    bool CompletePmSchedules = false
);

public record DashboardSummaryDto(
    int TotalVehicles,
    int ActiveVehicles,
    int InShopVehicles,
    int OutOfServiceVehicles,
    decimal AvailabilityRatePercent,
    int PmDueVehiclesCount,
    int OpenWorkOrdersCount,
    decimal TotalMaintenanceCost,
    decimal TotalFuelCost
);