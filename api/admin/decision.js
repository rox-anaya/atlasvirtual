What is fixed in this bundle
admin.html: Replaces the browser confirm() popup with a clean navy/gold Move to Deleted History modal that shows a warning, requires a delete reason, sends status: 'deleted' (no Discord webhook), hides the trash button inside Deleted (History), and guards the rendered list against wrong-status rows.
decision.js: Adds 'deleted' to the allowed status set so Invalid decision payload. is gone, saves delete_reason and deleted_at, and skips webhook notifications when deleting.
applications.js: Strictly filters WHERE status = $1 so Deleted (History) only shows deleted applications and active tabs never leak deleted ones.
Desktop deploy steps (3 quick moves)
Neon SQL Editor — run this once so the new columns exist:
ALTER TABLE applications
ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT NOW(),
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW(),
ADD COLUMN IF NOT EXISTS delete_reason TEXT,
ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
GitHub (main) — replace admin.html, api/admin/decision.js (with decision.js), and api/admin/applications.js (with applications.js), then commit.
Vercel — wait for the main deployment to finish, hard-refresh admin.html (Ctrl + Shift + R), and test deleting an Accepted or Rejected pilot with a reason.

If your decision.js currently has custom Discord webhook formatting or auth-session checks you want to keep, paste it here and I'll merge those lines back in.
