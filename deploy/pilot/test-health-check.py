"""Run with sudo unshare --net --mount --propagation private python3 deploy/pilot/test-health-check.py."""
import os
import subprocess
import threading
from contextlib import ExitStack
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

script = Path(__file__).with_name('check-pilot.sh').resolve()
for namespace in ('net', 'mnt'):
    if os.readlink('/proc/self/ns/' + namespace) == os.readlink('/proc/1/ns/' + namespace):
        raise SystemExit('Run the probe test in private network and mount namespaces.')

# The fixture needs only numeric loopback and an empty disposable configuration.
subprocess.run(['mount', '--make-rprivate', '/'], check=True)
subprocess.run(['ip', 'link', 'set', 'lo', 'up'], check=True)
subprocess.run(['mount', '-t', 'tmpfs', 'tmpfs', '/etc'], check=True)
config = Path('/etc/cartridge-strike2-pilot')
config.mkdir()
(config / 'public-origin').write_text('https://monitor.example.test\n')
requests = []

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        requests.append((self.server.server_port, self.path))
        self.send_response(self.server.code)
        self.end_headers()

    def log_message(self, *args):
        pass

def check(authority, tunnel, expected_requests, exit_code):
    servers[0].code, servers[1].code = authority, tunnel
    requests.clear()
    result = subprocess.run(['/bin/sh', str(script)], capture_output=True, text=True, timeout=14)
    assert result.returncode == exit_code, (result.returncode, result.stdout, result.stderr)
    assert requests == expected_requests, requests
    if requests:
        assert result.stdout.splitlines() == [f'Authority /health HTTP {authority}', f'Tunnel /ready HTTP {tunnel}']
    print(f'PASS {authority}/{tunnel}, {len(requests)} requests, exit {exit_code}')

with ExitStack() as stack:
    servers = []
    for port in (2568, 20246):
        server = stack.enter_context(HTTPServer(('127.0.0.1', port), Handler))
        thread = threading.Thread(target=server.serve_forever)
        thread.start()
        stack.callback(thread.join)
        stack.callback(server.shutdown)
        servers.append(server)
    both = [(2568, '/health'), (20246, '/ready')]
    check(200, 200, both, 0)
    check(503, 200, both, 1)
    check(200, 503, both, 1)
    (config / 'public-origin').unlink()
    (config / 'until').write_text('1\n')
    check(200, 200, [], 0)
