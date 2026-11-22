# Scholarship import and verification

This is the repeatable path for adding real scholarship and government-scheme
records. It is deliberately conservative: nothing is invented, guessed or
marked verified automatically.

## Rules

1. **Official source only.** A record's `official_url` must be on a government
   or academic domain (`.gov.in`, `.nic.in`, `.ac.in`, `.edu.in`, or an approved
   domain such as `aicte-india.org`). Blogs, coaching sites and news articles
   are not sources. Deployments can add a trusted domain through
   `EXTRA_OFFICIAL_DOMAINS` (comma-separated).
2. **Quote the criterion.** Every eligibility rule should carry a `source`
   describing where the official page states it. If a condition is unclear,
   leave it out and note the uncertainty instead of guessing.
3. **No invented deadlines.** Leave `application_deadline` as `null` when no
   date is published. Use `deadline_notes` for "check the portal" wording.
4. **Imports are unverified.** Imported rows start as `unverified`. A signed-in
   administrator must check the source and verify or reject each record.
5. **No Aadhaar, bank details or certificate files** belong in the import file.

## File format

Use the JSON array in [`data/scholarships/import-template.json`](../../data/scholarships/import-template.json).
Each record supports:

| Field | Meaning |
|---|---|
| `title`, `slug` | Public name and unique URL-safe identifier |
| `description` | Short factual summary from the official page |
| `official_url` | The official application or information page |
| `source_name`, `source_reference` | Department/portal and notification or page title |
| `application_deadline`, `deadline_notes` | Only published dates; otherwise null |
| `categories` | Taxonomy values, six dimensions, several allowed |
| `rules` | Published eligibility criteria for the deterministic engine |

Rules use the same fields as a student profile, including:

- `state`, `domicile_state`, `district`, `category`, `gender`, `minority_status`,
  `ews_status`
- `education_level`, `course`, `branch`, `academic_year`, `institution`,
  `marks_cgpa`, `graduation_year`
- `annual_family_income`
- `pwd_status`, `disability_category`, `disability_percentage`
- `is_orphan`, `is_single_parent`, `single_parent_situation`, `parent_widowed`,
  `parent_divorced_separated`
- `is_single_child`, `is_only_girl_child`
- `ex_servicemen_family`, `parent_guardian_occupation`,
  `parent_occupation_eligibility`, `special_circumstances`

Operators: `equals`, `not_equals`, `in`, `not_in`, `contains`, `less_than`,
`less_than_or_equal`, `greater_than`, `greater_than_or_equal`, `exists`,
`not_exists`.

`single-child`, `only-girl-child` and `single-parent` are separate fields and
must never be mapped to one another.

## Import

From `apps/api`, using the venv Python:

```powershell
# Always preview first
.\.venv\Scripts\python.exe -m app.db.import_scholarships `
  --file ..\..\data\scholarships\karnataka-2026.json `
  --admin-email admin@example.com --dry-run

# Then commit the same file
.\.venv\Scripts\python.exe -m app.db.import_scholarships `
  --file ..\..\data\scholarships\karnataka-2026.json `
  --admin-email admin@example.com
```

The command prints `created`, `skipped` and `failed` counts plus one line per
problem row. Existing slugs are skipped; an official URL already used by another
record is a failure. Every imported row is written to the audit trail.

## Verify

Open `http://localhost:3000/admin/classifications`, find the record in
**Verification review**, open the official link, and either:

- **Mark verified** after confirming the source and at least one published rule;
  or
- **Reject** with a reason if the source no longer supports the record.

The API equivalents are:

```text
POST /api/v1/admin/scholarships/{id}/verify   {"notes": "Checked on 2026-11-22"}
POST /api/v1/admin/scholarships/{id}/reject   {"notes": "Official page removed"}
GET  /api/v1/admin/scholarships              # full review queue, includes rejected
```

A record with zero rules cannot be verified. Rejection keeps the record and the
reason visible to reviewers in the admin review queue; it is not deleted.
Rejected records are hidden from public discovery, scholarship detail pages and
the eligibility matcher until a reviewer verifies them again.

## First batch

Aim for 5–10 records from Karnataka State Scholarship Portal (SSP), National
Scholarship Portal (NSP), AICTE or UGC. For each one, capture the official URL,
provider, level, income limit, category/group conditions, disability or
single-parent/child conditions only when published, and the deadline if shown.

The first batch is in `data/scholarships/karnataka-india-2026-01.json`. It has
six records from SSP, AICTE, MoMA/NSP and NSP guidelines. All were imported with
`verification_status = unverified`; an administrator must review each official
URL and published rule before using the Verify button. Re-running the CLI skips
duplicate slugs, so the batch is safe to re-apply after edits only if slugs are
changed deliberately. Deadlines are recorded only where an official page
published one (the Karnataka Social Welfare deadline of 31 Jan 2027).
