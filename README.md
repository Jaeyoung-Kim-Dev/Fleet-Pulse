# FleetPulse — Fleet Preventive Maintenance & Work Order Management (EAM)

A full-stack Enterprise Asset Management (EAM) & Fleet Maintenance web application built with **Angular (Standalone + Signals + Zoneless)**, **C# / .NET Web API**, **Entity Framework Core**, and **Microsoft SQL Server**.

Designed to model real-world municipal and commercial fleet workflows: mixed-fuel asset tracking (EV, Diesel, Gas, Hybrid), automated odometer-based Preventive Maintenance (PM) alerts, dynamic Parts/Labor Work Orders, transactional vehicle status lifecycles, and optimistic concurrency control.

> **Live Demo:** https://purple-stone-0cca85a1e.3.azurestaticapps.net/  
> **API Swagger Docs:** https://fleet-pulse-g6fze5e4f4gzhvd6.westus3-01.azurewebsites.net/swagger/index.html

---

## Screenshots
<img width="1276" height="662" alt="Screenshot 2026-12-15 at 10 08 47 PM" src="https://github.com/user-attachments/assets/8d7c7963-6ab0-4943-b833-8f1146f458e6" />
<img width="1245" height="1029" alt="Screenshot 2026-12-15 at 10 09 21 PM" src="https://github.com/user-attachments/assets/9a561afb-f1bf-4c8c-9799-873830b8ca0c" />


## Key Features

- **Fleet Operations Dashboard:** Real-time KPI summary (Fleet Availability %, PM Overdue Alerts, Open Work Orders, Maintenance & Fuel/EV Costs) powered by Angular Signals.
- **Server-Side Filtering & Debounced Search:** Multi-criteria vehicle filtering (Search, Fuel Type, Vehicle Status, PM Due Only) using RxJS `debounceTime` + `switchMap` for automatic request cancellation, backed by EF Core LINQ projections and `.AsNoTracking()`.
- **Automated Preventive Maintenance (PM) Detection:** Logging odometer/fuel readings automatically updates vehicle mileage and flags vehicles whose odometer exceeds their PM interval.
- **Dynamic Work Order Creation (`FormArray`):** Angular Reactive Forms with nested `FormArray` for dynamically adding/removing Parts and Labor line items with live cost estimation and server-side total calculation.
- **Transactional Shop Lifecycle:** Explicit EF Core database transactions atomically synchronize Work Order transitions (`Open` → `InProgress` → `Completed`) with Vehicle status (`Active` ↔ `InShop`) and PM schedule resets.
- **Optimistic Concurrency Control (`rowversion`):** Uses SQL Server `rowversion` tokens to detect simultaneous edits by multiple technicians, returning `HTTP 409 Conflict` with a reload prompt in the UI.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | Angular (Standalone Components, Signals, Zoneless, Reactive Forms, RxJS), TypeScript |
| **Backend** | C#, .NET Web API, Entity Framework Core (Code-First, Fluent API, Migrations) |
| **Database** | Microsoft SQL Server 2022 (Docker local) / Azure SQL Database (Production) |
| **Cloud / DevOps** | Docker Compose, Azure Static Web Apps, Azure App Service, GitHub Actions |

---

## Architecture & Domain Model

```text
Vehicles (1) ──< (N) FuelLogs
Vehicles (1) ──< (N) PmSchedules
Vehicles (1) ──< (N) WorkOrders (1) ──< (N) WorkOrderLineItems
