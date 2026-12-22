"""The page people see when they connect ChatGPT to MyMoney."""
import os
from html import escape
from typing import Optional

from fastapi.responses import HTMLResponse

STYLE = """
:root { color-scheme: light dark; --bg:#f8fafc; --card:#fff; --text:#0f172a; --muted:#5b6675; --line:#dbe1e8; --error:#be123c; }
@media (prefers-color-scheme: dark) {
  :root { --bg:#0b0c0e; --card:#141518; --text:#f3f4f6; --muted:#9aa3af; --line:#2e3038; --error:#fb7185; }
}
* { box-sizing: border-box; }
body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center; padding:16px;
  background:var(--bg); color:var(--text); font:16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main { width:100%; max-width:400px; background:var(--card); border:1px solid var(--line); border-radius:16px; padding:28px 24px; }
svg.logo { width:52px; height:52px; display:block; }
h1 { font-size:24px; line-height:1.2; letter-spacing:-.02em; margin:16px 0 8px; }
p { margin:0; color:var(--muted); font-size:14px; }
.error { margin-top:16px; color:var(--error); font-weight:600; }
#google { margin-top:20px; min-height:44px; color-scheme:light; }
.or { margin:16px 0 0; text-align:center; }
label { display:block; margin:16px 0 6px; font-size:14px; font-weight:500; }
input { width:100%; min-height:44px; padding:10px 12px; font:inherit; color:inherit; background:transparent; border:1px solid var(--line); border-radius:10px; }
input:focus-visible, button:focus-visible, a:focus-visible { outline:2px solid #059669; outline-offset:2px; }
button { width:100%; min-height:46px; margin-top:20px; border:0; border-radius:10px; background:#047857; color:#fff; font:inherit; font-weight:600; cursor:pointer; }
button:hover { background:#065f46; }
.cancel { display:block; margin-top:8px; padding:10px; text-align:center; color:var(--muted); font-size:14px; }
"""

LOGO = """<svg class="logo" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="116" fill="#063f2f"/>
  <path d="M146 374V206L256 316L366 206V374" fill="none" stroke="#4ade9f" stroke-width="62" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="256" cy="166" r="40" fill="#ffc94d"/>
</svg>"""

GOOGLE = """
<div id="google"></div>
<p class="or">or use your password</p>
<form id="google-form" action="/oauth/authorize" method="post">%(hidden)s<input type="hidden" name="credential"></form>
<script>
  function startGoogle() {
    google.accounts.id.initialize({
      client_id: document.getElementById('google').dataset.clientId,
      callback: function (response) {
        var form = document.getElementById('google-form');
        form.credential.value = response.credential;
        form.submit();
      }
    });
    var box = document.getElementById('google');
    google.accounts.id.renderButton(box, { size: 'large', text: 'continue_with', width: Math.min(400, box.clientWidth) });
  }
</script>
<script src="https://accounts.google.com/gsi/client" async onload="startGoogle()"></script>
"""


def _page(title: str, body: str, status_code: int) -> HTMLResponse:
    return HTMLResponse(
        f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
<style>{STYLE}</style>
</head>
<body><main>{LOGO}{body}</main></body>
</html>""",
        status_code=status_code,
        headers={
            "Cache-Control": "no-store",
            "Content-Security-Policy": "frame-ancestors 'none'",
            "X-Frame-Options": "DENY",
        },
    )


def sign_in_page(params: dict, cancel_url: str, error: Optional[str] = None, email: str = "", status_code: int = 200):
    hidden = "".join(
        f'<input type="hidden" name="{escape(name)}" value="{escape(value)}">' for name, value in params.items()
    )
    client_id = os.getenv("GOOGLE_CLIENT_ID", "").strip()
    google = ""
    if client_id:
        google = (GOOGLE % {"hidden": hidden}).replace('id="google"', f'id="google" data-client-id="{escape(client_id)}"', 1)
    alert = f'<p class="error" role="alert">{escape(error)}</p>' if error else ""
    return _page("Authorize ChatGPT - MyMoney", f"""
<h1>Connect ChatGPT</h1>
<p>Sign in to MyMoney. ChatGPT will be able to see and change your expenses, budgets, pocket money and profit, and see your savings goals.</p>
{alert}{google}
<form action="/oauth/authorize" method="post">{hidden}
<label for="email">Email</label>
<input id="email" type="email" name="email" value="{escape(email)}" autocomplete="username" required>
<label for="password">Password</label>
<input id="password" type="password" name="password" autocomplete="current-password" required>
<button type="submit">Sign in and connect</button>
</form>
<a class="cancel" href="{escape(cancel_url)}">Cancel</a>""", status_code)


def problem_page(message: str):
    return _page("Cannot connect - MyMoney", f"<h1>Cannot connect</h1><p>{escape(message)}</p>", 400)
