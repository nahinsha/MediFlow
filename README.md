# MediFlow — Healthcare Appointment & Queue Management System

MediFlow is a full stack healthcare appointment and queue management application. It brings patient records, doctor availability, appointment scheduling, check-in, consultation queues, schedule-change notices, and activity logs into one role-based system.

The project is implemented as a Django REST Framework backend with a PostgreSQL database and a React frontend built with Vite. It is scoped to patient management, appointments, doctor scheduling, and queue management.

## Live Demo

- **Live Application:** https://medi-flow-gray-theta.vercel.app/
- **Backend API:** https://mediflow-040t.onrender.com/
- **API Documentation (Swagger):** https://mediflow-040t.onrender.com/api/docs/

> Note: The backend is hosted on Render's free tier and may take a short time to respond after a period of inactivity.

## Project Overview

MediFlow supports a clinic workflow from appointment booking through consultation completion:

1. Patients or authorized staff find an active doctor and branch and review available 15-minute slots.
2. An appointment is booked against the doctor’s active schedule and branch assignment.
3. Reception staff check in the patient, allocating a branch and date-specific queue serial.
4. Reception staff manage the waiting queue, while doctors start and complete consultations.
5. Admins can add weekly availability or date-specific schedule exceptions. Affected booked appointments are marked for rescheduling and patients receive an in-app notice.

Appointment and queue records remain associated to support the appointment history and queue lifecycle. Patient self-registration creates a patient login and profile; staff can also create patient records without a patient login.

## Screenshots

The repository currently stores the requested screenshots as `.jpeg` files, rather than `.png`. The previews below reference the existing image files.

| Login | Patient dashboard |
| --- | --- |
| ![MediFlow login screen](docs/screenshots/login.jpeg) | ![MediFlow patient dashboard](docs/screenshots/patient-dashboard.jpeg) |

| Appointment booking | Receptionist dashboard |
| --- | --- |
| ![MediFlow appointment booking screen](docs/screenshots/appointment-booking.jpeg) | ![MediFlow receptionist dashboard](docs/screenshots/receptionist-dashboard.jpeg) |

| Doctor dashboard | Admin dashboard |
| --- | --- |
| ![MediFlow doctor dashboard](docs/screenshots/doctor-dashboard.jpeg) | ![MediFlow admin dashboard](docs/screenshots/admin-dashboard.jpeg) |

## Key Features

- Patient self-registration and email-based token login.
- Central patient records, including records created by reception without a patient login.
- Patient duplicate warning based on matching phone number or matching name and date of birth. Staff can confirm a separate record; records are not automatically merged.
- Active doctor and branch listing with available appointment slots.
- Fixed 15-minute appointment slots, constrained to applicable regular schedules or date-specific special hours.
- Appointment booking, cancellation, and rescheduling for authorized users.
- Doctor-wide active appointment conflict prevention across branches, including a PostgreSQL exclusion constraint for concurrent requests.
- Branch and date queue serial allocation, check-in, call, skip, recall, consultation progression, no-show, and cancellation states.
- Queue position, number of patients ahead, and estimated wait shown with appointment information.
- Admin schedule creation and deactivation, date-specific unavailable or special-hours exceptions, and affected appointment handling.
- In-app schedule-change notifications for patients and an admin audit-log view.
- Responsive role-based React interface. The frontend refreshes appointment and patient notification data periodically while open.

## User Roles & Permissions

Permissions are enforced by the backend. Frontend navigation reflects the main role workflows but is not the security boundary.

| Role | Implemented access |
| --- | --- |
| **Patient** | Register and log in; view active doctors and slots; book appointments for the patient’s own profile; view own appointments and queue information; cancel or reschedule own eligible appointments; view and mark own notifications as read. |
| **Receptionist** | Search patient records by phone and register patients; view appointments in the assigned branch; book, cancel, and reschedule appointments at that branch; check in patients; call, skip, recall, and mark queue entries as no-show at the assigned branch. |
| **Doctor** | View appointments and queue entries assigned to the doctor; start a consultation for a called queue entry and complete an in-progress consultation. Doctors cannot manage schedules or perform receptionist queue actions. |
| **Admin** | View and manage appointments across branches; register/search patients; book, cancel, reschedule, and check in; perform all queue operations; create weekly schedules and date exceptions; deactivate a weekly schedule; view recent audit records. |

The current API does not provide patient profile editing, schedule listing or editing, or application API endpoints for branch, doctor, or staff-account management. The README does not describe these as available workflows.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 6, JavaScript, CSS |
| Backend | Python, Django 5.x, Django REST Framework |
| Authentication | Django REST Framework token authentication |
| Database | PostgreSQL |
| Database driver | Psycopg 3 (`psycopg[binary]`) |
| API schema and UI | drf-spectacular and Swagger UI |
| Other backend packages | django-cors-headers, dj-database-url, Gunicorn, WhiteNoise |

