# E2E Critical Flow

Run:

```powershell
npm.cmd run e2e
```

Coverage:
- iPhone 13 and Pixel 5 viewports.
- Create room, copy/open invite link, join until 4 visible members, vote through all prompts, reveal, result card visibility, and share fallback when Web Share is unavailable.
- Horizontal visual overflow checks at landing, waiting, vote, reveal, and share fallback states.
- Unhandled console errors and page errors fail the test.
- Key screenshots are attached to the Playwright HTML report.

Fragility report:
- The suite prints an `E2E fragility report` after each project.
- Current status: no fragile points detected in the passing run.
