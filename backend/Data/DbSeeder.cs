using FleetPulse.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace FleetPulse.Api.Data;

public static class DbSeeder
{
    private const int TargetVehicleCount = 120;

    private static readonly (FuelType Fuel, string Prefix, string Make, string Model, string PmTask, int PmIntervalKm, string[] Stations)[] Catalog =
    {
        (FuelType.EV, "CAL-EV", "Ford", "E-Transit Cargo", "EV Battery & Brake Inspection", 15000,
            new[] { "City Depot Fast Charger #1", "City Depot Fast Charger #2", "North Yard EV Hub" }),
        (FuelType.EV, "CAL-EV", "Ford", "F-150 Lightning Pro", "EV Drivetrain & Tire Rotation", 12000,
            new[] { "City Depot Fast Charger #2", "Downtown Municipal Charger", "South Ops EV Bay" }),
        (FuelType.EV, "CAL-EV", "Chevrolet", "BrightDrop Zevo 600", "High-Voltage & Brake Service", 15000,
            new[] { "North Yard EV Hub", "West District Charger #3" }),

        (FuelType.Diesel, "CAL-DSL", "Freightliner", "M2 106 Utility", "Diesel Oil & DPF Filter Service", 10000,
            new[] { "Municipal Fuel Island A", "Heavy Fleet Diesel Bay #1", "East Yard Fuel Depot" }),
        (FuelType.Diesel, "CAL-DSL", "International", "MV607 Dump Truck", "Heavy-Duty 10,000km PM & Hydraulics", 10000,
            new[] { "Heavy Fleet Diesel Bay #1", "North Operations Fuel Island" }),
        (FuelType.Diesel, "CAL-DSL", "Ford", "F-550 Super Duty", "Diesel Fuel Filter & Chassis Lube", 12000,
            new[] { "Municipal Fuel Island A", "South Yard Diesel Pump" }),

        (FuelType.Gas, "CAL-GAS", "Chevrolet", "Silverado 1500 Fleet", "Standard 8,000km Oil & Safety PM", 8000,
            new[] { "Municipal Fuel Island B", "Central Garage Gas Pump", "West District Fuel Station" }),
        (FuelType.Gas, "CAL-GAS", "Ford", "Explorer Police Interceptor", "Patrol 6,000km Severe-Duty PM", 6000,
            new[] { "District 1 Patrol Fuel Bay", "Central Garage Gas Pump" }),
        (FuelType.Gas, "CAL-GAS", "RAM", "ProMaster 2500 Van", "Standard 8,000km Van PM", 8000,
            new[] { "Municipal Fuel Island B", "East Yard Fuel Depot" }),

        (FuelType.Hybrid, "CAL-HYB", "Ford", "Maverick Hybrid Fleet", "Hybrid 10,000km Oil & Battery Check", 10000,
            new[] { "Central Garage Gas Pump", "Downtown Fleet Station" }),
        (FuelType.Hybrid, "CAL-HYB", "Toyota", "RAV4 Hybrid Municipal", "Hybrid 10,000km Inspection", 10000,
            new[] { "Municipal Fuel Island B", "West District Fuel Station" })
    };

    private static readonly (string Title, string Description, string PartName, decimal PartCost, decimal LaborHours)[] MaintenanceTemplates =
    {
        ("Front Brake Pad & Rotor Replacement", "Technician noted excessive pad wear during routine inspection.", "Heavy-Duty Brake Pad & Rotor Kit", 240.00m, 2.5m),
        ("Scheduled Preventive Maintenance Service", "Full fluid, filter, and multi-point safety inspection.", "OEM Filter & Synthetic Oil Kit", 135.00m, 1.5m),
        ("Winter Tire Swap & Wheel Alignment", "Seasonal tire changeover and four-wheel alignment check.", "Commercial All-Weather Tire Set (Balanced)", 480.00m, 2.0m),
        ("Suspension Strut & Bushing Repair", "Operator reported clunking noise over rough pavement.", "Front Strut Assembly & Bushing Kit", 310.00m, 3.0m),
        ("12V Auxiliary Battery & Alternator Check", "Cold-weather start issue reported at morning dispatch.", "AGM Heavy-Duty Fleet Battery", 215.00m, 1.0m),
        ("HVAC Cabin Blower & Heater Core Service", "Defroster airflow below winter operating standard.", "HVAC Blower Motor Assembly", 175.00m, 2.0m)
    };