## System Architecture

MediFlow is a modular monolith: one Django application exposes a REST API, one PostgreSQL database stores application data, and one React single-page application consumes the API.

```text
Browser
  └── React + Vite frontend
        └── JSON REST requests with DRF token authentication
              └── Django REST Framework API
                    ├── Accounts and role checks
                    ├── Patients and organization
                    ├── Scheduling and appointments
                    ├── Queue management
                    ├── Notifications and audit logging
                    └── PostgreSQL
```

The API is mounted under `/api/`. The frontend uses `VITE_API` to select its API base URL. Backend role and ownership checks scope appointment and queue access by patient, assigned branch, doctor, or administrator.

## Database Design

The database has the 11 approved entities:

| Entity | Purpose |
| --- | --- |
| `User` | Authentication and one of the four application roles |
| `Patient` | Central patient information; user login is optional |
| `Doctor` | Doctor details linked to a user account |
| `Branch` | Clinic branch information and active state |
| `DoctorBranch` | Doctor assignment to a branch |
| `DoctorSchedule` | Recurring weekly availability |
| `ScheduleException` | Date-specific unavailability or special hours |
| `Appointment` | Booking and appointment lifecycle |
| `QueueEntry` | Check-in serial and consultation queue state |
| `Notification` | In-app patient schedule-change notice |
| `AuditLog` | Recorded activity and optional change data |

Important relationships and constraints include:

- A `Patient` can have no user account or one linked user; a `Doctor` has one linked user.
- `DoctorBranch` uniquely assigns a doctor to a branch. A doctor can work at multiple branches.
- Schedules and appointments carry both the doctor and doctor-branch assignment; PostgreSQL composite foreign keys enforce that those values agree.
- A queue entry is unique per appointment and its branch and date must match the referenced appointment.
- Queue serials are unique per doctor-branch and queue date.
- Appointment and weekly schedule time ranges are checked for valid start and end times.
- PostgreSQL `btree_gist` exclusion constraints prevent overlapping active appointments across branches and overlapping active weekly schedules for a doctor.
- The project uses a Sunday-zero weekday convention: Sunday is `0`, Monday is `1`, through Saturday at `6`.
- Historical records use protective deletion behavior in the models; schedule and doctor availability can be deactivated.

The PostgreSQL integrity migration is `backend/appointments/migrations/9000_integrity.py`. The database role used for migrations must be able to create the `btree_gist` extension if it is not already installed.

## Project Structure

```text
MediFlow/
├── backend/
│   ├── accounts/             # Custom User, role choices, token account admin
│   ├── appointments/         # Appointment model, booking/queue services, tests
│   ├── audit/                # AuditLog model and admin registration
│   ├── config/               # Django settings, routes, API, weekday mapping
│   ├── notifications/        # In-app notifications
│   ├── organization/         # Doctors, branches, doctor-branch assignments
│   ├── patients/             # Patient records
│   ├── queue_management/     # QueueEntry model
│   ├── scheduling/           # Weekly schedules and exceptions
│   ├── manage.py
│   ├── requirements.txt
│   └── .env.example
├── docs/
│   └── screenshots/          # UI screenshots used above
├── frontend/
│   ├── src/                  # React application and styles
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
└── project-documentation/    # Requirements, role, database, design docs, ERD
```

## Installation & Setup

### Prerequisites

- Python compatible with the Django requirement in `backend/requirements.txt`.
- PostgreSQL and a database/user for MediFlow.
- Node.js and npm for the Vite frontend.
- PostgreSQL permissions sufficient to apply the project’s migrations, including creating `btree_gist` if needed.

From the repository root, create a PostgreSQL database and user using your local PostgreSQL administration tools. Set the database URL in the backend environment file as shown below. Do not commit local `.env` files.

Create and activate a Python virtual environment, then install backend requirements:

**Windows PowerShell**

