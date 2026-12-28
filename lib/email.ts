import nodemailer from "nodemailer";

interface EmailPayload {
  to: string;
  subject: string;
  html: string;
  attachments?: {
    filename: string;
    content: any;
    contentType?: string;
  }[];
}

/**
 * Wraps email bodies in a modern, responsive layout with a pure-HTML/CSS
 * GuideBloc. monogram logo badge that renders 100% reliably across Gmail, Outlook,
 * and mobile mail clients without external/CID image failures.
 */
function getEmailLayout(title: string, contentHtml: string): string {
  return `
    <div style="background-color: #f1f5f9; padding: 24px 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
      <div style="max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 20px; overflow: hidden; background-color: #ffffff; box-shadow: 0 12px 30px -6px rgba(15, 23, 42, 0.12);">
        <!-- Top Brand Bar -->
        <div style="background-color: #0f172a; padding: 20px 24px; text-align: center;">
          <img
            src="https://www.guidebloc.com/assets/assemble.png"
            alt="GuideBloc."
            style="height: 36px; width: auto; max-width: 200px; display: block; margin: 0 auto 10px auto;"
          />
          <div style="display: inline-block; padding: 4px 14px; border-radius: 999px; background-color: rgba(56, 189, 248, 0.14); border: 1px solid rgba(56, 189, 248, 0.35); color: #bae6fd; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em;">
            ${title}
          </div>
        </div>

        <!-- Scenic Generated Banner Image -->
        <div style="width: 100%; background-color: #0f172a; line-height: 0;">
          <img
            src="https://www.guidebloc.com/assets/receipt-banner.jpg"
            alt="GuideBloc Travel Experience"
            style="width: 100%; height: 150px; object-fit: cover; display: block;"
          />
        </div>

        <!-- Content Area -->
        <div style="padding: 30px 26px; color: #334155; line-height: 1.65; font-size: 14px; background-color: #ffffff;">
          ${contentHtml}
        </div>

        <!-- Footer -->
        <div style="padding: 20px 24px; background-color: #f8fafc; border-top: 1px solid #e2e8f0; text-align: center; font-size: 12px; color: #64748b;">
          <div style="font-weight: 700; color: #0f172a;">GuideBloc. — Protected Travel &amp; Local Experiences</div>
          <div style="margin-top: 4px; font-size: 11px; color: #94a3b8;">&copy; 2026 GuideBloc. All rights reserved.</div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Core transactional email dispatcher via Resend API.
 */
export async function sendTransactionalEmail(payload: EmailPayload): Promise<boolean> {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    const rawFrom = process.env.EMAIL_FROM || "GuideBloc <noreply@guidebloc.com>";
    const fromEmail = rawFrom.includes("<") ? rawFrom : `GuideBloc <${rawFrom}>`;

    if (apiKey) {
      console.log(`[Email] Sending real email to ${payload.to} via Resend.com API...`);

      // Convert external attachments into base64 for Resend API
      const finalAttachments = payload.attachments?.map((a) => {
        let base64Content = "";
        if (Buffer.isBuffer(a.content)) {
          base64Content = a.content.toString("base64");
        } else if (a.content instanceof Uint8Array) {
          base64Content = Buffer.from(a.content).toString("base64");
        } else if (typeof a.content === "string") {
          base64Content = Buffer.from(a.content).toString("base64");
        }
        return {
          filename: a.filename,
          content: base64Content,
        };
      }) || [];

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          from: fromEmail,
          to: payload.to,
          subject: payload.subject,
          html: payload.html,
          attachments: finalAttachments,
        }),
      });

      if (!res.ok) {
        const errorText = await res.text();
        console.error(`[Email Error] Resend API error (status ${res.status}): ${errorText}`);
        return false;
      }

      console.log(`[Email Success] Resend email delivered successfully to ${payload.to}`);
      return true;
    } else {
      console.log(`[Email Boilerplate] Simulating sending email to ${payload.to} with subject "${payload.subject}"`);
      return true;
    }
  } catch (error) {
    console.error("[Email Boilerplate] Error sending transactional email:", error);
    return false;
  }
}

/**
 * Triggered automatically upon a user registration to welcome them.
 */
export async function triggerWelcomeEmail(recipientEmail: string, name: string, role: string) {
  const subject = `👋 Welcome to GuideBloc., ${name}!`;
  const content = `
    <h2 style="color: #4f46e5; margin-top: 0; font-size: 20px; font-weight: 700;">Welcome to GuideBloc.!</h2>
    <p>Hello <strong>${name}</strong>,</p>
    <p>Thank you for joining GuideBloc.! We are thrilled to welcome you to our community of global travelers and local tour guides.</p>
    <p>Your account has been successfully configured as a <strong>${role === "GUIDE" ? "Tour Guide" : "Tourist"}</strong>.</p>
    
    ${role === "GUIDE" 
      ? `<p>Please connect your Web3 payout wallet inside your guide dashboard and create your first gig to start receiving tour bookings with paymaster-sponsored escrow distribution!</p>`
      : `<p>Start exploring beautiful, authentic tour listings, chat directly with local guides, and book them securely with stablecoins (USDC/USDT).</p>`
    }
    
    <div style="margin: 32px 0; text-align: center;">
      <a href="${process.env.NEXTAUTH_URL || "http://localhost:3000"}" style="background: linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%); color: white; padding: 12px 28px; text-decoration: none; border-radius: 9999px; font-weight: bold; display: inline-block; box-shadow: 0 4px 6px -1px rgba(79, 70, 229, 0.2);">Go to Dashboard</a>
    </div>
    
    <p>Warm regards,<br/>The GuideBloc. Onboarding Team</p>
  `;

  const html = getEmailLayout("User Onboarding", content);
  return sendTransactionalEmail({ to: recipientEmail, subject, html });
}

/**
 * Triggered when a user requests a password reset.
 */
export async function triggerPasswordResetEmail(recipientEmail: string, resetLink: string) {
  const subject = `🔑 Reset Your Password - GuideBloc.`;
  const content = `
    <h2 style="color: #4f46e5; margin-top: 0; font-size: 20px; font-weight: 700;">Password Reset Request</h2>
    <p>Hello,</p>
    <p>We received a request to reset the password for your account on GuideBloc..</p>
    <p>Please click the button below to reset your password. This link is valid for 1 hour:</p>
    
    <div style="margin: 32px 0; text-align: center;">
      <a href="${resetLink}" style="background-color: #4f46e5; color: white; padding: 12px 28px; text-decoration: none; border-radius: 9999px; font-weight: bold; display: inline-block; box-shadow: 0 4px 6px -1px rgba(79, 70, 229, 0.2);">Reset Password</a>
    </div>
    
    <p style="font-size: 11px; color: #6b7280;">If the button above does not work, copy and paste the following URL into your web browser:</p>
    <p style="font-size: 11px; color: #4f46e5; word-break: break-all;">${resetLink}</p>
    <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
    <p style="font-size: 11px; color: #9ca3af;">If you did not request a password reset, you can safely ignore this email.</p>
  `;

  const html = getEmailLayout("Account Security", content);
  return sendTransactionalEmail({ to: recipientEmail, subject, html });
}

// In-memory deduplication cache to prevent duplicate email receipts
import { buildGoogleCalendarUrl, buildTourIcsBuffer, type TourCalendarDetails } from "./calendar";

const sentReceiptBookings = new Set<string>();

/**
 * Triggered automatically upon a successful booking creation/escrow funding.
 */
export async function triggerBookingSuccessEmail(
  bookingId: string,
  recipientEmail: string,
  gigTitle: string,
  amount: number,
  pdfBuffer?: Buffer,
  forceSend?: boolean,
  calendarDetails?: Omit<TourCalendarDetails, "bookingId" | "tourTitle">
) {
  if (!forceSend && sentReceiptBookings.has(bookingId)) {
    console.log(`[Email Deduplication] Receipt for booking ${bookingId} already sent. Skipping duplicate.`);
    return { success: true, skipped: true };
  }
  sentReceiptBookings.add(bookingId);

  const gcalDetails: TourCalendarDetails = {
    bookingId,
    tourTitle: gigTitle,
    bookingDate: calendarDetails?.bookingDate || new Date(),
    bookingTime: calendarDetails?.bookingTime || "09:00 AM",
    durationHours: calendarDetails?.durationHours || 4,
    location: calendarDetails?.location || null,
    meetingPoint: calendarDetails?.meetingPoint || null,
    guideName: calendarDetails?.guideName || null,
  };
  const googleCalendarUrl = buildGoogleCalendarUrl(gcalDetails);
  const icsBuffer = buildTourIcsBuffer(gcalDetails);

  const subject = `Booking Confirmed & Protected - GuideBloc.`;
  const content = `
    <h2 style="color: #0f172a; margin-top: 0; font-size: 22px; font-weight: 800;">Booking Confirmed</h2>
    <p>Hello,</p>
    <p>Your payment of <strong>$${amount.toFixed(2)} USD</strong> for <strong>"${gigTitle}"</strong> is confirmed and safely protected by <strong>GuideBloc Escrow Protection</strong>.</p>
    <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #1d4ed8; padding: 16px 18px; border-radius: 12px; margin: 20px 0;">
      <p style="margin: 0; font-size: 13px; color: #334155; line-height: 1.8;">
        <strong>Tour:</strong> ${gigTitle}<br/>
        <strong>Booking ID:</strong> <span style="font-family: monospace; color: #0f172a;">${bookingId}</span><br/>
        <strong>Total Paid:</strong> $${amount.toFixed(2)} USD<br/>
        <strong>Status:</strong> Confirmed &amp; Escrow Protected
      </p>
    </div>
    <div style="text-align: center; margin: 24px 0;">
      <a href="${googleCalendarUrl}" target="_blank" rel="noopener noreferrer" style="background-color: #1d4ed8; color: #ffffff; padding: 12px 24px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(29, 78, 216, 0.25);">
        Add Tour to Google Calendar
      </a>
    </div>
    <p>Your funds remain safely protected until your tour is completed. Your official payment receipt PDF and calendar invite (.ics) are attached to this email.</p>
    <p style="margin-bottom: 0;">Thank you for exploring with <strong>GuideBloc.</strong>!</p>
  `;

  const html = getEmailLayout("Transaction Receipt", content);
  
  const attachments: EmailPayload["attachments"] = [
    ...(pdfBuffer
      ? [{
          filename: `Receipt-${bookingId}.pdf`,
          content: pdfBuffer,
          contentType: "application/pdf",
        }]
      : []),
    {
      filename: `GuideBloc-Tour-${bookingId}.ics`,
      content: icsBuffer,
      contentType: "text/calendar; method=PUBLISH",
    },
  ];

  return sendTransactionalEmail({ to: recipientEmail, subject, html, attachments });
}

/**
 * Triggered automatically when funds are released/tour is completed.
 */
export async function triggerBookingCompletionEmail(bookingId: string, recipientEmail: string, gigTitle: string, amount: number) {
  const subject = `Payout Released to Wallet - GuideBloc.`;
  const content = `
    <h2 style="color: #059669; margin-top: 0; font-size: 22px; font-weight: 800;">Payout Released</h2>
    <p>Hello,</p>
    <p>The escrow funds for <strong>"${gigTitle}"</strong> have been successfully released to the Guide&apos;s payout wallet.</p>
    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-left: 4px solid #10b981; padding: 16px 18px; border-radius: 12px; margin: 20px 0;">
      <p style="margin: 0; font-size: 13px; color: #065f46; line-height: 1.7;">
        <strong>Tour:</strong> ${gigTitle}<br/>
        <strong>Booking ID:</strong> <span style="font-family: monospace;">${bookingId}</span><br/>
        <strong>Amount Released:</strong> $${amount.toFixed(2)} USDC
      </p>
    </div>
    <p style="margin-bottom: 0;">Thank you for exploring with <strong>GuideBloc.</strong>!</p>
  `;

  const html = getEmailLayout("Escrow Release", content);
  return sendTransactionalEmail({ to: recipientEmail, subject, html });
}

/**
 * Sent to the tourist when a tour is marked COMPLETED — confirms escrow was released.
 */
export async function triggerTouristCompletionEmail(
  bookingId: string,
  recipientEmail: string,
  gigTitle: string,
  guideName: string,
  totalPaid: number
) {
  const subject = `Tour Complete - Thank You for Exploring with GuideBloc.`;
  const content = `
    <h2 style="color: #4f46e5; margin-top: 0; font-size: 20px; font-weight: 700;">Tour Completed</h2>
    <p>Hello,</p>
    <p>We hope you had a great experience on <strong>"${gigTitle}"</strong> with your guide <strong>${guideName}</strong>.</p>
    <p>Your escrow payment of <strong>$${totalPaid.toFixed(2)} USDC</strong> has been released to the guide.</p>
    <div style="background: #f0fdf4; border-left: 4px solid #10b981; padding: 14px 18px; border-radius: 8px; margin: 20px 0;">
      <p style="margin: 0; font-size: 13px; color: #065f46;">
        <strong>Booking ID:</strong> ${bookingId}<br/>
        <strong>Tour:</strong> ${gigTitle}<br/>
        <strong>Amount Released:</strong> $${totalPaid.toFixed(2)} USDC
      </p>
    </div>
    <p>Feel free to leave a review to help other travelers discover quality experiences.</p>
    <p>Thank you for traveling with us.<br/>The GuideBloc. Team</p>
  `;

  const html = getEmailLayout("Tour Completion", content);
  return sendTransactionalEmail({ to: recipientEmail, subject, html });
}

/**
 * Sent to the guide when their escrow is released after tour completion.
 */
export async function triggerGuidePayoutEmail(
  bookingId: string,
  recipientEmail: string,
  guideName: string,
  gigTitle: string,
  guideNet: number,
  commissionAmount: number,
  xpEarned: number
) {
  const subject = `Payout Confirmed - $${guideNet.toFixed(2)} USDC Sent to Your Wallet`;
  const content = `
    <h2 style="color: #10b981; margin-top: 0; font-size: 20px; font-weight: 700;">Payout Confirmed</h2>
    <p>Hello <strong>${guideName}</strong>,</p>
    <p>The tour <strong>"${gigTitle}"</strong> has been completed and your escrow funds have been released on-chain.</p>
    <div style="background: #f0fdf4; border-left: 4px solid #10b981; padding: 14px 18px; border-radius: 8px; margin: 20px 0;">
      <p style="margin: 0; font-size: 13px; color: #065f46;">
        <strong>Booking ID:</strong> ${bookingId}<br/>
        <strong>Your Net Earnings:</strong> $${guideNet.toFixed(2)} USDC<br/>
        <strong>Platform Fee (10%):</strong> $${commissionAmount.toFixed(2)} USDC<br/>
        <strong>XP Earned:</strong> +${xpEarned} XP
      </p>
    </div>
    <p>Thank you for delivering great experiences on GuideBloc..</p>
    <p>Best regards,<br/>The GuideBloc. Team</p>
  `;

  const html = getEmailLayout("Payout Confirmed", content);
  return sendTransactionalEmail({ to: recipientEmail, subject, html });
}

/**
 * Sent to the guide when their Pro subscription is activated.
 */
export async function triggerSubscriptionActivatedEmail(
  recipientEmail: string,
  guideName: string,
  expiryDate: string
) {
  const subject = `Pro Subscription Activated - GuideBloc.`;
  const content = `
    <h2 style="color: #4f46e5; margin-top: 0; font-size: 20px; font-weight: 700;">Welcome to Pro</h2>
    <p>Hello <strong>${guideName}</strong>,</p>
    <p>Your <strong>Pro Guide Subscription</strong> is now active. Your profile and gigs are now highlighted across the GuideBloc. platform.</p>
    <div style="background: #eef2ff; border-left: 4px solid #4f46e5; padding: 14px 18px; border-radius: 8px; margin: 20px 0;">
      <p style="margin: 0; font-size: 13px; color: #3730a3;">
        - Priority ranking in search results<br/>
        - Featured badge on listings<br/>
        - High-visibility profile placement<br/>
        - Advanced discoverability score boost<br/><br/>
        <strong>Active until:</strong> ${expiryDate}
      </p>
    </div>
    <p>Best regards,<br/>The GuideBloc. Team</p>
  `;

  const html = getEmailLayout("Pro Subscription Active", content);
  return sendTransactionalEmail({ to: recipientEmail, subject, html });
}

/**
 * Sent to the guide when they successfully boost a gig.
 */
export async function triggerGigBoostEmail(
  recipientEmail: string,
  guideName: string,
  gigTitle: string,
  boostedUntil: string,
  amountPaid: number,
  durationDays?: number,
  txHash?: string
) {
  const subject = `Featured Gig Boost Active - "${gigTitle}"`;
  const content = `
    <h2 style="color: #2563eb; margin-top: 0; font-size: 20px; font-weight: 800;">Your Gig Boost is Active</h2>
    <p>Hello <strong>${guideName}</strong>,</p>
    <p>Your tour <strong>"${gigTitle}"</strong> is now promoted to the <strong>Exclusive Featured</strong> section on GuideBloc. Explore.</p>
    <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-left: 4px solid #2563eb; padding: 14px 18px; border-radius: 10px; margin: 20px 0;">
      <p style="margin: 0; font-size: 13px; color: #1e3a8a; line-height: 1.7;">
        <strong>Tour Gig:</strong> ${gigTitle}<br/>
        ${durationDays ? `<strong>Boost Duration:</strong> ${durationDays} ${durationDays === 1 ? "Day" : "Days"} ($1.00/day)<br/>` : ""}
        <strong>Amount Paid:</strong> $${amountPaid.toFixed(2)} USDC/USDT<br/>
        <strong>Featured Until:</strong> ${boostedUntil}<br/>
        ${txHash ? `<strong>Tx Hash:</strong> <span style="font-family: monospace; font-size: 12px;">${txHash}</span><br/>` : ""}
        <strong>Placement:</strong> Top of Explore + Exclusive Animated Blue Frame
      </p>
    </div>
    <p>Thank you for growing your local tour business with <strong>GuideBloc.</strong>!</p>
  `;

  const html = getEmailLayout("Gig Boost Receipt", content);
  return sendTransactionalEmail({ to: recipientEmail, subject, html });
}

/**
 * Sent to admin/treasury when a tip is received from a tourist.
 * Also sends a warm thank-you note back to the tipper.
 */
export async function triggerTipReceivedEmail(
  tipperEmail: string,
  tipperName: string,
  amountUSD: number,
  gigTitle: string
) {
  const subject = `Thank You for Your Tip - GuideBloc.`;
  const content = `
    <h2 style="color: #f59e0b; margin-top: 0; font-size: 20px; font-weight: 700;">Thank You for Your Support</h2>
    <p>Hello <strong>${tipperName}</strong>,</p>
    <p>Thank you very much for your tip of <strong>$${amountUSD.toFixed(2)} USDC</strong> following your experience with <strong>"${gigTitle}"</strong>.</p>
    <p>Your contribution directly supports our mission and local tour guides worldwide.</p>
    <div style="background: #fffbeb; border-left: 4px solid #f59e0b; padding: 14px 18px; border-radius: 8px; margin: 20px 0;">
      <p style="margin: 0; font-size: 13px; color: #92400e;">
        <strong>Tip Amount:</strong> $${amountUSD.toFixed(2)} USDC<br/>
        <strong>Tour:</strong> ${gigTitle}<br/>
        <strong>Paid on-chain via:</strong> USDC (Avalanche Fuji)
      </p>
    </div>
    <p>Warm regards,<br/>The GuideBloc. Team</p>
  `;

  const html = getEmailLayout("Tip Received", content);
  return sendTransactionalEmail({ to: tipperEmail, subject, html });
}

/**
 * Sent to the tour guide when a tourist completes a booking payment.
 */
export async function triggerNewBookingForGuideEmail(
  recipientEmail: string,
  guideName: string,
  touristName: string,
  gigTitle: string,
  bookingDate: string,
  bookingTime: string,
  groupSize: number,
  totalPriceUSD: number,
  guideNetUSD: number,
  bookingId: string
) {
  const subject = `🎉 New Tour Booking! - "${gigTitle}" by ${touristName}`;
  const content = `
    <h2 style="color: #4f46e5; margin-top: 0; font-size: 20px; font-weight: 700;">New Tour Booking Received!</h2>
    <p>Hello <strong>${guideName}</strong>,</p>
    <p>Great news! <strong>${touristName}</strong> has just booked your tour <strong>"${gigTitle}"</strong> on GuideBloc..</p>
    
    <div style="background: #eef2ff; border-left: 4px solid #4f46e5; padding: 16px 20px; border-radius: 8px; margin: 20px 0;">
      <p style="margin: 0; font-size: 13px; color: #3730a3; line-height: 1.8;">
        <strong>Booking ID:</strong> <span style="font-family: monospace;">${bookingId}</span><br/>
        <strong>Tour Experience:</strong> ${gigTitle}<br/>
        <strong>Traveler Name:</strong> ${touristName}<br/>
        <strong>Date & Time:</strong> ${bookingDate} at ${bookingTime}<br/>
        <strong>Group Size:</strong> ${groupSize} person(s)<br/>
        <strong>Total Escrow Paid:</strong> $${totalPriceUSD.toFixed(2)} USDC<br/>
        <strong>Your Estimated Earnings (90%):</strong> <span style="color: #10b981; font-weight: 700; font-size: 15px;">+$${guideNetUSD.toFixed(2)} USDC</span><br/>
        <strong>Payment Status:</strong> <span style="background: #d1fae5; color: #065f46; padding: 2px 8px; border-radius: 4px; font-weight: 600; font-size: 11px;">100% SECURED IN SMART CONTRACT ESCROW</span>
      </p>
    </div>

    <p style="font-size: 13px; color: #4b5563;">
      The guest's payment is safely locked in our decentralized smart contract. As soon as the tour is completed, your earnings ($${guideNetUSD.toFixed(2)} USDC) will be disbursed directly to your wallet.
    </p>

    <div style="margin: 28px 0; text-align: center;">
      <a href="https://www.guidebloc.com/dashboard/guide/bookings" style="background-color: #4f46e5; color: #ffffff; padding: 12px 28px; border-radius: 8px; text-decoration: none; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);">
        View Booking in Guide Dashboard &rarr;
      </a>
    </div>

    <p style="font-size: 13px; color: #6b7280;">
      Need to coordinate meetup details with your guest? You can chat with them directly through the GuideBloc. messaging system.<br/><br/>
      Best regards,<br/>
      <strong>The GuideBloc. Team</strong>
    </p>
  `;

  const html = getEmailLayout("New Booking Order", content);
  return sendTransactionalEmail({ to: recipientEmail, subject, html });
}

/**
 * Notifies a Tour Guide via email when an administrator approves their application.
 */
export async function triggerGuideApprovedEmail(
  recipientEmail: string,
  userName?: string | null
): Promise<boolean> {
  const safeName = userName || "Guide";
  const subject = "Your GuideBloc Tour Guide Application is Approved!";

  const content = `
    <h2 style="margin: 0 0 12px 0; font-size: 20px; color: #0f172a;">Congratulations, ${safeName}!</h2>
    <p style="margin: 0 0 16px 0; color: #475569;">
      Great news! Our verification team has reviewed and <strong>approved</strong> your Tour Guide credentials on GuideBloc.
    </p>

    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 14px; padding: 18px 20px; margin: 20px 0;">
      <p style="margin: 0; font-size: 13px; color: #166534; font-weight: 600;">
        Your Guide Dashboard is now unlocked:
      </p>
      <ul style="margin: 10px 0 0 0; padding-left: 18px; color: #15803d; font-size: 13px; line-height: 1.7;">
        <li>Create and publish your local tour experiences</li>
        <li>Accept bookings protected by automated USD escrow</li>
        <li>Receive 90% direct payouts to your GuideBloc Wallet</li>
      </ul>
    </div>

    <div style="margin: 26px 0; text-align: center;">
      <a href="https://guide.guidebloc.com/dashboard/overview" style="background-color: #2563eb; color: #ffffff; padding: 12px 28px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 14px; display: inline-block; box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);">
        Open Guide Dashboard &rarr;
      </a>
    </div>

    <p style="font-size: 13px; color: #64748b; margin-top: 20px;">
      Welcome aboard,<br/>
      <strong>The GuideBloc Team</strong>
    </p>
  `;

  const html = getEmailLayout("Guide Application Approved", content);
  return sendTransactionalEmail({ to: recipientEmail, subject, html });
}
