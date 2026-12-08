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
