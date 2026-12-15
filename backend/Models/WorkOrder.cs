namespace FleetPulse.Api.Models;

public class WorkOrder
{
    public int Id { get; set; }
    public string WorkOrderNumber { get; set; } = string.Empty;
    public int VehicleId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public WorkOrderStatus Status { get; set; } = WorkOrderStatus.Open;
    public WorkOrderPriority Priority { get; set; } = WorkOrderPriority.Medium;
    public int OdometerAtServiceKm { get; set; }
    public decimal TotalCost { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }

    // Optimistic concurrency token (SQL Server rowversion) to prevent conflicting edits
    public byte[] RowVersion { get; set; } = Array.Empty<byte>();

    public Vehicle Vehicle { get; set; } = null!;
    public ICollection<WorkOrderLineItem> LineItems { get; set; } = new List<WorkOrderLineItem>();
}