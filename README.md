# Nexila Student Tracker — MERN

A standalone React + Vite frontend and Node.js + Express + MongoDB backend.

## Included modules
Login and role permissions; Dashboard; Overview; Students; Batches; Attendance; Domains with nested Modules and Syllabus; Tutors and tutor-domain assignments; Fees (payment entry, pending/all students, collection view, due dates and WhatsApp reminders); Program Types; Login Accounts; My Profile/password change; Excel workbook export and CSV export.

The UI is responsive and uses one shared stylesheet. Frontend pages/components, backend routes/controllers/models/middleware/config are separated into modules.

## Database
Set `MONGO_URI=mongodb://localhost:27017/crm` in `server/.env`. This app uses explicit collection names beginning with `stutrack_`. It does not use any other collection. All models use the shared database selected by `MONGO_URI`.

## Run locally
1. Install Node.js 20+ and start MongoDB.
2. Open a terminal:
   ```bash
   cd server
   cp .env.example .env
   npm install
   npm run seed
   npm run dev
   ```
3. Open a second terminal:
   ```bash
   cd client
   cp .env.example .env
   npm install
   npm run dev
   ```
4. Open http://localhost:5173

API health check: http://localhost:5000/api/health

## Initial JSON login accounts
`server/src/config/initialUsers.json`:
- `superadmin` / `super@123`
- `admin` / `admin@123`

Run `npm run seed` to create them if they do not already exist. Change both passwords after first login. New tutor/student login accounts can be created from Login Accounts (or created alongside tutor/student records in a future workflow).

## Roles
- Super admin: all modules and user-account administration.
- Admin: operational modules, create/edit/delete records.
- Tutor: assigned batches/students, attendance and learning-domain information.
- Student: own profile, attendance and fee information.

## Production notes
Build with `cd client && npm run build`. Deploy `client/dist` as a static site and deploy the Express API separately. Set `VITE_API_URL` to the production API URL, set a strong `JWT_SECRET`, configure `CLIENT_URL`, HTTPS, restricted MongoDB credentials and backups. Do not put MongoDB credentials in the frontend environment.
