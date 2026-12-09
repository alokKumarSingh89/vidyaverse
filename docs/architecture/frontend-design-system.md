# VidyaVerse Frontend Design System

## Status

Approved design direction: Modern Learning.

## Applications

- Admin Web
- Web Shell
- Future student and parent workspaces

## Brand

- Primary: #4338CA
- Secondary: #0F766E
- Accent: #F59E0B
- Canvas: #F8FAFC
- Surface: #FFFFFF
- Heading: #172033

Use semantic design tokens rather than application-specific
hardcoded colors.

## Typography

Use Inter for English and Noto Sans Devanagari for Hindi
where configured.

Typography must remain readable on desktop, tablet and mobile.

## Layout

- Desktop content maximum: 1200px
- Reading content maximum: 720px
- Standard form maximum: 480px
- Wide form maximum: 640px
- Standard dialog maximum: 440px
- Expanded sidebar: 224px
- Collapsed sidebar: 72px
- Mobile page padding: 16px
- Tablet page padding: 24px
- Desktop page padding: 32px

Full-width backgrounds are allowed.

Forms, buttons, settings panels and reading content must
not stretch unnecessarily.

## Controls

- Standard desktop control height: 40px
- Touch control height: at least 44px
- Buttons use natural content width by default.
- Full-width buttons require an explicit layout decision.
- Forms must have accessible labels and error messages.

## Accessibility

Target WCAG 2.2 AA.

Support keyboard navigation, visible focus, reduced motion,
responsive layouts and accessible feedback.

Automated tests alone do not establish accessibility compliance.

## Motion

Use short, purposeful animations.

Respect reduced-motion preferences.

## Architecture

The shared UI package owns design tokens and reusable
presentation primitives.

Application-specific navigation, authentication, authorization,
API clients and business logic remain within their applications.

## Security

Visual changes must not weaken authentication, authorization,
session management, OTP verification or registration restrictions.

## Public website

The product vision covers LKG through Master's education.

The initial mathematics pilot targets Class 6–8.

Planned capabilities must not be presented as already available.

## Development rules

Every new frontend feature must reuse the shared design system.

Review desktop, tablet and mobile layouts before merging.

Do not introduce another UI framework without an explicit
architecture decision.
