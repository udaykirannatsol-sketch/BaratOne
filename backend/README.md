# BARATHONE backend

## PostgreSQL setup

1. Create a PostgreSQL database for BARATHONE.
2. Copy `.env.example` to `.env` and set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` for that database.
3. Replace `JWT_SECRET` with a private random value of at least 32 characters. Do not commit `.env` or share its values.
4. Run `npm install` once, then `npm run dev`.

The backend creates and migrates the authentication and Healthcare tables on startup. Existing accounts receive the `patient` role; public registration cannot select a staff role. Passwords are stored as bcrypt hashes.

Create the initial Super Admin by first registering a normal account, then running this command once:

```sh
npm run bootstrap:super-admin -- admin@example.com
```

Super Admins create hospitals and invite Hospital Admins. Hospital Admins invite staff for their own hospital. `POST /api/healthcare/invitations` returns a one-time link that expires after seven days; until an email provider is configured, share that link with the intended user through a secure channel. The invited person must register/sign in with the invited email and accept the invitation.

Healthcare API routes are mounted at `/api/healthcare`. They require a Bearer token and enforce role and hospital scope on the backend. Patient record reads and changes are audit logged. Dashboard statistics are queried from PostgreSQL; no demo medical records are seeded.

Pharmacists can create and adjust hospital medicine inventory, review low-stock and expiry alerts, and dispense pending prescriptions. Dispensing checks hospital stock and updates the prescription, inventory, pharmacy transaction, and audit log atomically. Relevant routes are `GET/POST /api/healthcare/inventory`, `PATCH /api/healthcare/inventory/:itemId/adjust`, and `PATCH /api/healthcare/prescriptions/:prescriptionId/dispense`.

Password reset still requires an email delivery provider and is not enabled by these endpoints.
