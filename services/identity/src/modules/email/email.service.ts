import { Inject, Injectable } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import nodemailer from 'nodemailer';

import type { Transporter } from 'nodemailer';

import { PASSWORD_RESET_POLICY } from '../password-management/constants/password-reset.constants.js';

interface ActionEmailInput {
  email: string;

  token: string;

  path: string;

  subject: string;

  heading: string;

  description: string;

  action: string;

  ttlMinutes: number;

  securityMessage: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

@Injectable()
export class EmailService {
  private readonly transporter: Transporter;

  constructor(
    @Inject(ConfigService)
    private readonly config: ConfigService,
  ) {
    this.transporter = nodemailer.createTransport({
      host: config.getOrThrow<string>('SMTP_HOST'),

      port: config.getOrThrow<number>('SMTP_PORT'),

      secure: config.getOrThrow<boolean>('SMTP_SECURE'),

      connectionTimeout: 10_000,

      greetingTimeout: 10_000,

      socketTimeout: 30_000,
    });
  }

  async sendVerificationEmail(
    email: string,

    token: string,
  ): Promise<void> {
    await this.sendActionEmail({
      email,

      token,

      path: '/verify-email',

      subject: 'Verify your VidyaVerse email address',

      heading: 'Verify your email',

      description:
        'Welcome to VidyaVerse. Confirm your email address to activate your learning account.',

      action: 'Verify email address',

      ttlMinutes: this.config.getOrThrow<number>(
        'EMAIL_VERIFICATION_TTL_MINUTES',
      ),

      securityMessage:
        'If you did not request this account, you can ignore this email.',
    });
  }

  async sendPasswordResetEmail(
    email: string,

    token: string,
  ): Promise<void> {
    await this.sendActionEmail({
      email,

      token,

      path: '/reset-password',

      subject: 'Reset your VidyaVerse password',

      heading: 'Reset your password',

      description:
        'We received a request to reset the password for your VidyaVerse account.',

      action: 'Reset password',

      ttlMinutes: PASSWORD_RESET_POLICY.tokenTtlMs / 60_000,

      securityMessage:
        'If you did not request a password reset, ignore this email. Your password will remain unchanged. Never share this link with anyone.',
    });
  }

  async sendStepUpOtpEmail(email: string, otp: string): Promise<void> {
    if (!/^[0-9]{6}$/.test(otp)) {
      throw new Error('Invalid verification code');
    }

    await this.transporter.sendMail({
      from: this.config.getOrThrow<string>('EMAIL_FROM'),
      to: email,
      subject: 'VidyaVerse administrator verification',
      text: [
        'Administrator security verification',
        '',
        'Your verification code is: ' + otp,
        '',
        'This code expires five minutes after issuance.',
        'Never share this code with anyone.',
        'If you did not request this operation, review your account security.',
      ].join('\n'),
      html: `
        <div style="background:#f8fafc;padding:32px;font-family:Arial,sans-serif">
          <div style="max-width:480px;margin:auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden">
            <div style="background:#4f46e5;padding:24px;color:#ffffff">
              <h2 style="margin:0">VidyaVerse</h2>
              <p style="margin:8px 0 0">Administration Security</p>
            </div>
            <div style="padding:28px;color:#0f172a">
              <h2 style="font-size:20px">Verify your identity</h2>
              <p style="line-height:1.7;color:#475569">
                Use the following verification code to confirm
                your administrative operation.
              </p>
              <div style="background:#eef2ff;padding:24px;border-radius:12px;text-align:center;font-size:32px;font-weight:bold;letter-spacing:8px;color:#4338ca">
                ${otp}
              </div>
              <p style="font-size:13px;color:#64748b;line-height:1.7">
                This code expires five minutes after issuance.
                Never share your verification code.
              </p>
              <p style="font-size:13px;color:#64748b;line-height:1.7">
                If you did not request this operation,
                review your account security.
              </p>
            </div>
          </div>
        </div>
      `,
    });
  }

  private async sendActionEmail(input: ActionEmailInput): Promise<void> {
    const webAppUrl = this.config.getOrThrow<string>('WEB_APP_URL');

    const actionUrl = new URL(
      input.path,

      webAppUrl,
    );

    actionUrl.hash = new URLSearchParams({
      token: input.token,
    }).toString();

    const url = actionUrl.toString();

    const expiryMessage = `This link is valid for up to ${input.ttlMinutes} minutes from issuance.`;

    await this.transporter.sendMail({
      from: this.config.getOrThrow<string>('EMAIL_FROM'),

      to: input.email,

      subject: input.subject,

      text: [
        input.heading,

        '',

        input.description,

        '',

        url,

        '',

        expiryMessage,

        '',

        input.securityMessage,
      ].join('\n'),

      html: `
        <!DOCTYPE html>
        <html lang="en">
          <body style="
            margin:0;
            padding:32px 16px;
            background:#f8fafc;
            font-family:Arial,sans-serif;
            color:#334155;
          ">
            <div style="
              max-width:560px;
              margin:auto;
              background:#ffffff;
              border:1px solid #e2e8f0;
              border-radius:16px;
              overflow:hidden;
            ">
              <div style="
                background:#0f172a;
                padding:28px;
                color:#ffffff;
                font-size:24px;
                font-weight:bold;
              ">
                VidyaVerse
              </div>

              <div style="padding:32px;">
                <h1 style="
                  font-size:25px;
                  color:#0f172a;
                ">
                  ${escapeHtml(input.heading)}
                </h1>

                <p style="line-height:1.7;">
                  ${escapeHtml(input.description)}
                </p>

                <a
                  href="${escapeHtml(url)}"
                  style="
                    display:inline-block;
                    padding:14px 24px;
                    background:#4f46e5;
                    color:#ffffff;
                    border-radius:10px;
                    text-decoration:none;
                    font-weight:bold;
                  "
                >
                  ${escapeHtml(input.action)}
                </a>

                <p style="
                  font-size:13px;
                  color:#64748b;
                  line-height:1.7;
                  margin-top:24px;
                ">
                  ${escapeHtml(expiryMessage)}
                </p>

                <p style="
                  font-size:13px;
                  color:#64748b;
                  line-height:1.7;
                ">
                  ${escapeHtml(input.securityMessage)}
                </p>
              </div>

              <div style="
                border-top:1px solid #e2e8f0;
                padding:20px;
                font-size:12px;
                color:#64748b;
                text-align:center;
              ">
                Learn. Visualize. Practise. Master.
              </div>
            </div>
          </body>
        </html>
      `,
    });
  }
}
