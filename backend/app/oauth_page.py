"""The page people see when they connect ChatGPT to MyMoney."""
import os
from html import escape
from typing import Optional

from fastapi.responses import HTMLResponse

STYLE = """
:root { color-scheme: light dark; --bg:#f1f5f3; --card:#fff; --text:#0f172a; --muted:#526070; --line:#dbe1e8; --field:#7b8794; --error:#be123c; --error-bg:#fff1f2; }
@media (prefers-color-scheme: dark) {
  :root { --bg:#0b0c0e; --card:#141518; --text:#f3f4f6; --muted:#a3acb8; --line:#2e3038; --field:#6b7280; --error:#fda4af; --error-bg:#2a1418; }
}
* { box-sizing: border-box; }
body { margin:0; min-height:100vh; min-height:100dvh; display:flex; align-items:center; justify-content:center; padding:24px 16px;
  background:var(--bg); color:var(--text); font:16px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
main { width:100%; max-width:440px; background:var(--card); border:1px solid var(--line); border-radius:20px; overflow:hidden; }
header { background:#063f2f; color:#fff; padding:24px; }
.pair { display:flex; align-items:center; gap:12px; }
.pair svg { width:48px; height:48px; display:block; border-radius:12px; }
.pair svg.logo { box-shadow:0 0 0 1px rgba(255,255,255,.2); }
.pair svg.chatgpt { background:#fff; color:#0f172a; padding:10px; }
.pair i { width:6px; height:6px; border-radius:50%; background:#ffc94d; margin-right:-6px; }
.pair i:last-of-type { margin-right:0; }
h1 { font-size:26px; line-height:1.2; letter-spacing:-.02em; font-weight:600; margin:20px 0 4px; }
header p { margin:0; color:rgba(255,255,255,.82); }
.body { padding:24px; }
.body > p { margin:0; color:var(--muted); }
.error { padding:12px 14px; margin:0 0 20px !important; border-radius:12px; background:var(--error-bg); color:var(--error) !important; font-weight:500; }
#google { min-height:44px; color-scheme:light; }
.or { display:flex; align-items:center; gap:12px; margin:20px 0 0 !important; font-size:14px; }
.or::before, .or::after { content:""; flex:1; height:1px; background:var(--line); }
label { display:block; margin:16px 0 6px; font-size:14px; font-weight:500; }
input { width:100%; min-height:48px; padding:10px 14px; font:inherit; color:inherit; background:transparent; border:1px solid var(--field); border-radius:12px; }
/* Chrome paints saved logins yellow; cover that with the card's own colour */
input:-webkit-autofill, input:-webkit-autofill:hover, input:-webkit-autofill:focus {
  -webkit-text-fill-color:var(--text); caret-color:var(--text); box-shadow:0 0 0 100px var(--card) inset; }
input:focus-visible, button:focus-visible, a:focus-visible { outline:2px solid #10b981; outline-offset:2px; }
button { width:100%; min-height:52px; margin-top:20px; border:0; border-radius:12px; background:#047857; color:#fff; font:inherit; font-weight:600; cursor:pointer; }
button:hover { background:#065f46; }
button:disabled { opacity:.7; cursor:default; }
.access { margin:0 24px; padding:20px 0 24px; border-top:1px solid var(--line); font-size:14px; }
.access h2 { margin:0 0 8px; font-size:14px; font-weight:600; }
.access ul { margin:0; padding-left:18px; color:var(--muted); }
.access li + li { margin-top:4px; }
.cancel { display:flex; align-items:center; justify-content:center; min-height:48px; margin-top:8px; color:var(--muted); font-size:15px; }
@media (min-width: 800px) {
  main.wide { max-width:880px; display:grid; grid-template-columns:5fr 6fr; grid-template-rows:auto 1fr; background:linear-gradient(to right, #063f2f 45.4545%, var(--card) 0); }
  .wide header { padding:40px 36px 0; }
  .wide .body { grid-column:2; grid-row:1 / 3; padding:40px 36px 24px; }
  .wide .access { grid-column:1; align-self:end; margin:32px 36px 0; padding:24px 0 40px; border-color:rgba(255,255,255,.2); color:#fff; font-size:15px; }
  .wide .access h2 { font-size:15px; }
  .wide .access ul { color:rgba(255,255,255,.82); }
}
"""

