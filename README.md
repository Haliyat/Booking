# Booking System API

REST API for a **clinic** booking system (doctors = providers, patients = customers).
Built with Node.js, Express, PostgreSQL, Sequelize, Zod, JWT, Jest and Supertest.

## Timezone assumption
**Everything is UTC.** All timestamps are stored and returned in UTC (ISO 8601, e.g. `2027-01-04T09:00:00.000Z`).
Availability times (`startTime`, `endTime`) are also interpreted as **UTC** wall-clock times, and the day of
the week is the UTC day of the week. Clients convert to local time (Nigeria is UTC+1, so 09:00 UTC = 10:00 WAT).

## Setup (from a fresh clone)
1. Install Node.js 18+ and PostgreSQL 14+ (the `btree_gist` extension, bundled with Postgres, must be available).
2. Create two databases: `booking_dev` and `booking_test`.
3. `cp .env.example .env` and edit the values (see table below).
4. `npm install`
5. `npm run migrate`
6. `npm run seed:admin` (creates the first admin from `ADMIN_*` variables)
7. `npm run dev` (or `npm start`)

Run the tests: `npm test` (resets and migrates the `TEST_DATABASE_URL` database first, then runs Jest).

## Environment variables
| Variable | Purpose |
|---|---|
| `PORT` | Port the server listens on (hosts like Render set this for you) |
| `NODE_ENV` | `development`, `test` or `production` |
| `DATABASE_URL` | Postgres connection string for the app |
| `TEST_DATABASE_URL` | Postgres connection string used when running tests |
| `JWT_SECRET` | Long random secret used to sign tokens |
| `JWT_EXPIRES_IN` | Token lifetime, e.g. `1d` |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used by `npm run seed:admin` |
| `DB_SSL` | `true` on hosts that require SSL to Postgres |

## Roles
- **Admin**: created with the seed script. Creates providers, manages any service/availability, sees all bookings.
- **Provider**: created by an admin (`POST /providers`). Sets own availability and services, confirms/declines own bookings.
- **Customer**: anyone who registers. Public registration can only ever create customers.

## Endpoints
| Method and path | Who | Notes |
|---|---|---|
| `POST /auth/register` | Anyone | Creates a customer, returns token |
| `POST /auth/login` | Anyone | Returns token |
| `GET /providers` | Logged in | List providers |
| `POST /providers` | Admin | Create a provider account |
| `GET /services?providerId=` | Logged in | List services |
| `POST /services` | Admin, provider | Provider: own. Admin: must send `providerId` |
| `PATCH /services/:id` | Admin, owning provider | |
| `DELETE /services/:id` | Admin, owning provider | 409 if bookings reference it |
| `PUT /providers/:id/availability` | Admin, that provider | Replaces the whole weekly schedule |
| `GET /providers/:id/slots?date=YYYY-MM-DD&serviceId=` | Logged in | Free slots only. Slot length = service duration (30 min if no `serviceId`) |
| `POST /bookings` | Customer | Body: `providerId`, `serviceId`, `startAt` |
| `GET /bookings?status=&from=&to=&page=&limit=` | Logged in | Customer: own. Provider: assigned to them. Admin: all |
| `GET /bookings/:id` | Owner, assigned provider, admin | |
| `PATCH /bookings/:id/status` | Assigned provider, admin | Body: `{ "status": "confirmed" }` |
| `DELETE /bookings/:id` | Owning customer, admin | Cancels (status becomes `cancelled`) |
| `GET /health` | Anyone | Liveness check |

## Business rules and their error responses
| # | Rule | Response |
|---|---|---|
| 1 | No double booking | 409 `SLOT_TAKEN` |
| 2 | Inside availability | 400 `OUTSIDE_AVAILABILITY` |
| 3 | Not in the past | 400 `BOOKING_IN_PAST` |
| 4 | Server calculates `endAt` | Any `endAt` in the body is ignored |
| 5 | Cancel own booking, 2+ hours before start | 403 `FORBIDDEN` / `CANCELLATION_WINDOW_CLOSED` |
| 6 | Provider ownership | 403 `FORBIDDEN` |
| 7 | Valid status flow | 409 `INVALID_STATUS_FLOW` |
| 8 | Free slots only | `GET .../slots` skips booked times |

Error format (always): `{ "error": { "code": "...", "message": "...", "details": [...] } }`

## How double booking is prevented
1. `POST /bookings` runs in **one transaction**.
2. The provider's row is locked with `SELECT ... FOR UPDATE`, so a second request for the same provider waits.
3. After the lock, the overlap check and insert run. The waiting request then sees the committed booking and gets **409**.
4. As a final safety net, a PostgreSQL **exclusion constraint** (`bookings_no_overlap`) rejects overlapping active bookings even if application code were wrong.

## Project structure
```
src/
  config/       env + database config
  models/       Sequelize models and relations
  routes/       URL -> middleware -> controller
  controllers/  read request, call service, send response
  services/     business logic and database access
  middleware/   auth, validation, error handling
  validators/   Zod schemas
  utils/        AppError, asyncHandler, time helpers
migrations/     database schema (no manual table creation)
tests/          Jest + Supertest
postman/        Postman collection (import into Postman)
```

## Postman
Import `postman/booking-api.postman_collection.json`. Set the `baseUrl` variable to your local or deployed URL.
Run in order: Login admin, Create provider, Login provider, Create service, Set availability, Register customer,
Get free slots (set `slotDate` to a future weekday first), Create booking, then the rest.

## Deployment (Render)
See `DEPLOY.md`.
