# Estate • Indian real estate platform

A two-app student project built with React, TypeScript, Vite, Tailwind CSS, Express and MongoDB. This package covers the four core modules in the SapphireIQ brief. It includes deployment configuration. The optional AI Property Hub is outside this build.

## Run locally in VS Code

1. Install Node.js 24 LTS with npm and run MongoDB Community Server on port 27017. Compass is the database viewer. The database server itself must be running. Alternatively, use an Atlas connection string in the next step.
2. Open the extracted Estate folder in VS Code. In its terminal, run the commands below from the folder containing this README.

```sh
npm ci
npm run setup
```

3. The setup command creates backend/.env with a random JWT secret and frontend/.env with a blank API origin. It preserves existing files. For Atlas, put your own development database URI into MONGODB_URI in backend/.env before seeding. Use a separate database from your other projects.
4. Run these commands in order.

```sh
npm run seed
npm run dev
```

5. Open [Estate](http://localhost:5173) in your browser. Stop both processes with Ctrl+C. For subsequent sessions, run only `npm run dev`.

The seed creates 10 sale and 6 rental listings owned by a fictional account with a random password. Repeating it skips existing sample homes. The photos and prices are illustrative. Register your own account to create and manage listings. For a clean database, skip seeding. Keep real contact details out of a demo.

### See the records in Compass

Connect to `mongodb://127.0.0.1:27017`, then open **estate_india**. Refresh after seeding or registering to see the users, properties and appointments collections. The API health check is [available locally](http://localhost:5000/api/health). Vite proxies API, local uploads and sitemap requests to port 5000.

### Local services

- Without SMTP_HOST, a development reset writes a text file to backend/outbox. Open the newest file and copy its complete link, including the part after #, into the browser. The link expires in 30 minutes. Delete these files after testing. With SMTP configured, the server uses Nodemailer and TLS.
- Without IMAGEKIT_PRIVATE_KEY, new photos go to backend/uploads. Uploads accept one to four JPEG, PNG or WebP files up to 5 MB each. Sharp checks and re-encodes each photo. On edit, omitting new photos retains the current gallery. Selecting new files replaces it.
- Restart the API after changing environment variables. Never commit .env, outbox, uploads, private keys or credentials. Anything named VITE_ is visible to site visitors.
- If port 5000 is in use by another project, stop that process or change PORT and all three proxy targets in frontend/vite.config.ts. For database connection errors, confirm the MongoDB service is running or verify your Atlas credentials and network access.

## Walkthrough for a project demo

| Step | What to do | Expected result |
| --- | --- | --- |
| 1 | Search for Pune, then filter by Apartment and a budget of ₹1 Cr. | Maple Heights and Garden View appear. Switch to Rent to see monthly pricing. |
| 2 | Save a listing, open the gallery, and request a future viewing as a guest. | The request is pending. Saved homes persist on this browser. |
| 3 | Register as an owner and list a home with four photos. | The listing appears in My listings. Copy its detail URL. |
| 4 | In a separate private browser window, register as a visitor. Open the copied URL. | You can request a viewing. You cannot edit the owner's listing. |
| 5 | Book a time, then refresh the owner's dashboard and confirm the request. | Refresh the visitor dashboard to see the confirmed status. Cancel and verify that the slot is free. |
| 6 | Edit and delete the property as its owner. | The listing disappears from search and its active appointments are cancelled. |
| 7 | Request a password reset, use the link, then sign in with the updated password. | The old token and reset link stop working. |

Viewings use hourly slots from 9 am to 6 pm India time over the next 90 days. One pending or confirmed appointment reserves a slot per property. Guest contact details are visible to the owner. A guest can ask the owner to cancel. Only signed-in bookings appear in the visitor dashboard. Owners can confirm or cancel incoming requests. Confirmation updates the dashboard. This build sends email for password resets only.

## Architecture and checks

- frontend/src/main.tsx sets up React Router, lazy pages and the account context. shared.tsx contains the Axios client, API types and reusable property components. Explore.tsx syncs filters with URL parameters. The other pages handle authentication, listings, saved homes, visits and the dashboard.
- backend/src/server.js validates configuration and connects Mongoose. models.js defines User, Property and Appointment. auth.js handles bcrypt password hashes, eight-hour JWTs and reset tokens. app.js contains the Express routes, request validation, ownership checks, limits and error handling. services.js handles delivery and image storage.
- The browser uses session storage for its bearer token and local storage for saved listing IDs. Signing out removes that browser session. Resetting the password revokes all previous sessions. Requests for protected resources are checked on the server.
- Deleted listings retain basic details for appointment history. Review data retention and deletion policies before collecting real personal data.

Run from the root with development dependencies installed.

```sh
npm run build
npm test
npm audit --omit=dev
```

The build type-checks TypeScript and creates frontend/dist. The six integration tests launch a disposable MongoDB process and use temporary folders for uploads and reset messages. The first run may download a MongoDB binary. If that download is blocked, point the MONGOMS_SYSTEM_BINARY environment variable to your installed mongod executable. Tests do not use your development database.

### API reference

All API routes use the /api prefix. Protected requests use `Authorization: Bearer <token>`.

| Method | Path | Access |
| --- | --- | --- |
| POST | /users/register, /users/login | Public |
| POST | /users/forgot-password, /users/reset-password | Public |
| GET | /users/me | Signed in |
| GET | /properties, /properties/:id | Public |
| GET | /properties/mine | Signed in |
| POST | /properties | Signed in, multipart with repeated images fields |
| PUT, DELETE | /properties/:id | Owner only. PUT sends the full form |
| POST | /appointments/guest | Guest with name, email, phone, property and at |
| POST | /appointments | Signed in with phone, property and at |
| GET | /appointments | Signed in, incoming and outgoing requests |
| PATCH | /appointments/:id | Owner can confirm or cancel. Visitor can cancel their own booking |

Use a property ID for property and a UTC ISO timestamp for at. Property search accepts purpose (buy or rent), location, type, beds, minPrice, maxPrice, minArea, maxArea, sort (new, low, high, area) and page. Prices are whole rupees. Areas are square feet. The API returns nine listings per page.

## Deployment checklist

The archive contains source and configuration only. No external accounts or live deployment are included.

1. Push the extracted project root to your Git repository, keeping the lockfile and both .env.example files. Verify that no local secrets, uploads or sample reset messages are staged.
2. Create a production Atlas database and dedicated database user. Permit the API host's outbound addresses in the Atlas access list. Use a fresh database without the demo seed.
3. Create a Vercel project with frontend as the root directory and Vite as the framework. Include workspace files outside the root directory so npm can use the repository lockfile. Use npm run build and the dist output. Reserve the production domain for CLIENT_URL.
4. Use render.yaml as a Render Blueprint or create a Node web service from the repository root with `npm ci --workspace backend --omit=dev` and `npm start --workspace backend`. Set NODE_ENV to production. The API reads the host-provided PORT. Supply the variables below. Use a hosting plan with outbound SMTP access.
5. Set VITE_API_URL in Vercel to the HTTPS API origin without /api or a trailing slash. Redeploy the frontend. Set CLIENT_URL in Render to the exact production frontend origin and restart the service if the domain changes.
6. The API serves /sitemap.xml. The included Vercel rewrite and serverless function forward the public sitemap to the API. Append a Sitemap directive with the public frontend sitemap URL to frontend/public/robots.txt. Redeploy and check that the sitemap returns XML and /dashboard loads directly.
7. Verify registration, reset email delivery, ImageKit upload and deletion, owner permissions, deep links and both viewing flows using test data before sharing the site. Verify rate limits behind the host proxy. The in-memory limiter is intended for a single API instance.

| Render variable | Value |
| --- | --- |
| MONGODB_URI | Production Atlas connection string including the database name |
| CLIENT_URL | Exact Vercel origin with HTTPS, no trailing slash |
| JWT_SECRET | Random server-only value of at least 32 characters, generated by the blueprint |
| IMAGEKIT_PRIVATE_KEY | Private API key for server-side uploads and deletes |
| SMTP_HOST, SMTP_PORT | Mail host and TLS port, typically 587 with STARTTLS or 465 with implicit TLS |
| SMTP_USER, SMTP_PASS, MAIL_FROM | SMTP credentials and verified sender address |
| TRUST_PROXY_HOPS | Number of trusted reverse proxies on the request path, verified for your host |

Production mode requires the external services. Local files are intended for development. The image sources are listed in PHOTOS.md.
