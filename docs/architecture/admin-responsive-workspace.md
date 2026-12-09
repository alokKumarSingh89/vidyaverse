# Admin Responsive Workspace

## Purpose

Provide a consistent, professional and responsive
administration workspace for VidyaVerse.

## Shared design system

The workspace uses the existing @vidyaverse/ui package.

Brand colors, typography, spacing, controls, surfaces
and motion are defined by the shared design system.

Application-specific workspace styles are owned by
Admin Web.

## Layout

- Desktop sidebar: 224px.
- Collapsed desktop sidebar: 72px.
- Mobile navigation: native modal drawer.
- Workspace header: sticky and compact.
- Maximum content width: 1200px, excluding page gutters.
- Mobile page padding: 16px.
- Tablet page padding: 24px.
- Desktop page padding: 32px.

## Responsive behavior

The desktop workspace is enabled at 1024px.

Below this breakpoint, navigation is available through
a mobile drawer.

The drawer closes after navigation and when switching
to the desktop breakpoint.

## Component responsibilities

- WorkspaceLayout validates the authenticated session.
- AdminWorkspaceShell manages presentation state.
- AdminBrand renders the shared administration identity.
- AdminNavigation filters links using permissions.
- AdminMobileNavigation manages the mobile drawer.
- AdminWorkspaceHeader renders workspace actions.
- AdminPage provides bounded page composition.
- AdminPageHeader provides headings and breadcrumbs.
- AdminSection provides structured content sections.

## Security

Server-side authentication and authorization remain
authoritative.

Navigation visibility is a presentation concern and
does not replace backend authorization.

Access tokens and session credentials must not be
passed to client-side layout components.

## Accessibility

Use native modal dialogs, accessible control labels,
visible focus, skip navigation, semantic landmarks
and reduced-motion support.

Verify keyboard navigation and modal focus behavior
in real browsers.

## Testing

Unit tests cover navigation permissions, active routes,
sidebar state and page composition.

Browser-level responsive, drawer and accessibility
regression coverage is required before production.

## Follow-up

- Redesign role permission management.
- Standardize password and OTP verification dialogs.
- Adopt page composition components across Admin Web.
- Improve tables, filters, forms and empty states.
- Redesign the public Web Shell using shared tokens.
