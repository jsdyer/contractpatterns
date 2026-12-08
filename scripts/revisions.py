"""Compare the same published reference in consecutive captures."""

import gzip, json, hashlib

FIELDS = (
    "vendor",
    "contract",
    "date",
    "kind",
    "original_value",
    "amendment_value",
    "reported_contract_value",
    "reporting_quarter",
    "description",
    "description_fr",
    "comments_en",
    "comments_fr",
    "additional_comments_en",
    "additional_comments_fr",
)


def compare(old, new):
    for key in sorted(old.keys() & new.keys()):
        a, b = old[key], new[key]
        changes = {
            f: [a[f], b[f]] for f in FIELDS if f in a and f in b and a[f] != b[f]
        }
        if changes:
            yield dict(
                id=key,
                department=b["department"],
                reference=b["reference"],
                vendor=b["vendor"],
                url=b["source_url"],
                changes=changes,
            )


def revisions(root, history):
    old = {}
    prior = None
    result = []
    for item in sorted(history, key=lambda h: h["captured_at"]):
        raw = gzip.decompress((root / item["file"]).read_bytes())
        if hashlib.sha256(raw).hexdigest() != item["sha256"]:
            raise ValueError("Disclosure archive digest mismatch")
        rows = json.loads(raw)["records"]
        new = {r["id"]: r for r in rows}
        if len(new) != len(rows):
            raise ValueError("Duplicate disclosure key")
        info = dict(date=item["captured_at"], file=item["file"])
        for change in compare(old, new):
            result.append(dict(change, before=prior, after=info))
        old, prior = new, info
    return result[::-1]
