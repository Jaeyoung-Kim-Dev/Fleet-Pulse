namespace FleetPulse.Api.Models;

public class WorkOrderLineItem
{
    public int Id { get; set; }
    public int WorkOrderId { get; set; }
    public LineItemType ItemType { get; set; } = LineItemType.Part;
    public string Description { get; set; } = string.Empty;
    public decimal Quantity { get; set; } = 1;
    public decimal UnitCost { get; set; }

    public WorkOrder WorkOrder { get; set; } = null!;
}