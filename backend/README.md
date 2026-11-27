# WMC Phase 1 – Incident Report Reception Backend

## 1. Project Overview

This project implements the backend for Phase 1 of the Work Management Center (WMC): Incident Report Reception.

It provides an API for registering incident reports and retrieving registered incidents.

The implementation uses PHP and CodeIgniter 4, with MySQL as the database.

## 2. Technology Stack

- PHP 8.3
- CodeIgniter 4
- MySQL 8.4
- MySQLi database driver
- Composer
- Git and GitHub

## 3. Phase 1 Scope

The current backend supports:

- Receiving incident report information.
- Registering an incident even when some details are unavailable.
- Generating a unique incident number.
- Recording the platform creation timestamp.
- Assigning the initial status `New`.
- Retrieving registered incidents.

Phase 1 ends at incident registration and availability for the next process, Incident Qualification.

Incident qualification and later phases are not implemented here.

## 4. API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/incidents` | Retrieve registered incidents. |
| POST | `/incidents` | Register a new incident report. |

### Register an incident

Example request:

```json
{
  "received_at": "2026-11-01 04:00:00",
  "channel": "Phone",
  "reporter_information": "Customer report",
  "location": "Douala",
  "description": "Customer reports a power outage.",
  "related_equipment": "Transformer T01"
}