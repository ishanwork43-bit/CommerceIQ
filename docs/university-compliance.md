# CommerceIQ v1.4.1 university checklist

The repository records the Back End Engineering (24CAI0303) rubric dated
10 August 2026 and Project #25 on pages 16–17 of the project ideas PDF.
This checklist uses those recorded requirements. Keep the original documents
for faculty confirmation.

## Official scoring (100 marks)

| Assessment | Area | Marks | Evidence to show |
| --- | --- | ---: | --- |
| CA1 | Functionality and robustness | 10 | Working demo, validation, error handling |
| CA1 | Code quality and technical depth | 5 | Small, readable modules |
| CA1 | Git usage and documentation | 5 | Meaningful commits, README, architecture, setup |
| CA1 | Presentation/deployment/usability | 5 | Usable demo and runnable instructions |
| CA2 | Same four categories | 25 | Progress through backend/API implementation |
| Final repository | Backend functionality and APIs | 10 | Working Express REST API and complete flows |
| Final repository | Architecture, database, security | 5 | Mongoose, validation, JWT, bcrypt and shop checks |
| Final repository | Git/docs/testing | 5 | Postman, tests, Git history, docs |
| Final repository | Robustness/deployment | 5 | Centralized errors, health check and Render setup |
| Viva | Technical understanding | 5 | Explain Node, Express, Mongo, middleware, async, auth |
| Viva | Demo and explanation | 10 | Demonstrate end-to-end workflows |
| Viva | Design and problem solving | 5 | Defend algorithms, schema, security, edge cases |
| Viva | Communication and contribution | 5 | Clear ownership and actual Git contribution |

CA1 and CA2 are **25 each**, and the final is Git repository **25** + Viva **25**. The rubric does *not* give dates or assign Phase 1/Phase 2 specifically to CA1/CA2.

Other notice details: at least 75% attendance for final evaluation; regular GitHub updates are mandatory; the notice says a team *may* consist of 3–4 members. It does **not** explicitly confirm individual submissions.

## Project #25 phase compliance

| Requirement | Current state | Evidence |
| --- | --- | --- |
| Vanilla JS sales entry | Implemented | phase-1/index.html, phase-1/js/app.js |
| Browser LocalStorage | Implemented | phase-1/js/storage.js |
| Moving-average forecast | Implemented | phase-1/js/forecast.js, tests/forecast.test.js |
| Reorder-point formula | Implemented | phase-1/js/forecast.js, tests/forecast.test.js |
| DOM reorder warnings | Implemented | phase-1/js/app.js |
| React dashboard and controlled sales entry | Implemented | client/src/main.jsx, client/src/InventoryDialog.jsx |
| Context-based reorder alerts | Implemented | client/src/InventoryContext.jsx, client/src/Overview.jsx |
| Express forecast endpoint | Implemented and tested on a local replica set | server/app.js, tests/sales.mongo.js |
| MongoDB Product & SaleRecord | Transactional sales tested on a local replica set | server/models/, server/inventoryRepository.js, tests/sales.mongo.js |
| JWT auth | Required for inventory reads and writes. Checks active account, role, token version and shop. | server/auth.js, server/app.js, tests/auth.test.js, tests/sales.mongo.js |
| Multer upload | Implemented with Sharp validation and shop access | server/productImages.js, client/src/ProductPhoto.jsx, tests/images.test.js |

## Additional implementation evidence

| Area | What to show | Source and tests |
| --- | --- | --- |
| Public signup | A new shop starts empty. The server assigns the shopkeeper role and rejects duplicate emails. | server/accounts.js, tests/shops.mongo.js |
| Super Admin | Search and page through shopkeepers, then disable and reactivate one. Existing tokens stay revoked. | client/src/UserManagement.jsx, server/auth.js, tests/shops.mongo.js |
| Shop isolation | Same SKU in two shops, separate photos, inventory, sales, forecasts and socket rooms | server/productStore.js, server/realtime.js, tests/shops.mongo.js |
| Reliability | Sales roll back on failure. Concurrent purchases cannot oversell. Stale adjustments fail. | server/inventoryRepository.js, tests/sales.mongo.js |
| API protection | Separate five-attempt login and signup limits per IP per 15 minutes, safe errors and JWT checks | server/loginLimiter.js, tests/auth.test.js, tests/api.test.js |
| Product listing | Search, stock filters and stable sorting before MongoDB pagination | server/productRoutes.js, server/productStore.js, tests/sales.mongo.js |
| Uploads | File size, format, dimensions, metadata removal, secure reads and cleanup | tests/images.test.js, tests/sales.mongo.js |
| Live updates | EventEmitter after successful writes, Socket.IO authentication, alert transitions and duplicate suppression | server/inventoryEvents.js, tests/realtime.test.js, client/tests/realtime.test.js |
| Interface | Responsive navigation, controlled sales form, remaining stock, reset filters and saved theme | client/src/InventoryDialog.jsx, client/src/Products.jsx, client/src/ThemeToggle.jsx |

## Verification

**Local v1.4.1 checks**

- [x] 57 backend and Phase 1 tests, 10 client tests and 15 local MongoDB
      integration tests passed. The production build passed.
- [x] The migration test preserved credentials, photos, inventory and sales,
      rejected a missing product link and repeated the migration safely.
- [x] Chromium checks covered Phase 1 storage and sales, signup, login, shop
      access, status changes, photo uploads, sales, forecasts, live alerts,
      restocking, light and dark themes, and desktop and mobile widths.
- [x] An HTTP runner replayed the [Postman collection](CommerceIQ.postman_collection.json)
      against the [isolated API](api.md#postman-demo). All 12 requests and
      18 assertions passed. This run did not use Postman Desktop.

**Student-confirmed evidence**

- [x] The student reports [v1.4.1 deployed on Render](https://commerceiq-xhm9.onrender.com).
      The public homepage and health URL returned HTTP 200 during the audit.
      Signed-in checks in this audit used a local test database.
- [x] Earlier live checks covered Atlas, mobile sign-in, photo retrieval,
      forecasts, reorder alerts and stock synchronization across sessions.
- [x] Earlier Postman Desktop run — 12 requests, 18/18 assertions, zero failures.
- [x] [Current and Phase 1 screenshots](screenshots/) use synthetic data.
      The [earlier screenshot set](https://github.com/ishanwork43-bit/CommerceIQ/tree/5da1a75e5a49c46280fca714415339e0e5db6edd/docs/screenshots)
      remains in Git history.

## Final submission checklist

- [ ] Confirm eligibility, individual or group submission, project approval,
      CA dates, deadline, required format and any extra syllabus topics with faculty.
- [ ] Include the repository and live links. Keep secrets and test environments private.
- [ ] Prepare the original Postman Desktop result and both phase demonstrations.
- [ ] Calculate the [worked example](../README.md#forecast-example) by hand.
      Demonstrate a sale, the resulting alert and a restock in two sessions.
- [ ] Explain one personal change and its test using genuine commits and
      [your own notes](learning-log.md).

The [project scope](requirements.md) separates Project #25 from additional
course topics. This checklist does not establish faculty approval or full
syllabus coverage.
