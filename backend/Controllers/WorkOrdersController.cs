using FleetPulse.Api.Data;
using FleetPulse.Api.DTOs;
using FleetPulse.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace FleetPulse.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class WorkOrdersController : ControllerBase
{
    private readonly FleetDbContext _db;

    public WorkOrdersController(FleetDbContext db)
    {
        _db = db;
    }

    // GET /api/workorders?status=Open&vehicleId=1
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<WorkOrderDto>>> GetWorkOrders(
        [FromQuery] WorkOrderStatus? status,
        [FromQuery] WorkOrderPriority? priority,
        [FromQuery] int? vehicleId)
    {
        var query = _db.WorkOrders
            .AsNoTracking()
            .Include(w => w.Vehicle)
            .Include(w => w.LineItems)
            .AsQueryable();

        if (status.HasValue)
            query = query.Where(w => w.Status == status.Value);

        if (priority.HasValue)
            query = query.Where(w => w.Priority == priority.Value);

        if (vehicleId.HasValue)
            query = query.Where(w => w.VehicleId == vehicleId.Value);

        var workOrders = await query
            .OrderByDescending(w => w.CreatedAt)
            .ToListAsync();

        return Ok(workOrders.Select(MapToDto).ToList());
    }

    // GET /api/workorders/{id}
    [HttpGet("{id:int}")]
    public async Task<ActionResult<WorkOrderDto>> GetWorkOrder(int id)
    {
        var workOrder = await _db.WorkOrders
            .AsNoTracking()
            .Include(w => w.Vehicle)
            .Include(w => w.LineItems)
            .FirstOrDefaultAsync(w => w.Id == id);

        if (workOrder is null)
            return NotFound(new { message = $"Work Order {id} not found." });

        return Ok(MapToDto(workOrder));
    }

    // POST /api/workorders
    [HttpPost]
    public async Task<ActionResult<WorkOrderDto>> CreateWorkOrder([FromBody] CreateWorkOrderDto dto)
    {
        var vehicle = await _db.Vehicles.FindAsync(dto.VehicleId);
        if (vehicle is null)
            return NotFound(new { message = $"Vehicle {dto.VehicleId} not found." });

        // Use an explicit transaction so WorkOrder creation and Vehicle status update succeed or fail together
        await using var transaction = await _db.Database.BeginTransactionAsync();

        try
        {
            var nextSeq = await _db.WorkOrders.CountAsync() + 1;
            var woNumber = $"WO-{DateTime.UtcNow.Year}-{nextSeq:D4}";

            var lineItems = dto.LineItems.Select(li => new WorkOrderLineItem
            {
                ItemType = li.ItemType,
                Description = li.Description.Trim(),
                Quantity = li.Quantity,
                UnitCost = li.UnitCost
            }).ToList();

            // Always calculate total cost on the server to guarantee financial integrity
            var totalCost = lineItems.Sum(li => li.Quantity * li.UnitCost);

            var workOrder = new WorkOrder
            {
                WorkOrderNumber = woNumber,
                VehicleId = vehicle.Id,
                Title = dto.Title.Trim(),
                Description = dto.Description.Trim(),
                Status = dto.StartImmediately ? WorkOrderStatus.InProgress : WorkOrderStatus.Open,
                Priority = dto.Priority,
                OdometerAtServiceKm = vehicle.CurrentOdometerKm,
                TotalCost = totalCost,
                CreatedAt = DateTime.UtcNow,
                LineItems = lineItems
            };

            if (dto.StartImmediately)
            {
                vehicle.Status = VehicleStatus.InShop;
            }

            _db.WorkOrders.Add(workOrder);
            await _db.SaveChangesAsync();
            await transaction.CommitAsync();

            workOrder.Vehicle = vehicle;
            return CreatedAtAction(nameof(GetWorkOrder), new { id = workOrder.Id }, MapToDto(workOrder));
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    // PATCH /api/workorders/{id}/status
    [HttpPatch("{id:int}/status")]
    public async Task<ActionResult<WorkOrderDto>> UpdateStatus(
        int id,
        [FromBody] UpdateWorkOrderStatusDto dto)
    {
        byte[] clientRowVersion;
        try
        {
            clientRowVersion = Convert.FromBase64String(dto.RowVersion);
        }
        catch (FormatException)
        {
            return BadRequest(new { message = "Invalid RowVersion format." });
        }

        var workOrder = await _db.WorkOrders
            .Include(w => w.Vehicle)
                .ThenInclude(v => v.PmSchedules)
            .Include(w => w.LineItems)
            .FirstOrDefaultAsync(w => w.Id == id);

        if (workOrder is null)
            return NotFound(new { message = $"Work Order {id} not found." });

        // Attach the client's original RowVersion so SQL Server rejects stale updates
        _db.Entry(workOrder).Property(w => w.RowVersion).OriginalValue = clientRowVersion;

        await using var transaction = await _db.Database.BeginTransactionAsync();

        try
        {
            workOrder.Status = dto.Status;

            if (dto.Status == WorkOrderStatus.InProgress)
            {
                workOrder.Vehicle.Status = VehicleStatus.InShop;
            }
            else if (dto.Status == WorkOrderStatus.Completed)
            {
                workOrder.CompletedAt = DateTime.UtcNow;

                // Reset vehicle to Active if no other InProgress work orders remain
                var hasOtherActiveWork = await _db.WorkOrders.AnyAsync(w =>
                    w.VehicleId == workOrder.VehicleId &&
                    w.Id != workOrder.Id &&
                    w.Status == WorkOrderStatus.InProgress);

                if (!hasOtherActiveWork)
                {
                    workOrder.Vehicle.Status = VehicleStatus.Active;
                }

                // Optionally mark overdue PM schedules as completed at the service odometer reading
                if (dto.CompletePmSchedules)
                {
                    foreach (var pm in workOrder.Vehicle.PmSchedules)
                    {
                        if (workOrder.Vehicle.CurrentOdometerKm >= pm.LastCompletedOdometerKm + pm.IntervalKm)
                        {
                            pm.LastCompletedOdometerKm = workOrder.Vehicle.CurrentOdometerKm;
                            pm.LastCompletedAt = DateTime.UtcNow;
                        }
                    }
                }
            }
            else if (dto.Status == WorkOrderStatus.Cancelled)
            {
                var hasOtherActiveWork = await _db.WorkOrders.AnyAsync(w =>
                    w.VehicleId == workOrder.VehicleId &&
                    w.Id != workOrder.Id &&
                    w.Status == WorkOrderStatus.InProgress);

                if (!hasOtherActiveWork && workOrder.Vehicle.Status == VehicleStatus.InShop)
                {
                    workOrder.Vehicle.Status = VehicleStatus.Active;
                }
            }

            await _db.SaveChangesAsync();
            await transaction.CommitAsync();

            return Ok(MapToDto(workOrder));
        }
        catch (DbUpdateConcurrencyException)
        {
            await transaction.RollbackAsync();
            return Conflict(new
            {
                message = "This Work Order was modified by another technician. Please reload and try again."
            });
        }
        catch
        {
            await transaction.RollbackAsync();
            throw;
        }
    }

    private static WorkOrderDto MapToDto(WorkOrder w) => new(
        w.Id,
        w.WorkOrderNumber,
        w.VehicleId,
        w.Vehicle.AssetCode,
        $"{w.Vehicle.Year} {w.Vehicle.Make} {w.Vehicle.Model}",
        w.Title,
        w.Description,
        w.Status,
        w.Priority,
        w.OdometerAtServiceKm,
        w.TotalCost,
        w.CreatedAt,
        w.CompletedAt,
        Convert.ToBase64String(w.RowVersion),
        w.LineItems.Select(li => new WorkOrderLineItemDto(
            li.Id,
            li.ItemType,
            li.Description,
            li.Quantity,
            li.UnitCost,
            li.Quantity * li.UnitCost
        )).ToList()
    );
}
