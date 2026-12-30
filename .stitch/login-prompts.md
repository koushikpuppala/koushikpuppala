# Login screens (step 1)

Source of truth: `apps/admin/src/components/auth/login-view.tsx`, `lib/auth.tsx`, API `POST /api/v1/auth/login`. Fields: email, password, Google sign-in. Messages that exist today: ended session reason (from the API), "does not have access to the Content Studio" (USER role), wrong password, inactive account, network error.

Send each as its own desktop screen first, then the phone (360px) of 1, 2 and 4. Project design system applies colors and type, so these describe layout and content only.

## L1 Sign in, empty
Sign-in page for a private content studio. Centered 420px card on the page background. Top: logo mark, title "Content Studio", one muted line "Sign in to manage your site". Inside the card: Email field, Password field with a show/hide toggle, solid primary button "Sign in", a divider labeled "or", an outline button "Continue with Google". Below the card, one muted line "Protected sign-in. Access is limited to approved accounts." No navigation, no marketing, no illustration.

## L2 Signing in
Same page. Fields are disabled, the primary button shows a spinner and "Signing in…", the Google button is disabled.

## L3 Validation
Same page. Email field shows "Enter a valid email address." under it with an icon. Password empty shows "Enter your password." Fields keep their border emphasis, focus stays on the first invalid field.

## L4 Sign-in refused
Same page with an alert banner above the form, icon and text: "Incorrect email or password." Fields keep their values. Variants as separate screens: "Your account is inactive. Ask an administrator to activate it." and "Your account does not have access to the Content Studio."

## L5 Session ended
Same page with a calm notice above the form (not an error): "You were signed out. Session has been revoked or expired." Sign in again to return to the page you were on.

## L6 Service unavailable
Same page with a warning alert: "Sign-in cannot be checked right now. Please try again." and a "Try again" text button. Fields stay editable.

## L7 Restoring session (boot)
Full-shell loading state shown while the saved session is checked: the sidebar and top bar as skeletons and a small centered status card "Checking your session…" with a spinner.
