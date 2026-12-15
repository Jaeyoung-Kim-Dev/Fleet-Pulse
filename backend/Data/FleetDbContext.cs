using FleetPulse.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace FleetPulse.Api.Data;

public class FleetDbContext : DbContext
{
    public FleetDbContext(DbContextOptions<FleetDbContext> options) : base(options) { }

    public DbSet<Vehicle> Vehicles => Set<Vehicle>();
    public DbSet<FuelLog> FuelLogs => Set<FuelLog>();
    public DbSet<PmSchedule> PmSchedules => Set<PmSchedule>();
    public DbSet<WorkOrder> WorkOrders => Set<WorkOrder>();
    public DbSet<WorkOrderLineItem> WorkOrderLineItems => Set<WorkOrderLineItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Vehicle>(entity =>
        {
            entity.HasIndex(v => v.AssetCode).IsUnique();
            entity.Property(v => v.AssetCode).HasMaxLength(32).IsRequired();
            entity.Property(v => v.Make).HasMaxLength(50).IsRequired();
            entity.Property(v => v.Model).HasMaxLength(50).IsRequired();

            // Store enums as readable strings in SQL Server
            entity.Property(v => v.FuelType).HasConversion<string>().HasMaxLength(20);
            entity.Property(v => v.Status).HasConversion<string>().HasMaxLength(20);
        });

        modelBuilder.Entity<FuelLog>(entity =>
        {
            entity.Property(f => f.Quantity).HasPrecision(10, 2);
            entity.Property(f => f.TotalCost).HasPrecision(18, 2);
            entity.Property(f => f.StationName).HasMaxLength(100);

            entity.HasOne(f => f.Vehicle)
                .WithMany(v => v.FuelLogs)
                .HasForeignKey(f => f.VehicleId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<PmSchedule>(entity =>
        {
            entity.Property(p => p.TaskName).HasMaxLength(120).IsRequired();

            entity.HasOne(p => p.Vehicle)
                .WithMany(v => v.PmSchedules)
                .HasForeignKey(p => p.VehicleId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<WorkOrder>(entity =>
        {
            entity.HasIndex(w => w.WorkOrderNumber).IsUnique();
            entity.Property(w => w.WorkOrderNumber).HasMaxLength(32).IsRequired();
            entity.Property(w => w.Title).HasMaxLength(150).IsRequired();
            entity.Property(w => w.Description).HasMaxLength(1000);
            entity.Property(w => w.TotalCost).HasPrecision(18, 2);
            entity.Property(w => w.Status).HasConversion<string>().HasMaxLength(20);
            entity.Property(w => w.Priority).HasConversion<string>().HasMaxLength(20);

            // Configure SQL Server rowversion for optimistic concurrency control
            entity.Property(w => w.RowVersion).IsRowVersion();

            entity.HasOne(w => w.Vehicle)
                .WithMany(v => v.WorkOrders)
                .HasForeignKey(w => w.VehicleId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<WorkOrderLineItem>(entity =>
        {
            entity.Property(li => li.Description).HasMaxLength(150).IsRequired();
            entity.Property(li => li.Quantity).HasPrecision(10, 2);
            entity.Property(li => li.UnitCost).HasPrecision(18, 2);
            entity.Property(li => li.ItemType).HasConversion<string>().HasMaxLength(20);

            entity.HasOne(li => li.WorkOrder)
                .WithMany(w => w.LineItems)
                .HasForeignKey(li => li.WorkOrderId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
