type StaffInvitationEmail = {
  email: string;
  name: string;
  jobRole: string;
  workspaceRole: string;
  inviteUrl: string;
};

type BrevoSendResult = {
  sent: boolean;
  status: 'sent' | 'not_configured' | 'delivery_failed';
  messageId?: string;
};

const escapeHtml = (value: string) => value
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

export async function sendStaffInvitationEmail(invitation: StaffInvitationEmail): Promise<BrevoSendResult> {
  const enabled = process.env.BREVO_ENABLED?.trim().toLowerCase() === 'true';
  const provider = (process.env.EMAIL_PROVIDER || 'brevo').trim().toLowerCase();
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  if (!enabled || provider !== 'brevo' || !apiKey || !senderEmail)
    return { sent: false, status: 'not_configured' };

  const baseUrl = (process.env.BREVO_API_BASE_URL || 'https://api.brevo.com/v3').trim().replace(/\/+$/, '');
  if (!baseUrl.startsWith('https://')) return { sent: false, status: 'not_configured' };

  const name = invitation.name.trim() || 'there';
  const jobRole = invitation.jobRole.trim() || invitation.workspaceRole;
  const inviteUrl = escapeHtml(invitation.inviteUrl);
  const safeName = escapeHtml(name);
  const safeJobRole = escapeHtml(jobRole);
  const safeWorkspaceRole = escapeHtml(invitation.workspaceRole);
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || 'WEBLOX Studios';
  const replyTo = process.env.BREVO_REPLY_TO_EMAIL?.trim();
  const htmlContent = `<!doctype html><html><body style="margin:0;background:#f5f3f8;font-family:Arial,sans-serif;color:#241b32"><div style="max-width:600px;margin:32px auto;padding:32px;background:#fff;border:1px solid #e8e4ed;border-radius:18px"><p style="margin:0 0 20px;color:#7138d2;font-size:12px;font-weight:700;letter-spacing:2px">WEBLOX STUDIOS</p><h1 style="margin:0 0 14px;font-size:26px;line-height:1.25">You’re invited to join the team</h1><p style="font-size:15px;line-height:1.65">Hello ${safeName},</p><p style="font-size:15px;line-height:1.65">You’ve been invited to WEBLOX Studios as <strong>${safeJobRole}</strong>, with access to the <strong>${safeWorkspaceRole}</strong> workspace. Set a password to activate your account.</p><p style="margin:28px 0"><a href="${inviteUrl}" style="display:inline-block;padding:14px 22px;border-radius:999px;background:#7138d2;color:#fff;text-decoration:none;font-weight:700">Set up your account</a></p><p style="font-size:13px;line-height:1.6;color:#777181">This secure invitation expires in 48 hours and can only be used once. If the button does not work, copy this link into your browser:</p><p style="overflow-wrap:anywhere;font-size:12px;line-height:1.6"><a href="${inviteUrl}" style="color:#7138d2">${inviteUrl}</a></p><p style="margin-top:28px;color:#777181;font-size:12px">If you weren’t expecting this invitation, you can ignore this email.</p></div></body></html>`;
  const textContent = `Hello ${name},\n\nYou’ve been invited to WEBLOX Studios as ${jobRole}, with access to the ${invitation.workspaceRole} workspace. Set a password to activate your account.\n\nSet up your account: ${invitation.inviteUrl}\n\nThis secure invitation expires in 48 hours and can only be used once. If you weren’t expecting this invitation, you can ignore this email.`;
  const body = {
    sender: { name: senderName, email: senderEmail },
    to: [{ email: invitation.email, name }],
    subject: 'Your WEBLOX Studios team invitation',
    htmlContent,
    textContent,
    tags: ['weblox', 'staff-invitation'],
    ...(replyTo ? { replyTo: { email: replyTo } } : {}),
  };

  try {
    const response = await fetch(`${baseUrl}/smtp/email`, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json', 'api-key': apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
    if (!response.ok) {
      console.warn(`Brevo could not send a WEBLOX staff invitation (HTTP ${response.status}).`);
      return { sent: false, status: 'delivery_failed' };
    }
    const result = await response.json().catch(() => ({})) as { messageId?: string };
    return { sent: true, status: 'sent', ...(result.messageId ? { messageId: result.messageId } : {}) };
  } catch (error) {
    const reason = error instanceof Error && error.name === 'TimeoutError' ? 'request timed out' : 'request failed';
    console.warn(`Brevo WEBLOX staff invitation ${reason}.`);
    return { sent: false, status: 'delivery_failed' };
  }
}
