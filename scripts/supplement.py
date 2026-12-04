"""One-time bilingual text backfill for a pre-comments edition. Archives stay immutable."""
import argparse, gzip, json, pathlib
from urllib.parse import urlencode
from common import ROOT, fetch, sha, now
from collect import RESOURCE, TEXT_FIELDS


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('cache',type=pathlib.Path)
    args = parser.parse_args()
    args.cache.mkdir(parents=True,exist_ok=True)
    edition = json.loads((ROOT/'data/current.json').read_text())
    wanted = {r['id']:r['date'] for r in edition['records']}
    found, pages = {}, []
    for i in range(500):
        fields = ['owner_org','reference_number','contract_date',*TEXT_FIELDS]
        url = 'https://open.canada.ca/data/en/api/3/action/datastore_search?'+urlencode(dict(
            resource_id=RESOURCE,limit=1000,sort='contract_date desc, _id asc',fields=','.join(fields),offset=i*1000))
        path = args.cache/f'p{i}'
        if not path.exists():
            path.write_bytes(fetch(url))
        raw = path.read_bytes()
        rows = json.loads(raw)['result']['records']
        pages.append(dict(url=url,sha256=sha(raw)))
        for r in rows:
            key = r['owner_org']+'|'+r['reference_number']
            if key not in wanted: continue
            if key in found or wanted[key]!=r['contract_date']:
                raise ValueError('Duplicate key or date mismatch')
            found[key] = {k:r[k] for k in TEXT_FIELDS if r[k]}
        if len(found)==len(wanted) or not rows: break
    if found.keys()!=wanted.keys(): raise ValueError('Incomplete overlap')
    directory=ROOT/'archive'/'bilingual'
    directory.mkdir(exist_ok=True)
    files=[]
    for i in range(12):
        part={k:v for j,(k,v) in enumerate(found.items()) if j%12==i}
        name=f'part-{i}.json.gz'
        (directory/name).write_bytes(gzip.compress(json.dumps(part,ensure_ascii=False,separators=(',',':')).encode(),mtime=0))
        files.append(name)
    manifest=dict(records_sha256=edition['records_sha256'],checked_at=now(),files=files,source_pages=pages)
    (directory/'index.json').write_text(json.dumps(manifest,indent=2)+'\n')


if __name__=='__main__': main()