LOGO = """<svg class="logo" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="116" fill="#063f2f"/>
  <path d="M146 374V206L256 316L366 206V374" fill="none" stroke="#4ade9f" stroke-width="62" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="256" cy="166" r="40" fill="#ffc94d"/>
</svg>"""

CHATGPT = """<svg class="chatgpt" aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M22.282 9.821a6 6 0 0 0-.516-4.91a6.05 6.05 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a6 6 0 0 0-3.998 2.9a6.05 6.05 0 0 0 .743 7.097a5.98 5.98 0 0 0 .51 4.911a6.05 6.05 0 0 0 6.515 2.9A6 6 0 0 0 13.26 24a6.06 6.06 0 0 0 5.772-4.206a6.06 6.06 0 0 0 3.997-2.9a6.06 6.06 0 0 0-.747-7.073M13.26 22.43a4.48 4.48 0 0 1-2.876-1.04l.141-.081l4.779-2.758a.8.8 0 0 0 .392-.681v-6.737l2.02 1.168a.07.07 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494M3.6 18.304a4.47 4.47 0 0 1-.535-3.014l.142.085l4.783 2.759a.77.77 0 0 0 .78 0l5.843-3.369v2.332a.08.08 0 0 1-.033.062L9.74 19.95a4.5 4.5 0 0 1-6.14-1.646M2.34 7.896a4.5 4.5 0 0 1 2.366-1.973V11.6a.77.77 0 0 0 .388.677l5.815 3.354l-2.02 1.168a.08.08 0 0 1-.071 0l-4.83-2.786A4.504 4.504 0 0 1 2.34 7.872zm16.597 3.855l-5.833-3.387L15.119 7.2a.08.08 0 0 1 .071 0l4.83 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.79.79 0 0 0-.407-.667m2.01-3.023l-.141-.085l-4.774-2.782a.78.78 0 0 0-.785 0L9.409 9.23V6.897a.07.07 0 0 1 .028-.061l4.83-2.787a4.5 4.5 0 0 1 6.68 4.66zm-12.64 4.135l-2.02-1.164a.08.08 0 0 1-.038-.057V6.075a4.5 4.5 0 0 1 7.375-3.453l-.142.08L8.704 5.46a.8.8 0 0 0-.393.681zm1.097-2.365l2.602-1.5l2.607 1.5v2.999l-2.597 1.5l-2.607-1.5Z"/></svg>"""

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


def _page(title: str, body: str, status_code: int, layout: str = "") -> HTMLResponse:
    return HTMLResponse(
        f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title>
<style>{STYLE}</style>
</head>
<body><main class="{layout}">{body}</main></body>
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
    return _page("Connect ChatGPT - MyMoney", f"""
<header>
<div class="pair">{LOGO}<i></i><i></i><i></i>{CHATGPT}</div>
<h1>Connect ChatGPT</h1>
<p>Sign in to MyMoney to finish connecting.</p>
</header>
<div class="body">
{alert}{google}
<form id="password-form" action="/oauth/authorize" method="post">{hidden}
<label for="email">Email</label>
<input id="email" type="email" name="email" value="{escape(email)}" autocomplete="username" required>
<label for="password">Password</label>
<input id="password" type="password" name="password" autocomplete="current-password" required>
<button type="submit">Sign in and connect</button>
</form>
<a class="cancel" href="{escape(cancel_url)}">Cancel</a>
</div>
<section class="access">
<h2>What ChatGPT will be able to do</h2>
<ul>
<li>See, change and delete your expenses, profit and pocket money</li>
<li>See and change your budgets</li>
<li>See your savings goals, name and email</li>
</ul>
</section>
<script>
  // One press is enough; the back button brings the form back to life
  var form = document.getElementById('password-form');
  var button = form.querySelector('button');
  form.addEventListener('submit', function () {{ button.disabled = true; button.textContent = 'Connecting'; }});
  window.addEventListener('pageshow', function () {{ button.disabled = false; button.textContent = 'Sign in and connect'; }});
</script>""", status_code, "wide")


def problem_page(message: str):
    return _page("Cannot connect - MyMoney", f'<header><div class="pair">{LOGO}</div><h1>Cannot connect</h1></header><div class="body"><p>{escape(message)}</p></div>', 400)
