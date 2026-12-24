# Jijenge

A place to find informal work in Nairobi and get known for doing it well. *Jijenge* is Swahili for "build yourself".

Informal work travels by word of mouth, so a good mason or cleaner starts from zero with every new client. On Jijenge each finished job adds a stamp and a review to the worker's card, and the card stays with them.

![The Jijenge home page](docs/home.webp)

## Try it

Choose **Try as a worker** or **Try as an employer** on the home page. You get a private account with jobs, applicants and reviews already in it. Nobody else can see what you do there, and it is deleted after a day.

## What it does

- **Workers** build a work card, search jobs by skill, area and pay, apply, save jobs and follow each answer.
- **Employers** post jobs, see applicants ranked by matching skills, hire or decline with a reason, then rate the finished work.
- **Admins** search accounts, suspend or delete them, and remove jobs.

![Choosing between applicants](docs/applicants.webp)

## Built with

Next.js (App Router, Server Actions), TypeScript, Postgres with Drizzle, Zod and Tailwind CSS.

## Security

- Sessions are random tokens in `HttpOnly` cookies. Only their hashes are stored, and they can be revoked. There is no signing key to leak.
- Nobody can register as an admin. Admins are made with a script that needs database access.
- Every change checks ownership inside the database query, so employers can only touch their own jobs and applicants.
- Phone numbers and emails are only read from the database after a hire.
- Only an employer who hired someone can rate them, once per job. Deleting the job or the account doesn't erase the rating.
- Logins, sign-ups, applications and job posts are rate limited. All input is validated on the server.

`tests/security.test.ts` covers these rules against a real Postgres database.

Known limits: email addresses are not verified, and there is no password reset, because both need an email service.

## Run it locally

You need Node 22 and Postgres.

```bash
npm install
cp .env.example .env.local   # then fill in your database details
npm run db:migrate
npm run db:seed
npm run dev
```

Run `npm test` for the tests. They empty the database in `TEST_DATABASE_URL`, so keep it separate.

## Deploy to Vercel

1. Import this repository in Vercel. Leave every build setting as it is.
2. In the project's **Storage** tab, add a **Neon** Postgres database and connect it.
3. Redeploy. The build creates the tables and adds the sample data.

To make yourself an admin, register on the site, then run this with `DATABASE_URL` set to the live database:

```bash
npm run make-admin -- you@example.com
```
