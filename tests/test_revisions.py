import sys, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from revisions import compare


class RevisionTests(unittest.TestCase):
    def test_shared_fields_only(self):
        a = dict(
            department="A",
            reference="x",
            vendor="v",
            source_url="https://example.org",
            original_value=None,
            related_disclosures=1,
        )
        b = dict(a, comments_en="new column", related_disclosures=3)
        self.assertEqual(list(compare({"x": a}, {"x": b, "amendment": a})), [])
        b["original_value"] = 0
        self.assertEqual(
            list(compare({"x": a}, {"x": b}))[0]["changes"],
            {"original_value": [None, 0]},
        )

    def test_summary_matches_revisions_across_order_and_schema_changes(self):
        import common

        a = dict(id="dept|A", vendor="A", original_value=None)
        b = dict(id="dept|B", vendor="B", original_value=15)
        new_a = dict(a, comments_en="collected for the first time", related_disclosures=3)
        result = common.changes([a, b], [b, new_a])
        self.assertEqual((result["added"], result["removed"], result["changed"]), (0, 0, 0))
        self.assertEqual(result["examples"], [])
        result = common.changes([a, b], [dict(b, id="dept|C"), dict(new_a, original_value=0)])
        self.assertEqual((result["added"], result["removed"], result["changed"]), (1, 1, 1))
        self.assertEqual(result["examples"][0]["before"]["id"], "dept|A")
        with self.assertRaisesRegex(ValueError, "duplicate"):
            common.changes([a, b], [a, a])

    def test_replay_keeps_originals_and_validates_identity_count_date_digest_and_latest(self):
        import common
        import gzip
        import json
        import tempfile
        from revisions import replay

        def row(ref, price):
            return dict(id="d|" + ref, reference=ref, department="Department",
                        department_id="d", vendor="v", source_url="https://example.org",
                        original_value=price)
        a, b = row("a", 20), row("b", 25)
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)

            def capture(day, rows):
                obj = dict(captured_at=day, records=rows, records_sha256=day, changes={"changed":1234})
                file = day + ".json.gz"
                raw = json.dumps(obj).encode()
                (root / file).write_bytes(gzip.compress(raw))
                return obj, dict(file=file, count=len(rows), captured_at=day, sha256=common.sha(raw))

            _, first = capture("2026-12-01", [a, b])
            _, second = capture("2026-12-02", [b, dict(a, comments_fr="new", related_disclosures=8)])
            current, third = capture("2026-12-03", [a, dict(b, original_value=0)])
            journal = [first, second, third]
            original = (root / second["file"]).read_bytes()
            details, diary, latest = replay(root, journal, current)
            self.assertEqual([d["changed"] for d in diary], [0, 0, 1])
            self.assertEqual(latest["changed"], len(details))
            self.assertEqual(details[0]["id"], "d|b")
            self.assertEqual(details[0]["changes"], {"original_value": [25, 0]})
            self.assertEqual((root / second["file"]).read_bytes(), original)
            self.assertEqual(current["changes"]["changed"], 1234)
            for change in (dict(count=3), dict(captured_at="2026-12-04"), dict(sha256="wrong")):
                with self.assertRaises(ValueError):
                    replay(root, [first, dict(second, **change), third], current)
            with self.assertRaises(ValueError):
                replay(root, [second, first, third], current)
            with self.assertRaises(ValueError):
                replay(root, journal, dict(current, records=[a,b]))
            for bad in (dict(b, id="d|c"), dict(b, reference=""), a):
                obj, entry = capture("2026-12-04", [a, bad])
                with self.assertRaises(ValueError):
                    replay(root, [first, entry], obj)
