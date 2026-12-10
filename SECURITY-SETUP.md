# Security setup: steps to go live

The hidden admin, two-step login and database-backed login limits are in the code, but they do nothing until these three steps are done.

## 1. Run the database migration

Open the Supabase Dashboard → SQL Editor, paste in [supabase/migrations/20261210000000_two_step_login.sql](supabase/migrations/20261210000000_two_step_login.sql) and run it. It is safe to run twice.

Then check **Authentication → Multi-Factor → TOTP (App Authenticator)** is switched on. It is on by default.

## 2. Set `ADMIN_ENTRY_KEY` in your hosting settings

Generate a key (16 or more characters: letters, digits, `-` and `_`):

```sh
node -e "console.log(require('crypto').randomBytes(18).toString('base64url'))"
```

Add it as `ADMIN_ENTRY_KEY` in your hosting settings, then **rebuild and redeploy**. `robots.txt` is generated at build time, so the key must be there during the build.

Bookmark the entry address:

```
https://www.khabarhartaraf.in/<ADMIN_ENTRY_KEY>
```

- Every staff device has to open this address once. After that, the browser is let in for 90 days, renewed while the panel is used.
- Without it, every `/admin` address shows the site's normal "page not found" page.
- Keep the key private. Anyone with it still needs a password and, for admins and editors, a two-step code.
- The News Desk worker isn't affected. It talks to Supabase directly.

## 3. Update the "About" text

In **Admin → Site settings**, edit the "About" text. It still mentions बिजनेस and टेक्नोलॉजी, which the site doesn't have. The site's sections are राजनीति, दुनिया and एंटरटेनमेंट. Only an admin login can change this text.

## After going live

- On their next sign-in, admins and editors must set up two-step login with an authenticator app, such as Google Authenticator, Microsoft Authenticator or 2FAS.
- **Lost phone:** in the Supabase Dashboard → Authentication → Users, open the user and delete their factor. They sign in with their password and set up two-step login again.
