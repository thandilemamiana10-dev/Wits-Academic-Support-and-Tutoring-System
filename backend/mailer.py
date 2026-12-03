import logging
import os
import smtplib
from email.message import EmailMessage

log = logging.getLogger("wasts.mailer")


def send_reset_code(to_email: str, first_name: str, code: str, minutes: int) -> None:
    """Emails a password reset code.

    If SMTP_HOST is not set in .env, nothing is emailed. The code is printed in the
    terminal instead, so you can keep testing before an email service is connected.
    """
    host = os.getenv("SMTP_HOST")

    if not host:
        print(f"\n[DEV EMAIL] To: {to_email} | WASTS reset code: {code} (works for {minutes} minutes)\n")
        return

    port = int(os.getenv("SMTP_PORT", "587"))
    user = os.getenv("SMTP_USER")
    password = os.getenv("SMTP_PASSWORD")

    message = EmailMessage()
    message["Subject"] = "Your WASTS password reset code"
    message["From"] = os.getenv("SMTP_FROM") or user
    message["To"] = to_email
    message.set_content(
        f"Hi {first_name},\n\n"
        f"Your WASTS password reset code is: {code}\n\n"
        f"It works for {minutes} minutes. If you did not ask to reset your password, "
        f"you can ignore this email.\n\n"
        f"WASTS"
    )

    try:
        with smtplib.SMTP(host, port, timeout=15) as server:
            server.starttls()
            if user and password:
                server.login(user, password)
            server.send_message(message)
    except Exception:
        # Never put the code in the log
        log.exception("Could not send a reset email")