namespace FleetPulse.Api.Models;

public class FuelLog
{
    public int Id { get; set; }
    public int VehicleId { get; set; }
    public DateTime LoggedAt { get; set; } = DateTime.UtcNow;

    // Odometer reading at the time of fueling or charging
    public int OdometerKm { get; set; }

    // Liters for Gas/Diesel/Hybrid, kWh for EV
    public decimal Quantity { get; set; }
    public decimal TotalCost { get; set; }
    public string StationName { get; set; } = string.Empty;

    public Vehicle Vehicle { get; set; } = null!;
}