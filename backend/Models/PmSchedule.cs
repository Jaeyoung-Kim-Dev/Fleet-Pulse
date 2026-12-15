namespace FleetPulse.Api.Models;

// Preventive Maintenance (PM) schedule rule per vehicle
public class PmSchedule
{
    public int Id { get; set; }
    public int VehicleId { get; set; }

    // e.g., "Oil & Filter Change", "EV Battery & Brake Inspection"
    public string TaskName { get; set; } = string.Empty;
    public int IntervalKm { get; set; }
    public int LastCompletedOdometerKm { get; set; }
    public DateTime? LastCompletedAt { get; set; }

    public Vehicle Vehicle { get; set; } = null!;
}