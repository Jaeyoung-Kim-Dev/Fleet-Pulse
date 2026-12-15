using FleetPulse.Api.Data;
using FleetPulse.Api.DTOs;
using FleetPulse.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FleetPulse.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class DashboardController : ControllerBase
{
    private readonly FleetDbContext _db;

    public DashboardController(FleetDbContext db)
    {
        _db = db;
    }

    // GET /api/dashboard/summary
    [HttpGet("summary")]
    public async Task<ActionResult<DashboardSummaryDto>> GetSummary()
    {
        var totalVehicles = await _db.Vehicles.CountAsync();
        var activeVehicles = await _db.Vehicles.CountAsync(v => v.Status == VehicleStatus.Active);
        var inShopVehicles = await _db.Vehicles.CountAsync(v => v.Status == VehicleStatus.InShop);
        var outOfServiceVehicles = await _db.Vehicles.CountAsync(v => v.Status == VehicleStatus.OutOfService);

        var availabilityRate = totalVehicles == 0
            ? 0m
            : Math.Round((decimal)activeVehicles / totalVehicles * 100m, 1);

        var pmDueCount = await _db.Vehicles.CountAsync(v =>
            v.PmSchedules.Any(pm => v.CurrentOdometerKm >= pm.LastCompletedOdometerKm + pm.IntervalKm));

        var openWorkOrdersCount = await _db.WorkOrders.CountAsync(w =>
            w.Status == WorkOrderStatus.Open || w.Status == WorkOrderStatus.InProgress);

        // Cast to nullable decimal to safely handle empty tables in SQL Server
        var totalMaintenanceCost = await _db.WorkOrders
            .Where(w => w.Status != WorkOrderStatus.Cancelled)
            .SumAsync(w => (decimal?)w.TotalCost) ?? 0m;

        var totalFuelCost = await _db.FuelLogs
            .SumAsync(f => (decimal?)f.TotalCost) ?? 0m;

        return Ok(new DashboardSummaryDto(
            totalVehicles,
            activeVehicles,
            inShopVehicles,
            outOfServiceVehicles,
            availabilityRate,
            pmDueCount,
            openWorkOrdersCount,
            totalMaintenanceCost,
            totalFuelCost
        ));
    }
}