    public static async Task SeedAsync(FleetDbContext context)
    {
        var existingCount = await context.Vehicles.CountAsync();
        if (existingCount >= TargetVehicleCount)
            return;

        // Track existing asset codes so we safely append without duplicating existing records
        var existingCodes = new HashSet<string>(
            await context.Vehicles.Select(v => v.AssetCode).ToListAsync(),
            StringComparer.OrdinalIgnoreCase);

        // Fixed seed for reproducible, realistic demo data
        var rng = new Random(2026);
        var now = DateTime.UtcNow;
        var newVehicles = new List<Vehicle>();

        int toCreate = TargetVehicleCount - existingCount;
        int codeSequence = 100;

        for (int i = 0; i < toCreate; i++)
        {
            var spec = Catalog[i % Catalog.Length];

            string assetCode;
            do
            {
                codeSequence++;
                assetCode = $"{spec.Prefix}-{codeSequence:D3}";
            } while (!existingCodes.Add(assetCode));

            int year = rng.Next(2019, 2027);
            int currentOdometer = rng.Next(8_000, 145_000);

            // Distribute status: ~76% Active, ~15% InShop, ~9% OutOfService
            int statusRoll = rng.Next(100);
            var status = statusRoll < 76
                ? VehicleStatus.Active
                : statusRoll < 91
                    ? VehicleStatus.InShop
                    : VehicleStatus.OutOfService;

            // Make ~22% of vehicles overdue for Preventive Maintenance (PM)
            bool makePmDue = rng.Next(100) < 22;
            int lastCompletedOdo = makePmDue
                ? Math.Max(0, currentOdometer - spec.PmIntervalKm - rng.Next(200, 3500))
                : Math.Max(0, currentOdometer - rng.Next(500, spec.PmIntervalKm - 500));

            var vehicle = new Vehicle
            {
                AssetCode = assetCode,
                Make = spec.Make,
                Model = spec.Model,
                Year = year,
                FuelType = spec.Fuel,
                CurrentOdometerKm = currentOdometer,
                Status = status,
                CreatedAt = now.AddDays(-rng.Next(30, 720)),
                PmSchedules = new List<PmSchedule>
                {
                    new()
                    {
                        TaskName = spec.PmTask,
                        IntervalKm = spec.PmIntervalKm,
                        LastCompletedOdometerKm = lastCompletedOdo,
                        LastCompletedAt = now.AddDays(-rng.Next(20, 180))
                    }
                },
                FuelLogs = new List<FuelLog>()
            };

            // Add 2 recent fuel/charging logs with ascending odometer readings
            int logCount = rng.Next(1, 4);
            for (int l = logCount; l >= 1; l--)
            {
                int logOdo = Math.Max(1000, currentOdometer - (l - 1) * rng.Next(250, 650));
                decimal qty = spec.Fuel switch
                {
                    FuelType.EV => Math.Round((decimal)(rng.NextDouble() * 55 + 25), 2),      // kWh
                    FuelType.Diesel => Math.Round((decimal)(rng.NextDouble() * 90 + 40), 2),  // Liters
                    FuelType.Hybrid => Math.Round((decimal)(rng.NextDouble() * 25 + 15), 2),  // Liters
                    _ => Math.Round((decimal)(rng.NextDouble() * 45 + 25), 2)                 // Liters
                };
                decimal unitPrice = spec.Fuel switch
                {
                    FuelType.EV => 0.22m,
                    FuelType.Diesel => 1.68m,
                    _ => 1.52m
                };

                vehicle.FuelLogs.Add(new FuelLog
                {
                    OdometerKm = logOdo,
                    Quantity = qty,
                    TotalCost = Math.Round(qty * unitPrice, 2),
                    StationName = spec.Stations[rng.Next(spec.Stations.Length)],
                    LoggedAt = now.AddDays(-(l * rng.Next(4, 12)))
                });
            }

            newVehicles.Add(vehicle);
        }

        context.Vehicles.AddRange(newVehicles);
        await context.SaveChangesAsync();

        // Seed realistic Work Orders for InShop vehicles and a sample of historical/open orders
        var existingWoNumbers = new HashSet<string>(
            await context.WorkOrders.Select(w => w.WorkOrderNumber).ToListAsync(),
            StringComparer.OrdinalIgnoreCase);

        var newWorkOrders = new List<WorkOrder>();
        int woSeq = 1;

        foreach (var v in newVehicles)
        {
            WorkOrderStatus? targetWoStatus = null;

            if (v.Status == VehicleStatus.InShop)
            {
                targetWoStatus = WorkOrderStatus.InProgress;
            }
            else if (v.Status == VehicleStatus.Active)
            {
                int woRoll = rng.Next(100);
                if (woRoll < 8) targetWoStatus = WorkOrderStatus.Open;
                else if (woRoll < 20) targetWoStatus = WorkOrderStatus.Completed;
            }

            if (targetWoStatus is null)
                continue;

            string woNumber;
            do
            {
                woNumber = $"WO-SEED-{woSeq:D4}";
                woSeq++;
            } while (!existingWoNumbers.Add(woNumber));

            var tpl = MaintenanceTemplates[rng.Next(MaintenanceTemplates.Length)];
            decimal laborRate = 115.00m;
            decimal totalCost = tpl.PartCost + (tpl.LaborHours * laborRate);

            var priorities = Enum.GetValues<WorkOrderPriority>();
            var priority = priorities[rng.Next(priorities.Length)];
            var createdAt = now.AddDays(-rng.Next(1, 45));

            newWorkOrders.Add(new WorkOrder
            {
                WorkOrderNumber = woNumber,
                VehicleId = v.Id,
                Title = tpl.Title,
                Description = tpl.Description,
                Status = targetWoStatus.Value,
                Priority = priority,
                OdometerAtServiceKm = v.CurrentOdometerKm,
                TotalCost = totalCost,
                CreatedAt = createdAt,
                CompletedAt = targetWoStatus == WorkOrderStatus.Completed
                    ? createdAt.AddDays(rng.Next(1, 4))
                    : null,
                LineItems = new List<WorkOrderLineItem>
                {
                    new()
                    {
                        ItemType = LineItemType.Part,
                        Description = tpl.PartName,
                        Quantity = 1,
                        UnitCost = tpl.PartCost
                    },
                    new()
                    {
                        ItemType = LineItemType.Labor,
                        Description = "Certified Fleet Technician (Hours)",
                        Quantity = tpl.LaborHours,
                        UnitCost = laborRate
                    }
                }
            });
        }

        if (newWorkOrders.Count > 0)
        {
            context.WorkOrders.AddRange(newWorkOrders);
            await context.SaveChangesAsync();
        }
    }
}
