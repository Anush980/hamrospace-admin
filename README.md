# HamroSpace Admin

A web panel for the people who run HamroSpace: review listings, look after users, moderate reviews,
manage amenities and settle bookings. Built with React, TypeScript, Vite, Tailwind CSS and TanStack Query.
Only accounts with the `ADMIN` role can sign in.

## Run it

```sh
npm install
cp .env.example .env      # already included, edit if needed
npm run dev               # http://localhost:5173
```

In development the browser calls `/api` on the dev server, which forwards to `VITE_PROXY_TARGET`
(default `http://localhost:8080`). That means no CORS setup is needed while developing.

Other commands: `npm run build` (production build into `dist/`), `npm test`, `npm run typecheck`.

## What is inside

| Page | What an admin can do |
| --- | --- |
| Dashboard | Live counts (users, listings, hidden reviews, amenities), charts, the review queue with one-click approve / reject, newest users, latest reviews, API health |
| Listings | Search and filter by status, open a listing, approve and publish, reject with a reason, send back to pending, mark rented, show or hide it, verified badge, jump to its reviews, export the page as CSV |
| Users | Search and filter by role and status, suspend or block with a reason, activate, change role, mark email verified, send a password reset email, export CSV. You cannot change your own role or status |
| Reviews | Filter visible or hidden, search, hide, unhide, delete, see review photos, filter by one listing |
| Bookings | Look a booking up by ID, see guest, host, dates, every payment amount and the timeline, mark the booking fee as paid after a manual transfer |
| Amenities | Create, edit, delete, switch active and featured |
| Settings | Your account, change password, light / dark / system theme, API address and status |

## Connect it to your backend

**CORS (production).** If the admin site and the API are on different addresses, allow the admin origin in Spring Boot:

```java
@Bean
CorsConfigurationSource corsConfigurationSource() {
  var c = new CorsConfiguration();
  c.setAllowedOrigins(List.of("https://admin.example.com", "http://localhost:5173"));
  c.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
  c.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
  c.setMaxAge(3600L);
  var source = new UrlBasedCorsConfigurationSource();
  source.registerCorsConfiguration("/api/**", c);
  return source;
}
// and in your SecurityFilterChain:  http.cors(Customizer.withDefaults());
```

Or serve both behind one domain: the included `nginx.conf` and `Dockerfile` do exactly that
(`docker build -t hamrospace-admin . && docker run -p 8080:80 hamrospace-admin`; edit `proxy_pass` first).

**Your first admin.** Admins are made from this panel, so the very first one needs a database change
(adjust the table name to yours):

```sql
UPDATE users SET role = 'ADMIN' WHERE email = 'you@example.com';
```

**Amenities.** Your OpenAPI spec lists the amenity fields as query parameters, so create and edit send them that way.
If your backend actually reads a JSON body, set `VITE_AMENITY_PAYLOAD=body`.

**Sorting.** Lists ask for newest first (`sortBy=createdAt`). If an endpoint answers with an error for that, set `VITE_ENABLE_SORT=false`.

## What the API cannot do yet (so the panel can't either)

- **No list of all bookings or payments for admins.** The Bookings page is a lookup by ID. An `/admin/bookings` list (with filters for status and unpaid fees) would make it a full page.
- **No statistics endpoint.** The dashboard asks for page totals (about 13 small requests). A single `/admin/stats` call would be faster.
- **No audit log**, so there is no record of which admin approved, blocked or deleted something.
- **Admins cannot edit or delete a listing or user**, only change status, visibility, verification and roles.

## Security notes

- Sign-in tokens are kept in `sessionStorage` (cleared when the tab closes) or in `localStorage` if "Keep me signed in" is ticked. Use HTTPS in production and keep access tokens short-lived.
- Expired access tokens are refreshed automatically; if the refresh token is rejected the admin is sent back to login.
- The role is checked in the browser to hide the panel from non-admins, but the real protection must be your backend's `ADMIN` checks on `/v1/admin/**`.
