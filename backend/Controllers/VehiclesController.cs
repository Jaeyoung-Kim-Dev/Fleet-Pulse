using FleetPulse.Api.Data;
using FleetPulse.Api.DTOs;
using FleetPulse.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FleetPulse.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VehiclesController : ControllerBase
{
    private readonly FleetDbContext _db;

    public VehiclesController(FleetDbContext db)
    {
        _db = db;
    }

    // GET /api/vehicles?search=CAL&fuelType=EV&status=Active&pmDueOnly=true&page=1&pageSize=10
    [HttpGet]
    public async Task<ActionResult<PagedResult<VehicleSummaryDto>>> GetVehicles(
        [FromQuery] string? search,
        [FromQuery] FuelType? fuelType,
        [FromQuery] VehicleStatus? status,
        [FromQuery] bool pmDueOnly = false,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 10)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 50);

        // Use AsNoTracking() for read-only queries to reduce EF Core memory overhead
        IQueryable<Vehicle> query = _db.Vehicles.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            query = query.Where(v =>
                v.AssetCode.Contains(term) ||
                v.Make.Contains(term) ||
                v.Model.Contains(term));
        }

        if (fuelType.HasValue)
            query = query.Where(v => v.FuelType == fuelType.Value);

        if (status.HasValue)
            query = query.Where(v => v.Status == status.Value);

        if (pmDueOnly)
        {
            // Translates directly to SQL EXISTS clause in SQL Server
            query = query.Where(v => v.PmSchedules.Any(
                pm => v.CurrentOdometerKm >= pm.LastCompletedOdometerKm + pm.IntervalKm));
        }

        var totalCount = await query.CountAsync();

        // SQL projection directly into DTOs avoids over-fetching related entities
        var items = await query
            .OrderBy(v => v.AssetCode)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .Select(v => new VehicleSummaryDto(
                v.Id,
                v.AssetCode,
                v.Make,
                v.Model,
                v.Year,
                v.FuelType,
                v.CurrentOdometerKm,
                v.Status,
                v.PmSchedules.Any(pm => v.CurrentOdometerKm >= pm.LastCompletedOdometerKm + pm.IntervalKm),
                v.WorkOrders.Count(w => w.Status == WorkOrderStatus.Open || w.Status == WorkOrderStatus.InProgress)
            ))
            .ToListAsync();

        var totalPages = (int)Math.Ceiling(totalCount / (double)pageSize);
        return Ok(new PagedResult<VehicleSummaryDto>(items, totalCount, page, pageSize, totalPages));
    }

    // GET /api/vehicles/{id}
    [HttpGet("{id:int}")]
    public async Task<ActionResult<VehicleDetailDto>> GetVehicle(int id)
    {
        var vehicle = await _db.Vehicles
            .AsNoTracking()
            .Include(v => v.PmSchedules)
            .Include(v => v.FuelLogs.OrderByDescending(f => f.LoggedAt).Take(10))
            .FirstOrDefaultAsync(v => v.Id == id);

        if (vehicle is null)
            return NotFound(new { message = $"Vehicle {id} not found." });

        var dto = new VehicleDetailDto(
            vehicle.Id,
            vehicle.AssetCode,
            vehicle.Make,
            vehicle.Model,
            vehicle.Year,
            vehicle.FuelType,
            vehicle.CurrentOdometerKm,
            vehicle.Status,
            vehicle.CreatedAt,
            vehicle.PmSchedules.Select(pm =>
            {
                var nextDue = pm.LastCompletedOdometerKm + pm.IntervalKm;
                return new PmScheduleDto(
                    pm.Id,
                    pm.TaskName,
                    pm.IntervalKm,
                    pm.LastCompletedOdometerKm,
                    nextDue,
                    vehicle.CurrentOdometerKm >= nextDue,
                    pm.LastCompletedAt
                );
            }).ToList(),
            vehicle.FuelLogs.Select(f => new FuelLogDto(
                f.Id,
                f.LoggedAt,
                f.OdometerKm,
                f.Quantity,
                f.TotalCost,
                f.StationName
            )).ToList()
        );

        return Ok(dto);
    }

    // POST /api/vehicles
    [HttpPost]
    public async Task<ActionResult<VehicleSummaryDto>> CreateVehicle([FromBody] CreateVehicleDto dto)
    {
        var exists = await _db.Vehicles.AnyAsync(v => v.AssetCode == dto.AssetCode);
        if (exists)
            return Conflict(new { message = $"Asset code '{dto.AssetCode}' already exists." });

        var vehicle = new Vehicle
        {
            AssetCode = dto.AssetCode.Trim().ToUpperInvariant(),
            Make = dto.Make.Trim(),
            Model = dto.Model.Trim(),
            Year = dto.Year,
            FuelType = dto.FuelType,
            CurrentOdometerKm = dto.CurrentOdometerKm,
            Status = VehicleStatus.Active
        };

        // Attach a default PM schedule if provided
        if (!string.IsNullOrWhiteSpace(dto.DefaultPmTaskName) && dto.DefaultPmIntervalKm.HasValue)
        {
            vehicle.PmSchedules.Add(new PmSchedule
            {
                TaskName = dto.DefaultPmTaskName.Trim(),
                IntervalKm = dto.DefaultPmIntervalKm.Value,
                LastCompletedOdometerKm = dto.CurrentOdometerKm,
                LastCompletedAt = DateTime.UtcNow
            });
        }

        _db.Vehicles.Add(vehicle);
        await _db.SaveChangesAsync();

        var result = new VehicleSummaryDto(
            vehicle.Id,
            vehicle.AssetCode,
            vehicle.Make,
            vehicle.Model,
            vehicle.Year,
            vehicle.FuelType,
            vehicle.CurrentOdometerKm,
            vehicle.Status,
            false,
            0
        );

        return CreatedAtAction(nameof(GetVehicle), new { id = vehicle.Id }, result);
    }

    // POST /api/vehicles/{id}/fuel-logs
    [HttpPost("{id:int}/fuel-logs")]
    public async Task<ActionResult> AddFuelLog(int id, [FromBody] CreateFuelLogDto dto)
    {
        var vehicle = await _db.Vehicles
            .Include(v => v.PmSchedules)
            .FirstOrDefaultAsync(v => v.Id == id);

        if (vehicle is null)
            return NotFound(new { message = $"Vehicle {id} not found." });

        if (dto.OdometerKm < vehicle.CurrentOdometerKm)
        {
            return BadRequest(new
            {
                message = $"Odometer ({dto.OdometerKm} km) cannot be lower than current vehicle reading ({vehicle.CurrentOdometerKm} km)."
            });
        }

        var log = new FuelLog
        {
            VehicleId = vehicle.Id,
            OdometerKm = dto.OdometerKm,
            Quantity = dto.Quantity,
            TotalCost = dto.TotalCost,
            StationName = dto.StationName.Trim(),
            LoggedAt = DateTime.UtcNow
        };

        // Update vehicle odometer and check if any PM schedule became overdue
        vehicle.CurrentOdometerKm = dto.OdometerKm;
        _db.FuelLogs.Add(log);
        await _db.SaveChangesAsync();

        var isPmDue = vehicle.PmSchedules.Any(
            pm => vehicle.CurrentOdometerKm >= pm.LastCompletedOdometerKm + pm.IntervalKm);

        return Ok(new
        {
            fuelLogId = log.Id,
            updatedOdometerKm = vehicle.CurrentOdometerKm,
            isPmDue
        });
    }
}
