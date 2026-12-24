# University compliance tracker

**Sources reviewed:** Back-End Engineering (24CAI0303) rubric, 10 Aug 2026, two pages; project ideas PDF, Project #25 on pages 16–17. CA and final assessment scoring come from the rubric, while technology coverage comes from the syllabus/project ideas. These are different documents.

## Official scoring (100 marks)

| Assessment | Area | Marks | Evidence to build |
| --- | --- | ---: | --- |
| CA1 | Functionality and robustness | 10 | Working demo, validation, error handling |
| CA1 | Code quality and technical depth | 5 | Small, readable modules |
| CA1 | Git usage and documentation | 5 | Meaningful commits, README, architecture, setup |
| CA1 | Presentation/deployment/usability | 5 | Usable demo and runnable instructions |
| CA2 | Same four categories | 25 | Progress through backend/API implementation |
| Final repository | Backend functionality and APIs | 10 | Working Express REST API and complete flows |
| Final repository | Architecture, database, security | 5 | MongoDB/Mongoose, validation, JWT, bcrypt |
| Final repository | Git/docs/testing | 5 | Postman, tests, Git history, docs |
| Final repository | Robustness/deployment | 5 | Centralized errors, health/setup, Docker if relevant |
| Viva | Technical understanding | 5 | Explain Node, Express, Mongo, middleware, async, auth |
| Viva | Demo and explanation | 10 | Demonstrate end-to-end workflows |
| Viva | Design and problem solving | 5 | Defend algorithms, schema, security, edge cases |
| Viva | Communication and contribution | 5 | Clear ownership and actual Git contribution |

CA1 and CA2 are **25 each**, and the final is Git repository **25** + Viva **25**. The rubric does *not* give dates or assign Phase 1/Phase 2 specifically to CA1/CA2.

Other notice details: at least 75% attendance for final evaluation; regular GitHub updates are mandatory; the notice says a team *may* consist of 3–4 members. It does **not** explicitly confirm individual submissions.

## Project #25 phase compliance

| Requirement | Current state | Evidence |
| --- | --- | --- |
| Vanilla JS sales entry | Implemented | phase-1/index.html, js/app.js |
| Browser LocalStorage | Implemented | js/storage.js |
| Moving-average forecast | Implemented | js/forecast.js, tests |
| Reorder-point formula | Implemented | js/forecast.js, tests |
| DOM reorder warnings | Implemented | js/app.js |
| React dashboard and controlled sales entry | Implemented | client/src/main.jsx, client/src/InventoryDialog.jsx |
| Context-based reorder alerts | Implemented | client/src/InventoryContext.jsx, client/src/Overview.jsx |
| Express forecast endpoint | Implemented and tested on a local replica set | server/app.js, tests/sales.mongo.js |
| MongoDB Product & SaleRecord | Transactional sales tested on a local replica set | server/models/, server/inventoryRepository.js, tests/sales.mongo.js |
| JWT auth | Required for inventory reads and writes. Checks active account, role, token version and shop. | server/auth.js, server/app.js, tests/auth.test.js, tests/sales.mongo.js |
| Multer upload | Implemented with Sharp validation and shop access | server/productImages.js, client/src/ProductPhoto.jsx, tests/images.test.js |

## v0.6 robustness evidence

- [x] Public health, login and registration routes. Both forecast URLs, products and sales require JWTs.
- [x] Five login attempts per IP per rolling 15 minutes with HTTP 429 on excess attempts.
      The bounded in-memory limiter applies to one server process (`server/loginLimiter.js`).
- [x] Tests for missing, invalid and expired tokens, permission checks and safe error
      messages (`tests/auth.test.js`).
- [x] Login and account revocation tested against an isolated local MongoDB replica
      set (`tests/sales.mongo.js`).

## v0.7 product listing evidence

This extension demonstrates API validation, MongoDB queries and testing.

- [x] JWT-protected product listing with validated pagination, name or SKU search,
      inventory status and sorting (`server/productRoutes.js`, `tests/api.test.js`).
- [x] MongoDB `skip()` and `limit()` with matching record counts and stable ordering
      (`server/productStore.js`).
- [x] Combined queries, archived products, empty pages and unpaginated forecasts
      checked on a local replica set (`tests/sales.mongo.js`).

## v0.8 React evidence

- [x] Login, product management, sales entry, filtering, pagination, forecast
      recommendations and logout tested in Chromium against a local test database.
- [x] Responsive dashboard and sidebar share alerts from the complete forecast.
      Product search leaves the seven-day totals unchanged.
- [x] Client tests cover API requests and inventory calculations
      (`npm run test:client`). Vite builds the client with `npm run build`.

For a viva demo, record a sale dated today and compare stock, units sold and
the reorder point. Restock above that point and check the shared alert count.

