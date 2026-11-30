This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## News Desk (RSS → approve → AI rewrite → review)

Admin → **News Desk** pulls the latest stories from your RSS sources. Editors approve the ones worth covering;
a worker on your own computer uses **Claude Code** (your signed-in CLI, no API key) to research each story on the
web and write an original version, then submits it to **All stories** as *In review*. Nothing is ever published
without an editor.

### One-time setup

1. Apply the migration `supabase/migrations/20261129000000_news_desk.sql`
   (cloud: paste into Dashboard → SQL Editor → Run; local: `npm run db:reset`).
2. Create a login for the worker (cloud: Dashboard → Authentication → Add user, e.g. `newsdesk@yourdomain`, with a
   password and "auto confirm"), then add it in Admin → **Team & authors** with the role **reporter**.
   Reporters can only submit stories for review, so the worker can never publish.
3. `cp .env.desk.example .env.desk` and fill in `DESK_EMAIL` / `DESK_PASSWORD`.
4. Make sure Claude Code is installed and signed in on this computer (`claude` → `/login`).

### Daily use

1. Admin → News Desk → **Feed sources**: add RSS/Atom feed URLs, a default category and the language to write in.
2. Press **Fetch latest news**, tick the stories you want, **Approve & write**.
3. On the computer with Claude Code run:

   ```bash
   npm run desk         # process everything approved, then exit
   npm run desk:watch   # keep running and pick up new approvals every minute
   ```

4. Written stories appear in All stories as *In review*, with a private "Written by News Desk" box showing the
   original link, every source used, the phrase-overlap score and notes on what to double-check.

Try the AI step on any article without touching the database:

```bash
npm run desk -- --test "https://example.com/some-article" --lang hi
```

Prompt and style rules live in `scripts/desk-prompt.md`; tuning options are in `.env.desk.example`.
Stories whose wording is still too close to a source after one automatic rewrite are saved as *draft* and
flagged. Don't reuse source photos — add your own or licensed images before publishing.
