# Happy Steps Learning â€” Public Launch Starter

A small, parent-managed learning-support website for Nursery to Class 5. The project keeps the original Express/SQLite application and extends it with a mission-led public website and need-based learning-support requests.

## What works in this version

- Public responsive website describing the mission, classes and how the service works.
- Parent/guardian registration and sign-in.
- Tutor/admin sign-in (created from `.env` on first startup).
- Parent-managed child profiles using a display name and class only; children do not receive login accounts.
- Human tutoring enquiries.
- Parentâ€“tutor messages attached to tutoring enquiries.
- Tutor can update enquiry status and add a recognised HTTPS meeting link.
- Parent/guardian receives an email when a tutoring or learning-support request status changes (requires Resend configuration).
- Parent can request free or reduced-fee learning support.
- Tutor can review support requests and update their status.
- Existing `users`, `children`, `enquiries` and `messages` data is retained; `support_requests` is added.
- Sample maths activity.

## Not yet live / not to be advertised as available

- AI tutoring is not implemented. English/Hindi AI support is a planned next stage and is labelled as in development on the site.
- No built-in video calling; a tutor may add an external meeting link.
- Administrator email alerts for new tutoring and learning-support requests (requires Resend configuration).
- No online payments, subscriptions, donations or automated timetable.
- Free/reduced-fee support is limited by available capacity and funding. A request is not an automatic scholarship approval.
- This starter has not undergone an independent security audit or legal review.

## Run on Windows (beginner instructions)

1. Install Node.js LTS (Node 20 or newer): https://nodejs.org/
2. Extract this ZIP.
3. Open the extracted `Happy-Steps-Learning-Launch` folder in VS Code.
4. In VS Code, select **Terminal â†’ New Terminal**.
5. Confirm the terminal is inside the folder containing `package.json`.
6. Run:

   ```powershell
   Copy-Item .env.example .env
   npm install
   ```

7. Open `.env` in VS Code and replace the example values:
   - `SESSION_SECRET`: a unique random string of at least 32 characters.
   - `ADMIN_NAME`: your display name.
   - `ADMIN_EMAIL`: your private tutor/admin login email.
   - `ADMIN_PASSWORD`: a strong password of at least 12 characters.
   - Keep `APP_ORIGIN=http://localhost:3000` for local testing.
8. Start the website:

   ```powershell
   npm start
   ```

9. Open http://localhost:3000 in Chrome.
10. Register a parent test account from the website. Sign out and sign in with the tutor/admin email and password from `.env` to test the tutor dashboard.

To stop the server, click the terminal and press `Ctrl + C`.

## First-start admin account

The tutor account is created only if `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set and that email does not already exist. If the account already exists, changing `.env` does not change its password. Do not share admin credentials or put them in GitHub.

## Test checklist

1. Homepage loads and navigation works on desktop and mobile widths.
2. Parent registration works; registration requires a parent/guardian.
3. Parent can sign in and sign out.
4. Parent can add a child display name and class.
5. Parent can submit a tutoring enquiry.
6. Tutor can see the enquiry, parent email and child display name.
7. Tutor can update enquiry status and add an HTTPS meeting link.
8. Parent and tutor can exchange messages.
9. Parent can submit a free/reduced-fee learning support request.
10. Tutor can review the support request and change its status.
11. A signed-out request to `/api/children` returns HTTP 401.
12. A tutor attempting to create a child profile returns HTTP 403.
13. A parent cannot read another parent's child profiles or enquiries.


## Administrator email notifications

The server can email the administrator when a parent submits a tutoring request or a free/reduced-fee learning-support request. It can also email the parent/guardian when a tutor changes the status of either request. The default recipient is `sk6491388@gmail.com`; it can be changed with `ADMIN_NOTIFICATION_EMAIL`. Alerts contain only basic request metadata and the parent's contact email. They deliberately do not include a child's display name or sensitive free-text family circumstances. A failed email does not prevent the request from being saved.

1. Create a free Resend account at https://resend.com/ and create an API key.
2. For an initial test, Resend's `onboarding@resend.dev` sender can only be used within Resend's permitted test-recipient restrictions (typically the account owner's verified email). If the recipient is not permitted, verify a domain you control in Resend and use a sender address on that domain.
3. Open your local `.env` file and add/update:

   ```env
   ADMIN_NOTIFICATION_EMAIL=sk6491388@gmail.com
   RESEND_API_KEY=re_your_real_key_here
   RESEND_FROM_EMAIL="Happy Steps Learning <onboarding@resend.dev>"
   ```

4. Replace the example API key with your real Resend API key. Never share it, commit it to GitHub, or paste it into the website's frontend.
5. Save `.env`, stop the server with `Ctrl+C`, then run `npm start` again.
6. Submit a test tutoring request and a test learning-support request from a parent account. Check the inbox and Spam folder for `sk6491388@gmail.com`.

If email is not configured or Resend rejects a message, the request is still saved and visible in the tutor dashboard. Check the server terminal for a notification warning/error. This project does not use your Gmail password and does not send mail directly through Gmail.

## Data storage and backup

The SQLite database and session database are created in `./data`. Back up the `data` folder regularly. Stop the server before manually copying the database; for a live database use SQLite's backup mechanism rather than copying only the main `.sqlite` file.

## Hosting warning â€” read before publishing

This version uses SQLite files on the server's local filesystem. Some free web hosts use an **ephemeral filesystem**, meaning local database files can be erased after a restart, redeploy or sleep. Render explicitly documents that free web services have ephemeral filesystems and are not intended for production use. Do not accept real children's records or family-support applications on a free Render deployment of this SQLite version.

For a public portfolio demonstration, you can deploy this as a demo only and use fictional test accounts/data. Before accepting real families, migrate the application database and session store to persistent managed services (for example, PostgreSQL with a persistent session store), configure backups, test the migration, complete privacy/safeguarding/legal review, and then launch the live portal.

Render free-service limitations: https://render.com/docs/free
Supabase pricing and free-plan limitations: https://supabase.com/pricing

## Child privacy and safeguarding

- Parent/guardian accounts only. Do not create accounts in children's names.
- Use a nickname or first name only; do not ask for date of birth, school name, address, photos, identity documents or other unnecessary information.
- Do not ask families to write sensitive family, medical or safety information into forms.
- Keep parent/guardian involved in all tutoring arrangements and communication.
- Do not record video sessions by default.
- Verify identity, qualifications and references before onboarding any additional tutor.
- Publish an accurate privacy notice, obtain required parental consent, establish safeguarding and complaint procedures, and obtain appropriate professional review before real-world launch.
- Do not claim that the initiative is a school, government programme, registered charity or scholarship fund unless that status is actually established.

## GitHub publishing

Never upload `.env`, `data/`, database files or `node_modules/`. Use `.gitignore`. Do not include real family/student data in screenshots or demo accounts.

