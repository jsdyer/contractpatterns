import sys,unittest
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'scripts'))
from collect import normalize,amount
class SourceTests(unittest.TestCase):
 def test_cumulative_values_are_not_incremental_amendments(self):
  r={'owner_org':'x','reference_number':'1','owner_org_title':'X','procurement_id':'N/A','vendor_name':'A','contract_date':'2026-01-01','instrument_type':'A','original_value':'100','amendment_value':'20','contract_value':'120'};v=normalize([r])[0];self.assertEqual(v['amount'],20);self.assertEqual(v['reported_contract_value'],120);self.assertIsNone(v['group_key'])
 def test_missing_amount_is_not_zero(self):self.assertIsNone(amount(''));self.assertEqual(amount('0'),0)
 def test_bilingual_product_evidence(self):
  row=normalize([dict(owner_org='x',reference_number='1',contract_date='2026-01-01',vendor_name='Reseller',comments_en='Adobe licences',additional_comments_fr='Renouvellement')])[0]
  self.assertEqual(row['comments_en'],'Adobe licences')
  self.assertEqual(row['additional_comments_fr'],'Renouvellement')

class PageChecks(unittest.TestCase):
    def test_checked_page_distinguishes_a_null_from_a_missing_field(self):
        from collect import checked_page, RESOURCE, FIELDS
        row = dict.fromkeys(FIELDS)
        row.update(owner_org='x', reference_number='1', contract_date='2026-01-02')
        page = dict(resource_id=RESOURCE, offset=1000, total=1001, total_was_estimated=False,
                    sort='contract_date desc, _id asc', fields=[dict(id=f) for f in FIELDS], records=[row])
        self.assertEqual(checked_page(page, 1000, 1001, '2026-01-04'), ([row],1001,'2026-01-02'))
        partial = row.copy()
        del partial['comments_fr']
        for change in (dict(records=[]), dict(records=[partial]), dict(fields=page['fields'][1:]),
                       dict(offset=0), dict(total=1002), dict(total_was_estimated=True),
                       dict(records=[dict(row,contract_date='2026-01-05')])):
            with self.assertRaises(ValueError):
                checked_page(dict(page,**change),1000,1001,'2026-01-04')
        with self.assertRaisesRegex(ValueError, 'department and reference'):
            normalize([dict(row,reference_number='')])
