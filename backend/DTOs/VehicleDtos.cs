using System.ComponentModel.DataAnnotations;
using FleetPulse.Api.Models;

namespace FleetPulse.Api.DTOs;

public record PagedResult<T>(
    IReadOnlyList<T> Items,
    int TotalCount,
    int Page,
    int PageSize,
    int TotalPages
);

public record VehicleSummaryDto(
    int Id,
    string AssetCode,
    string Make,
    string Model,
    int Year,
    FuelType FuelType,
    int CurrentOdometerKm,
    VehicleStatus Status,
    bool IsPmDue,
    int OpenWorkOrderCount
);

public record PmScheduleDto(
    int Id,
    string TaskName,
    int IntervalKm,
    int LastCompletedOdometerKm,
    int NextDueOdometerKm,
    bool IsDue,
    DateTime? LastCompletedAt
);

public record FuelLogDto(
    int Id,
    DateTime LoggedAt,
    int OdometerKm,
    decimal Quantity,
    decimal TotalCost,
    string StationName
);

public record VehicleDetailDto(
    int Id,
    string AssetCode,
    string Make,
    string Model,
    int Year,
    FuelType FuelType,
    int CurrentOdometerKm,
    VehicleStatus Status,
    DateTime CreatedAt,
    IReadOnlyList<PmScheduleDto> PmSchedules,
    IReadOnlyList<FuelLogDto> RecentFuelLogs
);

public record CreateVehicleDto(
    [Required, MaxLength(32)] string AssetCode,
    [Required, MaxLength(50)] string Make,
    [Required, MaxLength(50)] string Model,
    [Range(1990, 2030)] int Year,
    FuelType FuelType,
    [Range(0, 2_000_000)] int CurrentOdometerKm,
    [MaxLength(120)] string? DefaultPmTaskName,
    [Range(1000, 100_000)] int? DefaultPmIntervalKm
);

public record CreateFuelLogDto(
    [Range(0, 2_000_000)] int OdometerKm,
    [Range(0.01, 10_000)] decimal Quantity,
    [Range(0, 100_000)] decimal TotalCost,
    [MaxLength(100)] string StationName
);