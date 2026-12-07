"""Daily PostgreSQL and media snapshot. Run as majiang-prod."""
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

root = Path('/data/majiang/prod')
out = root / 'backups/daily'
pg = Path('/usr/lib/postgresql/18/bin')
run = subprocess.check_call


def backup():
    run(['mountpoint', '-q', '/data'])
    os.umask(0o077)
    out.mkdir(exist_ok=True)
    stamp = dt.datetime.now()
    config = root / 'config'
    venues = json.loads((config / 'venues.json').read_text())
    ylg = next(v['connection'] for v in venues.values() if v['database'] == 'ylg')
    databases = {'hql_prod': json.loads((config / 'postgresql.json').read_text()), 'ylg_prod': ylg}
    with tempfile.TemporaryDirectory(dir=out) as temp:
        work = Path(temp)
        files = []
        for name, db in databases.items():
            if db['NAME'] != name:
                raise ValueError('Unexpected database name')
            dump = work / (name + '.dump')
            run([pg/'pg_dump', '-w', '-Fc', '-h', db['HOST'], '-p', str(db['PORT']),
                 '-U', db['USER'], '-f', dump, name], env=dict(os.environ, PGPASSWORD=db.get('PASSWORD') or ''))
            run([pg/'pg_restore', '-f', '/dev/null', dump])
            files.append(dump.name)
        media = ['uploads', 'venues/ylg/uploads']
        archive = work / 'snapshot.tar'
        run(['tar', '-cf', archive, '-C', work, *files, '-C', root, *media])
        run(['tar', '-tf', archive], stdout=subprocess.DEVNULL)
        with archive.open('rb') as stream:
            digest = hashlib.file_digest(stream, 'sha256').hexdigest()
        target = out / (stamp.strftime('%Y%m%d-%H%M%S-') + digest + '.tar')
        archive.rename(target)
        print('Verified', target.name, target.stat().st_size, flush=True)
    for path in out.glob('????????-??????-*.tar'):
        if path.stat().st_mtime < stamp.timestamp() - 30*86400:
            path.unlink()


if __name__ == '__main__':
    backup()
