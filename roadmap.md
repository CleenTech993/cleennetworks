# Roadmap

1. Remove the sign-in security limit (failed-password lockout) — implemented; SQL validation remains blocked because the sandbox role cannot create databases.
2. Support chat that answers customer questions from help docs and order data, with human handoff when unsure — pending; needs conversation shape and storage choices from the user.
3. Optimize platform load on MikroTik resources (CPU/RAM) — polling intervals were reduced; live CPU/RAM measurement still needs an attached router.
4. Audit database migrations for incomplete or unapplied changes — missing router, payment, analytics, expiry, API, and shop schema objects discovered from type errors were applied; full scratch audit is blocked because the sandbox role cannot create databases.
5. Fix only the three selected security findings — completed: tenant activation checks, private payment status, and verified payment callbacks.
6. Clear the preview typecheck errors — completed; preview typecheck is clean and 23 focused payment/shop tests pass.
7. Fix only the seven selected security findings — five already-fixed protections are verified; customer status verification and C2B callback authentication await approval because they change existing customer/payment flows.
