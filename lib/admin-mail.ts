// STUB. Wire this to sendEmail from lib/email.ts once its signature is known.
// While it returns false, the Admins page shows the invitation link to copy instead.
export async function sendAdminInviteEmail(to: string, link: string, invitedBy: string): Promise<boolean> {
  void to; void link; void invitedBy;
  return false;
}