```powershell
cd backend
py -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

**macOS / Linux**

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

The current `backend/config/settings.py` imports `python-dotenv` to read `backend/.env`, but `python-dotenv` is not listed in `backend/requirements.txt`. Install it in the virtual environment for the documented `.env` workflow:

```bash
pip install python-dotenv
```

Then configure the environment, apply migrations, and start the backend as described below.

Install frontend dependencies from a separate terminal:

```bash
cd frontend
npm ci
```

## Environment Configuration

Copy the examples to local `.env` files and replace the placeholders with local values. The files are ignored by Git; keep real secrets and database credentials out of source control.

**Backend — `backend/.env`**

```dotenv
DEBUG=1
SECRET_KEY=replace-with-a-long-random-secret-key
DATABASE_URL=postgresql://DB_USER:DB_PASSWORD@localhost:5432/mediflow
ALLOWED_HOSTS=localhost,127.0.0.1
CORS_ORIGINS=http://localhost:5173
SEED_PASSWORD=replace-with-a-unique-local-seed-password
```

`DATABASE_URL` must point to PostgreSQL. URL-encode reserved characters in the database username or password. `DEBUG=1` is intended for local development; use a private production secret and `DEBUG=0` in deployed environments. `SEED_PASSWORD` is read by the optional seed command and is not a default password supplied by the project.

**Frontend — `frontend/.env`**

```dotenv
VITE_API=http://localhost:8000/api
```

`VITE_API` is the API base URL used by the frontend. Change it when the backend is served from another local address. Vite exposes `VITE_` variables to browser code, so do not put secrets in the frontend environment.

PowerShell copy commands:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

On macOS or Linux, use `cp backend/.env.example backend/.env` and `cp frontend/.env.example frontend/.env`.

## Running Backend & Frontend

Apply database migrations and start Django in the backend virtual environment:

```bash
cd backend
python manage.py migrate
python manage.py runserver
```

The local API is served at `http://localhost:8000/api/` when using Django’s default development server.

In another terminal, start the frontend:

```bash
cd frontend
npm run dev
```

Vite prints the local frontend address in the terminal (typically `http://localhost:5173`). The backend’s `CORS_ORIGINS` must include that origin.

The repository also contains an optional `seed` management command. It creates local sample branches and role accounts only when the database has no users and uses `SEED_PASSWORD` for those accounts. It is not required to start the application; no demo login credentials are published in this README.

## API Documentation

Protected endpoints use the token returned by `POST /api/login/`. Send it as:

```http
Authorization: Token <token>
```

Swagger UI is available at `/api/docs/` and the OpenAPI schema at `/api/schema/` when the backend is running.

| Method | Endpoint | Access / behavior |
| --- | --- | --- |
| `POST` | `/api/register/` | Public patient account and patient profile registration |
| `POST` | `/api/login/` | Token login; accepts `username` (the account email) and `password` |
| `GET` | `/api/me/` | Current authenticated user name and role |
| `GET`, `POST` | `/api/patients/` | Receptionist/Admin patient search and registration; GET accepts `q` for phone search |
| `GET` | `/api/doctors/` | Active doctor-branch choices |
| `GET` | `/api/doctors/{doctor_branch_id}/slots/?date=YYYY-MM-DD` | Available 15-minute slots for a doctor-branch assignment and date |
| `GET`, `POST` | `/api/appointments/` | Read role-scoped appointments; book for self (Patient) or a selected patient (Receptionist/Admin) |
| `POST` | `/api/appointments/{id}/cancel/` | Cancel an eligible appointment within the caller’s permitted scope |
| `POST` | `/api/appointments/{id}/reschedule/` | Reschedule an eligible appointment; request body contains `date` and `start` |
| `POST` | `/api/appointments/{id}/check_in/` | Receptionist/Admin check-in for a booked appointment scheduled for today |
| `POST` | `/api/queue/{id}/{action}/` | Queue actions: `call`, `skip`, `recall`, `start`, `complete`, `no_show` |
| `POST` | `/api/schedules/weekly/` | Admin creates weekly availability (`doctor_branch`, `day_of_week`, `start_time`, `end_time`) |
| `POST` | `/api/schedules/exception/` | Admin creates `UNAVAILABLE` or `SPECIAL_HOURS` date exception |
| `POST` | `/api/schedules/{schedule_id}/off/` | Admin deactivates a weekly schedule |
| `GET` | `/api/notifications/` | Patient’s own in-app notifications |
| `POST` | `/api/notifications/{id}/read/` | Mark the caller’s own notification read |
| `GET` | `/api/audit/` | Admin access to the most recent audit records |

Action endpoints return a success response after the operation; appointment and queue details are obtained from `GET /api/appointments/`. Unsupported action names return a validation error. Role and ownership restrictions are checked by the backend.

## Running Tests

Run the Django test suite from the backend directory with the virtual environment active and a configured PostgreSQL `DATABASE_URL`:

```bash
cd backend
python manage.py test
```

Django creates a test database, so the configured PostgreSQL role needs permission to create it. The test database must also be able to apply the custom integrity migration and use `btree_gist`.

The current automated tests cover appointment double-booking rejection, cancellation freeing a slot, schedule-change rescheduling flags, authentication/authorization behavior for the audit endpoint, and Sunday-zero weekday mapping. The frontend package currently defines `dev` and `build` scripts; it does not define a separate JavaScript test script. To build the frontend production bundle, run from `frontend/`:

```bash
npm run build
```
