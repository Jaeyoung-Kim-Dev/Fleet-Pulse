using FleetPulse.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace FleetPulse.Api.Data;

public static class DbSeeder
{
    public static async Task SeedAsync(FleetDbContext context)
    {
        // Skip seeding if vehicles already exist
        if (await context.Vehicles.AnyAsync())
            return;

        var vehicles = new List<Vehicle>
        {
            new()
            {
                AssetCode = "CAL-EV-101",
                Make = "Ford",
                Model = "E-Transit Cargo",
                Year = 2024,
                FuelType = FuelType.EV,
                CurrentOdometerKm = 18500,
                Status = VehicleStatus.Active,
                PmSchedules = new List<PmSchedule>
                {
                    new() { TaskName = "EV Battery & Brake Inspection", IntervalKm = 15000, LastCompletedOdometerKm = 5000, LastCompletedAt = DateTime.UtcNow.AddMonths(-4) }
                },
                FuelLogs = new List<FuelLog>
                {
                    new() { OdometerKm = 18200, Quantity = 64.5m, TotalCost = 14.20m, StationName = "City Depot Fast Charger #2", LoggedAt = DateTime.UtcNow.AddDays(-3) }
                }
            },
            new()
            {
                AssetCode = "CAL-DSL-204",
                Make = "Freightliner",
                Model = "M2 106 Utility",
                Year = 2022,
                FuelType = FuelType.Diesel,
                CurrentOdometerKm = 62400,
                Status = VehicleStatus.Active,
                PmSchedules = new List<PmSchedule>
                {
                    // Intentionally overdue (62400 >= 50000 + 10000) to demonstrate PM Due alert
                    new() { TaskName = "Diesel Oil & Filter Service", IntervalKm = 10000, LastCompletedOdometerKm = 50000, LastCompletedAt = DateTime.UtcNow.AddMonths(-5) }
                },
                FuelLogs = new List<FuelLog>
                {
                    new() { OdometerKm = 62000, Quantity = 110.0m, TotalCost = 178.50m, StationName = "Municipal Fuel Island A", LoggedAt = DateTime.UtcNow.AddDays(-2) }
                }
            },
            new()
            {
                AssetCode = "CAL-GAS-309",
                Make = "Chevrolet",
                Model = "Silverado 1500 Fleet",
                Year = 2023,
                FuelType = FuelType.Gas,
                CurrentOdometerKm = 34100,
                Status = VehicleStatus.InShop,
                PmSchedules = new List<PmSchedule>
                {
                    new() { TaskName = "Standard 8,000km PM", IntervalKm = 8000, LastCompletedOdometerKm = 30000, LastCompletedAt = DateTime.UtcNow.AddMonths(-2) }
                }
            }
        };

        context.Vehicles.AddRange(vehicles);
        await context.SaveChangesAsync();

        // Add an active Work Order for the vehicle currently in shop
        var shopVehicle = vehicles[2];
        var workOrder = new WorkOrder
        {
            WorkOrderNumber = "WO-2026-0001",
            VehicleId = shopVehicle.Id,
            Title = "Front Brake Pad & Rotor Replacement",
            Description = "Driver reported squeaking during braking on winter patrol route.",
            Status = WorkOrderStatus.InProgress,
            Priority = WorkOrderPriority.High,
            OdometerAtServiceKm = shopVehicle.CurrentOdometerKm,
            TotalCost = 520.00m,
            LineItems = new List<WorkOrderLineItem>
            {
                new() { ItemType = LineItemType.Part, Description = "Heavy-Duty Brake Pad Set", Quantity = 1, UnitCost = 220.00m },
                new() { ItemType = LineItemType.Labor, Description = "Certified Fleet Technician (Hours)", Quantity = 2.5m, UnitCost = 120.00m }
            }
        };

        context.WorkOrders.Add(workOrder);
        await context.SaveChangesAsync();
    }
}
