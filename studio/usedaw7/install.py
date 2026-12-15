"""Apply the saved-sounds client to the standalone UseDAW 7 Base44 source tree."""
from hashlib import sha256
from pathlib import Path
import subprocess
from patch import patch, repl

folder = Path(__file__).resolve().parent
studio = Path('public/usedaw-studio.html')
landing = Path('public/usedaw.html')
if sha256(studio.read_bytes()).hexdigest() != '834e743fc0a926ff5179b95ea112f186b8238f21fefadf4717b61acc24228c87':
    raise SystemExit('Review studio changes before applying this patch.')
new_html = patch(studio.read_text(), folder)
new_landing = repl(landing.read_text(), 'and arrange with 228 sounds.', 'and arrange with 228 built-in sounds plus your private packs.')
new_landing = repl(new_landing, 'Open web studio</a>', 'Open web studio</a><a href="/library">Open saved sounds</a>')
new_landing = repl(new_landing, 'Open Sounds to audition 228 sounds or download all 56 Low Voltage WAVs.', 'Open Sounds to audition 228 built-in sounds or download all 56 Low Voltage WAVs. Sign in to restore your private packs. Library owners can choose Save browser imports to back up new files.')
routes = {}
router = 'import { createFileRoute } from "@tanstack/react-router";\n'
for route, page in [('login', 'LoginPage'), ('register', 'RegisterPage'),
                    ('forgot-password', 'ForgotPasswordPage'), ('reset-password', 'ResetPasswordPage'),
                    ('mfa', 'MfaPage')]:
    routes[route] = router + f'''import {{ {page} }} from "@/components/auth/{page}";

export const Route = createFileRoute("/{route}")({{
  ssr: false,
  component: {page},
}});
'''
routes['_authed'] = router + '''import { AuthGateError, requireSignedIn } from "@/components/auth/AuthGate";

export const Route = createFileRoute("/_authed")({
  ssr: false,
  beforeLoad: requireSignedIn,
  errorComponent: AuthGateError,
});
'''
routes['_authed/library'] = router + '''import { useEffect } from "react";

export const Route = createFileRoute("/_authed/library")({
  component: SavedSounds,
});

function SavedSounds() {
  const studio = "/usedaw-studio.html#saved-sounds";
  useEffect(() => {
    window.location.replace(studio);
  }, []);
  return <a href={studio}>Open saved sounds</a>;
}
'''
files = {Path('src/routes/' + route + '.jsx'): text for route, text in routes.items()}
client = Path('src/lib/studio-client.js')
bundle = Path('public/studio-account-v1.js')
files[client] = (folder/'studio-client.js').read_text()
for path in [*files, bundle]:
    if path.exists():
        raise SystemExit(f'Review existing {path} first.')
for path, text in files.items():
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(text)
subprocess.run(['node_modules/.bin/esbuild', str(client), '--bundle', '--platform=browser',
                '--format=esm', '--minify', '--outfile=' + str(bundle)], check=True)
studio.write_text(new_html)
landing.write_text(new_landing)
print('Saved sounds installed', sha256(studio.read_bytes()).hexdigest())
