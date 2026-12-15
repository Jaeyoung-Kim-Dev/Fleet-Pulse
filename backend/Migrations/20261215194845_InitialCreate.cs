using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace FleetPulse.Api.Migrations;

/// <inheritdoc />
public partial class _20261215194845_InitialCreate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.CreateTable(
            name: "Vehicles",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                AssetCode = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                Make = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                Model = table.Column<string>(type: "nvarchar(50)", maxLength: 50, nullable: false),
                Year = table.Column<int>(type: "int", nullable: false),
                FuelType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                CurrentOdometerKm = table.Column<int>(type: "int", nullable: false),
                Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_Vehicles", x => x.Id);
            });

        migrationBuilder.CreateTable(
            name: "FuelLogs",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                VehicleId = table.Column<int>(type: "int", nullable: false),
                LoggedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                OdometerKm = table.Column<int>(type: "int", nullable: false),
                Quantity = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: false),
                TotalCost = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                StationName = table.Column<string>(type: "nvarchar(100)", maxLength: 100, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_FuelLogs", x => x.Id);
                table.ForeignKey(
                    name: "FK_FuelLogs_Vehicles_VehicleId",
                    column: x => x.VehicleId,
                    principalTable: "Vehicles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "PmSchedules",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                VehicleId = table.Column<int>(type: "int", nullable: false),
                TaskName = table.Column<string>(type: "nvarchar(120)", maxLength: 120, nullable: false),
                IntervalKm = table.Column<int>(type: "int", nullable: false),
                LastCompletedOdometerKm = table.Column<int>(type: "int", nullable: false),
                LastCompletedAt = table.Column<DateTime>(type: "datetime2", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_PmSchedules", x => x.Id);
                table.ForeignKey(
                    name: "FK_PmSchedules_Vehicles_VehicleId",
                    column: x => x.VehicleId,
                    principalTable: "Vehicles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateTable(
            name: "WorkOrders",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                WorkOrderNumber = table.Column<string>(type: "nvarchar(32)", maxLength: 32, nullable: false),
                VehicleId = table.Column<int>(type: "int", nullable: false),
                Title = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                Description = table.Column<string>(type: "nvarchar(1000)", maxLength: 1000, nullable: false),
                Status = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                Priority = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                OdometerAtServiceKm = table.Column<int>(type: "int", nullable: false),
                TotalCost = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false),
                CreatedAt = table.Column<DateTime>(type: "datetime2", nullable: false),
                CompletedAt = table.Column<DateTime>(type: "datetime2", nullable: true),
                RowVersion = table.Column<byte[]>(type: "rowversion", rowVersion: true, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_WorkOrders", x => x.Id);
                table.ForeignKey(
                    name: "FK_WorkOrders_Vehicles_VehicleId",
                    column: x => x.VehicleId,
                    principalTable: "Vehicles",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "WorkOrderLineItems",
            columns: table => new
            {
                Id = table.Column<int>(type: "int", nullable: false)
                    .Annotation("SqlServer:Identity", "1, 1"),
                WorkOrderId = table.Column<int>(type: "int", nullable: false),
                ItemType = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                Description = table.Column<string>(type: "nvarchar(150)", maxLength: 150, nullable: false),
                Quantity = table.Column<decimal>(type: "decimal(10,2)", precision: 10, scale: 2, nullable: false),
                UnitCost = table.Column<decimal>(type: "decimal(18,2)", precision: 18, scale: 2, nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_WorkOrderLineItems", x => x.Id);
                table.ForeignKey(
                    name: "FK_WorkOrderLineItems_WorkOrders_WorkOrderId",
                    column: x => x.WorkOrderId,
                    principalTable: "WorkOrders",
                    principalColumn: "Id",
                    onDelete: ReferentialAction.Cascade);
            });

        migrationBuilder.CreateIndex(
            name: "IX_FuelLogs_VehicleId",
            table: "FuelLogs",
            column: "VehicleId");

        migrationBuilder.CreateIndex(
            name: "IX_PmSchedules_VehicleId",
            table: "PmSchedules",
            column: "VehicleId");

        migrationBuilder.CreateIndex(
            name: "IX_Vehicles_AssetCode",
            table: "Vehicles",
            column: "AssetCode",
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_WorkOrderLineItems_WorkOrderId",
            table: "WorkOrderLineItems",
            column: "WorkOrderId");

        migrationBuilder.CreateIndex(
            name: "IX_WorkOrders_VehicleId",
            table: "WorkOrders",
            column: "VehicleId");

        migrationBuilder.CreateIndex(
            name: "IX_WorkOrders_WorkOrderNumber",
            table: "WorkOrders",
            column: "WorkOrderNumber",
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "FuelLogs");

        migrationBuilder.DropTable(
            name: "PmSchedules");

        migrationBuilder.DropTable(
            name: "WorkOrderLineItems");

        migrationBuilder.DropTable(
            name: "WorkOrders");

        migrationBuilder.DropTable(
            name: "Vehicles");
    }
}
