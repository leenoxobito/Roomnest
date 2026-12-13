const escapeHtml = (value: string): string =>
  value.replace(
    /[&<>"]/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
      })[char] ?? char,
  );

const wrap = (body: string): string =>
  `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto">
        <h2 style="color:#0F766E">RoomNest</h2>${body}</div>`;

export const verifyEmailTemplate = (name: string, link: string): string =>
  wrap(`<p>Hi ${escapeHtml(name)},</p>
            <p>Confirm your email to activate your account. The link works for 24hours.</p>
            <p><a href="${link}">Verify my email</a></p>`);

export const resetPasswordTemplate = (name: string, link: string): string =>
  wrap(`<p>Hi ${escapeHtml(name)},</p>
        <p>Use this link to choose a new password. The link works for 1hour.</p>
        <p><a href="${link}">Reset my password</a></p>`);
