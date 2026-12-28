CREATE TABLE feedback (
  ticket TEXT PRIMARY KEY NOT NULL,
  submitted INTEGER NOT NULL,
  category TEXT NOT NULL,
  page TEXT NOT NULL,
  details TEXT NOT NULL,
  steps TEXT NOT NULL,
  expected TEXT NOT NULL,
  source TEXT NOT NULL,
  version TEXT NOT NULL,
  locale TEXT NOT NULL,
  layout TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new'
);
--> statement-breakpoint
CREATE INDEX feedback_inbox ON feedback(submitted DESC);
--> statement-breakpoint
CREATE TABLE submission_limits (
  stamp TEXT NOT NULL,
  expires INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX limit_expiry ON submission_limits(expires);
