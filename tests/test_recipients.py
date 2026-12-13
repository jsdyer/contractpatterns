from pathlib import Path
import sys,unittest,json
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from recipients import TARGET, canada, normalize

class RecipientsTests(unittest.TestCase):
    def test_positive_disclosures_only(self):
        sample=dict(vendor='Test',vendor_key='test',department='Lab',department_id='lab',
                    date='2026-01-01',contract='A',reference='T')
        data=canada(dict(captured_at='2026-02-01',window_start='',window_end='',records=[
            dict(sample,kind=k,original_value=v) for k,v in [('Award',200),('Amendment',200),('Award',None)]]))
        self.assertEqual([r['value'] for r in data['rows']],[200])
        self.assertEqual(data['skipped'],1)

    def test_reported_only(self):
        rows=json.loads(TARGET.read_text())['rows']
        self.assertEqual(len(set(r['year'] for r in rows)),5)
        self.assertTrue(all(r['prime'] and r['name'] and r['link'].startswith('CONT_') and r['value']>0 for r in rows))
        row={'Sub-Award Date':'2025-10-02','Sub-Award Type':'sub-grant','Sub-Recipient Location':{},
             'prime_award_generated_internal_id':'CONT_ABC'}
        with self.assertRaises(ValueError):normalize(row,2026)
