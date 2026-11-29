import { describe, it, expect, vi, afterEach } from 'vitest';
import type { ReactNode } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import messages from '../../../../../messages/en.json';
import { ChangeEmailButton } from '../ChangeEmailButton';
import { DeleteAccountButton } from '../DeleteAccountButton';
import { EditProfileButton } from '../EditProfileButton';
import { UpdatePasswordButton } from '../UpdatePasswordButton';

const actions = vi.hoisted(() => ({
  deleteAccountAction: vi.fn(),
  updateEmailAction: vi.fn(),
  updatePasswordAction: vi.fn(),
  updateProfileAction: vi.fn()
}));

vi.mock('../../../../actions', () => actions);

vi.mock('../../../../lib/storage', () => ({
  clearLocalCache: vi.fn()
}));

vi.mock('../../../../../i18n/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() })
}));

function IntlWrapper({ children }: { children: ReactNode }) {
  return (
    <NextIntlClientProvider locale="en" messages={messages}>
      {children}
    </NextIntlClientProvider>
  );
}

const open = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

const type = (label: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

// The browser closes a modal dialog on Escape; jsdom has no such behaviour.
const pressEscape = () => act(async () => screen.getByRole<HTMLDialogElement>('dialog').close());

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe('ChangeEmailButton', () => {
  it('focuses the first field and clears the draft and error on reopen', () => {
    render(<ChangeEmailButton currentEmail="a@test.dev" />, { wrapper: IntlWrapper });

    open('Change email');
    expect(screen.getByLabelText('New email')).toHaveFocus();
    type('New email', 'not-an-email');
    type('Current password', 'secret');
    fireEvent.click(screen.getByRole('button', { name: 'Update email' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid email address.');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    open('Change email');
    expect(screen.getByLabelText('New email')).toHaveValue('');
    expect(screen.getByLabelText('Current password')).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.getByLabelText('New email')).toHaveFocus();
  });
});

describe('ChangeEmailButton errors', () => {
  const submit = () => {
    render(<ChangeEmailButton currentEmail="a@test.dev" />, { wrapper: IntlWrapper });
    open('Change email');
    type('New email', 'b@test.dev');
    type('Current password', 'secret');
    fireEvent.click(screen.getByRole('button', { name: 'Update email' }));
  };

  it('names the error the BFF reports', async () => {
    actions.updateEmailAction.mockResolvedValue({ ok: false, code: 'current_password_incorrect' });
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Your current password is incorrect.'
    );
  });

  it("falls back to the dialog's own message for an error it does not name", async () => {
    actions.updateEmailAction.mockResolvedValue({ ok: false, code: 'server_error' });
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to update email');
  });

  it("shows the dialog's own message, not the thrown one, when the request fails", async () => {
    actions.updateEmailAction.mockRejectedValue(new Error('fetch failed'));
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to update email');
  });
});

describe('UpdatePasswordButton', () => {
  it('wipes every password field on reopen', async () => {
    render(<UpdatePasswordButton />, { wrapper: IntlWrapper });

    open('Update password');
    expect(screen.getByLabelText('Current password')).toHaveFocus();
    type('Current password', 'old-password');
    type('New password', 'new-password');
    type('Confirm new password', 'other-password');
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Update password' })
    );
    expect(screen.getByRole('alert')).toBeInTheDocument();

    await pressEscape();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    open('Update password');
    expect(screen.getByLabelText('Current password')).toHaveValue('');
    expect(screen.getByLabelText('New password')).toHaveValue('');
    expect(screen.getByLabelText('Confirm new password')).toHaveValue('');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('DeleteAccountButton', () => {
  const submitButton = () =>
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete account' });

  it('clears the confirmation phrase on reopen', () => {
    render(<DeleteAccountButton />, { wrapper: IntlWrapper });

    open('Delete account');
    const confirmField = screen.getByLabelText(/below to confirm/);
    expect(confirmField).toHaveFocus();
    type(/below to confirm/, 'DELETE');
    expect(submitButton()).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Keep my account' }));
    open('Delete account');

    expect(screen.getByLabelText(/below to confirm/)).toHaveValue('');
    expect(submitButton()).toBeDisabled();
  });
});

describe('EditProfileButton', () => {
  const props = { displayName: 'Amina', email: 'a@test.dev', level: 'advanced' as const };

  it('restores the saved values on reopen', () => {
    render(<EditProfileButton {...props} />, { wrapper: IntlWrapper });

    open('Edit profile');
    expect(screen.getByLabelText('Display name')).toHaveFocus();
    type('Display name', 'Draft');
    type('Skill level', 'beginner');

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    open('Edit profile');

    expect(screen.getByLabelText('Display name')).toHaveValue('Amina');
    expect(screen.getByLabelText('Skill level')).toHaveValue('advanced');
  });

  it('prefills the latest props after the server refreshes them', () => {
    const result = render(<EditProfileButton {...props} />, { wrapper: IntlWrapper });

    result.rerender(<EditProfileButton {...props} displayName="Layla" />);
    open('Edit profile');

    expect(screen.getByLabelText('Display name')).toHaveValue('Layla');
  });

  it('sends only the changed fields', async () => {
    actions.updateProfileAction.mockResolvedValue({ ok: true, value: {} });
    render(<EditProfileButton {...props} />, { wrapper: IntlWrapper });

    open('Edit profile');
    type('Display name', 'Layla');
    fireEvent.submit(screen.getByRole('dialog').querySelector('form') as HTMLFormElement);

    await waitFor(() =>
      expect(actions.updateProfileAction).toHaveBeenCalledWith({ displayName: 'Layla' })
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
