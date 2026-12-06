import { Inject, Injectable } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import nodemailer from 'nodemailer';

import type { Transporter } from 'nodemailer';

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

  async sendVerificationEmail(email: string, token: string): Promise<void> {
    const webAppUrl = this.config.getOrThrow<string>('WEB_APP_URL');

    const verificationUrl = new URL('/verify-email', webAppUrl);

    // URL fragments are not sent in HTTP requests.
    verificationUrl.hash = new URLSearchParams({ token }).toString();

    const url = verificationUrl.toString();

    const ttlMinutes = this.config.getOrThrow<number>(
      'EMAIL_VERIFICATION_TTL_MINUTES',
    );

    await this.transporter.sendMail({
      from: this.config.getOrThrow<string>('EMAIL_FROM'),
      to: email,
      subject: 'Verify your VidyaVerse email address',
      text: [
        'Welcome to VidyaVerse!',
        '',
        'Verify your email address using this link:',
        url,
        '',
        `The link is valid for up to ${ttlMinutes} minutes from issuance.`,
        '',
        'If you did not request this account, ignore this email.',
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
                  Verify your email
                </h1>

                <p style="line-height:1.7;">
                  Welcome to VidyaVerse.
                  Confirm your email address to
                  activate your learning account.
                </p>

                <a
                  href="${url}"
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
                  Verify email address
                </a>

                <p style="
                  font-size:13px;
                  color:#64748b;
                  line-height:1.7;
                  margin-top:24px;
                ">
                  This link is valid for up to
                  ${ttlMinutes} minutes from issuance.
                  If you did not request this account,
                  you can ignore this email.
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
