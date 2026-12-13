import sys, unittest
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from lobby import register_rows

class Lobbying(unittest.TestCase):
    def test_amendments_are_changes_not_totals(self):
        r = dict(vendor='Parks',vendor_key='parks', department='Dept', date='2025-02-07',reference='ref',original_value=36,amendment_value=-2)
        records=[dict(r,kind=k) for k in ('Award','Amendment','Standing offer / supply arrangement')]
        data=register_rows(dict(records=records,captured_at='2026-01-15',window_start='2025-01-15',window_end='2026-01-15'))
        self.assertEqual([i[3] for i in data['names']['Parks']],[36,-2])
