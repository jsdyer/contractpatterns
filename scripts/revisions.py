"""Compare the same published reference in consecutive captures."""

import gzip, json, hashlib
from itertools import islice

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


def index_rows(rows):
    by_id = {}
    for row in rows:
        key = row.get("id")
        if not isinstance(key, str) or not key.strip() or key in by_id:
            raise ValueError("Missing or duplicate disclosure key")
        by_id[key] = row
    return by_id


def validate_identities(rows):
    for row in rows:
        parts = (row.get("department_id"), row.get("reference"))
        if (any(not isinstance(v, str) or not v.strip() or "|" in v for v in parts)
                or row.get("id") != "|".join(parts)):
            raise ValueError("Disclosure key does not match its department and reference")


def field_changes(a, b):
    # Missing column = no evidence. A reported null becoming zero is a change.
    return {f: [a[f], b[f]] for f in FIELDS if f in a and f in b and a[f] != b[f]}


def compare(old, new):
    for key in sorted(old.keys() & new.keys()):
        b = new[key]
        changes = field_changes(old[key], b)
        if changes:
            yield dict(
                id=key,
                department=b["department"],
                reference=b["reference"],
                vendor=b["vendor"],
                url=b["source_url"],
                changes=changes,
            )


def summarize(old, new, changed):
    added = sorted(new.keys() - old.keys())
    removed = sorted(old.keys() - new.keys())

    def examples():
        for k in changed:
            yield dict(kind="changed", before=old[k], after=new[k])
        for k in added:
            yield dict(kind="added", after=new[k])
        for k in removed:
            yield dict(kind="removed", before=old[k])

    return dict(initial=not bool(old), added=len(added), removed=len(removed),
                changed=len(changed), examples=list(islice(examples(), 300)))


def replay(root, history, current):
    """Derive every published count from the same comparisons as the revision cards.

    Never rely on totals embedded in older captures. Their original bytes and
    hashes remain available as evidence of what was recorded at collection time.
    """
    previous, old, details, diary = None, {}, [], []
    for item in history:
        raw = gzip.decompress((root / item["file"]).read_bytes())
        if hashlib.sha256(raw).hexdigest() != item["sha256"]:
            raise ValueError("Disclosure archive digest mismatch")
        capture = json.loads(raw)
        del raw
        rows = capture["records"]
        captured = capture["captured_at"]
        if (captured != item["captured_at"] or not rows or len(rows) != item["count"]
                or (previous and previous["date"] >= captured)):
            raise ValueError("Check disclosure archive order, dates and counts")
        validate_identities(rows)
        new = index_rows(rows)
        info = dict(date=captured, file=item["file"])
        changes = list(compare(old, new))
        summary = summarize(old, new, [change["id"] for change in changes])
        for change in changes:
            details.append(dict(change, before=previous, after=info))
        # Each capture page uses this small index, including when the original
        # archived file contains older change counts or misleading examples.
        examples = [dict(kind=e["kind"], id=(e.get("after") or e["before"])["id"])
                    for e in summary["examples"][:12]]
        diary.append(dict(item, records_sha256=capture["records_sha256"],
                          **{**summary, "examples": examples}))
        old, previous = new, info

    if (not diary or current["captured_at"] != diary[-1]["captured_at"]
            or current["records_sha256"] != diary[-1]["records_sha256"]
            or current["records"] != rows):
        raise ValueError("Current disclosures do not match the latest verified capture")
    return details[::-1], diary, summary
