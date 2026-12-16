# FleetPulse — Fleet Preventive Maintenance & Work Order Management (EAM)

A full-stack Enterprise Asset Management (EAM) & Fleet Maintenance web application built with **Angular (Standalone + Signals + Zoneless)**, **C# / .NET Web API**, **Entity Framework Core**, and **Microsoft SQL Server**.

Designed to model real-world municipal and commercial fleet workflows: mixed-fuel asset tracking (EV, Diesel, Gas, Hybrid), automated odometer-based Preventive Maintenance (PM) alerts, dynamic Parts/Labor Work Orders, transactional vehicle status lifecycles, and optimistic concurrency control.

> **Live Demo:** https://purple-stone-0cca85a1e.3.azurestaticapps.net/  
> **API Swagger Docs:** https://fleet-pulse-g6fze5e4f4gzhvd6.westus3-01.azurewebsites.net/swagger/index.html

---

## Screenshots
<img width="1218" height="1029" alt="Screenshot 2026-12-15 at 11 39 06 PM" src="https://github.com/user-attachments/assets/6e70cb0d-1708-4004-a449-14ed946691fb" />

<img width="1204" height="1028" alt="Screenshot 2026-12-15 at 11 39 48 PM" src="https://github.com/user-attachments/assets/97dbf2f3-de37-4c07-8840-fb6890159dc1" />

<img width="1229" height="1024" alt="Screenshot 2026-12-15 at 11 39 34 PM" src="https://github.com/user-attachments/assets/586b33a3-2cf1-4422-846b-1f17c00b53f3" />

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
