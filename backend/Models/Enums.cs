namespace FleetPulse.Api.Models;

public enum FuelType
{
    Gas,
    Diesel,
    Hybrid,
    EV
}

public enum VehicleStatus
{
    Active,
    InShop,
    OutOfService
}

public enum WorkOrderStatus
{
    Open,
    InProgress,
    Completed,
    Cancelled
}

public enum WorkOrderPriority
{
    Low,
    Medium,
    High,
    Critical
}

public enum LineItemType
{
    Part,
    Labor
}