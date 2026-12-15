namespace FleetPulse.Api.Models;

public class Vehicle
{
    public int Id { get; set; }

    // Unique municipal or fleet asset identifier (e.g., "NYC-EV-101")
    public string AssetCode { get; set; } = string.Empty;
    public string Make { get; set; } = string.Empty;
    public string Model { get; set; } = string.Empty;
    public int Year { get; set; }
    public FuelType FuelType { get; set; } = FuelType.Gas;

    // Current odometer reading in kilometers
    public int CurrentOdometerKm { get; set; }
    public VehicleStatus Status { get; set; } = VehicleStatus.Active;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    // Navigation properties (1:N relationships)
    public ICollection<FuelLog> FuelLogs { get; set; } = new List<FuelLog>();
    public ICollection<PmSchedule> PmSchedules { get; set; } = new List<PmSchedule>();
    public ICollection<WorkOrder> WorkOrders { get; set; } = new List<WorkOrder>();
}