# VidyaVerse Professional Admin UI Standards

## Mandatory quality requirement

Every new administrative feature must deliver a professional,
consistent, responsive and accessible enterprise user experience.

UI quality is part of the feature acceptance criteria.

## Design system

- Preserve the approved Modern Learning design tokens.
- Reuse shared UI components and existing Tailwind configuration.
- Do not introduce a new UI framework without approval.
- Use consistent typography, spacing, colors and border radii.
- Avoid oversized cards, excessive whitespace and heavy separators.
- Use natural-width buttons except where mobile layouts require otherwise.

## Data management

- Prefer compact semantic tables on desktop.
- Provide readable mobile record layouts.
- Integrate search, filters and pagination.
- Display readable lifecycle status indicators.
- Preserve filters during pagination.
- Use accurate backend totals.
- Do not present current-page counts as global statistics.

## Forms

- Group related fields into logical sections.
- Use two columns on desktop where appropriate.
- Use one column on mobile.
- Keep descriptions and long fields full width.
- Use a maximum width of approximately 800px for complex admin forms.
- Preserve entered values when validation or API requests fail.
- Clearly distinguish editable and immutable fields.
- Provide accessible labels and validation feedback.
- Prevent duplicate submission while saving.

## Authorization and actions

- Add, View, Edit and Delete must follow independent RBAC permissions.
- Frontend permission checks do not replace backend authorization.
- Destructive operations require confirmation.
- Explain why protected records cannot be deleted.
- Use soft deletion for users.
- Preserve referential integrity and historical data for other resources.

## Accessibility

- Use semantic HTML and visible keyboard focus.
- Provide accessible names for icon-only actions.
- Do not communicate status using color alone.
- Maintain readable text contrast.
- Support keyboard and touch interaction.
- Respect reduced-motion preferences.

## Feature acceptance

Every new administrative feature must verify:

- Desktop and mobile layouts.
- Loading and pending states.
- Empty and filtered-empty states.
- Validation and service error states.
- Permission-controlled actions.
- Responsive forms and tables.
- Type checking, linting, automated tests and production build.
