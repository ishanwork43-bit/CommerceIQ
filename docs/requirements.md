# CommerceIQ — Requirements (2026-12-17)

The **official Project #25** requirements come first. CommerceIQ extensions must not displace them.

## Phase 1 — required from project ideas PDF

- [x] Vanilla JavaScript with a sales-entry form.
- [x] Persist product and sale information in LocalStorage.
- [x] Calculate a moving-average demand forecast from sales history.
- [x] Calculate reorder point: `lead time × average demand + safety stock`.
- [x] Flag products needing reorder in the DOM.
- [x] Validate form inputs and display clear feedback (additional robustness).
- [ ] Student verifies the formula by hand and records reasoning.
- [ ] Student records one personally implemented improvement and associated test.

## Phase 2 — required from project ideas PDF

- [x] React inventory dashboard and controlled sales-entry form.
- [x] Context-based reorder alerts.
- [x] Express `GET /api/inventory/forecast` implementing the same logic server-side.
- [x] MongoDB `Product` and `SaleRecord` collections via Mongoose.
- [x] JWT authentication and protected endpoints.
- [x] Multer product-image upload.

## Portfolio extensions — not official Project #25 requirements

- [ ] Order creation with authoritative totals and safe inventory updates.
- [ ] Sales and revenue dashboard.
- [ ] Product-bundle recommendations using support, confidence, and lift.
- [x] Login rate limiting, centralized API errors and API tests.
- [x] Product pagination, search, inventory filtering and sorting.
- [x] Node EventEmitter and Socket.IO inventory updates (syllabus extension).
- [ ] Optional advanced syllabus demonstrations (EJS, Redis, FastAPI/actual model, Docker, Kubernetes).

Avoid full shopping cart/payment gateway, real merchant integration, external AI API, and complex microservices in the first milestone.
