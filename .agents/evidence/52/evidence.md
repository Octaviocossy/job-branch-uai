# Evidence — #52

> Captured: 2026-12-22
> Expected evidence: announced in issue #52

## UI

### 01-signin-desktop.png

- URL: `/signin` at 1280×800, from a fresh build of this branch
- Shows: the sign-in screen: logo, the "Bienvenido de nuevo" card with email, password and "Ingresar", and the link to sign up
- Covers: "At 1280 px the application looks as before", for a screen before the login

![The sign-in screen at 1280 px](01-signin-desktop.png)

### Screens behind the login

Not captured — needs migration 0010_hito_audit (and the ones after it). The API was not started: starting it would also change the shared permission catalog.

A person still has to check these two criteria in the real application after the database reset, and the ship-note should list them:

- At 360 px wide, every screen of the menu can be read and used without scrolling the page sideways.
- The menu opens, navigates, closes and works with the keyboard, and shows the unread count when closed.

What was checked meanwhile, against a throwaway local stub of the API with made-up long data (kept outside the repository, so none of it is committed and it is not evidence of the real application):

- 360×780, every screen of the three roles, their main dialogs, the open menu and the chat: no page, `main` or dialog was wider than the viewport. The one element reported outside it was the menu's screen-reader-only title, 1 px to the left. Tables, the stage bar of a branch and the technology chart scroll inside their own box.
- 1280 px, compared pixel by pixel with a build of the branch before this change: apart from text caret and antialiasing noise, two places differ. On the branch detail, the email icon and a long link of the right column are no longer squeezed or clipped. On a CV card with a long name, the file icon is no longer squeezed.

The menu has component tests (`pnpm --filter web exec vitest run components/mobile-nav.test.tsx components/sidebar.test.tsx --reporter=verbose`, 11 passed):

- `MobileNav > shows the unread count while the menu is closed, as a way to the notifications`
- `MobileNav > opens the menu with the sections of the session`
- `MobileNav > closes once a section is chosen`
- `MobileNav > closes with Escape and gives the focus back to its button`
- `MobileNav > opens one notifications socket, with both containers of the menu mounted`
- the six `Sidebar` tests, unchanged

## Backend

Not applicable

## Database

Not applicable