## v0.9 product image evidence

- [x] Shop-scoped reads, uploads, replacement and removal. Multer
      limits the file size and Sharp validates the pixels and removes metadata.
- [x] Desktop and mobile previews, thumbnails and fallback icons verified
      in Chromium with an isolated local database.
- [x] Automated checks cover malformed uploads, file and pixel limits, access
      control, failed updates and concurrent replacement. Archival cleanup
      runs against a local MongoDB replica set in `tests/sales.mongo.js`.

## Faculty confirmation required

- Approval for CommerceIQ as an extended implementation of Project #25.
- Individual vs group submission.
- Actual CA dates and milestones.
- Whether every advanced syllabus topic is compulsory for the project.

Do not describe not-started items as implemented in demos or your resume.

## v1.0 compliance audit and security review

Project #25 retains the Phase 1 algorithm and the React, Express, MongoDB,
JWT and upload evidence above. Live delivery extends the syllabus coverage.
The rubric does not assign Socket.IO a separate mark.

- [x] Backend and architecture — post-commit events, threshold crossings and
      rollback checks in `server/inventoryEvents.js`, `server/forecast.js`,
      `tests/realtime.test.js` and `tests/sales.mongo.js`.
- [x] Security — REST and sockets share signature, issuer, audience and expiry
      checks. Test missing, forged and expired tokens, role changes, deleted
      accounts and failed account lookups. Only active sessions in the same shop receive events.
      No credentials, image paths or full sale records are broadcast. Socket
      input is capped at 20 KiB and no client write handlers are registered.
- [x] Usability — two Chromium sessions demonstrated sale, alert and restock.
      `client/tests/realtime.test.js` covers reconnect, duplicate IDs and cleanup.
- [x] API documentation and tests — [Postman collection](CommerceIQ.postman_collection.json),
      [demo steps](api.md#postman-demo) and automated HTTP and socket tests.
      The earlier local HTTP replay was separate from the Desktop run below.
- [ ] Student evidence still required for Git contribution, presentation and
      faculty decisions above. The live deployment is recorded under v1.3.

Security review scope is local application behavior and dependency advisories.
Logout disconnects the browser and clears its in-memory JWT. A copied token
remains usable until expiry while the account retains access. Use HTTPS/WSS
outside local development. No penetration test is claimed.

## v1.1 verification and pending evidence

- [x] **Postman Desktop** — the student confirmed 12 requests executed,
      18/18 assertions passed and zero failures. The collection covers login,
      a missing token, a sale at the reorder point, overselling, restocking
      and archival. See the [expected responses](api.md#postman-demo).
- [x] [Application screenshots](screenshots/) show both phases using synthetic
      data. They document the UI separately from the Postman result.
- [ ] Personal contribution and viva evidence remain with the student.
      See the [learning log](learning-log.md) and [requirements](requirements.md).
- [ ] Faculty decisions listed above and complete course syllabus coverage
      remain unverified.

## v1.3 live deployment

The student verified these checks on the [live Render site](https://commerceiq-xhm9.onrender.com).

- [x] CommerceIQ deployed successfully on Render and connected to MongoDB Atlas.
- [x] Admin login worked on a mobile device.
- [x] The dashboard retrieved and displayed product images.
- [x] Sales forecasts and reorder alerts appeared in the dashboard.
- [x] Stock changes appeared in other sessions without a manual refresh.

The [deployment guide](deployment.md) separates these checks from local tests.

## v1.4 local verification

Multi-shop support extends Project #25. The earlier Postman and live results
above cover their original releases.

- [x] Registration, validation, duplicate email checks and rate limiting.
- [x] Two shops reused a SKU while products, images, sales, forecasts and
      Socket.IO updates stayed separate. Super Admin access checks, disabling
      and reactivation passed. See [integration tests](../tests/shops.mongo.js).
- [x] A local migration preserved the selected login hash, stock, image data
      and sales. The script rejected an orphan sale and ran twice safely.
- [x] Local Chromium checks covered desktop and mobile widths, signup,
      sign-in, account search, disabling, reactivation and inventory access.
- [ ] Live v1.4 migration and deployment remain unverified.
      See the [upgrade guide](deployment.md#upgrade-from-v13).

## Final submission checklist

- [ ] Confirm the submission format, deadline and any open faculty questions.
- [ ] Include the GitHub repository link and live URL. Keep credentials private.
- [ ] Have the Phase 1 demo, React screenshots and Postman Desktop results ready.
- [ ] Prepare a worked example of the seven-day forecast and reorder point.
- [ ] Be ready to show how a sale updates stock and sends a live alert.
- [ ] Explain your own contribution using actual changes and Git history.
