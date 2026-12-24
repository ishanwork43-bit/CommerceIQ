# CommerceIQ v1.4.1 project scope

Chitkara University’s Project #25 asks when a shop should reorder a product.
The [compliance checklist](university-compliance.md) maps each requirement to
source files and test evidence.

| Phase | What to demonstrate |
| --- | --- |
| 1 · Browser prototype | Enter a sale, reload the page and show saved products, sales and DOM alerts. Explain the seven-day moving average and reorder point by hand. |
| 2 · MERN application | Sign in, add a product with a photo, record a sale in the controlled React form and show the shared Context alert. Trace a forecast request through Express to MongoDB. |

The project also demonstrates independent shops, Super Admin permissions,
transactional sales, pagination, rate limiting, Socket.IO and theme selection.
These extend the core demonstration.

EJS, Redis, FastAPI, trained models, Docker and Kubernetes are outside this
implementation. Confirm any separate course requirements with faculty.
Use actual commits and your [personal notes](learning-log.md) to explain
a change you made and how you tested it.
