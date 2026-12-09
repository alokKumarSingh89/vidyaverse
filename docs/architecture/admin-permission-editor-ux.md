# Admin Permission Editor UX

## Purpose

Provide compact, responsive and secure role permission management.

## Components

- AdminDialog: reusable native modal.
- AdminPasswordField: password verification field.
- OtpInput: one accessible input with six visual boxes.
- PermissionSelector: grouped permission selection.
- RolePermissionEditor: verification workflow orchestration.

## Responsive layout

- Bounded permission editor.
- Compact search controls.
- Adaptive permission group columns.
- Sticky permission actions.
- Desktop modal with a maximum width of 460px.
- Mobile bottom sheet with scrollable content.
- Minimum 44px mobile verification actions.

## Permission filtering

- All: all matching permissions.
- Assigned: selected permissions.
- Available: unselected permissions.
- Changed: additions and removals.

Filtering must not modify the permission selection.

## Verification workflow

1. Select permissions.
2. Freeze the requested changes.
3. Review additions and removals.
4. Verify the current password.
5. Verify the email OTP.
6. Apply permission changes.
7. Display confirmed results.

Review, password, OTP and success use the same modal.

## Security

- Existing backend APIs remain unchanged.
- Authorization remains server-side.
- Step-up tokens must not be exposed to the browser.
- Permission selection is disabled during verification.
- Pending sensitive requests cannot be cancelled.
- Cancelling verification preserves unsaved selections.
- Restarting verification clears sensitive input values.
- Session revocation and audit behavior remain unchanged.

## Testing

Cover permission selection, filtering, reset, review,
cancellation, password verification and OTP entry.

Browser-level testing must cover keyboard navigation,
clipboard entry, focus restoration, mobile scrolling,
OTP autofill and responsive rendering.

## Follow-up

Adopt the shared design system throughout Admin Web
and Web Shell without changing the approved color palette.
