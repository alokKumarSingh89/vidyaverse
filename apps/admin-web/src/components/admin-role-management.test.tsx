import { describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen } from '@testing-library/react';

import { AdminRoleManagement } from './admin-role-management';

const { refresh } = vi.hoisted(() => ({
  refresh: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh }),
}));

vi.mock('./role-step-up-dialog', () => ({
  RoleStepUpDialog: ({
    operation,
    onSuccess,
    onClose,
  }: {
    operation: {
      roleCode: string;
      operation: string;
    };
    onSuccess: () => void;
    onClose: () => void;
  }) => (
    <div role="dialog">
      <p>
        {operation.operation}:{operation.roleCode}
      </p>

      <button onClick={onSuccess}>Complete verification</button>

      <button onClick={onClose}>Cancel verification</button>
    </div>
  ),
}));

const props = {
  userId: '11111111-1111-4111-8111-111111111111',
  targetLabel: 'student@example.com',
  roles: [
    {
      code: 'STUDENT' as const,
      name: 'Student',
    },
  ],
  canAssign: true,
  canRevoke: true,
};

describe('AdminRoleManagement', () => {
  it('hides controls without permissions', () => {
    render(<AdminRoleManagement {...props} canAssign={false} canRevoke={false} />);

    expect(screen.queryByText('Manage access')).not.toBeInTheDocument();
  });

  it('supports assign-only access', () => {
    render(<AdminRoleManagement {...props} canRevoke={false} />);

    expect(
      screen.getByRole('button', {
        name: 'Assign role',
      }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: 'Revoke Student',
      }),
    ).not.toBeInTheDocument();
  });

  it('supports revoke-only access', () => {
    render(<AdminRoleManagement {...props} canAssign={false} />);

    expect(screen.queryByLabelText('Assign a new role')).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: 'Revoke Student',
      }),
    ).toBeInTheDocument();
  });

  it('excludes already assigned roles', () => {
    render(<AdminRoleManagement {...props} />);

    expect(
      screen.queryByRole('option', {
        name: 'STUDENT',
      }),
    ).not.toBeInTheDocument();
  });

  it('excludes super administrator assignment', () => {
    render(<AdminRoleManagement {...props} />);

    expect(
      screen.queryByRole('option', {
        name: 'SUPER ADMIN',
      }),
    ).not.toBeInTheDocument();
  });

  it('protects existing super administrator accounts', () => {
    render(
      <AdminRoleManagement
        {...props}
        roles={[
          {
            code: 'SUPER_ADMIN',
            name: 'Super Administrator',
          },
        ]}
      />,
    );

    expect(screen.queryByText('Manage access')).not.toBeInTheDocument();
  });

  it('requires a role selection', () => {
    render(<AdminRoleManagement {...props} />);

    expect(
      screen.getByRole('button', {
        name: 'Assign role',
      }),
    ).toBeDisabled();
  });

  it('opens verification before assigning a role', () => {
    render(<AdminRoleManagement {...props} />);

    fireEvent.change(screen.getByLabelText('Assign a new role'), {
      target: { value: 'CONTENT_MANAGER' },
    });

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Assign role',
      }),
    );

    expect(screen.getByRole('dialog')).toHaveTextContent('ASSIGN_ROLE:CONTENT_MANAGER');

    expect(refresh).not.toHaveBeenCalled();
  });

  it('opens verification before revoking a role', () => {
    render(<AdminRoleManagement {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Revoke Student',
      }),
    );

    expect(screen.getByRole('dialog')).toHaveTextContent('REVOKE_ROLE:STUDENT');
  });

  it('refreshes after successful verification', () => {
    render(<AdminRoleManagement {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Revoke Student',
      }),
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Complete verification',
      }),
    );

    expect(refresh).toHaveBeenCalledTimes(1);

    expect(screen.getByRole('status')).toHaveTextContent('Role operation completed successfully.');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does not refresh after cancellation', () => {
    render(<AdminRoleManagement {...props} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Revoke Student',
      }),
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Cancel verification',
      }),
    );

    expect(refresh).not.toHaveBeenCalled();

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
