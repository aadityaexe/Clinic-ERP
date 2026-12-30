# Project Overview — Nexmool Clinic ERP

## Scope

This delivery implements the **frontend-only TypeScript + React** version of Nexmool Clinic ERP using rich, interconnected fictional dummy data in Redux Toolkit. No live backend or external notification gateway is connected in this build.

## Reference Design Note

No screenshot file was attached in the prompt session. The visual identity follows the specification in Part 1 of the master brief: minimalist, editorial, modern, spacious healthcare interface using pure white surfaces, soft gray secondary backgrounds, mint green accents, and deep obsidian (`#0B0F0D`) typography and high-impact dark panels.

## Demo Patient Journey (Rahul Sharma · `NXM-2026-0101`)

1. Sign in as **Compounder** (`Suresh Verma`) to check in Rahul Sharma or review his waiting token.
2. Switch to **Doctor** (`Dr. Arjun Mehta`) to inspect Rahul’s chart (`Allergy: Penicillin`), consultation notes, and signed prescription `RX-2026-0401`.
3. Switch to **Patient** (`Rahul Sharma`) to view upcoming doses, confirm a dose in the portal, and inspect invoices.
4. Switch back to **Compounder** to dispense `RX-2026-0401` (deducting pharmacy batch stock) and collect the remaining invoice balance.
5. Switch to **Admin** (`Ananya Kulkarni`) to inspect live revenue metrics, low-stock alerts, and the complete append-only audit trail.
